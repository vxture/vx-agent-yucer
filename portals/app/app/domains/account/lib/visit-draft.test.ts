import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { readVisitPlan } from "./visit";
import { emptyVisitCreation, isVisitCreation, mergeVisitSuggestions, validVisitLocal, visitCreationPlan, visitDraftFromInput, visitSuggestionPatch } from "./visit-draft";
const accounts = [{ id: "a", name: "\u534e\u4e1c\u96f6\u552e" }, { id: "b", name: "Acme" }];
test("literal arrangements are immediately editable and use real calendar dates", () => {
  const draft = visitDraftFromInput("\u65b0\u589e\u62dc\u8bbf\uff1b\u5ba2\u6237\uff1a\u534e\u4e1c\u96f6\u552e\uff1b\u4e3b\u9898\uff1a\u9700\u6c42\u6c9f\u901a\uff1b\u65f6\u95f4\uff1a2027-01-15 14:00\uff1b\u65f6\u957f\uff1a1\u5c0f\u65f6\uff1b\u65b9\u5f0f\uff1a\u4f19\u4f34\u534f\u540c\uff1b\u5bf9\u8c61\uff1a\u738b\u78ca\u3001\u674e\u660e\uff1b\u5730\u70b9\uff1a\u603b\u90e8\uff1b\u76ee\u6807\uff1a\u4e86\u89e3\u9700\u6c42", accounts);
  assert.equal(draft.literalOnly, true);
  assert.deepEqual(draft.patch, { companyName: "\u534e\u4e1c\u96f6\u552e", subject: "\u9700\u6c42\u6c9f\u901a", plannedAt: "2027-01-15T14:00", durationMinutes: "60", mode: "partner", attendeeNames: "\u738b\u78ca\u3001\u674e\u660e", location: "\u603b\u90e8", goal: "\u4e86\u89e3\u9700\u6c42" });
  for (const value of ["2027-02-29T10:00", "2027-01-15T25:00", "tomorrow"]) assert.equal(validVisitLocal(value), false);
  assert.equal(validVisitLocal("2028-02-29T14:00"), true);
  const invalid = visitDraftFromInput("\u4e3b\u9898\uff1a\u660e\u786e\uff1b\u65f6\u95f4\uff1a\u660e\u5929\uff1b\u65f6\u957f\uff1a900\u5206\u949f", accounts);
  assert.equal(invalid.patch.plannedAt, ""); assert.equal(invalid.patch.durationMinutes, ""); assert.equal(invalid.unresolved, true);
});
test("only a unique visible customer is selected; unknowns and ambiguity need human choice", () => {
  let value = mergeVisitSuggestions(emptyVisitCreation, { companyName: "\u534e\u4e1c\u96f6\u552e", subject: "\u6c9f\u901a" }, new Set(), accounts);
  assert.equal(value.accountId, "a");
  value = mergeVisitSuggestions(value, { companyName: "Unknown", accountId: "b" }, new Set(), accounts);
  assert.equal(value.accountId, ""); assert.equal(value.subject, "\u6c9f\u901a");
  assert.equal(mergeVisitSuggestions(emptyVisitCreation, { companyName: "Acme" }, new Set(), [...accounts, { id: "c", name: "Acme" }]).accountId, "");
  assert.equal(visitDraftFromInput("\u5b89\u6392\u4e00\u6b21\u62dc\u8bbf\u534e\u4e1c\u96f6\u552e", accounts).patch.subject, undefined);
});
test("a late patch preserves manual names and cleared optional fields", () => {
  const current = { ...emptyVisitCreation, accountId: "a", companyName: "\u534e\u4e1c\u96f6\u552e", subject: "Human subject", location: "" };
  const next = mergeVisitSuggestions(current, { companyName: "Acme", subject: "Late subject", location: "Old office", goal: "supplied goal" }, new Set(["accountId", "companyName", "subject", "location"]), accounts);
  assert.equal(next.accountId, "a"); assert.equal(next.companyName, "\u534e\u4e1c\u96f6\u552e"); assert.equal(next.subject, "Human subject"); assert.equal(next.location, ""); assert.equal(next.goal, "supplied goal");
});
test("model fields must be supplied literally; IDs, outcomes and invented times are ignored", () => {
  const patch = visitSuggestionPatch(JSON.stringify({ fields: { subject: "Scope review", goal: "invented", plannedAt: "2027-01-15 14:00", attendeeNames: "Alex", accountId: "foreign", status: "occurred" } }), "Meet Alex for Scope review");
  assert.deepEqual(patch, { subject: "Scope review", attendeeNames: "Alex" });
});
test("minimal draft retains unknowns and cannot masquerade as a confirmed visit", () => {
  const plan = visitCreationPlan({ ...emptyVisitCreation, subject: "Draft", accountId: randomUUID(), durationMinutes: "" }, randomUUID());
  assert.equal(plan.plannedAt, null); assert.equal(plan.location, null); assert.deepEqual(plan.attendees, []); assert.deepEqual(plan.goals, []); assert.deepEqual(plan.opportunityIds, []); assert.equal(plan.durationMinutes, 60);
  assert.deepEqual(readVisitPlan(plan), plan); assert.throws(() => readVisitPlan(plan, true), /visit_confirmation_incomplete/);
});
test("supplied people and goal become a draft with a Shanghai instant and no invented expected result", () => {
  const opportunityId = randomUUID();
  const plan = visitCreationPlan({ ...emptyVisitCreation, plannedAt: "2027-01-15T14:00", attendeeNames: "Alex\u3001Alex,Casey", goal: "Review supplied scope", mode: "partner" }, randomUUID(), opportunityId);
  assert.equal(plan.plannedAt, "2027-01-15T06:00:00.000Z"); assert.deepEqual(plan.opportunityIds, [opportunityId]); assert.equal(plan.attendees.length, 2); assert.equal(plan.goals[0]?.expectedResult, ""); assert.deepEqual(plan.partners, []); assert.deepEqual(readVisitPlan(plan), plan);
});
test("only explicit single visit creation uses the fast path", () => {
  for (const text of ["\u65b0\u589e\u62dc\u8bbf\uff1b\u4e3b\u9898\uff1a\u4ea4\u6d41", "\u5b89\u6392\u4e00\u6b21\u62dc\u8bbf", "Create a visit for Acme", "Schedule a visit"]) assert.equal(isVisitCreation(text), true, text);
  for (const text of ["\u4e0d\u8981\u65b0\u5efa\u62dc\u8bbf", "\u5982\u4f55\u5b89\u6392\u62dc\u8bbf", "\u6279\u91cf\u65b0\u589e\u62dc\u8bbf", "\u65b0\u589e\u5ba2\u6237\u5e76\u5b89\u6392\u62dc\u8bbf", "\u51c6\u5907\u62dc\u8bbf\u62a5\u544a", "\u5206\u6790\u62dc\u8bbf\u53cd\u9988"]) assert.equal(isVisitCreation(text), false, text);
});


test("later free text fills gaps without replacing prior manual choices; an explicit labeled instruction can revise them", () => {
  const answer = JSON.stringify({ fields: { subject: "Scope review", companyName: "Acme", attendeeNames: "Alex" } });
  assert.deepEqual(visitSuggestionPatch(answer, "Acme Scope review Alex", ["subject", "accountId"]), { attendeeNames: "Alex" });
  assert.equal(visitDraftFromInput("subject: Revised subject", accounts).patch.subject, "Revised subject");
});


test("relative scheduling opens the draft but never invents a date; supplied online arrangements remain visible", () => {
  assert.equal(isVisitCreation("\u5b89\u6392\u660e\u5929\u4e0b\u5348\u53bb\u62dc\u8bbf\u534e\u4e1c\u96f6\u552e"), true);
  assert.equal(visitDraftFromInput("\u5b89\u6392\u660e\u5929\u62dc\u8bbf\u534e\u4e1c\u96f6\u552e", accounts).patch.plannedAt, undefined);
  assert.equal(visitDraftFromInput("subject: Review; mode: online", accounts).patch.location, "online");
});
