import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { once } from "node:events";
import { test, mock } from "node:test";
import { InMemoryTaskStore } from "../../../domains/copilot/task-store";
import { InMemoryCopilotStore } from "../../../domains/copilot/store";
import { readPrivateTask, listPrivateTasks, previewTaskInheritance, type TaskContext } from "../../../domains/copilot/task-service";
import { TASK_RULE_VERSION } from "../../../domains/copilot/lib/task-contract";
import { EMPTY_ENTITLEMENT } from "../../../entitlement/types";
import { PERM_CODES } from "../../../authz/catalog";
import { fail, ok, violation } from "../../../domains/shared/result";
import { errorResponse } from "../../../platform/envelope";
import { taskResponse } from "./http";
import { taskDetailGet, taskListGet, taskReadGet } from "./read-handler";
import { inheritanceGet, inheritancePost } from "./[taskId]/inheritance/handler";
import type { TaskReadObservation } from "./read-observability";

const PRIVATE = "PRIVATE_TASK_BODY_SQL_URL_CREDENTIAL";
const options = { log: () => {} };
const request = (suffix = "", method = "GET") => new Request(`http://localhost/api/copilot/tasks${suffix}`, { method });
async function fixture() {
  const workspaceId = randomUUID(), sub = "member", scope = { workspaceId, actorSub: sub }, store = new InMemoryTaskStore();
  const source = { kind: "project" as const, id: randomUUID(), version: "current" };
  const task = await store.create(scope, PRIVATE, TASK_RULE_VERSION, [{ ...source, role: "target" }], randomUUID());
  await store.mutate(scope, task.id, task.revision, { ruleVersion: TASK_RULE_VERSION, draft: { key: "notes", text: PRIVATE } });
  const ctx: TaskContext = { workspaceId, sub, holder: { permissions: new Set(PERM_CODES) }, entitlement: { ...EMPTY_ENTITLEMENT, product: "yucer", workspace_id: workspaceId, tier: "enterprise" }, store,
    sessions: new InMemoryCopilotStore(), source: async object => object.id === source.id ? source : null, refresh: async () => ctx };
  return { ctx, task, scope, source };
}
function trace(context: TaskContext) {
  const events: string[] = [];
  const store = new Proxy(context.store, { get(target, key) { const value = Reflect.get(target, key, target); return typeof value === "function" ? (...args: unknown[]) => { events.push(`store:${String(key)}`); return Reflect.apply(value, target, args); } : value; } });
  const ctx: TaskContext = { ...context, store, source: object => { events.push(`source:${object.kind}`); return context.source(object); }, refresh: async () => { events.push("refresh"); return ctx; } };
  return { ctx, events };
}

async function equalResponse(actual: Response, expected: Response) {
  assert.equal(actual.status, expected.status);
  assert.deepEqual([...actual.headers.entries()], [...expected.headers.entries()]);
  assert.deepEqual(await actual.json(), await expected.json());
}

test("default detail list and inheritance HTTP handlers preserve JSON status headers and call order", async () => {
  const quiet = mock.method(console, "info", () => {});
  try {
    const f = await fixture();
    const plain = trace(f.ctx), observed = trace(f.ctx);
    await equalResponse(await taskDetailGet(request(`/${f.task.id}`), Promise.resolve({ taskId: f.task.id }), async () => observed.ctx, options), taskResponse(await readPrivateTask(plain.ctx, f.task.id)));
    assert.deepEqual(observed.events, plain.events);
    plain.events.length = observed.events.length = 0;
    await equalResponse(await taskListGet(request(), async () => observed.ctx, options), taskResponse(await listPrivateTasks(plain.ctx)));
    assert.deepEqual(observed.events, plain.events);
    plain.events.length = observed.events.length = 0;
    await equalResponse(await inheritanceGet(f.task.id, async () => observed.ctx, request(`/${f.task.id}/inheritance`)), taskResponse(await previewTaskInheritance(plain.ctx, f.task.id)));
    assert.deepEqual(observed.events, plain.events);
  } finally { quiet.mock.restore(); }
});

