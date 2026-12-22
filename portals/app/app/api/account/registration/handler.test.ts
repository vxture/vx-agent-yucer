import assert from "node:assert/strict";
import { test, beforeEach, afterEach } from "node:test";
import { customerRegistrationHttp } from "./handler";
import type { AppSession } from "../../../(app)/lib/session";
import type { RegistrationAssistResult } from "../../../domains/account/registration-service";

const origin = "https://yucer.vxture.com";
const saved = { url: process.env.NEXT_PUBLIC_APP_URL, stage: process.env.DEPLOY_STAGE };
beforeEach(() => { process.env.NEXT_PUBLIC_APP_URL = origin; process.env.DEPLOY_STAGE = "production"; });
afterEach(() => {
  if (saved.url === undefined) delete process.env.NEXT_PUBLIC_APP_URL; else process.env.NEXT_PUBLIC_APP_URL = saved.url;
  if (saved.stage === undefined) delete process.env.DEPLOY_STAGE; else process.env.DEPLOY_STAGE = saved.stage;
});
const session = { workspaceId: "workspace-a", user: { sub: "member-a" } } as AppSession;
const partial: RegistrationAssistResult = { ok: true, sessionId: "thread", patch: { name: "Acme" }, message: "Keep editing", sources: [], adjustments: [], similar: [], hierarchy: { children: [], proposals: [] } };
function request(body = '{"text":"Add a customer Acme","values":{}}', headers: Record<string, string> = {}) {
  return new Request(`${origin}/api/account/registration`, { method: "POST", headers: { origin, "Content-Type": "application/json", ...headers }, body });
}
const neverPrepare = async (): Promise<RegistrationAssistResult> => assert.fail("rejected requests must not reach enrichment");

test("a usable partial draft returns without another confirmation or business write", async () => {
  const before = Date.now(); let prepared = 0, sessions = 0;
  const req = request();
  const response = await customerRegistrationHttp(req, {
    session: async () => { sessions++; return session; },
    prepare: async (current, input, control) => {
      prepared++; assert.equal(current, session); assert.equal(input.text, "Add a customer Acme");
      assert.equal(control.signal, req.signal); assert.ok(control.deadlineAt >= before + 9000 && control.deadlineAt <= Date.now() + 9500);
      return partial;
    },
  });
  assert.equal(response.status, 200); assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  assert.deepEqual(await response.json(), partial); assert.equal(prepared, 1); assert.equal(sessions, 1);
});

test("foreign origins and malformed or oversized bodies refuse before session or model work", async () => {
  for (const [req, status] of [
    [request(undefined, { origin: "https://foreign.example" }), 403],
    [request("not-json"), 400], [request(undefined, { "content-length": "40000" }), 413],
  ] as const) {
    const response = await customerRegistrationHttp(req, { session: async () => assert.fail("preflight must run first"), prepare: neverPrepare });
    assert.equal(response.status, status);
  }
});

test("missing login and non-object customer inputs cannot reach enrichment", async () => {
  assert.equal((await customerRegistrationHttp(request(), { session: async () => null, prepare: neverPrepare })).status, 401);
  for (const body of ["null", '"text"', "[]"])
    assert.equal((await customerRegistrationHttp(request(body), { session: async () => session, prepare: neverPrepare })).status, 400);
});

test("permission and ownership refusals remain private while ordinary draft refusals are actionable", async () => {
  for (const [error, status] of [["denied", 403], ["not_found", 403], ["invalid_input", 400], ["quota_exceeded", 400]] as const) {
    const response = await customerRegistrationHttp(request(), { session: async () => session, prepare: async () => ({ ok: false, error }) });
    assert.equal(response.status, status);
    const body = await response.text(); assert.match(body, /ACCOUNT_REGISTRATION_/); assert.doesNotMatch(body, /member-a|workspace-a/);
  }
});

test("unavailable authentication or inference returns a normalized failure without internal diagnostics", async () => {
  for (const failAt of ["session", "prepare"]) {
    const unavailable = async (): Promise<never> => { throw Error("private backend details"); };
    const response = await customerRegistrationHttp(request(), { session: failAt === "session" ? unavailable : async () => session, prepare: unavailable });
    assert.equal(response.status, 503); const body = await response.text();
    assert.match(body, /ACCOUNT_REGISTRATION_UNAVAILABLE/); assert.doesNotMatch(body, /private backend details/);
  }
});
