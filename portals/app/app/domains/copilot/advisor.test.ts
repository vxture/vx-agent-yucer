import { test } from "node:test";
import assert from "node:assert/strict";
import { EMPTY_ENTITLEMENT, type Entitlement } from "../../entitlement/types";
import { permissionsForRoles } from "../../authz/catalog";
import { ok, fail, violation, unwrap, type RuleResult } from "../shared/result";
import { InMemoryCopilotStore } from "./store";
import { peekAdvisor, runAdvisor, type AdvisorAtlasTags } from "./advisor";
import type { AdvisorMeter } from "../../usage/lib/advisor-runs";
import { inputFingerprint, runIdOf } from "./lib/briefing";

const WS = "ws_1";

function ctx(tier: Entitlement["tier"], store = new InMemoryCopilotStore()) {
  return {
    workspaceId: WS,
    sub: "usr_me",
    holder: { permissions: new Set(permissionsForRoles(["sales_rep"])) },
    entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: WS, product: "yucer", tier },
    store,
  };
}

function meter(admit = true) {
  const charged: string[] = [];
  const m: AdvisorMeter = {
    admit: () => (admit ? { ok: true } : { ok: false, remaining: 0 }),
    record: async (_ws, runId) => {
      charged.push(runId);
      return `k:${runId}`;
    },
  };
  return { m, charged };
}


type Gen = (run: { runId: string; atlas: AdvisorAtlasTags }) => Promise<RuleResult<unknown>>;

const req = (input: unknown, generate: Gen = async () => ok({ conflicts: 1 })) => ({
  capability: "account.consistency" as const,
  kind: "consistency_check" as const,
  subject: { type: "account" as const, id: "acc_1" },
  authorization: { tenantId: "tenant_1", scope: { kind: "own" } },
  cache: { mode: "input_snapshot" as const, version: "fixture-v1" },
  input,
  generate,
});

test("a free workspace runs a customer advisor; the tool loop's tier is not its gate (YC-042)", async () => {
  const { m } = meter();
  assert.equal((await runAdvisor(ctx("free"), req({ n: 1 }), { meter: m })).ok, true);
  const triage = await runAdvisor(ctx("free"), { ...req({ n: 1 }), capability: "signal.triage" }, { meter: m });
  assert.equal(triage.ok === false && triage.violations[0].code, "feature_not_in_tier");
});

test("the same input twice is one charge, one model call, and the second answer is the cached one", async () => {
  const c = ctx("free");
  const { m, charged } = meter();
  let calls = 0;
  const gen = async () => {
    calls += 1;
    return ok({ conflicts: 2 });
  };
  const first = unwrap(await runAdvisor(c, req({ notes: ["a", "b"] }, gen), { meter: m }));
  const again = unwrap(await runAdvisor(c, req({ notes: ["a", "b"] }, gen), { meter: m }));
  assert.equal(first.cached, false);
  assert.equal(again.cached, true);
  assert.deepEqual(again.content, { conflicts: 2 });
  assert.equal(again.runId, first.runId);
  assert.equal(calls, 1);
  assert.deepEqual(charged, [first.runId]);

  // Different input: a new run, a new charge.
  const other = unwrap(await runAdvisor(c, req({ notes: ["a", "c"] }, gen), { meter: m }));
  assert.notEqual(other.runId, first.runId);
  assert.equal(calls, 2);
  assert.equal(charged.length, 2);
});

test("permission fingerprints preserve the existing canonical order of permission identifiers", async () => {
  const c = ctx("free"), request = req({ version: 1 }), { m } = meter();
  c.holder.permissions = new Set(["strategy.write", "pipeline.opportunityConfig", "account.record", "copilot.use", "account.read", "pipeline.discount"]);
  const expected = runIdOf(inputFingerprint({ capability: request.capability, kind: request.kind, subjectType: request.subject.type,
    subjectId: request.subject.id, input: { cacheContract: "advisor-source-closure-v2", workspaceId: WS, actorSub: c.sub,
      tenantId: request.authorization.tenantId, scope: request.authorization.scope,
      permissions: ["account.read", "account.record", "copilot.use", "pipeline.discount", "pipeline.opportunityConfig", "strategy.write"],
      cache: request.cache, value: request.input } }));
  const first = unwrap(await runAdvisor(c, request, { meter: m }));
  assert.equal(first.runId, expected);
  c.holder.permissions = new Set([...c.holder.permissions].reverse());
  const replay = unwrap(await runAdvisor(c, request, { meter: m }));
  assert.equal(replay.runId, expected); assert.equal(replay.cached, true);
});

test("the generation is handed the Atlas tags: the capability and the run id", async () => {
  const { m } = meter();
  let seen: unknown = null;
  const r = unwrap(
    await runAdvisor(ctx("free"), req({ n: 2 }, async (run) => {
      seen = run.atlas;
      return ok({});
    }), { meter: m }),
  );
  assert.deepEqual(seen, { featureId: "account.consistency", businessId: r.runId, applicationId: r.runId });
});

test("not admitted: no charge, no model call - the caller shows its rule part", async () => {
  const { m, charged } = meter(false);
  let calls = 0;
  const r = await runAdvisor(ctx("free"), req({ n: 3 }, async () => {
    calls += 1;
    return ok({});
  }), { meter: m });
  assert.equal(r.ok === false && r.violations[0].code, "advisor_not_admitted");
  assert.equal(calls, 0);
  assert.deepEqual(charged, []);
});