test("opt-in detail list and inheritance expose only authorized fixed numbers around the same data", async () => {
  const quiet = mock.method(console, "info", () => {});
  try {
    const f = await fixture();
    for (const [operation, read, expected] of [
      ["detail", () => taskDetailGet(request(`/${f.task.id}?readDiagnostics=1`), Promise.resolve({ taskId: f.task.id }), async () => f.ctx, options), () => readPrivateTask(f.ctx, f.task.id)],
      ["list", () => taskListGet(request("?readDiagnostics=1"), async () => f.ctx, options), () => listPrivateTasks(f.ctx)],
      ["inheritance", () => inheritanceGet(f.task.id, async () => f.ctx, request(`/${f.task.id}/inheritance?readDiagnostics=1`)), () => previewTaskInheritance(f.ctx, f.task.id)],
    ] as const) {
      const actual = await read(), original = await expected();
      assert.equal(actual.status, 200); assert.equal(actual.headers.get("cache-control"), "private, no-store");
      const body = await actual.json(); assert.deepEqual(body.data, await taskResponse<unknown>(original).json());
      assert.equal(body.readDiagnostics.operation, operation); assert.equal(body.readDiagnostics.outcome, "success"); assert.equal(body.readDiagnostics.inclusive, true);
      assert.ok(body.readDiagnostics.phases.length > 0 && body.readDiagnostics.phases.length <= 33);
      assert.doesNotMatch(JSON.stringify(body.readDiagnostics) + actual.headers.get("server-timing"), new RegExp(PRIVATE));
      assert.ok(body.readDiagnostics.phases.some((row: { phase: string; count: number }) => row.phase === "source_project" && row.count > 0));
    }
  } finally { quiet.mock.restore(); }
});

test("duplicate invalid and mutation flags never enable diagnostics or alter the original GET data", async () => {
  for (const suffix of ["?readDiagnostics=0", "?readDiagnostics=invalid", "?readDiagnostics=1&readDiagnostics=1", "?readDiagnostics=1&readDiagnostics=0"]) {
    const result = await taskReadGet("list", async () => ({} as TaskContext), async () => ok([1]), request(suffix), options);
    assert.deepEqual(await result.json(), [1]); assert.equal(result.headers.get("server-timing"), null);
  }
  for (const method of ["POST", "PATCH"]) {
    const result = await taskReadGet("detail", async () => ({} as TaskContext), async () => ok({ original: true }), request("?readDiagnostics=1", method), options);
    assert.deepEqual(await result.json(), { original: true }); assert.equal(result.headers.get("server-timing"), null);
  }
});

test("missing identity refusals outages and throws keep original bodies and opt-in failures suppress every phase", async () => {
  const f = await fixture();
  const logs: TaskReadObservation[] = [];
  for (const sample of [
    { resolve: async () => null, read: async () => ok(null), expected: errorResponse(403, "COPILOT_TASK_ACCESS_DENIED", "task access refused") },
    { resolve: async () => f.ctx, read: async () => fail(violation("source_changed", PRIVATE)), expected: taskResponse(fail(violation("source_changed", PRIVATE))) },
    { resolve: async () => f.ctx, read: async () => fail(violation("task_service_unavailable", PRIVATE)), expected: taskResponse(fail(violation("task_service_unavailable", PRIVATE))) },
    { resolve: async () => { throw Object.assign(Error(PRIVATE), { code: "P2028", meta: { query: PRIVATE } }); }, read: async () => ok(null), expected: errorResponse(503, "COPILOT_TASK_UNAVAILABLE", "task service unavailable") },
  ]) {
    const expectedStatus = sample.expected.status, expectedData = await sample.expected.json();
    const defaultResult = await taskReadGet("detail", sample.resolve, sample.read, request(), { log: value => logs.push(value) });
    assert.equal(defaultResult.status, expectedStatus); assert.deepEqual(await defaultResult.json(), expectedData); assert.equal(defaultResult.headers.get("server-timing"), null);
    const diagnosed = await taskReadGet("detail", sample.resolve, sample.read, request("?readDiagnostics=1"), { log: value => logs.push(value) });
    const body = await diagnosed.json(); assert.equal(diagnosed.status, expectedStatus); assert.deepEqual(body.data, expectedData);
    assert.equal(diagnosed.headers.get("cache-control"), "private, no-store"); assert.equal(body.readDiagnostics.phases, undefined); assert.equal(body.readDiagnostics.failure, undefined);
    assert.match(diagnosed.headers.get("server-timing")!, /^read_wall;dur=\d+$/);
    assert.doesNotMatch(JSON.stringify(body) + JSON.stringify(logs), new RegExp(PRIVATE));
  }
});

