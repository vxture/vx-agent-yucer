import { FIELD_OPERATIONS, fieldOperationIntent } from "./field-operation";
import { DELIVERY_OPERATIONS, deliveryOperationIntent } from "./delivery-operation";
import { PLANNING_OPERATIONS, planningOperationIntent } from "./planning-operation";
import { MARKETING_OPERATIONS, marketingOperationIntent } from "./marketing-operation";
import type { DirectCreation } from "./direct-creation";
import { accountProfileIntent } from "./account-profile";

export const BUSINESS_OPERATIONS = {
  ...FIELD_OPERATIONS, ...DELIVERY_OPERATIONS,
  ...MARKETING_OPERATIONS,
  ...PLANNING_OPERATIONS,
  "strategy.create": { module: "strategy", permission: "strategy.plan.create", fields: ["name", "period", "objective"], required: ["name", "period"], target: false },
  "strategy.edit": { module: "strategy", permission: "strategy.plan.update", fields: ["name", "period", "objective", "changeReason"], required: [], target: true },
  "strategy.revise": { module: "strategy", permission: "strategy.plan.update", fields: [], required: [], target: true },
  "strategy.publish": { module: "strategy", permission: "strategy.plan.approve", fields: [], required: [], target: true },
  "strategy.discard": { module: "strategy", permission: "strategy.plan.update", fields: [], required: [], target: true },
  "strategy.analyse": { module: "strategy", permission: "strategy.plan.view", fields: [], required: [], target: true },
} as const;
export type BusinessOperationKey = keyof typeof BUSINESS_OPERATIONS;
export interface BusinessOperation { key: BusinessOperationKey; originalTarget: string; field?: string; fields?: string[] }
export const operationDefinition = (op: BusinessOperation) => BUSINESS_OPERATIONS[op.key];
const clean = (value: string) => value.trim().replace(/^["\u201c]|["\u201d]$/g, "").trim();
const periodFields: Record<string, string> = { "\u540d\u79f0": "name", "\u5468\u671f": "period", "\u76ee\u6807": "objective", "\u4fee\u8ba2\u539f\u56e0": "changeReason", name: "name", period: "period", objective: "objective", reason: "changeReason" };
function clearedField<T extends { module: DirectCreation["module"]; perform: boolean; businessOperation: { key: string; field?: string }; fields: Record<string, string> }>(intent: T, clearing: boolean): T | null {
  const field = intent.businessOperation.field;
  if (clearing && !field) return null;
  return clearing && field ? { ...intent, fields: { ...intent.fields, [field]: "" } } : intent;
}
function clearOperationText(input: string): string | null {
  const [head = "", ...parameters] = input.slice(2).split(/[;\n]/);
  const boundary = head.lastIndexOf("\u7684"), target = head.slice(0, boundary).trim(), field = head.slice(boundary + 1).trim();
  if (boundary < 1 || !target || !field) return null;
  const tail = parameters.length ? `;${parameters.join(";")}` : "";
  return `${target}\u7684${field}\u6539\u4e3a${tail}`;
}

