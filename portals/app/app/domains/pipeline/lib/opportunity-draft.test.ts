import { test } from "node:test";
import assert from "node:assert/strict";
import { emptyOpportunityCreation, isOpportunityCreation, mergeOpportunitySuggestions, opportunityDraftFromInput, opportunitySuggestionPatch, suppliedOpportunityAmount, validCloseDate } from "./opportunity-draft";
const vocab = { accounts: [{ id: "a", name: "华东零售" }, { id: "b", name: "Other" }], territories: [{ id: "t", name: "华东", status: "active" }] };
test("explicit basic facts are immediately editable; unknown optional money and close date stay empty", () => {
  const parsed = opportunityDraftFromInput("新增商机；客户：华东零售；商机名称：门店巡检；需求：统一巡检记录", vocab);
  assert.equal(parsed.literalOnly, true);
  const value = mergeOpportunitySuggestions(emptyOpportunityCreation, parsed.patch, new Set(), vocab);
  assert.equal(value.accountId, "a"); assert.equal(value.name, "门店巡检"); assert.equal(value.requirement, "统一巡检记录"); assert.equal(value.amount, ""); assert.equal(value.expectedCloseAt, "");
  const nameOnly = opportunityDraftFromInput("新增商机门店巡检", vocab); assert.equal(nameOnly.literalOnly, true); assert.equal(nameOnly.patch.name, "门店巡检"); assert.equal(nameOnly.patch.requirement, undefined);
  const english = opportunityDraftFromInput("customer: Other, name: Inspection, need: Keep records", vocab); assert.equal(english.literalOnly, true); assert.equal(english.patch.requirement, "Keep records");
});
test("literal amount scaling and actual calendar dates never become guessed commercial facts", () => {
  for (const [raw, amount] of [["50万元", "500000"], ["100,000.50", "100000.5"], ["0", "0"]]) assert.equal(suppliedOpportunityAmount(raw!), amount);
  for (const raw of ["不清楚", "-1", "Infinity", "USD 20", "1.999"]) assert.equal(suppliedOpportunityAmount(raw), undefined);
  assert.equal(validCloseDate("2026-02-30"), false); assert.equal(validCloseDate("2027-01-31"), true);
  const parsed = opportunityDraftFromInput("名称：巡检；金额：100,000.50；预计成交：2027-01-31；销售区域：华东", vocab);
  assert.equal(parsed.patch.amount, "100000.5"); assert.equal(parsed.patch.expectedCloseAt, "2027-01-31");
});
test("unmatched or ambiguous customer names require human selection; manual changes and clears beat late fields", () => {
  const current = { ...emptyOpportunityCreation, accountId: "b", companyName: "Other", name: "Human", amount: "" };
  const patch = { companyName: "华东零售", name: "Late", amount: "900", territoryName: "华东" };
  const kept = mergeOpportunitySuggestions(current, patch, new Set(["name", "amount", "accountId", "companyName"]), vocab);
  assert.equal(kept.name, "Human"); assert.equal(kept.amount, ""); assert.equal(kept.accountId, "b"); assert.equal(kept.territoryId, "t");
  assert.equal(mergeOpportunitySuggestions(current, { companyName: "Unknown" }, new Set(), vocab).accountId, "");
  assert.equal(mergeOpportunitySuggestions(current, { companyName: "Other" }, new Set(), { ...vocab, accounts: [...vocab.accounts, { id: "c", name: "Other" }] }).accountId, "");
});
test("model suggestions contain only supplied basic facts, never inferred need, IDs, money or stage", () => {
  const answer = JSON.stringify({ fields: { name: "巡检", companyName: "华东零售", requirement: "Imagined procurement", amount: "90000", expectedCloseAt: "2027-12-01", accountId: "foreign", stage: "won" } });
  assert.deepEqual(opportunitySuggestionPatch(answer, "华东零售的巡检"), { name: "巡检", companyName: "华东零售" });
  assert.deepEqual(opportunitySuggestionPatch("not-json", "巡检"), {});
});
test("only explicit single opportunity creation takes the fast native route", () => {
  for (const text of ["新增商机", "为华东零售创建一个商机", "create an opportunity", "add a deal"]) assert.equal(isOpportunityCreation(text), true, text);
  for (const text of ["分析商机", "不要新增商机", "如何创建商机", "批量新增商机", "新增商机并创建客户", "新增产品", "add a deal and create a contract"]) assert.equal(isOpportunityCreation(text), false, text);
});
