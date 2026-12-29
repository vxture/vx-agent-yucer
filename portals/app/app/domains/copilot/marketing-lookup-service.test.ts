import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { PERM_CODES } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { InMemoryStrategyStore, type CampaignRecord, type ExecutionRecord } from "../strategy/store";
import { readCampaignExecutions } from "../strategy/service";
import { InMemoryAccountStore } from "../account/store";
import { InMemoryPipelineStore } from "../pipeline/store";
import { readBasicLookup } from "./basic-lookup-service";

function fixture() {
  const workspaceId = randomUUID(), strategy = new InMemoryStrategyStore();
  const campaign: CampaignRecord = { id: randomUUID(), workspaceId, campaignNo: "CAM-QA", name: "Same campaign", status: "cancelled", channel: "partner", ownerSub: null, planId: null, segmentId: null, startsAt: null, endsAt: null, budgetAmount: { amount: 0, currency: "EUR" }, currency: "EUR" };
  const execution: ExecutionRecord = { id: randomUUID(), campaignId: campaign.id, title: "Same action", actionType: "outreach", assigneeSub: null, dueAt: null, status: "skipped" };
  strategy.seed({ campaigns: [campaign], executions: [{ ...execution, workspaceId }] });
  const ctx = { workspaceId, sub: "alice", holder: { permissions: new Set(PERM_CODES) }, entitlement: { ...EMPTY_ENTITLEMENT, product: "yucer", workspace_id: workspaceId, tier: "enterprise" as const }, accounts: new InMemoryAccountStore(), pipeline: new InMemoryPipelineStore(), strategyStore: () => strategy };
  strategy.attributedOpportunities = async () => assert.fail("no attribution or ROI"); strategy.listPlans = async () => assert.fail("no strategy snapshots"); strategy.listSegments = async () => assert.fail("no market expansion");
  strategy.createCampaign = async () => assert.fail("no campaign writes"); strategy.upsertExecution = async () => assert.fail("no execution writes");
  ctx.accounts.listAccounts = async () => assert.fail("no customers"); ctx.pipeline.listOpportunities = async () => assert.fail("no deals");
  return { ctx, strategy, campaign, execution };
}

test("campaign is one original read with recorded zero budget/currency, terminal status and unknown schedule", async () => {
  const f = fixture(), read = f.strategy.listCampaigns.bind(f.strategy); let calls = 0;
  f.strategy.listCampaigns = async (ws, filter) => { calls++; assert.deepEqual(filter, { term: "CAM-QA" }); return read(ws, filter); };
  f.strategy.listExecutions = async () => assert.fail("no execution expansion");
  const r = await readBasicLookup(f.ctx, { kind: "campaign", term: "CAM-QA" }); assert.ok(r.ok && r.result.state === "found");
  assert.equal(calls, 1); assert.equal(r.result.record.href, `/campaign?focus=${f.campaign.id}`);
  assert.deepEqual(r.result.fields.find(x => x.key === "budgetAmount"), { key: "budgetAmount", value: 0, currency: "EUR" });
  for (const [key, value] of [["campaignStatus", "cancelled"], ["startsAt", null], ["endsAt", null], ["channel", "partner"]]) assert.equal(r.result.fields.find(x => x.key === key)?.value, value);
  assert.doesNotMatch(JSON.stringify(r), /workspaceId|ownerSub|returnOnBudget|attributed/);
});

test("campaign duplicate selection reapplies exact name/code AND id in the current workspace", async () => {
  const f = fixture(), second = { ...f.campaign, id: randomUUID(), campaignNo: "CAM-TWO" }, foreign = { ...f.campaign, id: randomUUID(), workspaceId: randomUUID() };
  f.strategy.seed({ campaigns: [second, foreign] });
  const r = await readBasicLookup(f.ctx, { kind: "campaign", term: "Same campaign" }); assert.ok(r.ok && r.result.state === "choose"); assert.equal(r.result.candidates.length, 2);
  const chosen = await readBasicLookup(f.ctx, { kind: "campaign", term: "Same campaign", id: second.id }); assert.ok(chosen.ok && chosen.result.state === "found"); assert.equal(chosen.result.record.id, second.id);
  for (const [term, id] of [["Different", second.id], ["Same campaign", foreign.id]]) assert.deepEqual(await readBasicLookup(f.ctx, { kind: "campaign", term, id }), { ok: true, result: { state: "missing", kind: "campaign" } });
});

