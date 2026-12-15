import { test } from "node:test";
import assert from "node:assert/strict";
import { AtlasClient, backoffMs, parseSse, type AtlasConfig, type AtlasContext } from "./client";
import { AtlasError } from "./errors";
import { endpointFor, endpointMap, COPILOT_TASKS } from "./endpoints";
import type { StreamFrame } from "./types";
import { ExecutionDeadlineError } from "../deadline";

const CFG: AtlasConfig = { baseUrl: "http://atlas.test", timeoutMs: 5_000, maxRetries: 2, enabled: true };

const CTX: AtlasContext = {
  workspaceId: "11111111-1111-1111-1111-111111111111",
  tenantId: "22222222-2222-2222-2222-222222222222", taskId: "task_1",
};
const TRACKED_CTX: AtlasContext = { ...CTX, requestId: "a".repeat(64), subjectToken: "fixture-subject", observeTransport: async () => {} };

interface Call {
  url: string;
  init: RequestInit;
  body: Record<string, unknown>;
}

function harness(responses: Array<(url: string, init: RequestInit) => Response | Promise<Response>>) {
  const calls: Call[] = [];
  const slept: number[] = [];
  let i = 0;
  const client = new AtlasClient(CFG, {
    fetchImpl: async (url, init) => {
      calls.push({
        url,
        init,
        body: init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {},
      });
      const make = responses[Math.min(i, responses.length - 1)];
      i += 1;
      return make(url, init);
    },
    mintToken: async (req) => ({
      accessToken: `tok-${req.mode}-${req.audience}`,
      expiresAt: 0,
      audience: req.audience,
      mode: req.mode,
    }),
    sleep: async (ms) => {
      slept.push(ms);
    },
  });
  return { client, calls, slept };
}

const jsonRes = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const noDispatch = (url: string) => {
  const query = new URL(url).searchParams;
  return jsonRes(200, {
    taskId: query.get("taskId"), requestId: query.get("requestId"), transportAttemptId: query.get("transportAttemptId"),
    state: "failed", sequence: 1, finishedAt: "2026-12-13T20:00:00Z", events: [{ phase: "received", sequence: 1 }],
  });
};

const ok = (over: Record<string, unknown> = {}) =>
  jsonRes(200, {
    id: "call_1",
    modelCode: "glm-4",
    message: { role: "assistant", content: "hi" },
    usage: { promptTokens: 1, completionTokens: 2, totalTokens: 3 },
    latencyMs: 12,
    ...over,
  });

// --- Routing ----------------------------------------------------------------

test("chat routes by endpointCode and never sends a modelCode", () => {
  // Pinning a model forfeits the endpoint's fallback chain and blocks an
  // operator from re-pointing the capability.
  const { client, calls } = harness([() => ok()]);
  return client.chat("dialogue", { messages: [{ role: "user", content: "hi" }] }, CTX).then(() => {
    assert.equal(calls[0].url, "http://atlas.test/v1/chat");
    assert.equal(calls[0].body.endpointCode, "chat/default");
    assert.equal(calls[0].body.modelCode, undefined);
  });
});

test("each copilot task maps to its own endpoint, overridable by env", () => {
  assert.equal(endpointFor("chat", {}), "chat/default");
  assert.equal(endpointFor("propose", {}), "chat/reasoning");
  assert.equal(endpointFor("score", {}), "chat/fast");
  assert.equal(endpointFor("propose", { ATLAS_ENDPOINT_PROPOSE: "chat/opus" }), "chat/opus");
  // A blank override must not produce an empty endpoint code.
  assert.equal(endpointFor("chat", { ATLAS_ENDPOINT_CHAT: "  " }), "chat/default");

  const map = endpointMap({});
  for (const t of COPILOT_TASKS) assert.ok(map[t], `${t} has no endpoint`);
});