test("a failed generation is still the run that was asked for, and is not cached", async () => {
  const c = ctx("free");
  const { m, charged } = meter();
  const failing = async () => fail(violation("turn_failed", "model down", "model"));
  const r = await runAdvisor(c, req({ n: 4 }, failing), { meter: m });
  assert.equal(r.ok === false && r.violations[0].code, "turn_failed");
  assert.equal(charged.length, 1, "charged at the start, like a turn");
  const retry = unwrap(await runAdvisor(c, req({ n: 4 }), { meter: m }));
  assert.equal(retry.cached, false, "nothing was cached from the failure");
  assert.equal(charged[1], charged[0], "the retry carries the same run id, so the platform folds it");
});

test("peek returns what is written for exactly this input - never a call, never a charge, never an older answer", async () => {
  const c = ctx("free");
  const { m, charged } = meter();
  assert.equal(await peekAdvisor(c, req({ v: 1 })), null, "nothing written yet");
  const first = unwrap(await runAdvisor(c, req({ v: 1 }), { meter: m }));
  const hit = await peekAdvisor(c, req({ v: 1 }));
  assert.deepEqual(hit, { content: { conflicts: 1 }, runId: first.runId, cached: true });
  // The data changed: the earlier answer is not the current one.
  assert.equal(await peekAdvisor(c, req({ v: 2 })), null);
  assert.equal(charged.length, 1);
  // A workspace whose tier cannot run the capability reads nothing either.
  assert.equal(await peekAdvisor(ctx("free", c.store), { ...req({ v: 1 }), capability: "signal.triage" }), null);
});

test("snapshot reuse binds the verified tenant, workspace, actor, scope and current permissions", async () => {
  const c = ctx("enterprise"), request = req({ version: 1 });
  const { m } = meter();
  const first = unwrap(await runAdvisor(c, request, { meter: m }));
  const permissions = new Set(c.holder.permissions); permissions.delete("account.record");
  const variants = [
    { context: { ...c, sub: "other-member" }, request },
    { context: { ...c, workspaceId: "other-workspace" }, request },
    { context: c, request: { ...request, authorization: { ...request.authorization, tenantId: "other-tenant" } } },
    { context: c, request: { ...request, authorization: { ...request.authorization, scope: { kind: "workspace" } } } },
    { context: { ...c, holder: { permissions } }, request },
    { context: c, request: { ...request, cache: { ...request.cache, version: "fixture-v2" } } },
  ];
  for (const variant of variants) {
    assert.equal(await peekAdvisor(variant.context, variant.request), null);
    const run = unwrap(await runAdvisor(variant.context, variant.request, { meter: m }));
    assert.equal(run.cached, false); assert.notEqual(run.runId, first.runId);
  }
  const reversed = { ...c, holder: { permissions: new Set([...c.holder.permissions].reverse()) } };
  assert.equal(unwrap(await runAdvisor(reversed, request, { meter: m })).cached, true);
});

test("unverifiable dynamic results are neither read nor saved, even under identical local inputs", async () => {
  const c = ctx("enterprise"), { m, charged } = meter();
  let value = "source K: budget 900", calls = 0;
  const request = { ...req({ question: "unchanged" }, async () => { calls++; return ok({ value }); }), cache: undefined };
  let reads = 0, writes = 0;
  c.store.findBriefing = async () => { reads++; throw new Error("unverified_cache_read"); };
  c.store.saveBriefing = async () => { writes++; throw new Error("unverified_cache_write"); };
  const first = unwrap(await runAdvisor(c, request, { meter: m }));
  value = "source unavailable";
  const second = unwrap(await runAdvisor(c, request, { meter: m }));
  assert.equal(first.cached, false); assert.equal(second.cached, false);
  assert.deepEqual(second.content, { value: "source unavailable" });
  assert.equal(await peekAdvisor(c, request), null);
  assert.equal(calls, 2); assert.equal(reads, 0); assert.equal(writes, 0);
  assert.equal(new Set(charged).size, 1, "regeneration does not create a new business usage identity");
});

test("missing tenant fails before any cached data or generation", async () => {
  const c = ctx("enterprise"), { m } = meter();
  const request = { ...req({}), authorization: { tenantId: "", scope: {} } };
  const result = await runAdvisor(c, request, { meter: m });
  assert.equal(!result.ok && result.violations[0].code, "tenant_required");
  assert.equal(await peekAdvisor(c, request), null);
});

test("pre-fix shared cache rows cannot be revived by a closed snapshot request", async () => {
  const c = ctx("enterprise"), { m } = meter(), request = req({ question: "unchanged" });
  const inputHash = inputFingerprint({ capability: request.capability, kind: request.kind,
    subjectType: request.subject.type, subjectId: request.subject.id, input: request.input });
  await c.store.saveBriefing(c.workspaceId, { subjectType: request.subject.type, subjectId: request.subject.id,
    kind: request.kind, inputHash, capability: request.capability, model: "historic", content: { private: "another-member" } });
  assert.equal(await peekAdvisor(c, request), null);
  const fresh = unwrap(await runAdvisor(c, request, { meter: m }));
  assert.equal(fresh.cached, false); assert.deepEqual(fresh.content, { conflicts: 1 });
});
