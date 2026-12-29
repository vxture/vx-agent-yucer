export const PLANNING_OPERATIONS = {
  "sales_plan.draft": { module: "sales_plan", permission: "planning.target.update", fields: ["year", "assumptions"], required: ["year"], target: false },
  "sales_plan.edit": { module: "sales_plan", permission: "planning.target.update", fields: ["assumptions", "allocationNote", "capacityNote"], required: [], target: true },
  "sales_plan.target": { module: "sales_plan", permission: "planning.target.update", fields: ["period", "metric", "value"], required: ["period", "metric", "value"], target: true },
  "sales_plan.publish": { module: "sales_plan", permission: "planning.target.update", fields: ["reason", "effectiveAt", "allocationNote", "capacityNote"], required: ["reason"], target: true },
  "target.create": { module: "sales_target", permission: "planning.target.create", fields: ["period", "metric", "scopeType", "territoryName", "value", "currency"], required: ["period", "metric", "scopeType", "value"], target: false },
  "target.edit": { module: "sales_target", permission: "planning.target.update", fields: ["value", "status"], required: [], target: true },
  "target.delete": { module: "sales_target", permission: "planning.target.update", fields: [], required: [], target: true },
  "account.designate": { module: "account", permission: "account.upsert", fields: ["tier", "period", "targetAmount", "contactCadenceDays", "execCadenceDays"], required: ["tier"], target: true },
  "forecast.prepare": { module: "sales_plan", permission: "pipeline.forecast.view", fields: ["period", "scopeType", "territoryName", "currency"], required: ["period", "scopeType", "currency"], target: false },
  "forecast.submit": { module: "sales_plan", permission: "pipeline.forecast.snapshot", fields: ["period", "scopeType", "territoryName", "currency", "callAmount", "reason"], required: ["period", "scopeType", "currency"], target: false },
  "win_loss.record": { module: "opportunity", permission: "pipeline.winloss.record", fields: ["lessons", "competitor", "reasonName"], required: ["lessons"], target: true },
} as const;
const labels: Record<string, string> = {
  "\u5ba2\u6237":"companyName", "\u9879\u76ee":"projectRef", "\u8054\u7cfb\u4eba":"personRef", "\u6761\u76ee\u4ea7\u54c1":"productRef", "\u4ea7\u54c1":"productRef", "\u6570\u91cf":"quantity", "\u5355\u4ef7":"unitPrice", "\u627f\u8bfa":"commitmentRef", "\u7ea6\u5b9a":"commitmentRef", "\u7ed3\u679c":"result", "\u884c\u52a8":"actionRef", "\u5185\u5bb9":"statement", "\u539f\u6587":"rawNote", "\u53d1\u751f\u65f6\u95f4":"occurredAt", "\u622a\u6b62\u65f6\u95f4":"dueAt", "\u6e20\u9053":"channel", "\u65b9\u5411":"direction", "\u8bc1\u636e":"interactionId", "\u89d2\u8272":"buyingRole", "\u5f71\u54cd\u529b":"influence", "\u7acb\u573a":"stance", "\u69fd\u4f4d":"slot", "\u662f\u5426\u5b58\u5728":"present", "\u662f\u5426\u5728\u4f4d":"isIncumbent", "\u51b3\u7b56\u5f71\u54cd":"shapedBy", "\u5339\u914d":"fit", "\u5339\u914d\u8bf4\u660e":"fitNote", "\u9636\u6bb5":"stage", "\u91cd\u5f00":"reopen", "\u9884\u6d4b\u7c7b\u522b":"forecastCategory", "\u5b9e\u9645\u91d1\u989d":"actualAmount", "\u5b8c\u6210\u65e5\u671f":"completedAt", "\u9a8c\u6536\u4eba":"acceptedBy", "\u9a8c\u6536\u65e5\u671f":"acceptedAt", "\u5408\u540c\u7f16\u53f7":"contractNo", "\u8d77\u59cb\u65e5\u671f":"termStart", "\u5230\u671f\u65e5\u671f":"termEnd", "\u5408\u540c\u91d1\u989d":"totalAmount", "\u7eed\u7ea6\u7ed3\u679c":"eventType",

  "\u6d3b\u52a8": "campaignRef", "\u516c\u53f8": "companyName", "\u6458\u8981": "summary", "\u7c7b\u578b": "signalType", "\u53d1\u73b0\u65e5\u671f": "detectedAt", "\u6765\u6e90\u7f51\u5740": "sourceUrl", "\u5907\u6ce8": "note", "\u539f\u56e0\u4ee3\u7801": "reasonCode", "\u9700\u6c42": "requirement", "\u540d\u79f0": "name", "\u91d1\u989d": "amount", "\u8d1f\u8d23\u4eba": "ownerName", "\u72b6\u6001": "status", "\u5f00\u59cb\u65e5\u671f": "startsAt",

  "\u56de\u8bbf\u5929\u6570": "contactCadenceDays", "\u6267\u884c\u5929\u6570": "execCadenceDays",
  "\u5206\u914d\u8bf4\u660e": "allocationNote", "\u4ea7\u80fd\u8bf4\u660e": "capacityNote",
  year: "year", "\u5e74\u5ea6": "year", period: "period", "\u5468\u671f": "period", metric: "metric", "\u6307\u6807": "metric", value: "value", "\u6570\u503c": "value", "\u76ee\u6807\u503c": "value", currency: "currency", "\u5e01\u79cd": "currency", scope: "scopeType", "\u8303\u56f4": "scopeType", "\u533a\u57df": "territoryName", territory: "territoryName", reason: "reason", "\u539f\u56e0": "reason", "\u751f\u6548\u65e5\u671f": "effectiveAt", date: "effectiveAt", assumptions: "assumptions", "\u89c4\u5212\u5047\u8bbe": "assumptions", tier: "tier", "\u7ea7\u522b": "tier", objective: "objective", "\u76ee\u6807": "objective", "\u8ba1\u5212\u91d1\u989d": "targetAmount", lessons: "lessons", "\u590d\u76d8": "lessons", competitor: "competitor", "\u5bf9\u624b": "competitor", "\u4e3b\u8981\u539f\u56e0": "reasonName", "\u4e3b\u7ba1\u9884\u4f30": "callAmount", call: "callAmount",
};
export function readOperationParameters(text: string, allowed: readonly string[]) {
  const result: Record<string, string> = {};
  if (!text.trim()) return result;
  for (const part of text.split(/[;\n]/).filter(s => s.trim())) {
    const pair = /^\s*([^:=]+)\s*[:=]\s*([\s\S]*?)\s*$/.exec(part), label = pair?.[1]?.trim(), key = label && (allowed.includes(label) ? label : labels[label.toLowerCase()]);
    if (!pair || !key || !allowed.includes(key) || Object.hasOwn(result, key)) return null;
    result[key] = pair[2]!.trim();
  }
  return result;
}

