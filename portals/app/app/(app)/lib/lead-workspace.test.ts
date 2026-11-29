import { test } from "node:test";
import assert from "node:assert/strict";
import { filterLeads, leadNext, type LeadWorkspaceRow } from "./lead-workspace";
const rows = [
  { id: "one", status: "new" as const, ownerSub: null, nextFollowUpOn: "2026-11-29", displaySubject: "Upgrade", accountName: "Shared client", companyName: "Shared client", leadNo: "LEAD-001" },
  { id: "two", status: "qualified" as const, ownerSub: "rep", accountId: "same", nextFollowUpOn: null, displaySubject: "Mobile work", companyName: "Shared client", leadNo: "LEAD-002" },
  { id: "three", status: "converted" as const, nextFollowUpOn: "2026-11-28", companyName: "Legacy", leadNo: "LEAD-003" },
].map(row => ({ workspaceId: "ws", contactName: null, accountId: null, signalId: null, campaignId: null, score: null, ownerSub: null, convertedOpportunityId: null, createdAt: new Date("2026-11-20"), displaySubject: null, displaySummary: null, sourceDerived: false, accountName: null, region: null, sourceLabel: "Direct", sourceHref: null, opportunityVisible: false, attribution: null, exitReason: null, ...row })) satisfies LeadWorkspaceRow[];
test("all resets the actionable queues and two demands retain separate identities", () => {
  assert.equal(filterLeads(rows, "all", "", "2026-11-29").length, 3);
  assert.equal(filterLeads(rows, "due", "", "2026-11-29").length, 1);
  assert.equal(filterLeads(rows, "unowned", "", "2026-11-29").length, 1);
  assert.equal(filterLeads(rows, "qualified", "", "2026-11-29").length, 1);
  assert.equal(filterLeads(rows, "all", "Shared client", "2026-11-29").length, 2);
});
test("next action explains the actual blocker without reopening terminal leads", () => {
  assert.equal(leadNext(rows[0]), "needOwner"); assert.equal(leadNext(rows[1]), "ready"); assert.equal(leadNext(rows[2]), "final");
});