test("final authorization revocation never reveals phase structure or private already-loaded history", async () => {
  const f = await fixture(); let refreshes = 0;
  f.ctx.refresh = async () => ++refreshes === 1 ? f.ctx : { ...f.ctx, holder: { permissions: new Set() } };
  const response = await taskDetailGet(request(`/${f.task.id}?readDiagnostics=1`), Promise.resolve({ taskId: f.task.id }), async () => f.ctx, options);
  assert.equal(response.status, 403); const body = await response.json();
  assert.equal(body.readDiagnostics.phases, undefined); assert.doesNotMatch(JSON.stringify(body), new RegExp(PRIVATE)); assert.equal(refreshes, 2);
});

test("a successful list may omit an unavailable task while diagnostics retain only fixed aggregate buckets", async () => {
  const f = await fixture(), absent = randomUUID(), privateTask = await f.ctx.store.create(f.scope, "OMITTED_PRIVATE_TITLE", TASK_RULE_VERSION,
    [{ kind: "account", id: absent, version: "missing", role: "context" }], randomUUID());
  const result = await taskListGet(request("?readDiagnostics=1"), async () => f.ctx, options);
  const body = await result.json(); assert.equal(result.status, 200);
  assert.deepEqual(body.data.map((task: { id: string }) => task.id), [f.task.id]);
  assert.ok(body.readDiagnostics.phases.some((row: { phase: string }) => row.phase === "source_account"));
  assert.doesNotMatch(JSON.stringify(body.readDiagnostics), new RegExp(`${privateTask.id}|${absent}|OMITTED_PRIVATE_TITLE`));
  assert.doesNotMatch(JSON.stringify(body.data), /OMITTED_PRIVATE_TITLE/);
});

test("loopback HTTP transport uses the actual detail list and inheritance handlers without extra reads", async () => {
  const quiet = mock.method(console, "info", () => {}), f = await fixture();
  let resolutions = 0;
  const resolve = async () => { resolutions++; return f.ctx; };
  const server = createServer((incoming, outgoing) => { void (async () => {
    const req = new Request(`http://127.0.0.1${incoming.url}`, { method: incoming.method });
    const path = new URL(req.url).pathname;
    const result: Response = path.endsWith("/inheritance") ? await inheritanceGet(f.task.id, resolve, req)
      : path === "/api/copilot/tasks" ? await taskListGet(req, resolve, options)
        : await taskDetailGet(req, Promise.resolve({ taskId: f.task.id }), resolve, options);
    outgoing.writeHead(result.status, Object.fromEntries(result.headers)); outgoing.end(await result.text());
  })().catch(() => { outgoing.writeHead(500); outgoing.end(); }); });
  server.listen(0, "127.0.0.1"); await once(server, "listening");
  try {
    const address = server.address(); assert.ok(address && typeof address !== "string");
    for (const path of ["", `/${f.task.id}`, `/${f.task.id}/inheritance`]) {
      const result: Response = await fetch(`http://127.0.0.1:${address.port}/api/copilot/tasks${path}?readDiagnostics=1`);
      assert.equal(result.status, 200); assert.equal(result.headers.get("cache-control"), "private, no-store"); assert.equal((await result.json()).readDiagnostics.outcome, "success");
    }
    assert.equal(resolutions, 3);
  } finally { server.closeAllConnections(); await new Promise<void>(resolve => server.close(() => resolve())); quiet.mock.restore(); }
});

test("ordinary inheritance POST remains an ordinary mutation when the diagnostic flag is present", async () => {
  const quiet = mock.method(console, "info", () => {});
  try {
    const f = await fixture(), preview = await previewTaskInheritance(f.ctx, f.task.id); assert.ok(preview.ok);
    const input = { requestId: randomUUID(), parentRevision: preview.value.parentRevision, goal: "Next", draftIds: [], targetRefs: [] };
    const req = new Request(`http://localhost:4060/api/copilot/tasks/${f.task.id}/inheritance?readDiagnostics=1`, { method: "POST", headers: { origin: "http://localhost:4060", "content-type": "application/json" }, body: JSON.stringify(input) });
    const result = await inheritancePost(req, f.task.id, async () => f.ctx); assert.equal(result.status, 200);
    const data = await result.json(); assert.equal(data.readDiagnostics, undefined); assert.ok(data.id); assert.equal(result.headers.get("server-timing"), null);
  } finally { quiet.mock.restore(); }
});
