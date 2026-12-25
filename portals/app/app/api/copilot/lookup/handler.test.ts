import assert from "node:assert/strict";
import { test } from "node:test";
import type { AppSession } from "../../../(app)/lib/session";
import { basicLookupHttp } from "./handler";
const session = {} as AppSession;
const request = (body = '{"kind":"account","term":"Acme"}', headers: Record<string, string> = {}, signal?: AbortSignal) => new Request("http://localhost:4060/api/copilot/lookup", { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body, signal });
test("a private current read returns without task, model or write dependencies", async () => {
  let reads = 0, sessions = 0;
  const response = await basicLookupHttp(request(), { session: async () => { sessions++; return session; }, read: async (s, input) => {
    reads++; assert.equal(s, session); assert.deepEqual(input, { kind: "account", term: "Acme" }); return { ok: true, result: { state: "missing", kind: "account" } };
  } });
  assert.equal(response.status, 200); assert.equal(response.headers.get("Cache-Control"), "private, no-store"); assert.equal(reads, 1); assert.equal(sessions, 1);
});
test("foreign origins, malformed and oversized requests fail before any business read", async () => {
  for (const [req, status] of [[request(undefined, { origin: "https://foreign.example" }), 403], [request("not-json"), 400], [request(undefined, { "content-length": "40000" }), 413]] as const) {
    const response = await basicLookupHttp(req, { session: async () => assert.fail("preflight first"), read: async () => assert.fail("no read") }); assert.equal(response.status, status);
  }
});
test("missing login, cancelled requests and normalized failures reveal no internal diagnostics", async () => {
  assert.equal((await basicLookupHttp(request(), { session: async () => null, read: async () => assert.fail("no read") })).status, 401);
  const controller = new AbortController(); controller.abort();
  assert.equal((await basicLookupHttp(request(undefined, undefined, controller.signal), { session: async () => session, read: async () => assert.fail("no read") })).status, 408);
  const failed = await basicLookupHttp(request(), { session: async () => { throw Error("private secret"); }, read: async () => assert.fail("no read") });
  assert.equal(failed.status, 503); assert.doesNotMatch(await failed.text(), /private secret/);
  for (const [error, status] of [["denied", 403], ["invalid_input", 400], ["unavailable", 503]] as const) {
    assert.equal((await basicLookupHttp(request(), { session: async () => session, read: async () => ({ ok: false, error }) })).status, status);
  }
});
