/** @package @yucer/app @layer Presentation @category test @author AI-Generated @date 2026-12-15 */
import { afterEach, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { acceptanceGet, acceptancePost, type AcceptanceHttpDeps } from "./acceptance";
import { ACCEPTANCE_CASES, ACCEPTANCE_EXPIRES_AT, ACCEPTANCE_PLAN, ACCEPTANCE_SCOPE, acceptanceBudget, acceptanceIdentity } from "../../agent/atlas/acceptance-plan";
import { InMemoryTaskRunStore } from "../../domains/copilot/task-run-store";
import type { ChatResponse } from "../../agent/atlas/types";

type Access = NonNullable<Awaited<ReturnType<NonNullable<AcceptanceHttpDeps["resolveAccess"]>>>>;
const old = { origin: process.env.NEXT_PUBLIC_APP_URL, atlas: process.env.ATLAS_BASE_URL };
beforeEach(() => { process.env.NEXT_PUBLIC_APP_URL = "http://qa.local"; process.env.ATLAS_BASE_URL = "http://atlas.local"; });
afterEach(() => {
  for (const [key, value] of [["NEXT_PUBLIC_APP_URL", old.origin], ["ATLAS_BASE_URL", old.atlas]]) {
    if (value === undefined) delete process.env[key!]; else process.env[key!] = value;
  }
});
function request(body = "case=transport-unknown", origin = "http://qa.local") {
  return new Request("http://qa.local/api/platform-check?probe=ai05-acceptance", { method: "POST", body,
    headers: { origin, "content-type": "application/x-www-form-urlencoded" } });
}
function fixture() {
  const runs = new InMemoryTaskRunStore();
  let calls = 0, reads = 0;
  const value = { context: { workspaceId: ACCEPTANCE_SCOPE.workspaceId, sub: ACCEPTANCE_SCOPE.actorSub,
    store: { runs, record: async () => ({ goal: "AI05-D synthetic fixture" }) } },
    session: { user: { activeOrg: ACCEPTANCE_SCOPE.tenantId }, accessToken: async () => "local-only-member-ticket" } } as unknown as Access;
  const plan = { plan: ACCEPTANCE_PLAN, active: true, ready: true, budget: acceptanceBudget(),
    facts: ACCEPTANCE_CASES.map(name => ({ case: name, reports: [] as { attempts: number; deliveredAt: string | null }[] })) };
  const deps: AcceptanceHttpDeps = { resolveAccess: async () => value,
    createClient: () => ({ acceptancePlan: async () => { reads++; return plan; }, chat: async (_profile, body, context) => {
      await context.beforeDispatch?.(); calls++;
      assert.equal(body.maxTokens, 64);
      assert.equal(context.tenantId, ACCEPTANCE_SCOPE.tenantId);
      assert.equal(context.workspaceId, ACCEPTANCE_SCOPE.workspaceId);
      assert.equal(context.subjectToken, "local-only-member-ticket");
      await context.observeTransport?.({ phase: "transport_started", transportAttemptId: "12345678-1234-4123-8123-123456789abc",
        logicalCallId: context.requestId, callTaskId: context.taskId });
      return {} as ChatResponse;
    } }) };
  return { value, plan, deps, runs, calls: () => calls, reads: () => reads };
}

test("anonymous and foreign identities cannot read or dispatch the QA plan", async t => {
  t.mock.method(Date, "now", () => Date.parse("2026-12-15T12:00:00Z"));
  for (const field of ["anonymous", "tenant", "workspace", "actor", "task", "goal", "ticket", "ticket-error"] as const) {
    const h = fixture();
    if (field === "anonymous") h.deps.resolveAccess = async () => null;
    if (field === "tenant") h.value.session.user.activeOrg = "foreign";
    if (field === "workspace") h.value.context.workspaceId = "foreign";
    if (field === "actor") h.value.context.sub = "foreign";
    if (field === "task") h.value.context.store.record = async () => null;
    if (field === "goal") h.value.context.store.record = async () => ({ goal: "unrelated" }) as never;
    if (field === "ticket") h.value.session.accessToken = async () => null;
    if (field === "ticket-error") h.value.session.accessToken = async () => { throw Error("unavailable"); };
    assert.equal((await acceptanceGet(h.deps)).status, 404);
    assert.equal((await acceptancePost(request(), h.deps)).status, 404);
    assert.equal(h.calls(), 0); assert.equal(h.reads(), 0);
  }
});

test("GET remains read-only, escapes metadata and disables unavailable or expired execution", async t => {
  t.mock.method(Date, "now", () => Date.parse("2026-12-15T12:00:00Z"));
  const h = fixture();
  Object.assign(h.plan, { unsafeFixture: "</pre><script>bad</script>" });
  const html = await (await acceptanceGet(h.deps)).text();
  assert.match(html, /<form/); assert.ok(!html.includes("<script>bad</script>")); assert.match(html, /&lt;script&gt;/);
  assert.equal(h.calls(), 0); assert.equal(h.reads(), 1);
  h.plan.ready = false;
  assert.equal(((await (await acceptanceGet(h.deps)).text()).match(/<button disabled>/g) ?? []).length, 4);
  h.plan.ready = true;
  t.mock.method(Date, "now", () => ACCEPTANCE_EXPIRES_AT);
  assert.equal(((await (await acceptanceGet(h.deps)).text()).match(/<button disabled>/g) ?? []).length, 4);
  assert.equal((await acceptancePost(request(), h.deps)).status, 404);
  assert.equal(h.calls(), 0);
});

test("cross-origin, oversized, malformed and caller-extended requests never acquire a model allowance", async t => {
  t.mock.method(Date, "now", () => Date.parse("2026-12-15T12:00:00Z"));
  const h = fixture();
  assert.equal((await acceptancePost(request("case=transport-unknown", "https://foreign.invalid"), h.deps)).status, 403);
  for (const body of ["", "case=unknown", "case=transport-unknown&prompt=private", "case=fallback&case=fallback", "case=" + "x".repeat(130)]) {
    const response = await acceptancePost(request(body), h.deps);
    assert.equal(response.status, 400);
    const error = await response.json() as { code: string; message: string; retryable: boolean };
    assert.match(error.code, /^AI05_ACCEPTANCE_/); assert.equal(error.retryable, false); assert.ok(error.message);
  }
  assert.equal(h.calls(), 0); assert.equal(h.reads(), 0);
});

test("missing backend capability blocks generation and financial carry probes are rejected", async t => {
  t.mock.method(Date, "now", () => Date.parse("2026-12-15T12:00:00Z"));
  const h = fixture();
  h.plan.plan = "wrong";
  assert.equal((await acceptanceGet(h.deps)).status, 503);
  assert.equal((await acceptancePost(request(), h.deps)).status, 503);
  h.plan.plan = ACCEPTANCE_PLAN; h.plan.ready = false;
  assert.equal((await acceptancePost(request(), h.deps)).status, 404);
  h.plan.ready = true;
  assert.equal((await acceptancePost(request("case=carry-1"), h.deps)).status, 400);
  h.plan.facts.find(row => row.case === "receipt-loss")!.reports.push({ attempts: 1, deliveredAt: null });
  assert.equal((await acceptancePost(request("case=carry-1"), h.deps)).status, 400);
  assert.equal(h.calls(), 0);
});

test("valid manual execution dispatches once, exposes no member ticket and duplicate POST only reads back", async t => {
  t.mock.method(Date, "now", () => Date.parse("2026-12-15T12:00:00Z"));
  const h = fixture();
  assert.equal((await acceptancePost(request("case=fallback"), h.deps)).status, 503);
  const first = await acceptancePost(request(), h.deps);
  assert.equal(first.status, 200); assert.equal(h.calls(), 1);
  const text = await first.text(); assert.ok(!text.includes("local-only-member-ticket"));
  assert.equal((await (await acceptancePost(request(), h.deps)).json() as { reused: boolean }).reused, true);
  assert.equal(h.calls(), 1);
  assert.equal((await acceptancePost(request("case=fallback"), h.deps)).status, 200);
  assert.equal(h.calls(), 2);
});

test("reopening the QA page disables a spent request and enables only the next usage case", async t => {
  t.mock.method(Date, "now", () => Date.parse("2026-12-15T12:00:00Z"));
  const h = fixture();
  assert.equal((await acceptancePost(request(), h.deps)).status, 200);
  const response = await acceptanceGet(h.deps);
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /<button disabled>transport-unknown<\/button> <span>succeeded<\/span>/);
  assert.match(html, /<button >fallback<\/button> <span>not-started<\/span>/);
  for (const name of ["partial-usage", "receipt-loss"]) {
    assert.ok(html.includes(`<button disabled>${name}</button> <span>not-started</span>`));
  }
  assert.ok(!html.includes('value="carry-'));
  assert.equal(h.calls(), 1);
});

test("revocation at the final dispatch fence consumes the identity without starting a model", async t => {
  t.mock.method(Date, "now", () => Date.parse("2026-12-15T12:00:00Z"));
  const h = fixture(); let reads = 0;
  h.deps.resolveAccess = async () => ++reads >= 3 ? null : h.value;
  const response = await acceptancePost(request(), h.deps);
  assert.equal(response.status, 200); assert.equal(h.calls(), 0);
  const identity = acceptanceIdentity("transport-unknown");
  const run = await h.runs.read({ workspaceId: ACCEPTANCE_SCOPE.workspaceId, actorSub: ACCEPTANCE_SCOPE.actorSub }, ACCEPTANCE_SCOPE.taskId, identity.requestId);
  assert.equal(run?.status, "failed");
});