test("an explicit endpointCode on the request wins over the task default", () => {
  const { client, calls } = harness([() => ok()]);
  return client
    .chat("dialogue", { messages: [], endpointCode: "chat/special" }, CTX)
    .then(() => assert.equal(calls[0].body.endpointCode, "chat/special"));
});

test("the call is tagged as an agent application for metering", () => {
  const { client, calls } = harness([() => ok()]);
  return client
    .chat("dialogue", { messages: [] }, { ...CTX, applicationId: "sess_1", requestId: "req_9" })
    .then(() => {
      assert.equal(calls[0].body.applicationType, "agent");
      assert.equal(calls[0].body.applicationId, "sess_1");
      assert.equal(calls[0].body.requestId, "req_9");
      assert.equal(calls[0].body.tenantId, CTX.tenantId);
    });
});

// --- Token mode -------------------------------------------------------------

test("a member behind the call gets an OBO ticket; background work gets service", async () => {
  const a = harness([() => ok()]);
  await a.client.chat("dialogue", { messages: [] }, { ...CTX, subjectToken: "member-access-token" });
  assert.match(String((a.calls[0].init.headers as Record<string, string>).authorization), /tok-obo-atlas/);

  const b = harness([() => ok()]);
  await b.client.chat("triage", { messages: [] }, CTX);
  assert.match(String((b.calls[0].init.headers as Record<string, string>).authorization), /tok-service-atlas/);
});

test("an unconfigured base URL fails loudly instead of silently doing nothing", async () => {
  const client = new AtlasClient({ ...CFG, baseUrl: "", enabled: false });
  await assert.rejects(
    () => client.chat("dialogue", { messages: [] }, CTX),
    (e: unknown) => e instanceof AtlasError && e.code === "ATLAS_NOT_CONFIGURED",
  );
});

// --- Retry ------------------------------------------------------------------

test("a rate limit is retried after the delay the body names", async () => {
  const { client, slept, calls } = harness([
    () => jsonRes(429, { code: "RATE_LIMITED", message: "slow", retryAfterMs: 900 }),
    noDispatch,
    () => ok(),
  ]);
  const res = await client.chat("dialogue", { messages: [] }, TRACKED_CTX);
  assert.equal(res.id, "call_1");
  assert.deepEqual(slept, [900]);
  assert.equal(calls.filter(c => c.init.method === "POST").length, 2);
  assert.equal(calls.filter(c => c.init.method === "GET").length, 1);
});

test("an unobserved provider outage is not permission to repeat generation", async () => {
  const { client, slept, calls } = harness([
    () => jsonRes(503, { code: "PROVIDER_UNAVAILABLE", message: "down" }),
    () => jsonRes(503, { code: "PROVIDER_UNAVAILABLE", message: "down" }),
    () => ok(),
  ]);
  await assert.rejects(client.chat("dialogue", { messages: [] }, CTX), error => error instanceof AtlasError && error.code === "PROVIDER_UNAVAILABLE");
  assert.deepEqual(slept, []);
  assert.equal(calls.length, 1);
});

for (const [name, change] of [
  ["provider dispatched", { sequence: 2, events: [{ phase: "received", sequence: 1 }, { phase: "provider_dispatch", sequence: 2 }] }],
  ["running", { state: "running" }], ["already succeeded", { state: "succeeded" }],
  ["unknown", { state: "unknown" }], ["different task", { taskId: "other" }],
  ["different request", { requestId: "other" }], ["different transport", { transportAttemptId: "other" }],
  ["truncated history", { sequence: 129 }],
] as const) test(`a ${name} lifecycle never causes another model POST`, async () => {
  const h = harness([async url => url.includes("/v1/calls/lifecycle?")
    ? jsonRes(200, { ...await noDispatch(url).json(), ...change })
    : jsonRes(503, { code: "PROVIDER_UNAVAILABLE", retryable: true, message: "original failure" })]);
  await assert.rejects(h.client.chat("dialogue", { messages: [{ role: "user", content: "private prompt" }] }, TRACKED_CTX),
    error => error instanceof AtlasError && error.code === "PROVIDER_UNAVAILABLE" && error.message === "original failure");
  assert.equal(h.calls.filter(c => c.init.method === "POST").length, 1);
  assert.equal(h.calls.filter(c => c.init.method === "GET").length, 1);
  assert.deepEqual(h.slept, []);
  const read = h.calls.find(c => c.init.method === "GET")!;
  assert.equal(read.init.body, undefined);
  assert.ok(!read.url.includes("private") && !read.url.includes("fixture-subject"));
});

