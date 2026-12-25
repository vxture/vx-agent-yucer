import { test } from "node:test";
import assert from "node:assert/strict";
import { emptyInstalmentCreation, instalmentDraftFromInput, instalmentSuggestionPatch, mergeInstalmentSuggestions, isInstalmentCreation } from "./instalment-creation";
const choices = { projects: [{ id: "p", name: "Rollout", projectNo: "PRJ-1", currency: "CNY" }, { id: "q", name: "Other", projectNo: "PRJ-2", currency: "USD" }], milestones: [{ id: "m", projectId: "p", name: "Pilot", sequence: 1 }, { id: "n", projectId: "q", name: "Pilot", sequence: 1 }] };
test("explicit project, gate and supplied amount fill immediately; date remains optional", () => {
  const local = instalmentDraftFromInput("new instalment; project: PRJ-1; milestone: Pilot; amount: 125.50");
  assert.equal(local.literalOnly, true);
  const result = mergeInstalmentSuggestions(emptyInstalmentCreation, local.patch, new Set(), choices);
  assert.equal(result.projectId, "p"); assert.equal(result.milestoneId, "m"); assert.equal(result.currency, "CNY"); assert.equal(Number(result.plannedAmount), 125.5); assert.equal(result.dueAt, "");
});
test("ambiguity and percentages do not invent projects, gates or money", () => {
  const ambiguous = { ...choices, milestones: [...choices.milestones, { ...choices.milestones[0]!, id: "duplicate" }] };
  assert.equal(mergeInstalmentSuggestions(emptyInstalmentCreation, { projectRef: "Rollout", milestoneRef: "Pilot" }, new Set(), ambiguous).milestoneId, "");
  assert.equal(instalmentDraftFromInput("amount: 30%; due: tomorrow").patch.plannedAmount, undefined);
  assert.equal(instalmentDraftFromInput("due: 2027-02-30").patch.dueAt, undefined);
  assert.deepEqual(instalmentSuggestionPatch('{"fields":{"plannedAmount":"30","status":"settled","actualAmount":"100"}}', "use 30% after the milestone"), {});
  assert.deepEqual(instalmentSuggestionPatch('{"fields":{"plannedAmount":"100"}}', "due on 2027-01-01; 100 days"), {});
  assert.equal(instalmentSuggestionPatch('{"fields":{"plannedAmount":"100"}}', "amount is 100").plannedAmount, "100");
});
test("manual project, gate, amount, currency and date clear beat late suggestions", () => {
  const current = { ...emptyInstalmentCreation, projectId: "p", projectRef: "Rollout", milestoneId: "m", milestoneRef: "Pilot", plannedAmount: "12.30", currency: "USD", dueAt: "" };
  assert.deepEqual(mergeInstalmentSuggestions(current, { projectRef: "Other", milestoneRef: "Pilot", plannedAmount: "900", currency: "CNY", dueAt: "2027-01-01", projectId: "injected" }, new Set(["projectId", "projectRef", "milestoneId", "plannedAmount", "currency", "dueAt"]), choices), current);
  const selected = mergeInstalmentSuggestions(current, { projectRef: "Other" }, new Set(["milestoneId"]), choices); assert.equal(selected.projectId, "p"); assert.equal(selected.milestoneId, "m");
});
test("single creation intent excludes questions, batch, receipts and full planning", () => {
  for (const text of ["new instalment", "add a collection plan", "\u65b0\u589e\u56de\u6b3e\u8ba1\u5212"]) assert.equal(isInstalmentCreation(text), true);
  for (const text of ["how to add a collection plan", "bulk new instalment", "record receipt", "design the full collection strategy"]) assert.equal(isInstalmentCreation(text), false);
});
