import { readOperationParameters } from "./planning-operation";

export const MARKETING_OPERATIONS = {
  "campaign.edit": { module: "campaign", permission: "campaign.upsert", fields: ["name", "budgetAmount", "currency", "ownerName", "startsAt", "endsAt"], required: [], target: true },
  "campaign.transition": { module: "campaign", permission: "campaign.upsert", fields: ["status", "startsAt"], required: ["status"], target: true },
  "campaign.analyse": { module: "campaign", permission: "campaign.view", fields: [], required: [], target: true },
  "execution.edit": { module: "execution", permission: "campaign.execution.upsert", fields: ["campaignRef", "title", "actionType", "assigneeName", "dueAt", "status"], required: ["campaignRef"], target: true },
  "execution.delete": { module: "execution", permission: "campaign.execution.upsert", fields: ["campaignRef"], required: ["campaignRef"], target: true },
  "signal.register": { module: "signal", permission: "signal.triage", fields: ["subject", "companyName", "summary", "signalType", "detectedAt", "sourceUrl"], required: ["subject", "companyName", "summary", "signalType", "detectedAt"], target: false },
  "signal.score": { module: "signal", permission: "signal.rescore", fields: [], required: [], target: true },
  "signal.dismiss": { module: "signal", permission: "signal.triage", fields: ["reasonCode", "note"], required: ["reasonCode"], target: true },
  "signal.duplicate": { module: "signal", permission: "signal.triage", fields: ["note"], required: [], target: true },
  "signal.match": { module: "signal", permission: "signal.triage", fields: ["companyName"], required: ["companyName"], target: true },
  "signal.promote": { module: "signal", permission: "signal.lead.upsert", fields: ["companyName"], required: [], target: true },
  "lead.edit": { module: "lead", permission: "signal.lead.upsert", fields: ["companyName", "subject", "summary", "contactName", "nextFollowUpOn"], required: [], target: true },
  "lead.assign": { module: "lead", permission: "signal.lead.upsert", fields: ["ownerName"], required: ["ownerName"], target: true },
  "lead.advance": { module: "lead", permission: "signal.lead.upsert", fields: ["status"], required: ["status"], target: true },
  "lead.convert": { module: "lead", permission: "signal.lead.convert", fields: ["companyName", "requirement", "name", "amount", "currency"], required: ["requirement"], target: true },
  "lead.close": { module: "lead", permission: "signal.lead.upsert", fields: ["reasonCode", "note"], required: ["reasonCode"], target: true },
  "lead.delete": { module: "lead", permission: "signal.lead.upsert", fields: [], required: [], target: true },
} as const;

