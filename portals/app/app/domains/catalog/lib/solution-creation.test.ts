import { test } from "node:test";
import assert from "node:assert/strict";
import { blankSolutionRow, isSolutionCreation, mergeSolutionSuggestions, sameSolutionCreation, solutionDraftFromInput, solutionSuggestionPatch, type SolutionCreationValues } from "./solution-creation";
const products = [{ id: "p1", name: "巡检软件", productCode: "PRD-001" }, { id: "p2", name: "培训服务", productCode: "PRD-002" }];
const empty = (): SolutionCreationValues => ({ name: "", summary: "", scenario: "", novelty: null, items: [blankSolutionRow()] });
test("explicit bundle maps only supplied names/codes and quantities without model selection", () => {
  const local = solutionDraftFromInput("新增方案；名称：门店组合；产品：巡检软件×2、PRD-002*1.5；摘要：减少重复录入");
  assert.equal(local.literalOnly, true);
  const merged = mergeSolutionSuggestions(empty(), local.patch, new Set(), products);
  assert.equal(merged.name, "门店组合"); assert.equal(merged.summary, "减少重复录入");
  assert.deepEqual(merged.items.map(i => [i.productId, i.quantity, i.optional]), [["p1", "2", false], ["p2", "1.5", false]]);
});
test("bare create, single quantity label and missing product facts stay usable local drafts", () => {
  assert.equal(solutionDraftFromInput("新增方案").literalOnly, true);
  const local = solutionDraftFromInput("方案名称：简单组合；产品：巡检软件；数量：2");
  assert.equal(local.literalOnly, true); assert.equal(local.patch.items?.[0]?.quantity, "2");
  const missing = mergeSolutionSuggestions(empty(), solutionDraftFromInput("名称：待补组合；产品：未知产品").patch, new Set(), products);
  assert.equal(missing.items[0]?.productId, ""); assert.equal(missing.items[0]?.productRef, "未知产品"); assert.equal(missing.items[0]?.quantity, "");
});
test("ambiguous names remain unresolved; an exact unique product code resolves", () => {
  const duplicate = [...products, { ...products[0]!, id: "p3", productCode: "PRD-003" }];
  for (const [ref, id] of [["巡检软件", ""], ["prd-001", "p1"]]) {
    const merged = mergeSolutionSuggestions(empty(), { items: [{ ...blankSolutionRow(), productRef: ref!, quantity: "2" }] }, new Set(), duplicate);
    assert.equal(merged.items[0]?.productId, id);
  }
});
test("late text/composition cannot replace human corrections, removals or clears", () => {
  const current = { ...empty(), name: "人工名称", summary: "", items: [{ ...blankSolutionRow(), productId: "p2", quantity: "3" }] };
  const merged = mergeSolutionSuggestions(current, { name: "旧名称", summary: "迟到摘要", items: [{ ...blankSolutionRow(), productRef: "巡检软件", quantity: "2" }] }, new Set(["name", "summary", "items"]), products);
  assert.deepEqual(merged, current);
});
test("extracted values must occur in input; fabricated products and IDs are ignored", () => {
  const text = "组合叫门店巡检；巡检软件用2套；用于减少重复录入";
  const patch = solutionSuggestionPatch(JSON.stringify({ fields: { name: "门店巡检", summary: "减少重复录入", scenario: "虚构场景", status: "retired", items: [{ productRef: "巡检软件", productId: "foreign", quantity: 2, optional: true, note: "猜测" }, { productRef: "编造产品", quantity: 8 }] } }), text);
  assert.equal(patch.name, "门店巡检"); assert.equal(patch.scenario, undefined);
  assert.deepEqual(patch.items, [{ productId: "", productRef: "巡检软件", quantity: "2", optional: false, note: "" }]);
  assert.deepEqual(solutionSuggestionPatch('{"fields":{"name":"门店巡检","items":[{"productRef":"巡检软件","quantity":1}]}}', text, ["name"]), { items: [{ ...blankSolutionRow(), productRef: "巡检软件" }] });
});
test("unknown, missing and unreported quantities are not guessed as one", () => {
  for (const quantity of [undefined, 1, 0, -1, 3]) {
    const patch = solutionSuggestionPatch(JSON.stringify({ fields: { items: [{ productRef: "巡检软件", quantity }] } }), "巡检软件用20套");
    assert.equal(patch.items?.[0]?.quantity, "");
  }
});
test("creation routing avoids negative, instructional, other entity and bulk requests", () => {
  for (const text of ["新增方案", "帮我创建一个解决方案；名称：巡检", "create a solution"]) assert.equal(isSolutionCreation(text), true, text);
  for (const text of ["不要新增方案", "如何新增方案", "批量新增方案", "新增产品", "查看方案", " "]) assert.equal(isSolutionCreation(text), false, text);
});
test("retry equality normalizes text and row order, never changed quantities or missing lines", () => {
  const base = { solution: { name: "组合", summary: null, scenario: null, status: "active" }, items: [{ productId: "p1", quantity: 1 }, { productId: "p2", quantity: 2, optional: true }] };
  assert.equal(sameSolutionCreation(base, { ...base, solution: { ...base.solution, name: " 组合 ", summary: "" }, items: [...base.items].reverse() }), true);
  assert.equal(sameSolutionCreation(base, { ...base, items: [base.items[0]!] }), false);
  assert.equal(sameSolutionCreation(base, { ...base, items: [{ productId: "p1", quantity: 3 }, base.items[1]!] }), false);
});