for (const status of [403, 404, 503]) test(`an unavailable lifecycle (${status}) preserves the original error without another POST`, async () => {
  const h = harness([url => url.includes("/v1/calls/lifecycle?")
    ? jsonRes(status, { code: "CALL_LIFECYCLE_UNAVAILABLE" })
    : jsonRes(503, { code: "PROVIDER_UNAVAILABLE", retryable: true })]);
  await assert.rejects(h.client.chat("dialogue", { messages: [] }, TRACKED_CTX), error => error instanceof AtlasError && error.code === "PROVIDER_UNAVAILABLE");
  assert.equal(h.calls.filter(c => c.init.method === "POST").length, 1);
  assert.equal(h.calls.filter(c => c.init.method === "GET").length, 1);
});

test("a service call without readable OBO observation never auto-repeats a model operation", async () => {
  const h = harness([() => jsonRes(503, { code: "PROVIDER_UNAVAILABLE", retryable: true })]);
  const { subjectToken: _subject, ...serviceContext } = TRACKED_CTX;
  await assert.rejects(h.client.chat("dialogue", { messages: [] }, serviceContext), AtlasError);
  assert.equal(h.calls.length, 1);
  assert.deepEqual(h.slept, []);
});

test("a grant denial is surfaced immediately without a single retry", async () => {
  const { client, calls, slept } = harness([() => jsonRes(403, { code: "GRANT_DENIED", message: "no grant" })]);
  await assert.rejects(
    () => client.chat("dialogue", { messages: [] }, CTX),
    (e: unknown) => e instanceof AtlasError && e.code === "GRANT_DENIED",
  );
  assert.equal(calls.length, 1);
  assert.deepEqual(slept, []);
});

test("retries stop at the configured ceiling and rethrow the last error", async () => {
  const { client, calls } = harness([url => url.includes("/v1/calls/lifecycle?") ? noDispatch(url) : jsonRes(503, { code: "PROVIDER_UNAVAILABLE", message: "down" })]);
  await assert.rejects(
    () => client.chat("dialogue", { messages: [] }, TRACKED_CTX),
    (e: unknown) => e instanceof AtlasError && e.code === "PROVIDER_UNAVAILABLE",
  );
  assert.equal(calls.filter(c => c.init.method === "POST").length, CFG.maxRetries + 1);
});

test("backoff is bounded", () => {
  assert.equal(backoffMs(0), 250);
  assert.equal(backoffMs(1), 500);
  assert.ok(backoffMs(20) <= 8_000);
});

// --- Streaming --------------------------------------------------------------

function sse(chunks: string[]): ReadableStream<Uint8Array> {
  const enc = new TextEncoder();
  return new ReadableStream({
    start(c) {
      for (const s of chunks) c.enqueue(enc.encode(s));
      c.close();
    },
  });
}

async function collect(stream: ReadableStream<Uint8Array>): Promise<StreamFrame[]> {
  const out: StreamFrame[] = [];
  for await (const f of parseSse(stream)) out.push(f);
  return out;
}

test("frames parse with and without a space after data:", async () => {
  const frames = await collect(
    sse(['data:{"type":"text","delta":"a"}\n', 'data: {"type":"text","delta":"b"}\n']),
  );
  assert.deepEqual(frames, [
    { type: "text", delta: "a" },
    { type: "text", delta: "b" },
  ]);
});

