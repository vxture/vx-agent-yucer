import assert from "node:assert/strict";
import { test } from "node:test";
import { taskAnswer } from "./task-answer";
import { mergeForm } from "./business-form";

test("existing published records and Markdown survive operation-status verification", () => {
  const analysis = "## \u5e02\u573a\u63a8\u8fdb\n\n\u5df2\u53d1\u5e03\u6218\u7565\u4ecd\u5728\u6267\u884c\u3002\n\n| Status | Count |\n| --- | --- |\n| published | 2 |\n\n\u5efa\u8bae\u4f18\u5148\u6838\u5bf9\u8fdb\u5ea6\u3002";
  const answer = taskAnswer(analysis, { forms: 0, verifiedReceipt: false, truncated: true });
  assert.ok(answer.includes(analysis));
  assert.match(answer, /\u672a\u751f\u6210\u8868\u5355\u8349\u7a3f/);
  assert.doesNotMatch(answer, /\u5df2\u4fdd\u7559\u5f53\u524d\u5206\u6790\u4e0e\u8349\u7a3f/);
  for (const text of ["I reviewed the published strategy and recommend checking progress.", "\u672c\u6b21\u5206\u6790\u5df2\u53d1\u5e03\u6218\u7565\uff0c\u4ecd\u9700\u8ddf\u8fdb\u6267\u884c\u3002"]) {
    assert.ok(taskAnswer(text, { forms: 0, verifiedReceipt: false }).includes(text));
  }
});
test("unsupported first-person completion is removed locally without deleting findings", () => {
  for (const claim of ["\u6211\u5df2\u6210\u529f\u4fdd\u5b58\u5ba2\u6237\u3002", "I successfully published the plan. ", "\u5df2\u4e3a\u60a8\u521b\u5efa\u5ba2\u6237\u3002"]) {
    const answer = taskAnswer(`${claim}## Findings\n\nVerified needs remain unmet.`, { forms: 1, verifiedReceipt: false });
    assert.ok(!answer.includes(claim.trim()));
    assert.match(answer, /## Findings\n\nVerified needs remain unmet\./);
    assert.match(answer, /1 \u4efd\u5f85\u590d\u6838\u8868\u5355/);
    assert.match(answer, /\u672a\u4fdd\u5b58\u6216\u53d1\u5e03/);
  }
});
test("draft finalization reports actual zero forms and never asserts business success from receipt presence", () => {
  const empty = taskAnswer("", { forms: 0, verifiedReceipt: false, finalized: true });
  assert.match(empty, /\u672a\u751f\u6210\u8868\u5355\u8349\u7a3f/);
  const receipt = taskAnswer("We have not saved this draft.\n\nFindings remain.", { forms: 1, verifiedReceipt: true });
  assert.match(receipt, /We have not saved this draft/);
  assert.match(receipt, /Findings remain/);
  const checked = taskAnswer("I successfully saved the record. Findings remain.", { forms: 1, verifiedReceipt: true });
  assert.doesNotMatch(checked, /I successfully saved/);
  assert.match(checked, /\u5b9e\u9645\u4fdd\u5b58\u6216\u53d1\u5e03\u72b6\u6001\u8bf7\u4ee5\u6267\u884c\u6e05\u5355\u4e3a\u51c6/);
});

test("native preparation failures explain the required next input without exposing raw error codes or claiming a save", () => {
  for (const [module, code, expected] of [
    ["project", "change_reason_required", "\u53d8\u66f4\u539f\u56e0"],
    ["project", "invalid_form_relation", "\u539f\u6709\u91cc\u7a0b\u7891"],
    ["instalment", "invalid_form_relation", "\u5173\u8054\u7684\u5ba2\u6237\u3001\u5546\u673a\u6216\u9879\u76ee"],
    ["project", "done_needs_completion", "\u5b9e\u9645\u5b8c\u6210\u65e5\u671f"],
    ["project", "completion_needs_done", "\u72b6\u6001\u4e0d\u4e00\u81f4"],
    ["project", "saved_target_required", "\u73b0\u6709\u8bb0\u5f55"],
    ["account", "permission_denied", "\u6838\u5bf9\u6743\u9650"],
    ["account", "source_unavailable", "\u53ef\u8bbf\u95ee\u7684\u8bb0\u5f55"],
    ["opportunity", "form_action_fields_mixed", "\u72ec\u7acb\u8c03\u6574"],
    ["project", "invalid_form_fields", "\u5fc5\u586b\u5185\u5bb9"],
    ["unknown", "private_customer_detail", "\u6838\u5bf9\u8f93\u5165"],
  ]) {
    const failure = { module: module!, code: code! };
    const answer = taskAnswer("The requested change remains pending.", { forms: 0, verifiedReceipt: false, formFailures: [failure, failure] });
    assert.match(answer, /\u672a\u751f\u6210\u8868\u5355\u8349\u7a3f/); assert.ok(answer.includes(expected!));
    assert.equal(answer.split("- ").length, 2); assert.ok(!answer.includes(code!));
    assert.doesNotMatch(answer, /\u5df2\u6210\u529f\u4fdd\u5b58/);
  }
});

test("partial outcomes name the actual prepared drafts and keep input gaps separate from a business save", async()=>{
  const {mergeForm}=await import("./business-form");
  const answer=taskAnswer("",{forms:1,verifiedReceipt:false,finalized:true,preparedForms:[mergeForm(null,"account",null,{name:"Requested company"})],formFailures:[{module:"account",code:"invalid_form_evidence"}],unavailableContext:["个人记忆"]});
  assert.match(answer,/Requested company/);assert.match(answer,/待你确认的修改/);
  assert.match(answer,/可选资料可在登记后补充/);assert.match(answer,/未保存或发布/);
  assert.match(answer,/来源尚未核实/);assert.match(answer,/个人记忆.*检索暂不可用/);
});


test("existing-customer lookup returns verified links even without model acknowledgement and rejects unsafe routes",()=>{
  const href="/account/00000000-0000-4000-a000-000000000001";
  const answer=taskAnswer("",{forms:0,verifiedReceipt:false,existingCustomers:[{name:"Original [Company]",href},{name:"Private route",href:"//evil.example/"}],customerSelectionRequired:true});
  assert.ok(answer.includes(href));assert.match(answer,/请先选择/);assert.doesNotMatch(answer,/evil.example|Private route|\[Company\]/);
});

test("budget-limited preparation cannot claim fields that are absent from the actual draft", async () => {
  const { mergeForm } = await import("./business-form");
  const answer = taskAnswer("Draft updated: website https://invented.example/ and credit code GUESSED_CODE are filled.", {
    forms: 1, verifiedReceipt: false, truncated: true, preparedForms: [mergeForm(null, "account", null, { name: "Confirmed Company" })],
  });
  assert.match(answer, /Confirmed Company/); assert.doesNotMatch(answer, /invented\.example|GUESSED_CODE|website.*filled/);
});

test("a verified source mismatch still delivers the focused entity question alongside its retained basic draft", async () => {
  const { mergeForm } = await import("./business-form");
  const question = "Sources name Candidate Company. Is this the intended legal entity?";
  const answer = taskAnswer(question, { forms: 1, verifiedReceipt: false, truncated: true,
    preparedForms: [mergeForm(null, "account", null, { name: "Original shorthand" })],
    formFailures: [{ module: "account", code: "invalid_form_evidence" }],
  });
  assert.match(answer, /Candidate Company/); assert.ok(answer.includes("Is this the intended legal entity?"));
  assert.match(answer, /Original shorthand/);
});


test("queued business work uses receipt-owned status instead of stale unsaved or repeat-confirmation claims", () => {
  const form = mergeForm(null, "account", crypto.randomUUID(), {website: "https://example.com"});
  for (const answer of ["请确认后保存。保留已查到的官网。", "Ready for your authorization. Website is sourced."]) {
    const result = taskAnswer(answer, {forms: 1, verifiedReceipt: false, executionQueued: true, preparedForms: [form]});
    assert.doesNotMatch(result, /未保存|请确认|Ready for your authorization|复核并保存/);
    assert.match(result, /执行结果/); assert.match(result, /官网|Website is sourced/);
  }
});
