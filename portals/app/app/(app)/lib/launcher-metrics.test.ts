import { test } from "node:test";
import assert from "node:assert/strict";
import { boardSourceFailed, launcherCount, launcherRevenueTargets, launcherAttainment, pendingQuoteOpportunities, readBoardSource } from "./launcher-metrics";
import { ok } from "../../domains/shared/result";
import type { TargetRecord } from "../../domains/planning/store";
const target = (patch: Partial<TargetRecord> = {}): TargetRecord => ({ id: "annual", workspaceId: "w", scopeType: "workspace", territoryId: null, ownerSub: null, period: "Y2027", metric: "revenue", targetValue: { unit: "money", amount: 20000000, currency: "CNY" }, status: "committed", planId: null, ...patch });
const now = new Date("2026-11-25T12:00:00Z");
test("revenue badge uses one period and hierarchy; auxiliary metrics cannot inflate it", () => {
  const rows = [target(), target({ id: "regional", scopeType: "territory", territoryId: "east" }), target({ id: "logos", metric: "new_logo", targetValue: { unit: "count", amount: 40 } })];
  assert.deepEqual(launcherRevenueTargets(rows, { kind: "workspace" }, now), [{ period: "Y2027", currency: "CNY", amount: 20000000 }]);
  assert.deepEqual(launcherRevenueTargets(rows, { kind: "own", sub: "someone", accountIds: [] }, now), []);
});
test("published revenue separates currencies, drafts and old targets", () => {
  const rows = [target({ period: "Y2025" }), target({ status: "draft" }), target({ targetValue: { unit: "money", amount: 100, currency: "USD" } }), target()];
  assert.equal(launcherRevenueTargets(rows, { kind: "workspace" }, now).length, 2);
  assert.deepEqual(launcherRevenueTargets(rows.slice(0,2), { kind: "workspace" }, now), []);
});
test("a failed source is unavailable while a measured empty list remains zero", async () => {
  const failed = await readBoardSource(async () => { throw new Error("private database detail"); });
  assert.equal(boardSourceFailed(failed), true);
  assert.equal(JSON.stringify(failed).includes("private"), false);
  const empty = await readBoardSource(async () => ok([]));
  assert.deepEqual(empty, ok([]));
  assert.equal(boardSourceFailed(empty), false);
});

test("quote approvals count visible deals once and exclude another member's lines", () => {
  const line = (opportunityId: string, approved = false) => ({ opportunityId, approved, needsApproval: true });
  assert.deepEqual(pendingQuoteOpportunities([line("visible"), line("visible"), line("foreign"), line("done", true)], [{ id: "visible" }, { id: "done" }]), ["visible"]);
});
const won = (amount: number, patch: Partial<import("../../domains/pipeline/store").OpportunityRecord> = {}) => ({ id: "won", status: "won", closedAt: new Date("2027-02-01"), amount: {unit:"money", currency:"CNY",amount}, currency:"CNY", territoryId: "east", ownerSub:"rep", ...patch } as import("../../domains/pipeline/store").OpportunityRecord);
test("attainment uses live wins at the same personal, regional and company scope as the page", () => {
  const targets = [target(), target({ id: "own", scopeType: "owner", ownerSub: "rep", targetValue: { unit: "money", currency: "CNY", amount: 100 } }), target({ id: "east", scopeType: "territory", territoryId: "east", targetValue: { unit: "money", currency: "CNY", amount: 1000 } })];
  const deals=[won(150),won(100,{id:"other",ownerSub:"other"})];
  assert.equal(launcherAttainment(targets,deals, { kind: "workspace" }, now)[0].ratio, 250/20000000);
  assert.equal(launcherAttainment(targets,deals, { kind: "own", sub: "rep", accountIds: [] }, now)[0].ratio, 1.5);
  assert.equal(launcherAttainment(targets,deals, { kind: "territory", territoryIds: ["east"], ownerSubs: [], accountIds: [], unplacedAccountIds: [] }, now)[0].ratio, .25);
  assert.deepEqual(launcherAttainment(targets,deals, { kind: "own", sub: "foreign", accountIds: [] }, now), []);
});
test("unknown amount, date or conflicting currency cannot create false progress", () => {
  for(const d of [won(1,{amount:null}),won(1,{closedAt:null}),won(1,{amount:{currency:"USD",amount:1},currency:"USD"})]) {
    assert.deepEqual(launcherAttainment([target()],[d],{kind:"workspace"},now),[]);
  }
  assert.equal(launcherAttainment([target()],[won(100,{closedAt:new Date("2026-01-01")})],{kind:"workspace"},now)[0].ratio,0);
  assert.deepEqual(launcherAttainment([target({targetValue:{unit:"money",currency:"CNY",amount:0}})],[],{kind:"workspace"},now),[]);
});
test("period selection skips past quarters and normalizes annual aliases", () => {
  const targets=[target({id:"q1",period:"2026Q1"}),target({id:"q4",period:"2026Q4"})];
  assert.equal(launcherRevenueTargets(targets,{kind:"workspace"},now)[0].period,"2026Q4");
  assert.equal(launcherRevenueTargets([...targets,target({period:"2026"})],{kind:"workspace"},now)[0].amount,20000000);
});
test("execution ratios preserve measured zero and use semantic tones", () => {
  assert.deepEqual(launcherCount(0,"Reviews",{total:10,kind:"pending"}),{value:"0",total:10,label:"Reviews",tone:"good"});
  assert.equal(launcherCount(1,"Reviews",{total:10,kind:"pending"}).tone,"warn");
  assert.equal(launcherCount(5,"Projects",{total:5,kind:"active"}).tone,"info");
  assert.equal(launcherCount(1,"Collections",{total:5,kind:"pending",overdue:true}).tone,"bad");
});
