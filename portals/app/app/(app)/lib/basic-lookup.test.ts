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
