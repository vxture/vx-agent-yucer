import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { Writable } from "node:stream";
import { test } from "node:test";
import { createAbortController } from "next/dist/server/web/spec-extension/adapters/next-request";
import { AtlasClient } from "../../agent/atlas/client";
import { RunosClient } from "../../agent/runos/client";
import { permissionsForRoles } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { InMemoryAuditStore, setAuditStore } from "../../audit/lib/store";
import type { S2SRequest } from "../../platform/s2s";
import type { AppSession } from "../../(app)/lib/session";
import { copilotEventResponse } from "../../api/copilot/stream/response";
import { taskTurnHttp } from "../../api/copilot/tasks/[taskId]/turn/handler";
import { unwrap } from "../shared/result";
import { InMemoryCopilotStore } from "./store";
import { InMemoryTaskStore } from "./task-store";
import { changePrivateTask, createPrivateTask, runPrivateTaskTurn, type TaskContext } from "./task-service";
import { runCopilotTurn } from "./turn-service";
import { streamCopilotTurn, type StreamEvent } from "./streaming-turn";

setAuditStore(new InMemoryAuditStore());
const WS = "aa000000-0000-4000-a000-000000000001";
const TENANT = "aa000000-0000-4000-a000-000000000002";
const meter = { admit: () => ({ ok: true as const }), record: async () => "charged" };
const runos = { discover: async () => [], invoke: async () => ({ content: [], meta: {} }) } as unknown as RunosClient;
function deferred<T = void>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  const promise = new Promise<T>(r => { resolve = r; });
  return { promise, resolve };
}
function mint(req: S2SRequest) {
  return Promise.resolve({ accessToken: "fixture", expiresAt: 0, audience: req.audience, mode: req.mode });
}
function atlas(fetchImpl: NonNullable<ConstructorParameters<typeof AtlasClient>[1]>["fetchImpl"]) {
  return new AtlasClient({ baseUrl: "http://atlas.test", enabled: true, timeoutMs: 60000, maxRetries: 0, routeCatalog: false }, { mintToken: mint, fetchImpl });
}
function waitingTransport() {
  const ready = deferred(), stopped = deferred();
  let signal: AbortSignal | undefined, calls = 0;
  const fetchImpl = (_url: string | URL | Request, init?: RequestInit) => new Promise<Response>((_resolve, reject) => {
    calls++; signal = init?.signal as AbortSignal;
    const stop = () => { stopped.resolve(); reject(signal!.reason); };
    if (signal.aborted) stop(); else signal.addEventListener("abort", stop, { once: true });
    ready.resolve();
  });
  return { ready: ready.promise, stopped: stopped.promise, fetchImpl, signal: () => signal, calls: () => calls };
}
function success(message: Record<string, unknown> = { role: "assistant", content: "completed answer" }) {
  return new Response(JSON.stringify({ id: "result", message, usage: { promptTokens: 2, completionTokens: 2, totalTokens: 4 }, latencyMs: 1 }), { headers: { "content-type": "application/json" } });
}
async function fixture() {
  const store = new InMemoryTaskStore(), sessions = new InMemoryCopilotStore();
  const context: TaskContext = { workspaceId: WS, sub: "alice", holder: { permissions: new Set(permissionsForRoles(["sales_rep"])) },
    entitlement: { ...EMPTY_ENTITLEMENT, product: "yucer", workspace_id: WS, tier: "pro" },
    store, sessions, source: async () => null, refresh: async () => context };
  const task = unwrap(await createPrivateTask(context, { requestId: randomUUID(), goal: "Analyze current facts", targets: [] }));
  const scope = { workspaceId: WS, actorSub: context.sub };
  const session = { workspaceId: WS, user: { activeOrg: TENANT }, accessToken: async () => "fixture" } as unknown as AppSession;
  const input = { requestId: randomUUID(), revision: task.revision, question: "Analyze current facts" };
  const request = (signal: AbortSignal) => new Request("http://localhost:4060/api/copilot/tasks/turn", { method: "POST", signal,
    headers: { "content-type": "application/json" }, body: JSON.stringify(input) });
  return { context, store, sessions, scope, task, session, input, request };
}

