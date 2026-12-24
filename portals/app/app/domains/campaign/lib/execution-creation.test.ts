import { test } from "node:test";
import assert from "node:assert/strict";
import { emptyExecutionCreation as empty, executionDraftFromInput as parse, executionSuggestionPatch as model, isExecutionCreation as intent, mergeExecutionSuggestions as merge } from "./execution-creation";
const choices = { campaigns: [{ id: "c1", name: "Spring", status: "draft" }, { id: "c2", name: "Ended", status: "completed" }], members: [{ sub: "alex", name: "Alex" }] };
test("single execution intent differs from campaigns, questions and multiple business writes", () => {
  for (const text of ["\u65b0\u589e\u6d3b\u52a8\u6267\u884c\u9879\uff1b\u6240\u5c5e\u6d3b\u52a8\uff1aSpring\uff1b\u6807\u9898\uff1a\u51c6\u5907\u540d\u5355", "\u5e2e\u6211\u6dfb\u52a0\u4e00\u4e2a\u6267\u884c\u9879", "Create a campaign execution item"]) assert.equal(intent(text), true, text);
  for (const text of ["\u65b0\u589e\u8425\u9500\u6d3b\u52a8", "\u5982\u4f55\u6dfb\u52a0\u6267\u884c\u9879", "\u4e0d\u8981\u65b0\u589e\u6267\u884c\u9879", "\u6279\u91cf\u521b\u5efa\u591a\u4e2a\u6267\u884c\u9879", "\u521b\u5efa\u5ba2\u6237\u5e76\u65b0\u589e\u6267\u884c\u9879", "Create a customer and add an execution", "\u5206\u6790\u6d3b\u52a8\u6548\u679c"]) assert.equal(intent(text), false, text);
});
test("literal facts fill immediately; invalid optional dates and types stay unfilled", () => {
  assert.equal(parse("new execution item").literalOnly, true);
  const r = parse("\u65b0\u589e\u6267\u884c\u9879\uff1b\u6240\u5c5e\u6d3b\u52a8\uff1aSpring\uff1b\u6807\u9898\uff1a\u6574\u7406\u540d\u5355\uff1b\u7c7b\u578b\uff1a\u5185\u5bb9\uff1b\u8d1f\u8d23\u4eba\uff1aAlex\uff1b\u622a\u6b62\u65e5\u671f\uff1a2027-03-10");
  assert.equal(r.literalOnly, true); assert.equal(r.patch.title, "\u6574\u7406\u540d\u5355"); assert.equal(r.patch.actionType, "content"); assert.equal(r.patch.dueAt, "2027-03-10");
  const bad = parse("\u6807\u9898\uff1a\u6574\u7406\u540d\u5355\uff1b\u622a\u6b62\u65e5\u671f\uff1a2027-02-30\uff1b\u7c7b\u578b\uff1a\u672a\u77e5");
  assert.equal(bad.literalOnly, true); assert.equal(bad.unresolved, true); assert.equal(bad.patch.dueAt, ""); assert.equal(bad.patch.actionType, undefined);
  assert.equal(parse("\u6807\u9898\uff1a\u6574\u7406\u540d\u5355\uff1b\u622a\u6b62\u65e5\u671f\uff1a\u4e0b\u5468\u4e8c").patch.dueAt, "");
  assert.equal(parse("\u8bf7\u65b0\u589e\u6267\u884c\u9879 \u6574\u7406\u9080\u8bf7\u540d\u5355").patch.title, "\u6574\u7406\u9080\u8bf7\u540d\u5355");
});
test("model suggestions cannot invent IDs, dates, status or replace manual fields", () => {
  const patch = model(JSON.stringify({ fields: { title: "Prepare invitations", actionType: "content", assigneeName: "Alex", dueAt: "2027-03-10", campaignId: "invented", status: "done" } }), "Prepare invitations content Alex", ["title"]);
  assert.deepEqual(patch, { actionType: "content", assigneeName: "Alex" });
  assert.equal(model('{"fields":{"assigneeName":"Alex"}}', "Alex", ["assigneeSub"]).assigneeName, undefined);
});
test("unique active references bind while late responses preserve manual edits and clears", () => {
  const filled = merge(empty, { campaignName: "Spring", assigneeName: "Alex" }, new Set(), choices);
  assert.equal(filled.campaignId, "c1"); assert.equal(filled.assigneeSub, "alex");
  const manual = merge({ ...filled, title: "Manual", dueAt: "", assigneeSub: "", assigneeName: "" }, { title: "Late", dueAt: "2027-03-10", assigneeName: "Alex" }, new Set(["title", "dueAt", "assigneeSub"]), choices);
  assert.equal(manual.title, "Manual"); assert.equal(manual.dueAt, ""); assert.equal(manual.assigneeSub, "");
  assert.equal(merge(empty, { campaignName: "Ended" }, new Set(), choices).campaignId, "");
  assert.equal(merge(empty, { campaignName: "Spring" }, new Set(), { ...choices, campaigns: [...choices.campaigns, { id: "duplicate", name: "Spring", status: "active" }] }).campaignId, "");
});
