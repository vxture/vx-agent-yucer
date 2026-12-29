import assert from "node:assert/strict";
import { test } from "node:test";
import { stageBasicLookup, readBasicLookupSeed, requestBasicLookup } from "./basic-lookup";
test("handoff contains only an opaque pointer, scoped to current workspace and actor", () => {
  const href = stageBasicLookup("ws:alice", "private name"), params = new URL(href, "http://app.test").searchParams;
  assert.equal(params.get("view"), "lookup"); assert.ok(!href.includes("private"));
  assert.equal(readBasicLookupSeed("ws:bob", params.get("start")), null);
  assert.equal(readBasicLookupSeed("other:alice", params.get("start")), null);
  assert.equal(readBasicLookupSeed("ws:alice", params.get("start"))?.text, "private name");
});
test("read transport is private, bounded, abortable and never retries automatically", async t => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async (path: string, init: RequestInit) => { calls++; assert.equal(path, "/api/copilot/lookup"); assert.equal(init.cache, "no-store"); assert.equal(init.method, "POST"); return Response.json({}, { status: 503 }); });
  assert.deepEqual(await requestBasicLookup({ kind: "account", term: "Acme" }), { ok: false, error: "unavailable" }); assert.equal(calls, 1);
  t.mock.method(globalThis, "fetch", async (_path: string, init: RequestInit) => { assert.ok(init.signal?.aborted); throw init.signal.reason; });
  const controller = new AbortController(); controller.abort(); await assert.rejects(requestBasicLookup({ kind: "account", term: "Acme" }, controller.signal), { name: "AbortError" });
});

test("expired login and denied access remain separate transport outcomes, without retry or diagnostic leaks", async t => {
  let calls = 0;
  for (const [status, error] of [[401, "login_required"], [403, "denied"], [400, "unavailable"], [503, "unavailable"]] as const) {
    t.mock.method(globalThis, "fetch", async () => { calls++; return Response.json({ secret: "never forward" }, { status }); });
    assert.deepEqual(await requestBasicLookup({ kind: "account", term: "Acme" }), { ok: false, error });
  }
  assert.equal(calls, 4);
});
test("a missing, mismatched or unknown successful envelope is a readable failure, never a blank success", async t => {
  for (const body of [null, [], {}, { ok: false, error: "private diagnostics" }, { ok: true }, { ok: true, result: {} }, { ok: true, result: { kind: "account", state: "future" } }, { ok: true, result: { kind: "opportunity", state: "missing" } }]) {
    t.mock.method(globalThis, "fetch", async () => Response.json(body));
    assert.deepEqual(await requestBasicLookup({ kind: "account", term: "Acme" }), { ok: false, error: "unavailable" });
  }
  t.mock.method(globalThis, "fetch", async () => Response.json({ ok: true, result: { kind: "account", state: "missing" } }));
  assert.deepEqual(await requestBasicLookup({ kind: "account", term: "Acme" }), { ok: true, result: { kind: "account", state: "missing" } });
});
test("an ignored transport abort cannot deliver its late parsed result", async t => {
  const controller = new AbortController();
  let resolve!: (value: Response) => void;
  t.mock.method(globalThis, "fetch", () => new Promise<Response>(r => { resolve = r; }));
  const pending = requestBasicLookup({ kind: "account", term: "Acme" }, controller.signal);
  controller.abort(); resolve(Response.json({ ok: true, result: { kind: "account", state: "missing" } }));
  await assert.rejects(pending, { name: "AbortError" });
});
