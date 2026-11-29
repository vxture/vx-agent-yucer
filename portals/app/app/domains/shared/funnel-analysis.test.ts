import { test } from "node:test";
import assert from "node:assert/strict";
import { ALL_COHORT, cohortAnalysis, cohortLeads, cohortPeriod, demandPaths, inventoryAnalysis, leadSource, type FunnelSnapshot } from "./funnel-analysis";
import type { LeadRecord } from "../signal/store";
import type { OpportunityRecord } from "../pipeline/store";
import type { ProjectRecord, InstalmentRecord } from "../delivery/store";
const date = (s: string) => new Date(s);
const lead = (id: string, over: Partial<LeadRecord> = {}): LeadRecord => ({ id, workspaceId: "ws", leadNo: `LEAD-${id}`, companyName: "Acme", contactName: null, accountId: "a", signalId: null, campaignId: null, score: null, ownerSub: "m1", status: "working", convertedOpportunityId: null, createdAt: date("2026-03-01"), ...over });
const deal = (id: string, over: Partial<OpportunityRecord> = {}): OpportunityRecord => ({ id, workspaceId: "ws", opportunityNo: `OPP-${id}`, name: "Migration", accountId: "a", planId: null, campaignId: null, territoryId: null, ownerSub: "m1", requirement: "Migrate", stage: "won", forecastCategory: "closed", amount: { amount: .1, currency: "CNY" }, probability: 100, expectedCloseAt: null, closedAt: date("2026-05-01"), status: "won", currency: "CNY", sourceProjectId: null, createdAt: date("2026-04-01"), contractTypeId: null, businessFormId: null, ...over });
const project = (id: string, over: Partial<ProjectRecord> = {}): ProjectRecord => ({ id, workspaceId: "ws", projectNo: id, name: "Rollout", opportunityId: "o1", accountId: "a", managerSub: null, contractAmount: null, health: "green", status: "delivered", currency: "CNY", endsAt: null, engagementType: "one_off", contractId: null, ...over });
const receipt = (id: string, projectId: string, over: Partial<InstalmentRecord> = {}): InstalmentRecord => ({ id, projectId, milestoneId: "m", sequence: 1, status: "settled", plannedAmount: { amount: .1, currency: "CNY" }, actualAmount: { amount: .1, currency: "CNY" }, dueAt: null, settledAt: date("2026-06-01"), ...over });
const snapshot = (over: Partial<FunnelSnapshot> = {}): FunnelSnapshot => ({ signals: [], leads: [], opportunities: [], projects: [], instalments: [], accounts: [{ id: "a", name: "Acme", region: "East" }], campaigns: [], exits: [], errors: {}, stageAge: {}, asOf: "2026-11-29T08:00:00Z", today: "2026-11-29", ...over });

