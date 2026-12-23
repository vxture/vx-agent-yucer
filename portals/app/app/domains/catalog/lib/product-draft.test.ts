import { test } from "node:test";
import assert from "node:assert/strict";
import { emptyProductCreation, isProductCreation, mergeProductSuggestions, productDraftFromInput, productSuggestionPatch, type ProductCreationVocabulary } from "./product-draft";
const vocab: ProductCreationVocabulary = {
  units: [{ id: "set", name: "套" }, { id: "seat", name: "seat" }],
  types: [{ id: "software", name: "软件", parentId: null, status: "active" }, { id: "old", name: "旧分类", parentId: null, status: "retired" }],
};
test("literal product name and supplied configured unit fill without inference; unknown required unit remains a choice", () => {
  const literal = productDraftFromInput("新增产品；产品名称：门店巡检软件；单位：套；分类：软件；新旧属性：新产品", vocab);
  assert.equal(literal.literalOnly, true); assert.deepEqual(literal.patch, { name: "门店巡检软件", unitId: "set", typeId: "software", novelty: "new" });
  for (const text of ["新增产品门店巡检", "产品名称：门店巡检", "name: Store inspection"]) {
    const draft = productDraftFromInput(text, vocab); assert.equal(draft.literalOnly, true); assert.ok(draft.patch.name); assert.equal(draft.patch.unitId, undefined);
  }
  const unknown = productDraftFromInput("名称：Store inspection；单位：未知单位；分类：旧分类", vocab);
  assert.equal(unknown.literalOnly, true); assert.equal(unknown.patch.unitId, ""); assert.equal(unknown.patch.typeId, "");
  assert.equal(productDraftFromInput("产品名称：" + "A".repeat(81), vocab).patch.name, undefined);
  assert.equal(productDraftFromInput("这款产品叫门店巡检，采用套为单位", vocab).literalOnly, false);
});
test("adjacent labels and duplicate names never map a guessed unit or type", () => {
  assert.deepEqual(productDraftFromInput("name: Inspection unit: seat category: 软件", vocab).patch, { name: "Inspection", unitId: "seat", typeId: "software" });
  assert.equal(productDraftFromInput("名称：巡检；单位：套", { ...vocab, units: [...vocab.units, { id: "duplicate", name: "套" }] }).patch.unitId, "");
});
test("explicit new product intent routes directly while questions, edits and multi-business commands stay in normal conversation", () => {
  for (const text of ["新增产品门店巡检", "创建一个产品；名称：巡检", "Add a product Store inspection"]) assert.equal(isProductCreation(text), true, text);
  for (const text of ["如何新增产品", "不要添加产品", "批量新增产品", "修改产品门店巡检", "新建产品并创建客户", "创建方案并新增产品", "Add a product and create a deal"]) assert.equal(isProductCreation(text), false, text);
});
test("model output accepts supplied text and configured names, ignores opaque IDs, status, price and invented facts", () => {
  const answer = JSON.stringify({ fields: { name: "Inspection", unit: "套", category: "软件", novelty: "new", unitId: "foreign", statusId: "retired", productCode: "overwrite", price: 10 } });
  assert.deepEqual(productSuggestionPatch(answer, "新产品Inspection使用套，软件分类", emptyProductCreation, vocab), { name: "Inspection", unitId: "set", typeId: "software", novelty: "new" });
  assert.deepEqual(productSuggestionPatch(answer, "Inspection", emptyProductCreation, vocab), { name: "Inspection" });
  assert.deepEqual(productSuggestionPatch("bad-json", "Inspection", emptyProductCreation, vocab), {});
  assert.deepEqual(productSuggestionPatch('{"fields":{"name":"Invented","unit":"unknown","category":"旧分类"}}', "Inspection", emptyProductCreation, vocab), {});
});
test("manual edits and clearing a field survive late suggestions while useful untouched values apply", () => {
  const values = { ...emptyProductCreation, name: "Human", unitId: "seat", typeId: "", novelty: "existing" as const };
  const kept = mergeProductSuggestions(values, { name: "Late", unitId: "set", typeId: "software", novelty: "new" }, new Set(["name", "unitId", "typeId"]), vocab);
  assert.deepEqual(kept, { ...values, novelty: "new" });
  assert.deepEqual(mergeProductSuggestions(values, { typeId: "old", unitId: "foreign" }, new Set(), vocab), values);
});
