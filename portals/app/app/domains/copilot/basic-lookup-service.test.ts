import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { InMemoryAccountStore, type AccountRecord } from "../account/store";
import { InMemoryPipelineStore, type OpportunityRecord } from "../pipeline/store";
import { scopeAccountStore, scopePipelineStore } from "../../authz/scoped-stores";
import { PERM_CODES } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { readBasicLookup } from "./basic-lookup-service";
function fixture() {
  const workspaceId = randomUUID(), id = randomUUID(), dealId = randomUUID(), accounts = new InMemoryAccountStore(), pipeline = new InMemoryPipelineStore();
  const account: AccountRecord = { id, workspaceId, accountNo: "ACC-0037", name: "Acme", ownerSub: "alice", tier: "standard", status: "prospect", industryId: null, industry: null, customerTypeId: null, customerType: null, customerSizeId: null, customerSize: null, customerNatureId: null, customerNature: null, region: null, province: null, segmentId: null, healthScore: null, creditCode: null, website: null, employeeCount: 0, parentId: null };
  const deal: OpportunityRecord = { id: dealId, workspaceId, name: "Pursuit", accountId: id, ownerSub: "alice", opportunityNo: "OPP-2026-0001", requirement: "Known need", planId: null, campaignId: null, territoryId: null, stage: "custom", forecastCategory: "pipeline", amount: { amount: 125.5, currency: "EUR" }, probability: 0, expectedCloseAt: null, closedAt: null, status: "lost", currency: "EUR", sourceProjectId: null, createdAt: new Date(), contractTypeId: null, businessFormId: null };
  accounts.seed({ accounts: [account] }); pipeline.seed([deal]);
  const ctx = { workspaceId, sub: "alice", holder: { permissions: new Set(PERM_CODES) }, entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: workspaceId, product: "yucer", tier: "enterprise" as const }, accounts, pipeline };
  return { ctx, accounts, pipeline, account, deal };
}
test("one account list read supplies current fields without any contact/history/deal expansion", async () => {
  const f = fixture(); let calls = 0;
  const list = f.accounts.listAccounts.bind(f.accounts);
  f.accounts.listAccounts = async (ws, filter) => { calls++; assert.deepEqual(filter, { accountNo: "ACC-0037" }); return list(ws, filter); };
  f.accounts.listContacts = async () => assert.fail("no contacts"); f.pipeline.listOpportunities = async () => assert.fail("no deals");
  const r = await readBasicLookup(f.ctx, { kind: "account", term: "acc-0037" }); assert.ok(r.ok && r.result.state === "found");
  assert.equal(calls, 1); assert.equal(r.result.record.id, f.account.id); assert.equal(r.result.fields.find(x => x.key === "employeeCount")?.value, 0);
  assert.equal(r.result.fields.find(x => x.key === "website")?.value, null); assert.equal(r.result.fields.find(x => x.key === "subindustry")?.unavailable, true);
  assert.doesNotMatch(JSON.stringify(r), /workspaceId|ownerSub|healthScore/);
});
test("closed deals, original currency and zero probability survive a missing stage catalog", async () => {
  const f = fixture(); f.pipeline.listStageDefinitions = async () => { throw Error("catalog offline"); };
  const r = await readBasicLookup(f.ctx, { kind: "opportunity", term: "OPP-2026-0001" }); assert.ok(r.ok && r.result.state === "found");
  assert.equal(r.result.fields.find(x => x.key === "stage")?.unavailable, true);
  assert.deepEqual(r.result.fields.find(x => x.key === "amount"), { key: "amount", value: 125.5, currency: "EUR" });
  assert.equal(r.result.fields.find(x => x.key === "probability")?.value, 0); assert.equal(r.result.fields.find(x => x.key === "status")?.value, "lost");
});
test("same-name selection stays conjunctive with the original term and current row scope", async () => {
  const f = fixture(), second = { ...f.account, id: randomUUID(), accountNo: "ACC-0038", ownerSub: "bob" };
  f.accounts.seed({ accounts: [second, { ...f.account, id: randomUUID(), name: "Other", accountNo: "ACC-0039" }] });
  const r = await readBasicLookup(f.ctx, { kind: "account", term: "Acme" }); assert.ok(r.ok && r.result.state === "choose"); assert.equal(r.result.candidates.length, 2);
  const chosen = await readBasicLookup(f.ctx, { kind: "account", term: "Acme", id: second.id }); assert.ok(chosen.ok && chosen.result.state === "found"); assert.equal(chosen.result.record.id, second.id);
  const own = { ...f.ctx, accounts: scopeAccountStore(f.accounts, { kind: "own", sub: "alice", accountIds: [] }) };
  assert.deepEqual(await readBasicLookup(own, { kind: "account", term: "Acme", id: second.id }), { ok: true, result: { state: "missing", kind: "account" } });
  assert.deepEqual(await readBasicLookup(f.ctx, { kind: "account", term: "Other", id: second.id }), { ok: true, result: { state: "missing", kind: "account" } });
});
test("legacy opportunity numbers remain exact selectors rather than names", async () => {
  const f = fixture(); f.pipeline.seed([{ ...f.deal, opportunityNo: "OPP-00034" }]);
  const r = await readBasicLookup(f.ctx, { kind: "opportunity", term: "opp-00034" }); assert.ok(r.ok && r.result.state === "found"); assert.equal(r.result.record.id, f.deal.id);
});
test("workspace isolation, denied reads and backend failures never become empty business facts", async () => {
  const f = fixture();
  const foreign = randomUUID(), other = { ...f.ctx, workspaceId: foreign, entitlement: { ...f.ctx.entitlement, workspace_id: foreign } };
  assert.deepEqual(await readBasicLookup(other, { kind: "account", term: "Acme" }), { ok: true, result: { state: "missing", kind: "account" } });
  assert.deepEqual(await readBasicLookup({ ...f.ctx, holder: { permissions: new Set() } }, { kind: "account", term: "Acme" }), { ok: false, error: "denied" });
  const own = { ...f.ctx, pipeline: scopePipelineStore(f.pipeline, { kind: "own", sub: "bob", accountIds: [] }, "bob") };
  assert.deepEqual(await readBasicLookup(own, { kind: "opportunity", term: f.deal.opportunityNo }), { ok: true, result: { state: "missing", kind: "opportunity" } });
  f.accounts.listAccounts = async () => { throw Error("private failure"); };
  assert.deepEqual(await readBasicLookup(f.ctx, { kind: "account", term: "Acme" }), { ok: false, error: "unavailable" });
});
test("untrusted identity/scope and malformed selectors cannot reach business reads", async () => {
  const f = fixture(); f.accounts.listAccounts = async () => assert.fail("no reads");
  for (const input of [null, [], {}, { kind: "account", term: "" }, { kind: "other", term: "Acme" }, { kind: "account", term: "Acme", workspaceId: "other" }, { kind: "account", term: "Acme", id: "invalid" }]) assert.deepEqual(await readBasicLookup(f.ctx, input), { ok: false, error: "invalid_input" });
});