export function planningOperationIntent(input: string, perform: boolean) {
  const [head = "", ...parts] = input.split(/[;\n]/);
  const commands: Array<[RegExp, keyof typeof PLANNING_OPERATIONS]> = [
    [/^(?:\u65b0\u5efa|\u521b\u5efa)\u9500\u552e\u89c4\u5212(?:\u8349\u7a3f)?\s*(\d{4})?$/, "sales_plan.draft"],
    [/^\u53d1\u5e03\u9500\u552e\u89c4\u5212\s*(\d{4})$/, "sales_plan.publish"],
    [/^(?:\u8c03\u6574|\u4fee\u6539)\u9500\u552e\u89c4\u5212\s*(\d{4})$/, "sales_plan.target"],
    [/^(?:\u65b0\u589e|\u65b0\u5efa|\u521b\u5efa)\u9500\u552e\u76ee\u6807$/, "target.create"],
    [/^\u5220\u9664\u9500\u552e\u76ee\u6807\s*(.+)$/, "target.delete"],
    [/^(?:\u5b89\u6392|\u8c03\u6574)\u91cd\u70b9\u5ba2\u6237\s*(.+)$/, "account.designate"],
    [/^(?:\u5206\u6790|\u51c6\u5907)\u9500\u552e\u9884\u6d4b\s*([^;\n]*)$/, "forecast.prepare"],
    [/^(?:\u62a5\u9001|\u63d0\u4ea4)\u9500\u552e\u9884\u6d4b\s*([^;\n]*)$/, "forecast.submit"],
    [/^(?:\u767b\u8bb0|\u4fdd\u5b58)\u5546\u673a\u590d\u76d8\s*(.+)$/, "win_loss.record"],
  ];
  for (const [pattern, key] of commands) {
    const match = pattern.exec(head.trim()); if (!match) continue;
    const spec = PLANNING_OPERATIONS[key], fields = readOperationParameters(parts.join(";"), spec.fields);
    if (!fields) return null;
    const ref = match[1]?.trim() ?? "";
    if (key === "sales_plan.draft" && ref) fields.year = ref;
    else if (key.startsWith("forecast.") && ref) fields.period = ref;
    else if (spec.target) fields.targetRef = ref;
    if (ref.length > 200 || /[,?\uff1f]|(?:\u7136\u540e|\u540c\u65f6)/.test(ref)) return null;
    return { module: spec.module, perform, businessOperation: { key, originalTarget: ref }, fields };
  }
  const edit = /^(\u9500\u552e\u76ee\u6807|\u9500\u552e\u89c4\u5212)\s*(.+?)\s*\u7684(\u6570\u503c|\u72b6\u6001|\u89c4\u5212\u5047\u8bbe|\u5206\u914d\u8bf4\u660e|\u4ea7\u80fd\u8bf4\u660e)\s*(?:\u6539\u4e3a|\u8bbe\u4e3a)\s*([\s\S]*)$/.exec(input);
  if (!edit) return null;
  const key = edit[1] === "\u9500\u552e\u76ee\u6807" ? "target.edit" : "sales_plan.edit";
  const names: Record<string, string> = { "\u6570\u503c": "value", "\u72b6\u6001": "status", "\u89c4\u5212\u5047\u8bbe": "assumptions", "\u5206\u914d\u8bf4\u660e": "allocationNote", "\u4ea7\u80fd\u8bf4\u660e": "capacityNote" };
  const field = names[edit[3]!]!;
  if (!(PLANNING_OPERATIONS[key].fields as readonly string[]).includes(field)) return null;
  return { module: PLANNING_OPERATIONS[key].module, perform, businessOperation: { key, originalTarget: edit[2]!.trim(), field }, fields: { targetRef: edit[2]!.trim(), ...(edit[4]!.trim() ? { [field]: edit[4]!.trim() } : {}) } };
}
