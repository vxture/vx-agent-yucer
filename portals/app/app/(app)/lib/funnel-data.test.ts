import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { readFunnelWorkspace } from "./funnel-data";
import type { AppSession } from "./session";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { permissionsForRoles } from "../../authz/catalog";
import { InMemorySignalStore, type LeadRecord } from "../../domains/signal/store";
import { InMemoryPipelineStore, type OpportunityRecord } from "../../domains/pipeline/store";
import { InMemoryAccountStore } from "../../domains/account/store";
import { InMemoryDeliveryStore } from "../../domains/delivery/store";
import { InMemoryStrategyStore } from "../../domains/strategy/store";
import { setDeliveryStore, setStrategyStore } from "../../domains/shared/registry";
import { scopeAccountStore, scopePipelineStore, scopeSignalStore } from "../../authz/scoped-stores";
import type { DataScope } from "../../authz/scope";
const NOW = new Date("2026-11-29T08:00:00Z");
const lead = (id: string, over: Partial<LeadRecord> = {}): LeadRecord => ({ id, leadNo: id, companyName: id, contactName: null, workspaceId: "ws", accountId: null, signalId: null, campaignId: null, score: null, ownerSub: "me", status: "new", convertedOpportunityId: null, createdAt: NOW, ...over });
const deal = (id: string): OpportunityRecord => ({ id, workspaceId: "ws", opportunityNo: id, name: id, accountId: "a", ownerSub: "me", planId: null, campaignId: null, territoryId: null, requirement: "Need", stage: "discover", forecastCategory: "pipeline", amount: null, probability: null, expectedCloseAt: null, closedAt: null, status: "open", currency: "CNY", sourceProjectId: null, createdAt: new Date("2026-01-01"), contractTypeId: null, businessFormId: null });
function context(scope: DataScope = { kind: "workspace" }) {
  const signal = new InMemorySignalStore(), pipeline = new InMemoryPipelineStore(), account = new InMemoryAccountStore();
  setDeliveryStore(new InMemoryDeliveryStore()); setStrategyStore(new InMemoryStrategyStore());
  const session = { workspaceId: "ws", user: { sub: "me" }, authz: { permissions: new Set(permissionsForRoles(["sales_leader"])) }, entitlement: { ...EMPTY_ENTITLEMENT, tier: "enterprise", workspace_id: "ws", product: "yucer" }, stores: { signal: () => scopeSignalStore(signal, scope), pipeline: () => scopePipelineStore(pipeline, scope), account: () => scopeAccountStore(account, scope) } } as unknown as AppSession;
  return { session, signal, pipeline, account };
}
afterEach(() => { setDeliveryStore(null); setStrategyStore(null); });
test("every stage keeps its business gate; permission denial is not a zero inventory", async () => {
  const { session, signal } = context(); signal.seed({ leads: [lead("secret")] });
  session.authz = { ...session.authz, permissions: new Set() };
  const data = await readFunnelWorkspace(session, NOW);
  for (const key of ["signal", "lead", "opportunity", "project", "revenue"] as const) assert.equal(data.errors[key], "denied");
  assert.deepEqual(data.leads, []); assert.deepEqual(data.exits, []);
});
test("storage failure is isolated while other readable stages survive", async () => {
  const { session, signal } = context(); signal.seed({ leads: [lead("available")] });
  signal.listSignals = async () => { throw Error("unavailable"); };
  const data = await readFunnelWorkspace(session, NOW);
  assert.equal(data.errors.signal, "unavailable"); assert.equal(data.errors.lead, undefined); assert.equal(data.leads.length, 1);
});
test("own-scope and workspace boundaries apply before cohort data reaches the browser", async () => {
  const scope: DataScope = { kind: "own", sub: "me", accountIds: [] };
  const { session, signal } = context(scope);
  signal.seed({ leads: [lead("mine"), lead("others", { ownerSub: "other" }), lead("other-space", { workspaceId: "other" })] });
  const data = await readFunnelWorkspace(session, NOW);
  assert.deepEqual(data.leads.map(l => l.id), ["mine"]);
});
test("exit metadata is narrowed server-side to current visible endings, not just in client math", async () => {
  const { session, signal } = context({ kind: "own", sub: "me", accountIds: [] });
  signal.seed({ leads: [lead("mine", { status: "disqualified" }), lead("hidden", { status: "disqualified", ownerSub: "other" }), lead("reopened")] });
  signal.listAllFunnelExits = async () => [["mine", "no_budget", new Date("2026-01-01")], ["mine", "timing", new Date("2026-02-01")], ["hidden", "no_budget", NOW], ["reopened", "other", NOW]].map(([subjectId, reasonCode, decidedAt], i) => ({ id: String(i), stage: "lead", subjectId: String(subjectId), outcome: "disqualified", reasonCode: String(reasonCode), decidedBySub: "me", note: null, decidedAt: decidedAt as Date }));
  const data = await readFunnelWorkspace(session, NOW);
  assert.equal(data.exits.length, 1); assert.equal(data.exits[0].subjectId, "mine"); assert.equal(data.exits[0].reasonCode, "timing");
  assert.equal(JSON.stringify(data.exits).includes("hidden"), false);
});
test("stage duration uses the actual stage event and the existing threshold", async () => {
  const { session, pipeline } = context(); pipeline.seed([deal("o")]);
  pipeline.latestStageChangeAt = async () => new Map([["o", new Date("2026-11-27T08:00:00Z")]]);
  const data = await readFunnelWorkspace(session, NOW);
  assert.equal(data.stageAge?.o.days, 2); assert.ok(data.stageAge!.o.limit > 0);
});
test("unavailable stage events do not produce an invented stall count", async () => {
  const { session, pipeline } = context(); pipeline.seed([deal("o")]);
  pipeline.latestStageChangeAt = async () => { throw Error("unavailable"); };
  const data = await readFunnelWorkspace(session, NOW);
  assert.equal(data.stageAge, null); assert.equal(data.opportunities.length, 1);
});