test("frames split across chunk boundaries are reassembled", async () => {
  const frames = await collect(sse(['data:{"type":"te', 'xt","delta":"hel', 'lo"}\n']));
  assert.deepEqual(frames, [{ type: "text", delta: "hello" }]);
});

test("the [DONE] sentinel ends the stream", async () => {
  const frames = await collect(
    sse(['data:{"type":"text","delta":"a"}\n', "data: [DONE]\n", 'data:{"type":"text","delta":"never"}\n']),
  );
  assert.equal(frames.length, 1);
});

test("keepalives, comments and unparseable frames are skipped, not fatal", async () => {
  const frames = await collect(
    sse([": keepalive\n", "\n", "event: ping\n", "data:{not json}\n", 'data:{"type":"text","delta":"a"}\n']),
  );
  assert.deepEqual(frames, [{ type: "text", delta: "a" }]);
});

test("a final frame with no trailing newline is still emitted", async () => {
  const frames = await collect(sse(['data:{"type":"done","finishReason":"stop"}']));
  assert.deepEqual(frames, [{ type: "done", finishReason: "stop" }]);
});

test("chatStream yields text then done", async () => {
  const { client } = harness([
    () =>
      new Response(
        sse([
          'data:{"type":"text","delta":"he"}\n',
          'data:{"type":"text","delta":"llo"}\n',
          'data:{"type":"done","usage":{"promptTokens":1,"completionTokens":2,"totalTokens":3},"finishReason":"stop"}\n',
          "data: [DONE]\n",
        ]),
        { status: 200, headers: { "content-type": "text/event-stream" } },
      ),
  ]);
  const frames: StreamFrame[] = [];
  for await (const f of client.chatStream("dialogue", { messages: [] }, CTX)) frames.push(f);
  assert.equal(frames.length, 3);
  assert.equal(frames[2].type, "done");
});

test("a mid-stream error frame throws even though the response was 200", async () => {
  // The trap this exists for: HTTP status is already 200 and cannot change, so
  // a status-only consumer treats a truncated answer as a complete one.
  const { client } = harness([
    () =>
      new Response(
        sse([
          'data:{"type":"text","delta":"partial"}\n',
          'data:{"type":"error","code":"PROVIDER_UNAVAILABLE","message":"upstream dropped"}\n',
        ]),
        { status: 200, headers: { "content-type": "text/event-stream" } },
      ),
  ]);

  const seen: StreamFrame[] = [];
  await assert.rejects(
    async () => {
      for await (const f of client.chatStream("dialogue", { messages: [] }, CTX)) seen.push(f);
    },
    (e: unknown) =>
      e instanceof AtlasError && e.fromStream && e.code === "PROVIDER_UNAVAILABLE" && e.status === 200,
  );
  assert.deepEqual(seen, [{ type: "text", delta: "partial" }], "frames before the failure still reached the caller");
});

test("a stream request that fails before any frame throws the HTTP error", async () => {
  const { client } = harness([() => jsonRes(403, { code: "GRANT_DENIED", message: "no grant" })]);
  await assert.rejects(
    async () => {
      for await (const _ of client.chatStream("dialogue", { messages: [] }, CTX)) void _;
    },
    (e: unknown) => e instanceof AtlasError && e.code === "GRANT_DENIED" && !e.fromStream,
  );
});

test("the stream request sets stream:true and the non-stream one does not", async () => {
  const a = harness([() => new Response(sse(["data: [DONE]\n"]), { status: 200 })]);
  for await (const _ of a.client.chatStream("dialogue", { messages: [] }, CTX)) void _;
  assert.equal(a.calls[0].body.stream, true);

  const b = harness([() => ok()]);
  await b.client.chat("dialogue", { messages: [] }, CTX);
  assert.equal(b.calls[0].body.stream, false);
});

// --- Call profiles (Atlas v0.7.8) ---------------------------------------------

