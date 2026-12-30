import { XIAOYU_RESULT_TEXT as R } from "../../../(app)/lib/messages";
import type { BusinessForm } from "./business-form";
import { readableText } from "./form-review";
import { UUID } from "./task-contract";
const COMPLETION = /\u5df2(?:\u7ecf)?(?:\u6210\u529f)?(?:\u4fdd\u5b58|\u53d1\u5e03|\u63d0\u4ea4|\u521b\u5efa)|successfully (?:saved|published|submitted|created)/i;
const AGENT_CLAIMS = [
  /(?:\u6211(?:\u4eec)?|\u5c0f\u807f|\u672c\u8f6e|\u672c\u6b21|\u8fd9\u6b21)\u5df2(?:\u7ecf)?(?:\u6210\u529f)?(?:\u4fdd\u5b58|\u53d1\u5e03|\u63d0\u4ea4|\u521b\u5efa)/,
  /\u5df2\u4e3a[\u4f60\u60a8](?:\u6210\u529f)?(?:\u4fdd\u5b58|\u53d1\u5e03|\u63d0\u4ea4|\u521b\u5efa)/,
  /\b(?:I|we)\s+(?:(?:have|has|just|already|successfully)\s+){0,3}(?:saved|published|submitted|created)\b/i,
];
const agentClaim = (text: string) => AGENT_CLAIMS.some(pattern => pattern.test(text));
const SUCCESS_CLAIM = /^[\s*#>-]*(?:successfully (?:saved|published|submitted|created)|\u5df2(?:\u7ecf)?\u6210\u529f(?:\u4fdd\u5b58|\u53d1\u5e03|\u63d0\u4ea4|\u521b\u5efa))/i;

interface AnswerState { executionQueued?: boolean; forms: number; verifiedReceipt: boolean; finalized?: boolean; truncated?: boolean;
  formFailures?: readonly { module: string; code: string }[];
  preparedForms?: readonly BusinessForm[]; unavailableContext?: readonly string[];
  existingCustomers?: readonly {name:string;href:string}[];customerSelectionRequired?:boolean;duplicateCheckUnavailable?:boolean }
const FORM_NAMES: Record<string, string> = { account: "\u5ba2\u6237", opportunity: "\u5546\u673a", project: "\u9879\u76ee", contract: "\u5408\u540c", instalment: "\u56de\u6b3e", visit: "\u62dc\u8bbf",
  campaign: "\u6d3b\u52a8", execution: "\u6267\u884c\u4e8b\u9879", lead: "\u9700\u6c42", segment: "\u76ee\u6807\u5e02\u573a", solution: "\u65b9\u6848", strategy: "\u6218\u7565", sales_plan: "\u9500\u552e\u8ba1\u5212" };
function formFailureReason(failure: { module: string; code: string }) {
  switch (failure.code) {
    case "change_reason_required": return "\u4fee\u6539\u65e2\u6709\u91cc\u7a0b\u7891\u7684\u540d\u79f0\u6216\u8ba1\u5212\u65e5\u671f\u9700\u8981\u53d8\u66f4\u539f\u56e0\u3002\u8bf7\u8865\u5145\u8fd9\u6b21\u8c03\u6574\u7684\u539f\u56e0\u3002";
    case "invalid_form_relation": return failure.module === "project"
      ? "\u9879\u76ee\u6216\u91cc\u7a0b\u7891\u5173\u8054\u4e0d\u5339\u914d\u3002\u8bf7\u6838\u5bf9\u6240\u9009\u9879\u76ee\u53ca\u5176\u539f\u6709\u91cc\u7a0b\u7891\u3002"
      : "\u5173\u8054\u8bb0\u5f55\u4e0d\u5339\u914d\u3002\u8bf7\u6838\u5bf9\u8868\u5355\u5173\u8054\u7684\u5ba2\u6237\u3001\u5546\u673a\u6216\u9879\u76ee\u3002";
    case "done_needs_completion": return "\u6807\u8bb0\u91cc\u7a0b\u7891\u5df2\u5b8c\u6210\u65f6\uff0c\u9700\u8981\u586b\u5199\u5b9e\u9645\u5b8c\u6210\u65e5\u671f\u3002";
    case "completion_needs_done": return "\u5b9e\u9645\u5b8c\u6210\u65e5\u671f\u4e0e\u91cc\u7a0b\u7891\u72b6\u6001\u4e0d\u4e00\u81f4\uff0c\u8bf7\u6838\u5bf9\u540e\u7ee7\u7eed\u3002";
    case "saved_target_required": return "\u9700\u8981\u5148\u9009\u62e9\u8981\u8c03\u6574\u7684\u73b0\u6709\u8bb0\u5f55\u3002";
    case "permission_denied": return "\u5f53\u524d\u6743\u9650\u65e0\u6cd5\u51c6\u5907\u8fd9\u9879\u8c03\u6574\uff0c\u8bf7\u8054\u7cfb\u7ba1\u7406\u5458\u6838\u5bf9\u6743\u9650\u3002";
    case "source_unavailable": return "\u5173\u8054\u8bb0\u5f55\u5f53\u524d\u65e0\u6cd5\u8bfb\u53d6\uff0c\u8bf7\u91cd\u65b0\u9009\u62e9\u53ef\u8bbf\u95ee\u7684\u8bb0\u5f55\u3002";
    case "form_action_fields_mixed": return "\u8fd9\u4efd\u8868\u5355\u6df7\u7528\u4e86\u4e0d\u540c\u64cd\u4f5c\u7684\u5b57\u6bb5\uff0c\u8bf7\u62c6\u5206\u4e3a\u72ec\u7acb\u8c03\u6574\u3002";
    case "task_draft_limit": return R.draftLimit;
    case "invalid_form_evidence": return R.evidenceGap;
    case "invalid_form_fields": return "\u90e8\u5206\u5fc5\u586b\u5185\u5bb9\u7f3a\u5931\u6216\u683c\u5f0f\u4e0d\u6b63\u786e\uff0c\u8bf7\u6838\u5bf9\u540e\u7ee7\u7eed\u3002";
    default: return "\u8868\u5355\u6821\u9a8c\u672a\u901a\u8fc7\uff0c\u8bf7\u6838\u5bf9\u8f93\u5165\u540e\u7ee7\u7eed\u3002";
  }
}
function preparedResult(state: AnswerState): string {
  if (!state.preparedForms?.length) return "";
  const names = state.preparedForms.map(form => {
    const title = form.fields.name ?? form.fields.subject ?? form.fields.title;
    const label = typeof title === "string" ? readableText(title).replace(/[\r\n\[\]`*_<>]/g, " ").trim().slice(0, 200) : "";
    return R.preparedItem(FORM_NAMES[form.module] ?? "\u4e1a\u52a1", label);
  });
  const basic = state.preparedForms.some(form => form.module === "account" && !form.targetId)
    ? `\n${R.basicAftercare}` : "";
  const next = state.executionQueued ? "\u529e\u7406\u7ed3\u679c\u3001\u5f85\u8865\u5145\u548c\u5f85\u786e\u8ba4\u5185\u5bb9\u4f1a\u5728\u6267\u884c\u7ed3\u679c\u4e2d\u663e\u793a\u3002" : R.reviewAndSave;
  return `${R.continueLabel}\n\n${names.join("\n")}\n\n${next}${basic}`;
}
function operationStatus(state: AnswerState) {
  if (state.executionQueued) return "\u8d44\u6599\u5df2\u51c6\u5907\uff0c\u5c06\u6309\u672c\u8f6e\u64cd\u4f5c\u6388\u6743\u529e\u7406\u3002\u5b9e\u9645\u7ed3\u679c\u8bf7\u67e5\u770b\u6267\u884c\u7ed3\u679c\u3002";
  if (state.verifiedReceipt) return "\u672c\u8f6e\u64cd\u4f5c\u6838\u9a8c\uff1a\u5df2\u8bfb\u53d6\u73b0\u6709\u6267\u884c\u56de\u6267\uff0c\u5b9e\u9645\u4fdd\u5b58\u6216\u53d1\u5e03\u72b6\u6001\u8bf7\u4ee5\u6267\u884c\u6e05\u5355\u4e3a\u51c6\u3002";
  if (state.forms) return `\u672c\u8f6e\u64cd\u4f5c\u6838\u9a8c\uff1a\u5df2\u51c6\u5907 ${state.forms} \u4efd\u5f85\u590d\u6838\u8868\u5355\uff0c\u672a\u4fdd\u5b58\u6216\u53d1\u5e03\u4e1a\u52a1\u8bb0\u5f55\u3002`;
  return "\u672c\u8f6e\u64cd\u4f5c\u6838\u9a8c\uff1a\u672a\u751f\u6210\u8868\u5355\u8349\u7a3f\uff0c\u672a\u4fdd\u5b58\u6216\u53d1\u5e03\u4e1a\u52a1\u8bb0\u5f55\u3002";
}

/** Server-owned status must not erase analysis that describes existing records.
 * Explicit first-person completion claims are corrected locally; ambiguous
 * record-state wording gets an authoritative status, not a blanket rewrite.
 * This is presentation defence, never authorization or an execution receipt. */
export function taskAnswer(answer: string, state: AnswerState) {
  if (state.executionQueued) answer = answer.split(/(?<=[\u3002\uff01\uff1f\n])|(?<=[.!?])\s+/u)
    .filter(clause => !/(?:\u8bf7|\u7b49\u5f85)(?:\u4f60|\u60a8)?(?:\u786e\u8ba4|\u5ba1\u6838|\u590d\u6838)|\u5c1a\u672a\u4fdd\u5b58|\u672a\u4fdd\u5b58|not saved|ready for your (?:authorization|confirmation)|please (?:review|confirm|save)|review and save/i.test(clause)).join("").trim();
  // A budget-closing model reply may describe an enrichment it never sent to
  // the preparation tool. Report the actual private forms in this case; their
  // fields remain visible in the review, and research receipts stay available.
  if (state.truncated && state.preparedForms?.length && !state.formFailures?.length) answer = "";
  const needsStatus = state.finalized || !!state.preparedForms?.length || !!state.formFailures?.length || COMPLETION.test(answer) || agentClaim(answer);
  if (needsStatus) {
    // Clause boundaries preserve the rest of a paragraph, Markdown tables,
    // cited record statuses and recommendations when one claim is wrong.
    answer = answer.split(/(?<=[\u3002\uff01\uff1f\uff0c,;\uff1b\n])|(?<=[.!?])\s+/u)
      .filter(clause => !(agentClaim(clause) || SUCCESS_CLAIM.test(clause)) || /\b(?:not|never|haven't|hasn't|didn't|no)\b/i.test(clause)).join("").trim();
    const status = operationStatus(state);
    answer = answer ? `${status}\n\n${answer}` : status;
  }
  const prepared = preparedResult(state);
  if (prepared) answer += `\n\n${prepared}`;
  if(state.duplicateCheckUnavailable)answer += `\n\n${R.duplicateCheckUnavailable}`;
  const customers = state.existingCustomers?.filter(customer => customer.href.startsWith("/account/") && UUID.test(customer.href.slice(9)));
  if(customers?.length) {
    const links = customers.map(customer => `- [${readableText(customer.name).replace(/[\r\n[\]`*_<>\\]/g," ").trim().slice(0,200)}](${customer.href})`);
    answer += `\n\n${state.customerSelectionRequired?R.existingCustomerChoice:R.existingCustomer}\n\n${links.join("\n")}`;
  }
  if (state.unavailableContext?.length) answer += `\n\n${R.contextUnavailable([...new Set(state.unavailableContext)].map(name=>name==="memory"?R.memoryLabel:name==="knowledge"?R.knowledgeLabel:name).join("\u3001"))}`;
  if (state.formFailures?.length) {
    const failures = [...new Set(state.formFailures.map(failure => `${FORM_NAMES[failure.module] ?? "\u4e1a\u52a1"}\u8868\u5355\uff1a${formFailureReason(failure)}`))];
    answer += `\n\n\u5c1a\u9700\u8865\u5145\u6216\u6838\u5bf9\uff1a\n\n${failures.map(reason => `- ${reason}`).join("\n")}`;
  }
  if (state.truncated && state.forms) answer += "\n\n已保留可用草稿。资料查询尚未全部完成，未核实的内容留空；可先复核并保存已准备的内容，之后继续补充。";
  else if (state.truncated) answer += "\n\n\u672c\u8f6e\u5df2\u6536\u655b\u540e\u7eed\u67e5\u8be2\uff0c\u4ee5\u4e0a\u7ed3\u8bba\u4ec5\u8986\u76d6\u5df2\u6838\u5bf9\u4fe1\u606f\uff1b\u672a\u8bfb\u53d6\u7684\u5185\u5bb9\u4e0e\u7f3a\u5931\u5b57\u6bb5\u4ecd\u9700\u8865\u5145\u3002";
  return answer;
}
