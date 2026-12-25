import { test } from "node:test";
import assert from "node:assert/strict";
import { emptyMilestoneCreation, isMilestoneCreation, mergeMilestoneSuggestions, milestoneDraftFromInput, milestoneSuggestionPatch } from "./milestone-creation";
const choices = [{ id: "one", name: "Rollout", projectNo: "PRJ-1", nextSequence: 3 }, { id: "two", name: "Pilot", projectNo: "PRJ-2", nextSequence: 1 }];
test("supplied fields are zero-model and normalize only full dates and explicit sequences", () => {
  const local = milestoneDraftFromInput("\u65b0\u589e\u91cc\u7a0b\u7891\uff1b\u9879\u76ee\uff1aPRJ-1\uff1b\u540d\u79f0\uff1a\u90e8\u7f72\uff1b\u65e5\u671f\uff1a2027\u5e741\u67082\u65e5");
  assert.equal(local.literalOnly, true); assert.equal(local.patch.dueAt, "2027-01-02");
  const result = mergeMilestoneSuggestions(emptyMilestoneCreation, local.patch, new Set(), choices);
  assert.equal(result.projectId, "one"); assert.equal(result.sequence, "3");
  assert.deepEqual(milestoneDraftFromInput("name: Pilot; due: tomorrow; sequence: unknown").patch, { name: "Pilot" });
});
test("ambiguous names require a choice and do not guess a project or date", () => {
  assert.equal(mergeMilestoneSuggestions(emptyMilestoneCreation, { projectRef: "Rollout" }, new Set(), [...choices, { ...choices[0]!, id: "other" }]).projectId, "");
  assert.equal(milestoneDraftFromInput("\u65b0\u589e\u91cc\u7a0b\u7891").literalOnly, true);
  assert.equal(milestoneDraftFromInput("name: Pilot; due: 2027-02-30").patch.dueAt, undefined);
});
test("manual project, sequence, name and cleared date survive a late extraction", () => {
  const current = { ...emptyMilestoneCreation, projectId: "one", projectRef: "Rollout", sequence: "8", name: "Manual", dueAt: "" };
  assert.deepEqual(mergeMilestoneSuggestions(current, { projectRef: "Pilot", sequence: "1", name: "Late", dueAt: "2027-01-01", projectId: "injected" }, new Set(["projectId", "sequence", "name", "dueAt"]), choices), current);
  assert.deepEqual(mergeMilestoneSuggestions(current, { projectRef: "Pilot" }, new Set(["sequence"]), choices), current);
});
test("one extraction accepts literal strings only and never infers completion or acceptance", () => {
  const text = "Pilot finishes on 2027-01-02";
  const answer = JSON.stringify({ fields: { name: "Pilot", dueAt: "2027-01-02", sequence: "1", status: "done", acceptedBy: "buyer", projectId: "injected" } });
  assert.deepEqual(milestoneSuggestionPatch(answer, text), { name: "Pilot", dueAt: "2027-01-02" });
  assert.deepEqual(milestoneSuggestionPatch(answer, text, ["name", "dueAt"]), {});
});
test("explicit single-create intent excludes plan design, negation, batch and questions", () => {
  for (const text of ["\u65b0\u589e\u91cc\u7a0b\u7891", "add a milestone"]) assert.equal(isMilestoneCreation(text), true);
  for (const text of ["\u4e0d\u8981\u65b0\u589e\u91cc\u7a0b\u7891", "\u5982\u4f55\u521b\u5efa\u91cc\u7a0b\u7891", "\u6279\u91cf\u65b0\u589e\u91cc\u7a0b\u7891", "design a full project plan", "mark a milestone done"]) assert.equal(isMilestoneCreation(text), false);
});