test("every call carries its profile's thinking, maxTokens and timeoutMs", async () => {
  // Absent `thinking` means the upstream default, which reasons: slow and
  // dear, and past a synchronous deadline a generic failure (2026-09-30).
  const h = harness([() => ok()]);
  await h.client.chat("dialogue", { messages: [] }, CTX);
  await h.client.chat("judgement", { messages: [] }, CTX);
  const [dialogue, judgement] = h.calls.map((c) => c.body);
  assert.deepEqual(
    [dialogue!.endpointCode, dialogue!.thinking, dialogue!.maxTokens, dialogue!.timeoutMs],
    ["chat/default", "off", 1500, 45_000],
  );
  assert.deepEqual(
    [judgement!.endpointCode, judgement!.thinking, judgement!.maxTokens, judgement!.timeoutMs],
    ["chat/reasoning", "on", 6000, 150_000],
  );
});

test("a caller's own maxTokens wins over the profile's", async () => {
  const h = harness([() => ok()]);
  await h.client.chat("dialogue", { messages: [], maxTokens: 8 }, CTX);
  assert.equal(h.calls[0]!.body.maxTokens, 8);
  assert.equal(h.calls[0]!.body.thinking, "off", "the probe still asks for no reasoning");
});

test("a route that cannot honour the mode is asked once more on its own default", async () => {
  const h = harness([
    () => jsonRes(422, { code: "THINKING_MODE_UNSUPPORTED", message: "no off", retryable: false }),
    () => ok(),
  ]);
  const res = await h.client.chat("dialogue", { messages: [] }, CTX);
  assert.equal(res.modelCode, "glm-4");
  assert.equal(h.calls.length, 2);
  assert.equal(h.calls[0]!.body.thinking, "off");
  assert.equal("thinking" in h.calls[1]!.body, false, "the retry sends no mode at all");
});

test("a call that outlives its deadline fails with a code, not a bare AbortError", async () => {
  // A synchronous answer's headers only arrive when generation ends; this is
  // the deadline a long answer runs into, and it used to escape uncoded.
  const client = new AtlasClient(CFG, {
    fetchImpl: (_url, init) =>
      new Promise((_resolve, reject) => {
        init.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
      }),
    mintToken: async (req) => ({ accessToken: "t", expiresAt: 0, audience: req.audience, mode: req.mode }),
    sleep: async () => {},
    deadlineMarginMs: 0,
  });
  process.env.ATLAS_PROFILE_TRIAGE_TIMEOUT_MS = "1000";
  try {
    await assert.rejects(
      () => client.chat("triage", { messages: [] }, CTX),
      (e: unknown) => e instanceof AtlasError && e.code === "LOCAL_DEADLINE" && e.retry.kind === "no",
    );
  } finally {
    delete process.env.ATLAS_PROFILE_TRIAGE_TIMEOUT_MS;
  }
});

test("an expired absolute deadline refuses before token mint, route discovery or model transport", async () => {
  let minted = 0, fetched = 0;
  const client = new AtlasClient({ ...CFG, routeCatalog: true }, {
    mintToken: async req => { minted++; return { accessToken: "t", expiresAt: 0, audience: req.audience, mode: req.mode }; },
    fetchImpl: async () => { fetched++; return ok(); },
  });
  await assert.rejects(client.chat("dialogue", { messages: [] }, { ...CTX, deadlineAt: Date.now() - 1 }), ExecutionDeadlineError);
  assert.equal(minted, 0); assert.equal(fetched, 0);
});

test("Retry-After outside the absolute task budget never sleeps or starts a second model attempt", async () => {
  const h = harness([() => jsonRes(429, { code: "RATE_LIMITED", retryable: true, retryAfterMs: 10000 }), () => ok()]);
  await assert.rejects(h.client.chat("dialogue", { messages: [] }, { ...CTX, deadlineAt: Date.now() + 2000 }), ExecutionDeadlineError);
  assert.equal(h.calls.length, 1);
  assert.deepEqual(h.slept, []);
  assert.ok(Number(h.calls[0]!.body.timeoutMs) <= 2000);
  assert.ok(!("deadlineAt" in h.calls[0]!.body)); assert.ok(!("signal" in h.calls[0]!.body));
});

