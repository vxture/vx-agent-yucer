import { test } from "node:test";
import assert from "node:assert/strict";
import { directCreationHttp } from "./handler";
import type { AppSession } from "../../../(app)/lib/session";
import type { DirectCreation } from "../../../domains/copilot/lib/direct-creation";

const request = (origin = "https://yucer.example") => new Request("https://yucer.example/api/copilot/create", { method: "POST", headers: { origin, "Content-Type": "application/json" }, body: JSON.stringify({ action: "start" }) });
test("creation HTTP boundary refuses unauthenticated and cross-origin requests without invoking business execution", async () => {
  let calls = 0;
  const deps = { session: async () => null, run: async () => { calls++; return {} as DirectCreation; } };
  assert.equal((await directCreationHttp(request(), deps)).status, 401);
  assert.equal((await directCreationHttp(request("https://other.example"), deps)).status, 403);
  assert.equal(calls, 0);
});
test("creation HTTP boundary returns no-store results and never emits raw driver errors", async () => {
  const session = {} as AppSession;
  const good = await directCreationHttp(request(), { session: async () => session, run: async () => ({ status: "succeeded" } as DirectCreation) });
  assert.equal(good.status, 200); assert.match(good.headers.get("Cache-Control")!, /no-store/);
  const bad = await directCreationHttp(request(), { session: async () => session, run: async () => { throw Error("SELECT secret FROM database with password"); } });
  assert.equal(bad.status, 503); assert.doesNotMatch(await bad.text(), /SELECT|password|database/);
});