for (const ticket of [null, "", " \t\n"] as const) {
  test(`task HTTP refuses a ${ticket === null ? "missing" : ticket === "" ? "empty" : "blank"} member ticket before metering or creating a turn`, async () => {
    const f = await fixture(); f.session.accessToken = async () => ticket;
    let models = 0, admissions = 0, charges = 0, completed = 0, turns = 0;
    const beginTurn = f.store.beginTurn.bind(f.store);
    f.store.beginTurn = (...args) => { turns++; return beginTurn(...args); };
    const response = await taskTurnHttp(f.request(new AbortController().signal), f.task.id, async () => ({ context: f.context, session: f.session }),
      { atlasClient: atlas(async () => { models++; return success(); }), runosClient: runos,
        meter: { admit: () => { admissions++; return { ok: true }; }, record: async () => { charges++; return "charged"; } } }, () => { completed++; });
    assert.equal(response.status, 401); assert.match(await response.text(), /COPILOT_MEMBER_TOKEN_REQUIRED/);
    assert.deepEqual({ models, admissions, charges, turns, completed }, { models: 0, admissions: 0, charges: 0, turns: 0, completed: 0 });
    const saved = (await f.store.load(f.scope, f.task.id, true))!;
    assert.deepEqual(saved.turns, []); assert.deepEqual(saved.messages, []); assert.deepEqual(saved.drafts, []);
  });
}

test("task HTTP token lookup failures return a sanitized 503 without service identity fallback", async () => {
  const f = await fixture(); f.session.accessToken = async () => { throw new Error("private token provider detail"); };
  let models = 0, admissions = 0, charges = 0, completed = 0;
  const response = await taskTurnHttp(f.request(new AbortController().signal), f.task.id, async () => ({ context: f.context, session: f.session }),
    { atlasClient: atlas(async () => { models++; return success(); }), runosClient: runos,
      meter: { admit: () => { admissions++; return { ok: true }; }, record: async () => { charges++; return "charged"; } } }, () => { completed++; });
  assert.equal(response.status, 503); const body = await response.text();
  assert.match(body, /COPILOT_TASK_UNAVAILABLE/); assert.doesNotMatch(body, /private token provider detail/);
  assert.deepEqual({ models, admissions, charges, completed }, { models: 0, admissions: 0, charges: 0, completed: 0 });
  const saved = (await f.store.load(f.scope, f.task.id, true))!;
  assert.deepEqual(saved.turns, []); assert.deepEqual(saved.messages, []);
});

test("task HTTP with a member ticket uses OBO and replays one completed turn without another charge", async () => {
  const f = await fixture(); let models = 0, admissions = 0, charges = 0, completed = 0;
  const client = new AtlasClient({ baseUrl: "http://atlas.test", enabled: true, timeoutMs: 60000, maxRetries: 0, routeCatalog: false }, {
    mintToken: async req => { assert.equal(req.mode, "obo"); assert.equal(req.subjectToken, "fixture"); return mint(req); },
    fetchImpl: async () => { models++; return success(); },
  });
  const deps = { atlasClient: client, runosClient: runos,
    meter: { admit: () => { admissions++; return { ok: true as const }; }, record: async () => { charges++; return "charged"; } } };
  const resolve = async () => ({ context: f.context, session: f.session });
  const first = await taskTurnHttp(f.request(new AbortController().signal), f.task.id, resolve, deps, () => { completed++; });
  assert.equal(first.status, 200); assert.equal((await first.json()).replayed, false);
  const replay = await taskTurnHttp(f.request(new AbortController().signal), f.task.id, resolve, deps, () => { completed++; });
  assert.equal(replay.status, 200); assert.equal((await replay.json()).replayed, true);
  assert.deepEqual({ models, admissions, charges, completed }, { models: 1, admissions: 1, charges: 1, completed: 1 });
});