test("each retry recalculates the remaining budget after waiting", async () => {
  let calls = 0;
  const client = new AtlasClient(CFG, {
    mintToken: async req => ({ accessToken: "t", expiresAt: 0, audience: req.audience, mode: req.mode }),
    fetchImpl: async url => { if(url.includes("/v1/calls/lifecycle?")) return noDispatch(url); calls++; return jsonRes(429, { code: "RATE_LIMITED", retryable: true, retryAfterMs: 200 }); },
  });
  await assert.rejects(client.chat("dialogue", { messages: [] }, { ...TRACKED_CTX, deadlineAt: Date.now() + 1150 }), ExecutionDeadlineError);
  assert.equal(calls, 1, "the second attempt cannot fit Atlas's minimum timeout after the wait");
});

test("a slow mint cannot start a model request whose minimum timeout no longer fits", async () => {
  let calls = 0;
  const client = new AtlasClient(CFG, {
    mintToken: async req => {
      await new Promise(resolve => setTimeout(resolve, 200));
      return { accessToken: "t", expiresAt: 0, audience: req.audience, mode: req.mode };
    },
    fetchImpl: async () => { calls++; return ok(); },
  });
  await assert.rejects(client.chat("dialogue", { messages: [] }, { ...CTX, deadlineAt: Date.now() + 1150 }), ExecutionDeadlineError);
  assert.equal(calls, 0);
});

test("external cancellation ends the real retry wait and prevents a later model attempt", async () => {
  const controller = new AbortController(), reason = new Error("cancelled task");
  let calls = 0;
  const client = new AtlasClient(CFG, {
    mintToken: async req => ({ accessToken: "t", expiresAt: 0, audience: req.audience, mode: req.mode }),
    fetchImpl: async url => { if(url.includes("/v1/calls/lifecycle?")) return noDispatch(url); calls++; return jsonRes(429, { code: "RATE_LIMITED", retryable: true, retryAfterMs: 10000 }); },
  });
  const pending = client.chat("dialogue", { messages: [] }, { ...TRACKED_CTX, signal: controller.signal });
  const timer = setTimeout(() => controller.abort(reason), 20);
  try { await assert.rejects(pending, error => error === reason); }
  finally { clearTimeout(timer); }
  assert.equal(calls, 1);
});

test("the absolute deadline aborts a pending token mint before any Atlas request", async () => {
  let signal: AbortSignal | undefined, fetched = 0;
  const client = new AtlasClient(CFG, {
    mintToken: (_req, opts) => new Promise((_resolve, reject) => {
      signal = opts?.signal;
      signal!.addEventListener("abort", () => reject(signal!.reason), { once: true });
    }),
    fetchImpl: async () => { fetched++; return ok(); },
  });
  await assert.rejects(client.models({ ...CTX, deadlineAt: Date.now() + 30 }), ExecutionDeadlineError);
  assert.equal(signal?.aborted, true); assert.equal(fetched, 0);
});

test("the absolute deadline cancels an Atlas body read after headers arrive", async () => {
  let signal: AbortSignal | undefined, bodyAborted = false;
  const client = new AtlasClient(CFG, {
    mintToken: async req => ({ accessToken: "t", expiresAt: 0, audience: req.audience, mode: req.mode }),
    fetchImpl: async (_url, init) => {
      signal = init.signal as AbortSignal;
      return new Response(new ReadableStream({ start(controller) {
        controller.enqueue(new TextEncoder().encode('{"unfinished":'));
        signal!.addEventListener("abort", () => { bodyAborted = true; controller.error(signal!.reason); }, { once: true });
      } }));
    },
  });
  await assert.rejects(client.models({ ...CTX, deadlineAt: Date.now() + 30 }), ExecutionDeadlineError);
  assert.equal(signal?.aborted, true); assert.equal(bodyAborted, true);
});