/** Only the current human's complete named instruction selects a write tool. */
export function businessOperationIntent(text: string) {
  let input = text.normalize("NFKC").trim();
  if (!input || input.length > 4000 || /^(?:["\u201c]|\u4e0d\u8981|\u522b|\u5982\u679c|\u600e\u4e48|\u5982\u4f55|\u539f\u6587|\u6750\u6599|if\b|how\b|do not\b)/i.test(input)) return null;
  const draft = /[,;\s]*(?:\u5148\u4e0d\u4fdd\u5b58|\u5148\u522b\u4fdd\u5b58|\u4e0d\u8981\u4fdd\u5b58|\u7b49\u6211\u770b\u4e00\u4e0b|\u5148\u522b\u63d0\u4ea4|\u522b\u63d0\u4ea4|\u4e0d\u8981\u63d0\u4ea4|\u5148\u4e0d\u63d0\u4ea4|\u6682\u4e0d\u4fdd\u5b58|\u53ea\u8981\u8349\u7a3f|\u53ea\u8349\u7a3f|draft only|do not save|do not submit|don't save|wait for me)[\s\u3002.!]*$/i;
  const perform = !draft.test(input); input = input.replace(draft, "").replace(/^(?:\u8bf7|please)\s*/i, "");
  const clearing = input.startsWith("\u6e05\u7a7a");
  if (clearing) { const edit = clearOperationText(input); if (!edit) return null; input = edit; }
  const profile = accountProfileIntent(input, perform);
  if (profile) return clearedField(profile, clearing);
  const planning = planningOperationIntent(input, perform);
  if (planning) return clearedField(planning, clearing);
  const fieldOperation = fieldOperationIntent(input, perform);
  if (fieldOperation) return clearedField(fieldOperation, clearing);
  const delivery = deliveryOperationIntent(input, perform);
  if (delivery) return clearedField(delivery, clearing);
  const marketing = marketingOperationIntent(input, perform);
  if (marketing) return clearedField(marketing, clearing);
  const creation = /^(?:\u65b0\u5efa|\u521b\u5efa)\u6218\u7565\u8349\u7a3f\s*(.*)$/i.exec(input) ?? /^create strategy draft\s*(.*)$/i.exec(input);
  let key: BusinessOperationKey, ref: string, field: string | undefined;
  const fields: Record<string, string> = {};
  if (creation) {
    key = "strategy.create";
    const parts = creation[1]!.split(/[;\n]/), first = parts.shift()!.trim();
    if (first && !/[:=]/.test(first)) fields.name = clean(first); else if (first) parts.unshift(first);
    for (const part of parts) {
      const pair = /^\s*([^:=]+)\s*[:=]\s*(.*?)\s*$/.exec(part), name = pair && periodFields[pair[1]!.trim().toLowerCase()];
      if (!pair || !name || !["name", "period", "objective"].includes(name) || Object.hasOwn(fields, name)) return null;
      fields[name] = clean(pair[2]!);
    }
    ref = fields.name ?? "";
  } else {
    const edit = /^(?:\u628a|\u5c06)?\u6218\u7565\s*(.+?)\s*\u7684(\u540d\u79f0|\u5468\u671f|\u76ee\u6807|\u4fee\u8ba2\u539f\u56e0)\s*(?:\u6539\u4e3a|\u4fee\u6539\u4e3a|\u8bbe\u4e3a)\s*([\s\S]*)$/.exec(input) ?? /^(?:change|update) strategy\s+(.+?)\s+(name|period|objective|reason)\s+to\s*([\s\S]*)$/i.exec(input);
    if (edit) { key = "strategy.edit"; ref = clean(edit[1]!); field = periodFields[edit[2]!.toLowerCase()]!; if (edit[3]!.trim()) fields[field] = clean(edit[3]!); }
    else {
      const match = /^(\u4fee\u8ba2|\u53d1\u5e03|\u5206\u6790|\u8bca\u65ad|\u653e\u5f03\u8349\u7a3f|\u653e\u5f03|\u4e22\u5f03)\u6218\u7565(?:\u8349\u7a3f)?\s*(.+)$/.exec(input) ?? /^(revise|publish|analyse|analyze|discard) strategy(?: draft)?\s+(.+)$/i.exec(input);
      if (!match) return null;
      const actions: Record<string, BusinessOperationKey> = { "\u4fee\u8ba2": "strategy.revise", revise: "strategy.revise", "\u53d1\u5e03": "strategy.publish", publish: "strategy.publish", "\u653e\u5f03": "strategy.discard", "\u653e\u5f03\u8349\u7a3f": "strategy.discard", "\u4e22\u5f03": "strategy.discard", discard: "strategy.discard" };
      key = actions[match[1]!.toLowerCase()] ?? "strategy.analyse"; ref = clean(match[2]!);
    }
    fields.targetRef = ref;
  }
  if (ref.length > 200 || /[,;\n?\uff1f]|(?:\u7136\u540e|\u540c\u65f6|\band\b|\bthen\b)/i.test(ref)) return null;
  if (Object.values(fields).some(value => /(?:[,;]\s*(?:\u7136\u540e|\u5220\u9664|\u53d1\u5e03|\u65b0\u5efa|and\b|then\b))/.test(value))) return null;
  const businessOperation: BusinessOperation = { key, originalTarget: ref, ...(field ? { field } : {}) };
  return clearedField({ module: BUSINESS_OPERATIONS[key].module, perform, businessOperation, fields }, clearing);
}

export function operationRequiredFields(state: DirectCreation): string[] {
  const op = state.businessOperation!;
  const spec = operationDefinition(op);
  const required: string[] = [...(spec.target ? ["targetId"] : []), ...spec.required, ...(op.field ? [op.field] : [])];
  if (op.key === "account.profile") {
    required.push(...(op.fields ?? []));
    if (state.fields.tier === "strategic" || state.fields.tier === "\u6218\u7565\u7ea7") required.push("period", "targetAmount", "contactCadenceDays", "execCadenceDays");
  }
  if ((op.key === "target.create" || op.key.startsWith("forecast.")) && state.fields.scopeType === "territory") required.push("territoryName");
  if (op.key === "account.designate" && state.fields.tier === "strategic") required.push("period", "targetAmount", "contactCadenceDays", "execCadenceDays");
  if (op.key === "account.designate" && state.fields.period) required.push("contactCadenceDays", "execCadenceDays");
  return [...new Set(required)];
}

export function continueBusinessOperation(state: DirectCreation, text: string, patch?: Record<string, string>): DirectCreation {
  const op = state.businessOperation!, spec = operationDefinition(op), next = structuredClone(state), answer = text.trim();
  if (!answer || answer.length > 4000) throw Error("invalid_creation_input");
  if (/^(?:\u53d6\u6d88|\u505c\u6b62|cancel|stop)[\s.!\u3002]*$/i.test(answer)) return { ...next, answers: [...next.answers, answer], perform: false, status: "cancelled" };
  if (/^(?:\u5148\u4e0d\u4fdd\u5b58|\u5148\u522b\u4fdd\u5b58|\u4e0d\u8981\u4fdd\u5b58|\u522b\u63d0\u4ea4|\u5148\u522b\u63d0\u4ea4|\u5148\u4e0d\u63d0\u4ea4|\u4e0d\u8981\u63d0\u4ea4|\u53ea\u8981\u8349\u7a3f|draft only|do not save|do not submit|don't save|wait for me)[\s.!\u3002]*$/i.test(answer)) return { ...next, answers: [...next.answers, answer], perform: false };
  const save = /^(?:\u4fdd\u5b58|\u4fdd\u5b58\u4fee\u6539|\u7ee7\u7eed|save|go ahead)[\s.!\u3002]*$/i.test(answer);
  if (!patch && businessOperationIntent(answer)) return state;
  if (!patch && /^(?:\u5982\u4f55|\u600e\u4e48|\u5982\u679c|\u5220\u9664|\u65b0\u589e|\u53d1\u5e03|\u4e0d\u8981|how\b|if\b|delete\b|publish\b)/i.test(answer)) return state;
  const supplied = { ...patch };
  if (!patch && !save && state.missing.length === 1) {
    const key = state.missing[0]!;
    if (key === "targetId") {
      const choices = state.choices?.targetId?.filter(row => row.label === answer || row.label.endsWith(" \u00b7 " + answer));
      if (choices?.length === 1) supplied.targetId = choices[0]!.value;
      else supplied.targetRef = answer;
    } else supplied[key] = answer;
  }
  const allowed: readonly string[] = op.field ? [op.field, ...state.missing.filter(key => (spec.fields as readonly string[]).includes(key))] : spec.fields;
  for (const [key, value] of Object.entries(supplied)) {
    if (!["targetRef", "targetId", ...(["execution", "contact", "milestone", "instalment"].includes(spec.module) ? ["parentId"] : []), ...allowed].includes(key) || typeof value !== "string" || value.length > 4000) throw Error("invalid_creation_fields");
    if (key === "targetId" || key === "targetRef" && value !== next.fields.targetRef) delete next.fields.editToken;
    if (key === "targetRef" && value !== next.fields.targetRef) delete next.fields.targetId;
    if (["campaignRef", "companyName", "projectRef"].includes(key) && value !== next.fields[key]) { delete next.fields.parentId; delete next.fields.targetId; }
    if (key === "parentId" && value !== next.fields.parentId) delete next.fields.targetId;
    next.fields[key] = value.trim();
  }
  next.answers.push(answer); delete next.error;
  if (save) next.perform = true;
  return next;
}

/** Explicitly clearing a nullable native field is still a supplied answer. */
export function operationAllowsBlank(op: BusinessOperation, field: string): boolean {
  const nullable: Partial<Record<BusinessOperationKey, readonly string[]>> = {
    "account.profile": ["website", "creditCode", "province", "region", "employeeCount"],
    "strategy.edit": ["objective", "changeReason"],
    "account.edit": ["website", "creditCode", "province", "region", "employeeCount"],
    "contact.edit": ["title", "department", "email", "mobile", "wechat"],
    "opportunity.edit": ["amount", "expectedCloseAt", "customerBudget"],
    "visit.edit": ["location", "plannedAt"],
    "campaign.edit": ["budgetAmount", "ownerName", "startsAt", "endsAt"],
    "execution.edit": ["assigneeName", "dueAt"],
    "lead.edit": ["subject", "summary", "contactName", "nextFollowUpOn"],
    "contract.edit": ["totalAmount", "termStart", "termEnd", "signedAt"],
    "project.edit": ["managerName", "contractAmount", "endsAt"],
    "milestone.edit": ["dueAt", "completedAt"],
  };
  return nullable[op.key]?.includes(field) ?? false;
}