export function marketingOperationIntent(input: string, perform: boolean) {
  const [head = "", ...parts] = input.split(/[;\n]/);
  const fieldsFor = (key: keyof typeof MARKETING_OPERATIONS) => readOperationParameters(parts.join(";"), MARKETING_OPERATIONS[key].fields);
  const commands: Array<[RegExp, keyof typeof MARKETING_OPERATIONS, string?]> = [
    [/^\u542f\u52a8(?:\u8425\u9500)?\u6d3b\u52a8\s*(.+)$/, "campaign.transition", "running"],
    [/^\u6682\u505c(?:\u8425\u9500)?\u6d3b\u52a8\s*(.+)$/, "campaign.transition", "paused"],
    [/^\u5b8c\u6210(?:\u8425\u9500)?\u6d3b\u52a8\s*(.+)$/, "campaign.transition", "completed"],
    [/^\u53d6\u6d88(?:\u8425\u9500)?\u6d3b\u52a8\s*(.+)$/, "campaign.transition", "cancelled"],
    [/^\u5206\u6790(?:\u8425\u9500)?\u6d3b\u52a8\s*(.+)$/, "campaign.analyse"],
    [/^\u5220\u9664(?:\u6d3b\u52a8)?\u6267\u884c\u9879\s*(.+)$/, "execution.delete"],
    [/^(?:\u767b\u8bb0|\u6dfb\u52a0)\u4fe1\u53f7\s*(.*)$/, "signal.register"],
    [/^(?:\u91cd\u7b97|\u8bc4\u5206)\u4fe1\u53f7\s*(.+)$/, "signal.score"],
    [/^\u5ffd\u7565\u4fe1\u53f7\s*(.+)$/, "signal.dismiss"],
    [/^\u6807\u8bb0\u91cd\u590d\u4fe1\u53f7\s*(.+)$/, "signal.duplicate"],
    [/^\u5173\u8054\u4fe1\u53f7\s*(.+)$/, "signal.match"],
    [/^(?:\u5347\u7ea7|\u8f6c\u7ebf\u7d22)\u4fe1\u53f7\s*(.+)$/, "signal.promote"],
    [/^\u5206\u914d\u7ebf\u7d22\s*(.+)$/, "lead.assign"],
    [/^\u63a8\u8fdb\u7ebf\u7d22\s*(.+)$/, "lead.advance"],
    [/^\u8f6c\u5316\u7ebf\u7d22\s*(.+)$/, "lead.convert"],
    [/^\u5173\u95ed\u7ebf\u7d22\s*(.+)$/, "lead.close"],
    [/^\u5220\u9664\u7ebf\u7d22\s*(.+)$/, "lead.delete"],
  ];
  for (const [pattern, key, status] of commands) {
    const match = pattern.exec(head.trim()); if (!match) continue;
    const fields = fieldsFor(key); if (!fields) return null;
    const target = match[1]?.trim() ?? "";
    if (key === "signal.register") { if (target) fields.subject = target; }
    else fields.targetRef = target;
    if (status) fields.status = status;
    if (target.length > 255 || /[,?\uff1f]|(?:\u7136\u540e|\u540c\u65f6|\band\b|\bthen\b)/i.test(target)) return null;
    return { module: MARKETING_OPERATIONS[key].module, perform, businessOperation: { key, originalTarget: target }, fields };
  }
  const edit = /^(?:\u628a|\u5c06)?(\u8425\u9500\u6d3b\u52a8|\u6d3b\u52a8|\u6267\u884c\u9879|\u7ebf\u7d22)\s*(.+?)\s*\u7684(\u540d\u79f0|\u6807\u9898|\u9884\u7b97|\u5e01\u79cd|\u8d1f\u8d23\u4eba|\u5f00\u59cb\u65e5\u671f|\u7ed3\u675f\u65e5\u671f|\u5230\u671f\u65e5\u671f|\u72b6\u6001|\u7c7b\u578b|\u516c\u53f8\u540d\u79f0|\u9700\u6c42\u4e3b\u9898|\u9700\u6c42\u6458\u8981|\u8054\u7cfb\u4eba|\u4e0b\u6b21\u8ddf\u8fdb\u65e5\u671f)\s*(?:\u6539\u4e3a|\u4fee\u6539\u4e3a|\u8bbe\u4e3a)\s*([\s\S]*)$/.exec(head.trim());
  if (!edit) return null;
  let key: keyof typeof MARKETING_OPERATIONS = edit[1] === "\u6267\u884c\u9879" ? "execution.edit" : edit[1] === "\u7ebf\u7d22" ? "lead.edit" : "campaign.edit";
  const names: Record<string, string> = { "\u540d\u79f0": "name", "\u6807\u9898": "title", "\u9884\u7b97": "budgetAmount", "\u5e01\u79cd": "currency", "\u8d1f\u8d23\u4eba": key === "execution.edit" ? "assigneeName" : "ownerName", "\u5f00\u59cb\u65e5\u671f": "startsAt", "\u7ed3\u675f\u65e5\u671f": "endsAt", "\u5230\u671f\u65e5\u671f": "dueAt", "\u72b6\u6001": "status", "\u7c7b\u578b": "actionType", "\u516c\u53f8\u540d\u79f0": "companyName", "\u9700\u6c42\u4e3b\u9898": "subject", "\u9700\u6c42\u6458\u8981": "summary", "\u8054\u7cfb\u4eba": "contactName", "\u4e0b\u6b21\u8ddf\u8fdb\u65e5\u671f": "nextFollowUpOn" };
  const field = names[edit[3]!]!;
  if (field === "status" && key === "campaign.edit") key = "campaign.transition";
  if (field === "status" && key === "lead.edit") key = "lead.advance";
  if (field === "ownerName" && key === "lead.edit") key = "lead.assign";
  const spec = MARKETING_OPERATIONS[key], parameters = fieldsFor(key);
  if (!(spec.fields as readonly string[]).includes(field) || !parameters || edit[2]!.length > 255 || /[?\uff1f]|(?:\u7136\u540e|\u540c\u65f6)/.test(edit[4]!)) return null;
  return { module: spec.module, perform, businessOperation: { key, originalTarget: edit[2]!.trim(), field }, fields: { targetRef: edit[2]!.trim(), ...parameters, ...(edit[4]!.trim() ? { [field]: edit[4]!.trim() } : {}) } };
}