for (const phase of ["mint", "headers", "body"] as const) test(`an absolute Atlas timer retains its deadline reason before the wall clock reaches the boundary (${phase})`, async t => {
  const now = 1000;
  t.mock.method(Date, "now", () => now);
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let signal: AbortSignal | undefined, entered!: () => void, fetched = 0;
  const ready = new Promise<void>(resolve => { entered = resolve; });
  const client = new AtlasClient(CFG, {
    mintToken: (req, opts) => {
      signal = opts?.signal;
      if (phase === "mint") return new Promise((_resolve, reject) => {
        signal!.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), { once: true });
        entered();
      });
      return Promise.resolve({ accessToken: "t", expiresAt: 0, audience: req.audience, mode: req.mode });
    },
    fetchImpl: async (_url, init) => {
      fetched++; signal = init.signal as AbortSignal;
      if (phase === "headers") return new Promise((_resolve, reject) => {
        signal!.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), { once: true });
        entered();
      });
      return new Response(new ReadableStream({ start(controller) {
        signal!.addEventListener("abort", () => controller.error(new DOMException("Aborted", "AbortError")), { once: true });
        entered();
      } }));
    },
  });
  const pending = client.models({ ...CTX, deadlineAt: now + 30 });
  const rejected = assert.rejects(pending, error => error instanceof ExecutionDeadlineError && error === signal?.reason, phase);
  await ready;
  t.mock.timers.tick(30);
  await rejected;
  assert.equal(Date.now(), now); assert.equal(signal?.aborted, true); assert.equal(fetched, phase === "mint" ? 0 : 1);
});

test("tracked transport retries retain logical metering identity but create distinct safe attempt IDs", async()=>{
  const h=harness([()=>jsonRes(503,{code:"PROVIDER_UNAVAILABLE"}),noDispatch,()=>jsonRes(200,{message:{role:"assistant",content:"ok"},usage:{promptTokens:1,completionTokens:1,totalTokens:2}})]);
  const events:import("./transport-observation").AtlasTransportEvent[]=[];
  const ctx={...TRACKED_CTX,observeTransport:async(event:import("./transport-observation").AtlasTransportEvent)=>{events.push(event);}};
  await h.client.chat("dialogue",{messages:[{role:"user",content:"private"}]},ctx);
  const posts=h.calls.filter(c=>c.init.method==="POST");assert.equal(posts.length,2);const ids=posts.map(c=>new Headers(c.init.headers).get("x-vxture-transport-attempt"));assert.ok(ids.every(id=>id&&/^[a-f0-9-]{36}$/.test(id)));assert.notEqual(ids[0],ids[1]);
  assert.ok(posts.every(c=>c.body.requestId===ctx.requestId));assert.equal(events.filter(e=>e.phase==="transport_started").length,2);assert.equal(events.filter(e=>e.phase==="transport_finished").length,2);assert.ok(!JSON.stringify(events).includes("private"));
});
test("the shared dispatch fence runs after token mint and before every metered retry",async()=>{
 let blocked=false,fetches=0,checks=0;
 const client=new AtlasClient(CFG,{mintToken:async()=>({accessToken:"fixture",expiresAt:0,audience:"atlas",mode:"obo"}),fetchImpl:async()=>{fetches++;blocked=true;return Response.json({code:"PROVIDER_UNAVAILABLE",retryable:true},{status:503});},sleep:async()=>{}});
 await assert.rejects(client.chat("dialogue",{messages:[{role:"user",content:"read"}]},{...TRACKED_CTX,beforeDispatch:async()=>{checks++;if(blocked)throw Error("shared_stop");}}),/shared_stop/);
 assert.equal(fetches,1);assert.equal(checks,2);
});