test("task HTTP cancellation reaches the actual Atlas fetch, suppresses output and releases the lease", { timeout: 3000 }, async () => {
  const f = await fixture(), transport = waitingTransport(), controller = new AbortController();
  let completed = 0;
  const pending = taskTurnHttp(f.request(controller.signal), f.task.id, async () => ({ context: f.context, session: f.session }),
    { atlasClient: atlas(transport.fetchImpl), runosClient: runos, meter }, () => { completed++; });
  await transport.ready;
  controller.abort(new Error("private cancellation detail"));
  const response = await pending;
  assert.equal(response.status, 502); assert.doesNotMatch(await response.text(), /private cancellation detail/);
  assert.equal(transport.signal()?.aborted, true); assert.equal(transport.calls(), 1); assert.equal(completed, 0);
  const saved = (await f.store.load(f.scope, f.task.id, true))!;
  assert.equal(saved.turns[0]!.status, "failed");
  assert.deepEqual(saved.messages.map(message => message.role), ["user"]); assert.deepEqual(saved.drafts, []);
  const release = await f.sessions.acquireSessionTurn(WS, f.task.sessionId);
  assert.ok(release); await release();
});

test("cancelling selected-skill transport prevents the first model call", { timeout: 3000 }, async () => {
  const f = await fixture(), transport = waitingTransport(), controller = new AbortController();
  const changed = unwrap(await changePrivateTask(f.context, f.task.id, { action: "notes", revision: f.task.revision,
    key: "selected-skill", text: "fixture.skill", contractVersion: "private-notes/1" }));
  const runosClient = new RunosClient({ baseUrl: "http://runos.test", mcpPath: "/v1/mcp", enabled: true, timeoutMs: 60000, agentVersion: "fixture" }, { mintToken: mint, fetchImpl: transport.fetchImpl });
  let models = 0;
  const pending = runPrivateTaskTurn(f.context, f.task.id, { ...f.input, revision: changed.task.revision }, { tenantId: TENANT, signal: controller.signal,
    atlasClient: atlas(async () => { models++; return success(); }), runosClient, meter });
  await transport.ready; controller.abort();
  assert.equal((await pending).ok, false); assert.equal(transport.signal()?.aborted, true); assert.equal(transport.calls(), 1); assert.equal(models, 0);
  const saved = (await f.store.load(f.scope, f.task.id, true))!;
  assert.equal(saved.turns[0]!.status, "failed"); assert.equal(saved.messages.some(message => message.role === "assistant"), false);
});

test("cancelling during final source recheck suppresses a completed model answer", { timeout: 3000 }, async () => {
  const f = await fixture(), controller = new AbortController(), verifying = deferred(), resume = deferred();
  let modelComplete = false;
  f.context.refresh = async () => { if (modelComplete) { verifying.resolve(); await resume.promise; } return f.context; };
  const pending = runPrivateTaskTurn(f.context, f.task.id, f.input, { tenantId: TENANT, signal: controller.signal,
    atlasClient: atlas(async () => { modelComplete = true; return success(); }), runosClient: runos, meter });
  await verifying.promise; controller.abort(); resume.resolve();
  assert.equal((await pending).ok, false);
  const saved = (await f.store.load(f.scope, f.task.id, true))!;
  assert.equal(saved.messages.some(message => message.role === "assistant"), false); assert.deepEqual(saved.drafts, []);
});

test("normal task completion remains durable and background deps are detached from later HTTP close", async () => {
  const f = await fixture(), controller = new AbortController();
  let completed = 0;
  const response = await taskTurnHttp(f.request(controller.signal), f.task.id, async () => ({ context: f.context, session: f.session }),
    { atlasClient: atlas(async () => success()), runosClient: runos, meter }, (_context, _taskId, deps) => {
      completed++; assert.equal(Object.hasOwn(deps, "signal"), false);
    });
  assert.equal(response.status, 200); controller.abort(); assert.equal(completed, 1);
  const saved = (await f.store.load(f.scope, f.task.id, true))!;
  assert.equal(saved.turns[0]!.status, "succeeded"); assert.deepEqual(saved.messages.map(message => message.role), ["user", "assistant"]);
});

test("legacy model cancellation preserves the question and starts no second model or tool", { timeout: 3000 }, async () => {
  const f = await fixture(), transport = waitingTransport(), controller = new AbortController();
  const context = { ...f.context, store: f.sessions };
  const pending = runCopilotTurn(context, { question: "Research facts", tenantId: TENANT, signal: controller.signal },
    { atlasClient: atlas(transport.fetchImpl), runosClient: runos, meter });
  await transport.ready; controller.abort();
  assert.equal((await pending).ok, false); assert.equal(transport.signal()?.aborted, true); assert.equal(transport.calls(), 1);
  const session = (await f.sessions.listSessions(WS, "alice")).find(row => row.id !== f.task.sessionId)!;
  assert.deepEqual((await f.sessions.listMessages(WS, session.id)).map(message => message.role), ["user"]);
});