test("missing execution parent is a single useful request for the missing fact, with no source read", async () => {
  const f = fixture(); f.ctx.strategyStore = () => assert.fail("no source acquisition");
  assert.deepEqual(await readBasicLookup(f.ctx, { kind: "execution", term: "Same action" }), { ok: true, result: { state: "need_parent", kind: "execution" } });
});

test("only the chosen parent is read for execution facts, preserving skipped versus done and native target", async () => {
  const f = fixture(), read = f.strategy.listExecutions.bind(f.strategy); let calls = 0;
  f.strategy.listExecutions = async (ws, parent, filter) => { calls++; assert.equal(parent, f.campaign.id); assert.deepEqual(filter, { term: "Same action" }); return read(ws, parent, filter); };
  const r = await readBasicLookup(f.ctx, { kind: "execution", term: "Same action", parentTerm: "CAM-QA" }); assert.ok(r.ok && r.result.state === "found");
  assert.equal(calls, 1); assert.equal(r.result.record.number, ""); assert.equal(r.result.record.href, `/campaign?focus=${f.campaign.id}&execution=${f.execution.id}`);
  assert.equal(r.result.parent?.id, f.campaign.id); assert.equal(r.result.fields.find(x => x.key === "executionStatus")?.value, "skipped"); assert.equal(r.result.fields.find(x => x.key === "campaignStatus")?.value, "cancelled"); assert.equal(r.result.fields.find(x => x.key === "dueAt")?.value, null);
});

test("same-name parent choice does not read any executions until the original parent identity is selected", async () => {
  const f = fixture(), second = { ...f.campaign, id: randomUUID(), campaignNo: "CAM-TWO" }, foreign = { ...f.campaign, id: randomUUID(), workspaceId: randomUUID() };
  f.strategy.seed({ campaigns: [second, foreign] });
  const read = f.strategy.listExecutions.bind(f.strategy); f.strategy.listExecutions = async () => assert.fail("no executions during parent disambiguation");
  const r = await readBasicLookup(f.ctx, { kind: "execution", term: "Same action", parentTerm: "Same campaign" }); assert.ok(r.ok && r.result.state === "choose"); assert.equal(r.result.selection, "parent"); assert.equal(r.result.candidates.length, 2);
  f.strategy.listExecutions = read;
  const chosen = await readBasicLookup(f.ctx, { kind: "execution", term: "Same action", parentTerm: "Same campaign", parentId: f.campaign.id }); assert.ok(chosen.ok && chosen.result.state === "found");
  for (const [parentTerm, parentId] of [["Different", f.campaign.id], ["Same campaign", foreign.id]]) assert.deepEqual(await readBasicLookup(f.ctx, { kind: "execution", term: "Same action", parentTerm, parentId }), { ok: true, result: { state: "missing", kind: "execution", missingParent: true } });
});

test("same-title executions use original type/status/date and conjunctive id, never another parent's action", async () => {
  const f = fixture(), second = { ...f.execution, id: randomUUID(), status: "done" as const, actionType: "content" as const, dueAt: new Date("2027-01-02") };
  const other = { ...f.campaign, id: randomUUID(), campaignNo: "CAM-OTHER", name: "Other campaign" }, foreign = { ...f.execution, id: randomUUID(), campaignId: other.id };
  f.strategy.seed({ campaigns: [other], executions: [{ ...second, workspaceId: f.ctx.workspaceId }, { ...foreign, workspaceId: f.ctx.workspaceId }] });
  const r = await readBasicLookup(f.ctx, { kind: "execution", term: "Same action", parentTerm: "CAM-QA" }); assert.ok(r.ok && r.result.state === "choose"); assert.equal(r.result.candidates.length, 2);
  assert.deepEqual(r.result.candidates.find(x => x.id === second.id)?.execution, { actionType: "content", status: "done", dueAt: "2027-01-02" });
  const chosen = await readBasicLookup(f.ctx, { kind: "execution", term: "Same action", id: second.id, parentTerm: "CAM-QA" }); assert.ok(chosen.ok && chosen.result.state === "found"); assert.equal(chosen.result.record.id, second.id);
  for (const [term, id] of [["Different", second.id], ["Same action", foreign.id]]) assert.deepEqual(await readBasicLookup(f.ctx, { kind: "execution", term, id, parentTerm: "CAM-QA" }), { ok: true, result: { state: "missing", kind: "execution" } });
  const byId = await readBasicLookup(f.ctx, { kind: "execution", term: second.id.toUpperCase(), parentTerm: "CAM-QA" }); assert.ok(byId.ok && byId.result.state === "found"); assert.equal(byId.result.record.id, second.id);
});

