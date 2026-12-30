import assert from "node:assert/strict";
import { test } from "node:test";
import { AUTONOMY_MODES } from "./lib/autonomy";
import { delegationView, effectiveGrantMode, narrowerMode, readDelegationMode } from "./lib/delegation";
import { delegatedTaskScope } from "./lib/delegated-task";
import { executionRisk, needsExecutionConfirmation } from "./execution-policy";
import { mergeForm } from "./lib/business-form";

test("personal defaults and workspace ceiling cannot borrow another member's consent", () => {
  const at = new Date(1);
  for (const ceiling of AUTONOMY_MODES) {
    assert.equal(delegationView(null, ceiling, true).effective, "ask_always");
    for (const mode of AUTONOMY_MODES) {
      const member = { mode, revision: 1, updatedAt: at }, view = delegationView(member, ceiling, true);
      assert.equal(view.effective, narrowerMode(mode, ceiling));
      assert.equal(delegationView(member, ceiling, false).effective, "ask_always");
      assert.equal(effectiveGrantMode({ grantMode: mode, createdAt: new Date(2), member, ceiling: { mode: ceiling, updatedAt: at }, allowed: true }), view.effective);
    }
  }
  for (const value of [null, 1, "unrestricted", {}, ""]) assert.throws(() => readDelegationMode(value), /unknown_autonomy_mode/);
});

test("upgrades never reactivate pending old grants; missing authority always waits", () => {
  const member = { mode: "autonomous" as const, revision: 2, updatedAt: new Date(3) }, ceiling = { mode: "autonomous" as const, updatedAt: new Date(1) };
  const base = { grantMode: "autonomous" as const, createdAt: new Date(2), member, ceiling, allowed: true };
  assert.throws(() => effectiveGrantMode(base), /delegation_changed/);
  assert.throws(() => effectiveGrantMode({ ...base, member: { ...member, updatedAt: new Date(1) }, ceiling: { ...ceiling, updatedAt: new Date(3) } }), /delegation_changed/);
  assert.equal(effectiveGrantMode({ ...base, member: null }), "ask_always");
  assert.equal(effectiveGrantMode({ ...base, ceiling: null }), "ask_always");
  assert.equal(effectiveGrantMode({ ...base, allowed: false }), "ask_always");
});

test("ordinary corrections and factual business decisions have different effects in the three modes", () => {
  const id = crypto.randomUUID();
  const account = mergeForm(null, "account", id, { website: "https://example.com" });
  assert.equal(executionRisk(account, "save"), "routine");
  assert.equal(executionRisk(mergeForm(null, "account", id, { tier: "strategic" }), "save"), "important");
  assert.equal(executionRisk(mergeForm(null, "campaign", id, { budgetAmount: 100 }), "save"), "important");
  assert.equal(executionRisk(mergeForm(null, "opportunity", id, { action: "advance", to: "discover" }), "save", false), "important");
  assert.equal(executionRisk(mergeForm(null, "opportunity", id, { action: "advance", to: "custom-terminal" }), "save", true), "destructive");
  assert.equal(executionRisk(mergeForm(null, "opportunity", id, { action: "advance", to: "unknown" }), "save"), "destructive");
  assert.equal(executionRisk(mergeForm(null, "opportunity", id, { action: "commitment", statement: "Send proposal", dueAt: "2027-01-01", direction: "we_owe" }), "save"), "important");
  assert.equal(executionRisk(mergeForm(null, "contract", id, { action: "line", productId: id, quantity: 1, unitPrice: 10 }), "save"), "important");
  assert.equal(executionRisk(mergeForm(null, "contract", null, { action: "create", totalAmount: 10 }), "save"), "important");
  assert.equal(executionRisk(account, "publish"), "destructive");
  for (const mode of AUTONOMY_MODES) assert.equal(needsExecutionConfirmation(mode, "destructive"), true);
  assert.equal(needsExecutionConfirmation("ask_always", "routine"), true);
  assert.equal(needsExecutionConfirmation("ask_high_risk", "routine"), false);
  assert.equal(needsExecutionConfirmation("ask_high_risk", "important"), true);
  assert.equal(needsExecutionConfirmation("autonomous", "important"), false);
});

test("a fresh delegated request binds existing targets; analysis, drafts and material never become consent", () => {
  const id = crypto.randomUUID(), form = mergeForm(null, "account", id, { website: "https://example.com" }), targets = [{ kind: "account" as const, id }];
  for (const text of ["更新这个客户资料", "请处理当前客户资料", "Please update this account"]) assert.equal(delegatedTaskScope(text, form, targets), true, text);
  for (const text of ["分析这个客户", "如果更新这个客户", "更新这个客户，先不保存", "原文：更新这个客户", "更新这个客户，只要草稿", "How to update this account", "update this account, do not save", 'execute "update this account"']) assert.equal(delegatedTaskScope(text, form, targets), false, text);
  assert.equal(delegatedTaskScope("更新这个客户", { ...form, manualFields: ["website"] }, targets), false);
  assert.equal(delegatedTaskScope("更新这个客户", form, []), false);
  assert.equal(delegatedTaskScope("更新这个客户", { ...form, targetId: null }, targets), false);
  assert.equal(delegatedTaskScope("更新这个客户", form, [{ kind: "opportunity", id }]), false);
});
