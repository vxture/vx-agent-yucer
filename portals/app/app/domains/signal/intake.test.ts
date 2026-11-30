import { test } from "node:test";
import assert from "node:assert/strict";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { permissionsForRoles } from "../../authz/catalog";
import { scopeAccountStore, scopeSignalStore } from "../../authz/scoped-stores";
import { InMemoryAccountStore } from "../account/store";
import { InMemoryStrategyStore, type CampaignRecord } from "../strategy/store";
import { unwrap } from "../shared/result";
import { createLead, promoteSignal, previewRouting, type SignalContext } from "./service";
import { InMemorySignalStore, type LeadRecord } from "./store";

const WS = "rca-workspace";
function setup() {
  const store = new InMemorySignalStore(), campaigns = new InMemoryStrategyStore(), accounts = new InMemoryAccountStore();
  const campaign: CampaignRecord = { id: "campaign", workspaceId: WS, campaignNo: "CAMP-1", name: "Partner forum", planId: "plan", segmentId: null, channel: "event", budgetAmount: null, currency: "CNY", ownerSub: null, startsAt: null, endsAt: null, status: "running" };
  campaigns.seed({ campaigns: [campaign] });
  const ctx: SignalContext = { workspaceId: WS, sub: "rep", holder: { permissions: new Set(permissionsForRoles(["sales_rep"])) }, entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: WS, product: "yucer", tier: "starter" }, store, campaigns, accounts };
  return { ctx, campaigns, accounts, campaign, store };
}

test("manual intake confirms a visible campaign at creation and otherwise stays self-sourced", async () => {
  const { ctx } = setup();
  const source = unwrap(await createLead(ctx, { companyName: "Client", campaignId: "campaign" }));
  assert.equal(source.campaignId, "campaign");
  assert.equal(source.signalId, null);
  assert.equal(source.score, null);
  assert.equal(unwrap(await createLead(ctx, { companyName: "Direct" })).campaignId, null);
});

test("intake rejects missing, draft, cancelled and foreign-workspace campaign ids", async () => {
  for (const status of ["draft", "cancelled", "running"] as const) {
    const { ctx, campaigns, campaign, store } = setup();
    campaigns.seed({ campaigns: [{ ...campaign, status, workspaceId: status === "running" ? "other" : WS }] });
    assert.equal((await createLead(ctx, { companyName: "Client", campaignId: "campaign" })).ok, false);
    assert.equal((await store.listLeads(WS)).length, 0);
  }
  const { ctx } = setup();
  assert.equal((await createLead(ctx, { companyName: "Client", campaignId: "missing" })).ok, false);
  assert.equal((await createLead({ ...ctx, campaigns: undefined }, { companyName: "Client", campaignId: "campaign" })).ok, false);
});

test("intake validates customer visibility and campaign read permission before writing", async () => {
  const { ctx, accounts, store } = setup();
  const account = await accounts.createAccount(WS, { name: "Client", region: null, province: null, industryId: null, segmentId: null, customerTypeId: null, customerSizeId: null, customerNatureId: null, creditCode: null, website: null, employeeCount: null, ownerSub: "other" });
  const scoped = scopeAccountStore(accounts, { kind: "own", sub: "rep", accountIds: [] });
  assert.equal((await createLead({ ...ctx, accounts: scoped }, { companyName: "Client", accountId: account.id })).ok, false);
  const denied = { ...ctx, holder: { permissions: new Set(ctx.holder.permissions) } };
  denied.holder.permissions.delete("campaign.read");
  assert.equal((await createLead(denied, { companyName: "Client", campaignId: "campaign" })).ok, false);
  assert.equal((await store.listLeads(WS)).length, 0);
});

test("starter human confirmation is explicit and cannot revive a dismissed signal", async () => {
  const { ctx, store } = setup();
  const signal = await store.recordSignal(WS, { source: "manual", sourceRef: null, subject: "New enquiry", signalType: "intent" });
  assert.ok(signal);
  assert.equal((await promoteSignal(ctx, signal.id, { companyName: "Client" })).ok, false);
  const result = unwrap(await promoteSignal(ctx, signal.id, { companyName: "Client", manualConfirmed: true }));
  assert.equal(result.lead.score, null);
  assert.equal(result.signal.status, "promoted");
  assert.equal((await promoteSignal(ctx, signal.id, { companyName: "Client", manualConfirmed: true })).ok, false);
  const closed = await store.recordSignal(WS, { source: "manual", sourceRef: null, subject: "Closed", signalType: "intent" });
  await store.resolveSignal(WS, closed!.id, { status: "dismissed" });
  assert.equal((await promoteSignal(ctx, closed!.id, { companyName: "Client", manualConfirmed: true })).ok, false);
});

test("scoped limits are applied after visibility and routing does not truncate at 500", async () => {
  const { ctx, store } = setup();
  const lead = (id: string, ownerSub: string, score: number): LeadRecord => ({ id, workspaceId: WS, leadNo: id, companyName: id, contactName: null, accountId: null, signalId: null, campaignId: null, score, ownerSub, status: "new", convertedOpportunityId: null, createdAt: new Date() });
  store.seed({ leads: [...Array.from({ length: 501 }, (_, i) => lead(`hidden-${i}`, "other", 99)), lead("visible", "rep", 1)] });
  const scoped = scopeSignalStore(store, { kind: "own", sub: "rep", accountIds: [] });
  assert.deepEqual((await scoped.listLeads(WS, { limit: 1 })).map(l => l.id), ["visible"]);
  assert.equal(unwrap(await previewRouting(ctx, [], new Map())).length, 502);
});
