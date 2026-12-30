import { test } from "node:test";
import assert from "node:assert/strict";
import { isCustomerCreation, isCustomerBasicsRequest, customerNameFromInput, mergeCustomerSuggestions, customerSuggestionPatch } from "./customer-draft";
import { REGISTRATION_FIELDS, REGISTRATION_DRAFT_FIELDS, type RegistrationDraftValues, type RegistrationVocab } from "./registration-draft";

test("single customer creation enters the native workflow while questions, refusals and multiple actions remain intact", () => {
  for (const text of ["\u589e\u52a0 \u897f\u5b89\u4e2d\u7b56\u6d4b\u7ed8\uff0c\u8fd9\u4e2a\u5ba2\u6237\uff0c\u5177\u4f53\u4fe1\u606f\u4f60\u6765\u67e5\u8be2", "Add a customer Acme", "\u7ed9\u6211\u6dfb\u52a0\u4e00\u4e2a\u5ba2\u6237\u3002\u516c\u53f8\uff1a\u5e86\u5b89\u5236\u51b7\u79d1\u6280\u6709\u9650\u516c\u53f8"]) assert.equal(isCustomerCreation(text), true, text);
  for (const text of ["\u5982\u4f55\u521b\u5efa\u5ba2\u6237", "\u4e0d\u8981\u521b\u5efa\u5ba2\u6237", "Create a customer and create a deal", "\u65b0\u5efa\u5ba2\u6237\u5e76\u521b\u5efa\u5546\u673a", "Analyze Acme", "do not add a customer"]) assert.equal(isCustomerCreation(text), false, text);
});

test("the initial editable name comes directly from the submitted name or company clause", () => {
  assert.equal(customerNameFromInput("Add a customer Acme and look up its details"), "Acme");
  assert.equal(customerNameFromInput("\u589e\u52a0 \u897f\u5b89\u4e2d\u7b56\u6d4b\u7ed8\uff0c\u8fd9\u4e2a\u5ba2\u6237\uff0c\u5177\u4f53\u4fe1\u606f\u4f60\u6765\u67e5\u8be2"), "\u897f\u5b89\u4e2d\u7b56\u6d4b\u7ed8");
  assert.equal(customerNameFromInput("\u7ed9\u6211\u6dfb\u52a0\u4e00\u4e2a\u5ba2\u6237\u3002\u516c\u53f8\uff1a\u5e86\u5b89\u5236\u51b7\u79d1\u6280\u6709\u9650\u516c\u53f8"), "\u5e86\u5b89\u5236\u51b7\u79d1\u6280\u6709\u9650\u516c\u53f8");
  assert.equal(customerNameFromInput("\u6dfb\u52a0\u4e00\u4e2a\u5ba2\u6237"), "");
});

test("late enrichment cannot replace a field the person edited while the request was running", () => {
  const current = { ...Object.fromEntries(REGISTRATION_FIELDS.map(key => [key, ""])), name: "Acme", website: "https://human.example" } as Record<typeof REGISTRATION_FIELDS[number], string>;
  const merged = mergeCustomerSuggestions(current, { website: "https://model.example", employeeCount: "42" }, new Set(["website"]));
  assert.equal(merged.website, "https://human.example"); assert.equal(merged.employeeCount, "42"); assert.equal(merged.name, "Acme");
});


test("field suggestions use actual choice IDs and normalize editable province, credit, website and zero employees", () => {
  const values = Object.fromEntries(REGISTRATION_DRAFT_FIELDS.map(key => [key, ""])) as RegistrationDraftValues;
  const vocab: RegistrationVocab = { industries: [{ id: "industry-1", name: "Surveying" }], regions: [], segments: [], customerTypes: [], customerSizes: [], customerNatures: [] };
  const patch = customerSuggestionPatch(JSON.stringify({ fields: { name: "Acme", industryId: "Surveying", province: "\u9655\u897f", creditCode: "91610131634021401M", website: "acme.example", employeeCount: 0, customerTypeId: "unknown-choice" } }), values, vocab, "Acme", []);
  assert.equal(patch.industryId, "industry-1"); assert.equal(patch.province, "\u9655\u897f\u7701");
  assert.equal(patch.creditCode, "91610131634021401M"); assert.equal(patch.website, "https://acme.example/");
  assert.equal(patch.employeeCount, "0"); assert.equal(patch.customerTypeId, undefined);
});

test("malformed or invalid individual values never damage other customer fields", () => {
  const values = Object.fromEntries(REGISTRATION_DRAFT_FIELDS.map(key => [key, ""])) as RegistrationDraftValues;
  const vocab: RegistrationVocab = { industries: [], regions: [], segments: [], customerTypes: [], customerSizes: [], customerNatures: [] };
  for (const text of ["null", "{}", '"unexpected"', '{"fields":null}']) assert.deepEqual(customerSuggestionPatch(text, values, vocab, "", []), {});
  const patch = customerSuggestionPatch(JSON.stringify({ fields: [
    { field: "employeeCount", value: -1 }, { field: "creditCode", value: "unknown" },
    { field: "website", value: "not a url" }, { field: "name", value: "Acme" },
    { field: "ownerSub", value: "other" }, { field: "province", value: false },
  ] }), values, vocab, "Acme", []);
  assert.deepEqual(patch, { name: "Acme" });
});


test("new customer intent and how-to questions cannot reuse the current customer's editor", () => {
  for (const text of ["Add a customer Acme and complete its details", "\u6dfb\u52a0Acme\u5ba2\u6237\u5e76\u8865\u5168\u8d44\u6599", "How to complete this customer details?", "Complete Acme company details", "\u5982\u4f55\u8865\u5168\u5ba2\u6237\u8d44\u6599"])
    assert.equal(isCustomerBasicsRequest(text), false, text);
  assert.equal(isCustomerBasicsRequest("Complete this customer details"), true);
  assert.equal(isCustomerBasicsRequest("\u8865\u5168\u5f53\u524d\u5ba2\u6237\u8d44\u6599"), true);
});


test("customer and lead creation together remain a generic multi-action request", () => {
  assert.equal(isCustomerCreation("Add a customer Acme and create a lead"), false);
});


test("a comma after the customer keyword retains the supplied agency name", () => {
  assert.equal(customerNameFromInput("增加一个客户，陕西生态环境信息中心，具体资料你来查询补充。"), "陕西生态环境信息中心");
  assert.equal(customerNameFromInput("增加一个客户，具体资料你来查询补充。"), "");
  assert.equal(customerNameFromInput("新增客户：陕西省环境信息中心（陕西省环境监控中心）"), "陕西省环境信息中心(陕西省环境监控中心)");
});

test("advice with a negative operation clause never opens the customer creation form", () => {
  for (const text of [
    "首次拜访客户时，怎样用三个简短问题了解信息系统维护需求？只给建议，不查询外部资料，不新增或修改任何记录。",
    "请解释客户管理，不新增客户，不修改资料。",
    "不添加客户，只给建议", "不创建客户", "怎样新增客户", "不要增加客户Acme",
  ]) assert.equal(isCustomerCreation(text), false, text);
  assert.equal(isCustomerCreation("增加一个客户，陕西省环境信息中心，只登记名称，不用查询。"), true);
});


test("negative advice cannot open the current customer's editor", () => {
  for (const text of ["只给建议，不修改当前客户资料", "不补全当前客户信息", "不要更新这个客户官网"]) assert.equal(isCustomerBasicsRequest(text), false, text);
  assert.equal(isCustomerBasicsRequest("补全当前客户资料，不用查询外部信息"), true);
});
