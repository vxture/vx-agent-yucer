import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { executionDraftHttp } from "./handler";
import type { AppSession } from "../../../../(app)/lib/session";
const origin = "https://yucer.vxture.com", saved = { url: process.env.NEXT_PUBLIC_APP_URL, stage: process.env.DEPLOY_STAGE };
beforeEach(() => { process.env.NEXT_PUBLIC_APP_URL = origin; process.env.DEPLOY_STAGE = "production"; });
afterEach(() => { for (const [key, value] of [["NEXT_PUBLIC_APP_URL", saved.url], ["DEPLOY_STAGE", saved.stage]]) if (value === undefined) delete process.env[key!]; else process.env[key!] = value; });
const actor = { workspaceId: "ws", user: { sub: "member" } } as AppSession;
const request = (body = '{"text":"name: Spring exchange","values":{}}', source = origin) => new Request(`${origin}/api/campaigns/executions/draft`, { method: "POST", headers: { origin: source, "Content-Type": "application/json" }, body });
test("execution extraction returns a private editable partial result with original cancellation", async () => {
  const req = request(); const response = await executionDraftHttp(req, { session: async () => actor, prepare: async (session, input, control) => {
    assert.equal(session, actor); assert.equal(control.signal, req.signal); assert.ok(control.deadlineAt <= Date.now() + 7500); assert.match(input.text, /Spring exchange/); return { ok: true, patch: { title: "Spring exchange" }, partial: true };
  } });
  assert.equal(response.status, 200); assert.equal(response.headers.get("Cache-Control"), "private, no-store"); assert.equal((await response.json()).patch.title, "Spring exchange");
});
test("foreign origin, bad body, absent login and access denial cannot reach inference", async () => {
  const never = async (): Promise<never> => assert.fail("extraction must not start");
  assert.equal((await executionDraftHttp(request(undefined, "https://foreign.example"), { session: never, prepare: never })).status, 403);
  for (const body of ["null", "[]", "bad-json"]) assert.equal((await executionDraftHttp(request(body), { session: async () => actor, prepare: never })).status, 400);
  assert.equal((await executionDraftHttp(request(), { session: async () => null, prepare: never })).status, 401);
  assert.equal((await executionDraftHttp(request(), { session: async () => actor, prepare: async () => ({ ok: false, error: "denied" }) })).status, 403);
});
