import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { opportunityDraftHttp } from "./handler";
import type { AppSession } from "../../../(app)/lib/session";
const origin = "https://yucer.vxture.com";
const previous = { url: process.env.NEXT_PUBLIC_APP_URL, stage: process.env.DEPLOY_STAGE };
beforeEach(() => { process.env.NEXT_PUBLIC_APP_URL = origin; process.env.DEPLOY_STAGE = "production"; });
afterEach(() => { for (const [key, value] of [["NEXT_PUBLIC_APP_URL", previous.url], ["DEPLOY_STAGE", previous.stage]]) { if (value === undefined) delete process.env[key!]; else process.env[key!] = value; } });
const actor = { workspaceId: "ws", user: { sub: "alice" } } as AppSession;
const request = (body = '{"text":"商机名称：巡检","values":{}}', source = origin) => new Request(`${origin}/api/pipeline/opportunity-draft`, { method: "POST", headers: { origin: source, "Content-Type": "application/json" }, body });
test("opportunity route returns a partial editable patch privately with the original abort signal", async () => {
  const req = request(); const response = await opportunityDraftHttp(req, { session: async () => actor, prepare: async (session, input, control) => {
    assert.equal(session, actor); assert.equal(control.signal, req.signal); assert.ok(control.deadlineAt <= Date.now() + 7500); assert.match(input.text, /巡检/); return { ok: true, patch: { name: "巡检" }, partial: true };
  } });
  assert.equal(response.status, 200); assert.equal(response.headers.get("Cache-Control"), "private, no-store"); assert.equal((await response.json()).patch.name, "巡检");
});
test("invalid origin, body, missing login and permission remain normalized before extraction", async () => {
  const never = async (): Promise<never> => assert.fail("must not call provider");
  assert.equal((await opportunityDraftHttp(request(undefined, "https://foreign.example"), { session: never, prepare: never })).status, 403);
  for (const value of ["[]", "null", "bad-json"]) assert.equal((await opportunityDraftHttp(request(value), { session: async () => actor, prepare: never })).status, 400);
  assert.equal((await opportunityDraftHttp(request(), { session: async () => null, prepare: never })).status, 401);
  const denied = await opportunityDraftHttp(request(), { session: async () => actor, prepare: async () => ({ ok: false, error: "denied" }) }); assert.equal(denied.status, 403);
  assert.match(await denied.text(), /OPPORTUNITY_DRAFT_REFUSED/);
});