test("legacy tool cancellation reaches real Runos and prevents the follow-up model", { timeout: 3000 }, async () => {
  const f = await fixture(), transport = waitingTransport(), controller = new AbortController();
  const client = new RunosClient({ baseUrl: "http://runos.test", mcpPath: "/v1/mcp", enabled: true, timeoutMs: 60000, agentVersion: "fixture" }, { mintToken: mint, fetchImpl: transport.fetchImpl });
  client.discover = async () => [{ capability_id: "company", title: "Company", summary: "Find facts", use_when: "Research", avoid_when: "Writes",
    provider: "fixture", admission_tier: "official", primitive_type: "connector", operations: [{ operation: "lookup", risk_level: "read", interaction_mode: "sync", description: "Find company facts" }] }];
  client.resolve = async () => ({ capability_id: "company", title: "Company", primitive_type: "connector", provider: "fixture", version: "1.0.0", state: "stable",
    contract: { summary: "Find facts", useWhen: "Research", avoidWhen: "Writes", operations: [{ operation: "lookup", description: "Find company facts",
      riskLevel: "read", interactionMode: "sync", idempotent: true, inputSchema: { type: "object", properties: { query: { type: "string" } } }, outputSchema: {} }] } });
  let models = 0;
  const pending = runCopilotTurn({ ...f.context, store: f.sessions }, { question: "Research facts", tenantId: TENANT, signal: controller.signal },
    { atlasClient: atlas(async () => { models++; return success({ role: "assistant", content: "", toolCalls: [{ id: "read", name: "company__lookup", arguments: { query: "Company" } }] }); }), runosClient: client, meter });
  await transport.ready; controller.abort();
  assert.equal((await pending).ok, false); assert.equal(transport.signal()?.aborted, true); assert.equal(transport.calls(), 1); assert.equal(models, 1);
  const session = (await f.sessions.listSessions(WS, "alice")).find(row => row.id !== f.task.sessionId)!;
  assert.deepEqual((await f.sessions.listMessages(WS, session.id)).map(message => message.role), ["user"]);
});

test("SSE reader cancellation aborts a pending shared model transport without late enqueue", { timeout: 3000 }, async () => {
  const f = await fixture(), transport = waitingTransport(), request = new AbortController();
  const finished = deferred();
  const response = copilotEventResponse(request.signal, signal => (async function* () {
    try { yield* streamCopilotTurn({ ...f.context, store: f.sessions }, { question: "Research facts", tenantId: TENANT, signal },
      { atlasClient: atlas(transport.fetchImpl), runosClient: runos, meter }); }
    finally { finished.resolve(); }
  })(), async () => true);
  const reader = response.body!.getReader();
  await transport.ready; await reader.cancel(); await transport.stopped; await finished.promise;
  assert.equal(transport.signal()?.aborted, true); assert.equal(transport.calls(), 1);
  assert.deepEqual(await reader.read(), { done: true, value: undefined });
  const session = (await f.sessions.listSessions(WS, "alice")).find(row => row.id !== f.task.sessionId)!;
  assert.deepEqual((await f.sessions.listMessages(WS, session.id)).map(message => message.role), ["user"]);
});

test("request abort while SSE access is being refreshed emits no stale delta or sentinel", { timeout: 3000 }, async () => {
  const request = new AbortController(), checking = deferred(), resume = deferred();
  const response = copilotEventResponse(request.signal, () => (async function* () { yield { type: "delta", text: "obsolete" } as StreamEvent; })(),
    async () => { checking.resolve(); await resume.promise; return true; });
  const body = response.text(); await checking.promise; request.abort(); resume.resolve();
  assert.equal(await body, "");
});

