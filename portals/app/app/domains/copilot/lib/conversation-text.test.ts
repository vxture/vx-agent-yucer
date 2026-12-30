import { test } from "node:test";
import assert from "node:assert/strict";
import { conversationText } from "./conversation-text";

test("legacy tool diagnostics become business language without rewriting business facts", () => {
  const terms = { prepare_business_form: "准备业务资料", source_unavailable: "关联资料暂时不可用", targetId: "目标记录", "action=edit": "修改操作", prospect: "潜在客户" };
  assert.equal(conversationText("prepare_business_form 返回 source_unavailable，targetId 未提供，action=edit", terms, "请查看操作结果"),
    "准备业务资料 返回 关联资料暂时不可用，目标记录 未提供，修改操作");
  assert.equal(conversationText('{"stage":"http","status":503,"code":"COPILOT_EXECUTION_EXECUTION_UNAVAILABLE"}', terms, "请查看操作结果"), "请查看操作结果");
  assert.equal(conversationText("客户 ACC-0044，商机金额 12000，预计成交 2027-03-31", terms, "请查看操作结果"),
    "客户 ACC-0044，商机金额 12000，预计成交 2027-03-31");
});