test("registration periods use Beijing boundaries and reject invalid widening", () => {
  assert.equal(cohortPeriod("Y2026")?.start, date("2025-12-31T16:00:00Z").getTime());
  assert.equal(cohortPeriod("2026Q4")?.end, date("2026-12-31T16:00:00Z").getTime());
  assert.equal(cohortPeriod("2026Q0"), null);
  const data = snapshot({ leads: [lead("before", { createdAt: date("2025-12-31T15:59:59Z") }), lead("inside", { createdAt: date("2025-12-31T16:00:00Z") }), lead("end", { createdAt: date("2026-12-31T16:00:00Z") })] });
  assert.deepEqual(cohortLeads(data, { ...ALL_COHORT, period: "Y2026" }).map(l => l.id), ["inside"]);
  assert.deepEqual(cohortLeads(data, { ...ALL_COHORT, period: "invalid" }), []);
});
test("source categories retain frozen signal plus campaign lineage", () => {
  assert.equal(leadSource(lead("a")), "manual");
  assert.equal(leadSource(lead("a", { signalId: "s" })), "signal");
  assert.equal(leadSource(lead("a", { campaignId: "c" })), "campaign");
  const both = lead("a", { campaignId: "c", signalId: "s" });
  assert.equal(leadSource(both), "signal_campaign");
  assert.equal(cohortLeads(snapshot({ leads: [both] }), { ...ALL_COHORT, source: "campaign:c" }).length, 1);
  assert.equal(cohortLeads(snapshot({ leads: [both] }), { ...ALL_COHORT, source: "manual" }).length, 0);
});
test("current owner and readable customer region filter one common cohort", () => {
  const data = snapshot({ leads: [lead("one"), lead("two", { ownerSub: null, accountId: null }), lead("three", { ownerSub: "m2" })] });
  assert.deepEqual(cohortLeads(data, { ...ALL_COHORT, owner: "unowned" }).map(l => l.id), ["two"]);
  assert.deepEqual(cohortLeads(data, { ...ALL_COHORT, owner: "m2", region: "East" }).map(l => l.id), ["three"]);
  assert.deepEqual(cohortLeads(data, { ...ALL_COHORT, region: "unknown" }).map(l => l.id), ["two"]);
  assert.equal(cohortLeads(data, { ...ALL_COHORT, owner: "m2", region: "West" }).length, 0);
});
test("same-customer demands stay distinct and direct deals never join a cohort", () => {
  const data = snapshot({ leads: [lead("one"), lead("two")], opportunities: [deal("unrelated")] });
  const result = cohortAnalysis(data, ALL_COHORT);
  assert.equal(result.paths.length, 2); assert.equal(result.opportunities.length, 0); assert.equal(result.won, 0);
  assert.equal(inventoryAnalysis(data).stages.find(s => s.stage === "opportunity")?.reached, 1);
});
test("all follow-on stages stay attached to registration cohort, not their creation date", () => {
  const data = snapshot({ leads: [lead("l", { status: "converted", convertedOpportunityId: "o1" })], opportunities: [deal("o1", { createdAt: date("2027-01-01") })], projects: [project("p")], instalments: [receipt("r", "p")] });
  const result = cohortAnalysis(data, { ...ALL_COHORT, period: "2026Q1" });
  assert.equal(result.won, 1); assert.equal(result.delivered, 1); assert.equal(result.collected, 1);
});
test("many projects and instalments count one demand; unrelated direct projects stay out", () => {
  const data = snapshot({ leads: [lead("l", { status: "converted", convertedOpportunityId: "o1" })], opportunities: [deal("o1")], projects: [project("p1"), project("p2"), project("direct", { opportunityId: null })], instalments: [receipt("r1", "p1"), receipt("r2", "p1"), receipt("r3", "p2"), receipt("r4", "direct")] });
  const r = cohortAnalysis(data, ALL_COHORT);
  assert.equal(r.delivered, 1); assert.equal(r.collected, 1); assert.equal(r.projects.length, 2); assert.equal(r.instalments.length, 3);
  assert.deepEqual(r.amounts.received, [{ amount: .3, currency: "CNY" }]);
});
test("shared legacy deal links deduplicate object and money counts but keep demands", () => {
  const data = snapshot({ leads: [lead("a", { status: "converted", convertedOpportunityId: "o1" }), lead("b", { status: "converted", convertedOpportunityId: "o1" })], opportunities: [deal("o1")], projects: [project("p")], instalments: [receipt("r", "p")] });
  const r = cohortAnalysis(data, ALL_COHORT);
  assert.equal(r.converted, 2); assert.equal(r.won, 2); assert.equal(r.sharedLinks, 1);
  assert.equal(r.opportunities.length, 1); assert.equal(r.projects.length, 1); assert.equal(r.instalments.length, 1);
  assert.deepEqual(r.amounts.won, [{ amount: .1, currency: "CNY" }]);
});
test("a known converted lead with hidden downstream stays unknown rather than lost", () => {
  const data = snapshot({ leads: [lead("l", { status: "converted", convertedOpportunityId: "hidden" })], errors: { opportunity: "denied" } });
  const r = cohortAnalysis(data, ALL_COHORT);
  assert.equal(r.converted, 1); assert.equal(r.unknownLinks, 1); assert.equal(r.paths[0].fate, "downstreamUnknown");
});
test("open, ended and won deals have distinct current outcomes", () => {
  const data = snapshot({ leads: ["o1", "o2", "o3"].map((id, i) => lead(`l${i}`, { status: "converted", convertedOpportunityId: id })), opportunities: [deal("o1", { status: "open", stage: "qualify" }), deal("o2", { status: "lost", stage: "lost" }), deal("o3")] });
  assert.deepEqual(demandPaths(data, data.leads).map(p => p.fate), ["openDeal", "lostDeal", "won"]);
});
test("prepayments can be received before delivery; no false sequential funnel", () => {
  const data = snapshot({ leads: [lead("l", { status: "converted", convertedOpportunityId: "o1" })], opportunities: [deal("o1")], projects: [project("p", { status: "active" })], instalments: [receipt("r", "p")] });
  const r = cohortAnalysis(data, ALL_COHORT);
  assert.equal(r.collected, 1); assert.equal(r.delivered, 0); assert.equal(r.paths[0].fate, "collected");
});
test("cancelled project schedules do not inflate receipts", () => {
  const data = snapshot({ leads: [lead("l", { status: "converted", convertedOpportunityId: "o1" })], opportunities: [deal("o1")], projects: [project("p", { status: "cancelled" })], instalments: [receipt("r", "p")] });
  const r = cohortAnalysis(data, ALL_COHORT);
  assert.equal(r.projects.length, 1); assert.equal(r.collected, 0); assert.equal(r.instalments.length, 0);
});
test("receipt amount is actual settled money, separated by currency", () => {
  const data = snapshot({ leads: [lead("l", { status: "converted", convertedOpportunityId: "o1" })], opportunities: [deal("o1")], projects: [project("p")], instalments: [receipt("r1", "p"), receipt("r2", "p", { actualAmount: { amount: .2, currency: "CNY" } }), receipt("r3", "p", { actualAmount: { amount: 5, currency: "USD" } }), receipt("r4", "p", { status: "planned", actualAmount: null })] });
  assert.deepEqual(cohortAnalysis(data, ALL_COHORT).amounts.received, [{ amount: .3, currency: "CNY" }, { amount: 5, currency: "USD" }]);
});
test("unset opportunity amounts stay missing and are not invented zeros", () => {
  const data = snapshot({ leads: [lead("l", { status: "converted", convertedOpportunityId: "o1" })], opportunities: [deal("o1", { amount: null })] });
  const r = cohortAnalysis(data, ALL_COHORT); assert.equal(r.missingAmounts, 1); assert.deepEqual(r.amounts.won, []);
});
test("attention uses explicit schedule and current stage threshold, not lead age", () => {
  const leads = [lead("old", { ownerSub: null, nextFollowUpOn: null }), lead("today", { nextFollowUpOn: "2026-11-29" }), lead("future", { nextFollowUpOn: "2026-11-30", status: "qualified" }), lead("ended", { ownerSub: null, status: "disqualified", nextFollowUpOn: "2026-11-01" }), lead("done", { status: "converted", convertedOpportunityId: "o1" })];
  const data = snapshot({ leads, opportunities: [deal("o1", { status: "open" })], stageAge: { o1: { days: 31, limit: 30 } } });
  assert.deepEqual(demandPaths(data, leads).map(p => p.attention), [["unowned"], ["due"], ["qualified"], [], ["stalled"]]);
  data.stageAge = { o1: { days: 30, limit: 30 } }; assert.deepEqual(demandPaths(data, leads).at(-1)?.attention, []);
  data.stageAge = null; assert.deepEqual(demandPaths(data, leads).at(-1)?.attention, []);
});
test("only latest reasons of currently ended cohort objects survive", () => {
  const data = snapshot({ leads: [lead("ended", { status: "disqualified" }), lead("reopened")], exits: [
    { stage: "lead", subjectId: "ended", reasonCode: "no_budget", decidedAt: date("2026-01-01") },
    { stage: "lead", subjectId: "ended", reasonCode: "timing", decidedAt: date("2026-02-01") },
    { stage: "lead", subjectId: "reopened", reasonCode: "no_budget", decidedAt: date("2026-02-01") },
    { stage: "lead", subjectId: "hidden", reasonCode: "other", decidedAt: date("2026-02-01") },
  ] });
  const r = cohortAnalysis(data, ALL_COHORT);
  assert.deepEqual(r.reasons, [{ stage: "lead", reasonCode: "timing" }]); assert.equal(r.hasEnded, true); assert.deepEqual(r.missingReasons, []);
});
test("inventory retains independent units and never makes a mixed total", () => {
  const data = snapshot({ leads: [lead("l")], projects: [project("direct", { opportunityId: null })], instalments: [receipt("r1", "direct"), receipt("r2", "direct", { status: "planned" })] });
  const r = inventoryAnalysis(data);
  assert.equal(r.stages.find(s => s.stage === "lead")?.reached, 1);
  assert.equal(r.stages.find(s => s.stage === "project")?.reached, 1);
  assert.equal(r.stages.find(s => s.stage === "revenue")?.reached, 2);
  assert.equal("total" in r, false);
});