for (const failure of ["denied", "unavailable"] as const) {
  test(`SSE access ${failure} aborts the real raw transport before closing its partial answer`, { timeout: 3000 }, async t => {
    const f = await fixture(), request = new AbortController();
    const session = await f.sessions.createSession(WS, { actorSub: "alice" });
    let now = Date.now(), signal: AbortSignal | undefined, upstream!: ReadableStreamDefaultController<Uint8Array>, checked = 0;
    t.mock.method(Date, "now", () => now);
    const encoder = new TextEncoder();
    const client = atlas(async (_url, init) => {
      signal = init.signal as AbortSignal;
      return new Response(new ReadableStream<Uint8Array>({ start(controller) {
        upstream = controller;
        signal!.addEventListener("abort", () => controller.error(signal!.reason), { once: true });
        controller.enqueue(encoder.encode('data:{"type":"text","delta":"first partial"}\n'));
      } }), { headers: { "content-type": "text/event-stream" } });
    });
    const response = copilotEventResponse(request.signal, control => streamCopilotTurn({ ...f.context, store: f.sessions },
      { question: "Research", sessionId: session.id, tenantId: TENANT, signal: control }, { atlasClient: client, meter }), async () => {
        if (++checked === 1) return true;
        if (failure === "unavailable") throw new Error("private verification detail");
        return false;
      });
    const reader = response.body!.getReader(), decoder = new TextDecoder();
    let body = "";
    while (!body.includes("first partial")) {
      const chunk = await reader.read(); assert.equal(chunk.done, false); body += decoder.decode(chunk.value);
    }
    now += 5001;
    upstream.enqueue(encoder.encode('data:{"type":"text","delta":"obsolete second partial"}\n'));
    for (;;) { const chunk = await reader.read(); if (chunk.done) break; body += decoder.decode(chunk.value); }
    assert.equal(checked, 2); assert.equal(signal?.aborted, true);
    assert.match(body, failure === "denied" ? /access_changed/ : /stream_failed/);
    assert.doesNotMatch(body, /obsolete second partial|private verification detail|\[DONE\]/);
    assert.deepEqual((await f.sessions.listMessages(WS, session.id)).map(message => message.role), ["user"]);
    const release = await f.sessions.acquireSessionTurn(WS, session.id); assert.ok(release); await release();
  });
}

test("normal SSE completion sends the final sentinel without aborting its completed operation", async () => {
  const request = new AbortController(); let operationSignal: AbortSignal | undefined;
  const response = copilotEventResponse(request.signal, signal => { operationSignal = signal; return (async function* () {
    yield { type: "done", answer: "saved" } as StreamEvent;
  })(); }, async () => true);
  assert.match(await response.text(), /saved.*\n\ndata: \[DONE\]/s); assert.equal(operationSignal?.aborted, false);
});

test("raw streaming cancellation discards a partial assistant and releases the session lease", { timeout: 3000 }, async () => {
  const f = await fixture(), request = new AbortController(), waiting = deferred(), finished = deferred();
  const session = await f.sessions.createSession(WS, { actorSub: "alice" });
  const client = { async *chatStream(_profile: unknown, _input: unknown, control: { signal?: AbortSignal }) {
    yield { type: "text", delta: "partial obsolete answer" };
    waiting.resolve();
    await new Promise((_resolve, reject) => control.signal!.addEventListener("abort", () => reject(control.signal!.reason), { once: true }));
  } } as unknown as AtlasClient;
  const events = streamCopilotTurn({ ...f.context, store: f.sessions }, { question: "Research", sessionId: session.id, tenantId: TENANT, signal: request.signal }, { atlasClient: client, meter });
  const consume = (async () => { for await (const _event of events) { /* consume */ } finished.resolve(); })();
  await waiting.promise; request.abort(new Error("private cancellation detail")); await consume; await finished.promise;
  assert.deepEqual((await f.sessions.listMessages(WS, session.id)).map(message => message.role), ["user"]);
  const release = await f.sessions.acquireSessionTurn(WS, session.id); assert.ok(release); await release();
});

test("Next response lifecycle aborts a disconnect but preserves ordinary finish then close", async () => {
  const completed = new Writable({ write(_chunk, _encoding, callback) { callback(); } });
  const normal = createAbortController(completed);
  const closed = once(completed, "close"); completed.end("saved"); await closed;
  assert.equal(completed.writableFinished, true); assert.equal(normal.signal.aborted, false);
  const disconnected = new Writable({ write(_chunk, _encoding, _callback) { /* pending response */ } });
  const abnormal = createAbortController(disconnected);
  const ended = once(disconnected, "close"); disconnected.write("pending"); disconnected.destroy(); await ended;
  assert.equal(disconnected.writableFinished, false); assert.equal(abnormal.signal.aborted, true);
});
