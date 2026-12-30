import assert from "node:assert/strict";
import { test } from "node:test";
import { directBusinessIntent, creationReady, DIRECT_CREATION_RULE } from "./direct-creation";
import { directStartRequest } from "./direct-request";

test("the original compound instruction retains all requested customer fields and its current target", () => {
  const text = "把当前客户的级别修改为关键级，省份填写为陕西省。";
  const intent = directBusinessIntent(text)!;
  assert.equal(intent.businessOperation?.key, "account.profile");
  assert.deepEqual(intent.fields, { tier: "关键级", province: "陕西省", targetRef: "当前" });
  const id = crypto.randomUUID(), requestId = crypto.randomUUID();
  assert.deepEqual(directStartRequest(text, requestId, { kind: "account", id }), { action: "start", text, requestId, target: { kind: "account", id } });
  assert.equal(directStartRequest(text, requestId, { kind: "opportunity", id })?.target, undefined);
});

test("named and compound changes preserve fields, reject extra operations, and respect draft-only language", () => {
  const intent = directBusinessIntent("客户 ACC-0045 的员工人数改为 30，省份填写为陕西省，先别保存")!;
  assert.equal(intent.perform, false);
  assert.deepEqual(intent.businessOperation?.fields, ["employeeCount", "province"]);
  assert.equal(intent.fields?.employeeCount, "30");
  assert.equal(intent.fields?.province, "陕西省");
  for (const text of ["怎样把当前客户的级别修改为关键级，省份填写为陕西省？", "不要把当前客户的级别修改为关键级，省份填写为陕西省", "原文：把当前客户的级别修改为关键级，省份填写为陕西省"]) assert.equal(directBusinessIntent(text), null, text);
  assert.equal(directBusinessIntent("客户 ACC-0045 的级别改为关键级，省份填写为陕西省")?.businessOperation?.originalTarget, "ACC-0045");
});

test("a strategic designation asks for its operating facts together rather than inventing them", () => {
  const intent = directBusinessIntent("把当前客户的级别改为战略级，省份填写为陕西省")!;
  const state = creationReady({ ruleVersion: DIRECT_CREATION_RULE, requestId: crypto.randomUUID(), taskId: crypto.randomUUID(), revision: 1, command: "test", answers: [], sources: [], status: "ready", missing: [], ...intent, fields: { ...intent.fields, targetId: crypto.randomUUID() } });
  assert.equal(state.status, "needs_input");
  assert.deepEqual(state.missing, ["period", "targetAmount", "contactCadenceDays", "execCadenceDays"]);
});

test("native parent defaults are shared by the sidebar and general task turn without overwriting explicit input", () => {
  const id = crypto.randomUUID(), requestId = crypto.randomUUID();
  assert.equal(directStartRequest("新增一个联系人，姓名：王明", requestId, { kind: "account", id })?.fields?.accountId, id);
  assert.equal(directStartRequest("Add a customer Acme", requestId, { kind: "account", id })?.fields, undefined);
  assert.equal(directStartRequest("新增一个联系人，姓名：王明", requestId, { kind: "account", id }, { accountId: "" })?.fields?.accountId, "");
  assert.equal(directStartRequest("只给建议，不新增客户", requestId, { kind: "account", id }), null);
});

test("compound parsing rejects ambiguous, duplicate or unsupported clauses without saving a subset", () => {
  for (const input of ["客户 ACC-1 的constructor改为x，省份填写为陕西省", "客户 的级别改为关键级", "客户 ACC-1 的级别改为关键级，级别改为普通级", "客户 ACC-1 的级别改为关键级，备注改为未知", "客户 ACC-1 的级别关键级", "客户 ACC-1 的省份填写为", "客户 ACC-1 的级别改为关键级，然后删除客户", "客户 " + "a".repeat(256) + " 的级别改为关键级"]) assert.equal(directBusinessIntent(input), null, input);
  assert.equal(directBusinessIntent("将客户 ACC-1 的级别改为关键级，并且省份填写为陕西省")?.fields?.province, "陕西省");
  for (const input of ["把当前客户的周期填写为2029", "客户 ACC-1 的级别改为关键级，经营目标金额填写为1000"]) assert.equal(directBusinessIntent(input), null, input);

});