test("unknown budget and unresolved assignee retain the other known facts without member/history expansion", async () => {
  const f = fixture(); f.strategy.seed({ campaigns: [{ ...f.campaign, budgetAmount: null, ownerSub: "unknown" }] });
  const read = f.strategy.listExecutions.bind(f.strategy); f.strategy.listExecutions = async (...args) => (await read(...args)).map(row => ({ ...row, assigneeSub: "unknown" }));
  const c = await readBasicLookup(f.ctx, { kind: "campaign", term: "CAM-QA" }); assert.ok(c.ok && c.result.state === "found"); assert.equal(c.result.fields.find(x => x.key === "budgetAmount")?.value, null); assert.equal(c.result.fields.find(x => x.key === "campaignOwner")?.unavailable, true);
  const e = await readBasicLookup(f.ctx, { kind: "execution", term: "Same action", parentTerm: "CAM-QA" }); assert.ok(e.ok && e.result.state === "found"); assert.equal(e.result.fields.find(x => x.key === "assignee")?.unavailable, true); assert.doesNotMatch(JSON.stringify(e), /unknown/);
});

test("original execution-only service rejects absent or foreign parent before reading items", async () => {
  const f = fixture(); f.strategy.listExecutions = async () => assert.fail("no child read");
  const r = await readCampaignExecutions({ ...f.ctx, store: f.strategy }, randomUUID()); assert.equal(r.ok, false); if (!r.ok) assert.equal(r.violations[0]?.code, "not_found");
  const denied = await readCampaignExecutions({ ...f.ctx, store: f.strategy, holder: { permissions: new Set() } }, f.campaign.id); assert.equal(denied.ok, false);
});

for (const kind of ["campaign", "execution"] as const) test(`${kind}: fresh rights, workspace and source failures are explicit`, async () => {
  const f = fixture(), input = { kind, term: "Known", ...(kind === "execution" ? { parentTerm: "CAM-QA" } : {}) };
  for (const ctx of [{ ...f.ctx, holder: { permissions: new Set< typeof PERM_CODES[number] >(["copilot.use"]) } }, { ...f.ctx, entitlement: { ...f.ctx.entitlement, workspace_id: randomUUID() } }, { ...f.ctx, holder: { permissions: new Set(PERM_CODES.filter(x => x !== "copilot.use")) } }]) assert.deepEqual(await readBasicLookup(ctx, input), { ok: false, error: "denied" });
  assert.deepEqual(await readBasicLookup({ ...f.ctx, strategyStore: undefined }, input), { ok: false, error: "unavailable" });
  f.strategy.listCampaigns = async () => { throw Error("private failure"); }; assert.deepEqual(await readBasicLookup(f.ctx, input), { ok: false, error: "unavailable" });
});

test("child backend failure is not an empty action; parent deletion between reads is honest missing parent", async () => {
  const f = fixture(), input = { kind: "execution", term: "Same action", parentTerm: "CAM-QA" };
  f.strategy.listExecutions = async () => { throw Error("private failure"); }; assert.deepEqual(await readBasicLookup(f.ctx, input), { ok: false, error: "unavailable" });
  f.strategy.getCampaign = async () => null; assert.deepEqual(await readBasicLookup(f.ctx, input), { ok: true, result: { state: "missing", kind: "execution", missingParent: true } });
});

test("malformed scope, parent and modes never acquire a source", async () => {
  const f = fixture(); f.ctx.strategyStore = () => assert.fail("no source");
  for (const patch of [{ mode: "list" }, { section: "contacts" }, { workspaceId: "other" }, { term: "" }, { term: "x".repeat(256) }, { id: "bad" }, { parentId: "bad", parentTerm: "CAM-QA" }, { parentId: randomUUID() }, { parentTerm: "" }]) assert.deepEqual(await readBasicLookup(f.ctx, { kind: "execution", term: "Known", ...patch }), { ok: false, error: "invalid_input" });
  assert.deepEqual(await readBasicLookup(f.ctx, { kind: "campaign", term: "Known", parentTerm: "CAM-QA" }), { ok: false, error: "invalid_input" });
});
