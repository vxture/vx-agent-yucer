import { UUID } from "./task-contract";
import { formDay } from "./account-opportunity-form";

export const SETTLEMENT_MODULES = ["contract", "project", "instalment"] as const;
export type SettlementModule = (typeof SETTLEMENT_MODULES)[number];
const contractDraft = ["contractNo", "name", "accountId", "opportunityId", "totalAmount", "currency", "termStart", "termEnd", "noticeDays", "status", "signedAt"];
const projectDraft = ["projectNo", "name", "accountId", "opportunityId", "managerSub", "contractAmount", "currency", "endsAt", "engagementType"];
export const SETTLEMENT_ACTION_FIELDS = {
  contract: {
    create: ["action", ...contractDraft],
    edit: ["action", "name", "totalAmount", "currency", "termStart", "termEnd", "noticeDays", "status", "signedAt"],
    line: ["action", "lineId", "productId", "quantity", "unitPrice", "termEnd"],
    renewal_outcome: ["action", "eventType", "reason"],
    renew: ["action", "parentContractId", ...contractDraft],
  },
  project: {
    create: ["action", ...projectDraft],
    edit: ["action", "name", "managerSub", "contractAmount", "endsAt", "engagementType"],
    cancel: ["action"],
    milestone: ["action", "milestoneId", "sequence", "name", "dueAt", "completedAt", "status", "acceptanceAt", "acceptanceBy", "reason"],
  },
  instalment: {
    create: ["action", "projectId", "milestoneId", "plannedAmount", "currency", "dueAt"],
    transition: ["action", "to", "actualAmount", "at"],
  },
} as const;
export const SETTLEMENT_FIELDS: Record<SettlementModule, readonly string[]> = {
  contract: [...new Set(Object.values(SETTLEMENT_ACTION_FIELDS.contract).flat())],
  project: [...new Set(Object.values(SETTLEMENT_ACTION_FIELDS.project).flat())],
  instalment: [...new Set(Object.values(SETTLEMENT_ACTION_FIELDS.instalment).flat())],
};
export const isSettlementModule = (value: unknown): value is SettlementModule => (SETTLEMENT_MODULES as readonly unknown[]).includes(value);
export function settlementAction(module: SettlementModule, fields: Record<string, unknown>): string {
  if (typeof fields.action !== "string" || !Object.hasOwn(SETTLEMENT_ACTION_FIELDS[module], fields.action)) throw Error("invalid_form_action");
  return fields.action;
}
/** Partial updates may omit action; a prepared proposal always fixes one verb. */
export function validateSettlementFields(module: SettlementModule, fields: Record<string, unknown>, ready = false): void {
  const invalid = () => { throw Error("invalid_form_fields"); };
  let action: string | undefined;
  if (fields.action !== undefined || ready) {
    action = settlementAction(module, fields);
    const allowed = (SETTLEMENT_ACTION_FIELDS[module] as Record<string, readonly string[]>)[action]!;
    if (Object.keys(fields).some(key => !allowed.includes(key))) throw Error("form_action_fields_mixed");
  } else if (Object.keys(fields).some(key => !SETTLEMENT_FIELDS[module].includes(key))) invalid();
  for (const [key, max] of [["name", 255], ["contractNo", 64], ["projectNo", 64], ["managerSub", 128], ["acceptanceBy", 255], ["reason", action === "renewal_outcome" ? 255 : 2000]] as const) {
    const item = fields[key];
    if (item !== undefined && !(item === null && key === "managerSub") && (typeof item !== "string" || item.length > max || /[\x00-\x1f\x7f]/.test(item))) invalid();
    if (item !== undefined && ["name", "contractNo", "projectNo"].includes(key) && !String(item).trim()) invalid();
  }
  for (const key of ["accountId", "opportunityId", "parentContractId", "lineId", "productId", "projectId", "milestoneId"]) {
    const item = fields[key];
    if (item !== undefined && item !== null && (typeof item !== "string" || !UUID.test(item))) invalid();
  }
  if (fields.currency !== undefined && (typeof fields.currency !== "string" || !/^[A-Z]{3}$/.test(fields.currency))) invalid();
  for (const key of ["totalAmount", "contractAmount", "plannedAmount", "actualAmount", "quantity", "unitPrice"]) {
    const item = fields[key];
    if (item !== undefined && item !== null && (typeof item !== "number" || !Number.isFinite(item) || item < 0 || item > Number.MAX_SAFE_INTEGER)) invalid();
    if (["plannedAmount", "actualAmount", "quantity", "unitPrice"].includes(key) && item === null) invalid();
  }
  if (fields.quantity !== undefined && Number(fields.quantity) <= 0) invalid();
  for (const key of ["termStart", "termEnd", "signedAt", "endsAt", "dueAt", "completedAt", "acceptanceAt", "at"]) if (fields[key] !== undefined) formDay(fields[key]);
  if (fields.noticeDays !== undefined && (!Number.isInteger(fields.noticeDays) || Number(fields.noticeDays) < 0 || Number(fields.noticeDays) > 365)) invalid();
  if (fields.sequence !== undefined && (!Number.isSafeInteger(fields.sequence) || Number(fields.sequence) < 0)) invalid();
  if (fields.engagementType !== undefined && !["one_off", "subscription"].includes(String(fields.engagementType))) invalid();
  if (fields.status !== undefined && !(module === "contract" ? ["draft", "active", "terminated"] : ["pending", "in_progress", "done", "missed"]).includes(String(fields.status))) invalid();
  if (fields.eventType !== undefined && !["downgraded", "lost"].includes(String(fields.eventType))) invalid();
  if (fields.to !== undefined && !["planned", "invoiced", "settled", "overdue", "written_off"].includes(String(fields.to))) invalid();
  if (fields.to !== undefined && fields.to !== "settled" && (fields.actualAmount !== undefined || fields.at !== undefined)) throw Error("form_action_fields_mixed");
  if (!ready) return;
  const require = (keys: string[]) => { if (keys.some(key => fields[key] === undefined || fields[key] === null || fields[key] === "")) invalid(); };
  if (action === "create" || action === "renew") {
    require(module === "contract" ? ["contractNo", "name", "accountId", "currency", "status", "noticeDays"] : module === "project" ? ["projectNo", "name", "accountId", "currency", "engagementType"] : ["projectId", "milestoneId", "plannedAmount", "currency"]);
    if (action === "renew") require(["parentContractId"]);
  }
  if (action === "edit" && Object.keys(fields).filter(key => key !== "action").length === 0) throw Error("empty_patch");
  if (action === "line" && !fields.lineId) require(["productId", "quantity", "unitPrice"]);
  if (action === "milestone" && !fields.milestoneId) require(["sequence", "name", "status"]);
  if (action === "renewal_outcome") require(["eventType", "reason"]);
  if (action === "transition") { require(["to"]); if (fields.to === "settled") require(["actualAmount"]); }
}
export function settlementFormPermission(form: { module: string; fields: Record<string, unknown> }) {
  if (!isSettlementModule(form.module)) throw Error("invalid_form_module");
  const action = settlementAction(form.module, form.fields);
  return form.module === "contract" ? action === "renew" || action === "renewal_outcome" ? "delivery.contract.renew" : "delivery.contract.upsert"
    : form.module === "project" ? action === "milestone" ? "delivery.milestone.upsert" : "delivery.project.upsert" : "delivery.revenue.upsert";
}
export function settlementFormRequiresConfirmation(form: { module: string; fields: Record<string, unknown> }) {
  return isSettlementModule(form.module) && (["cancel", "renew", "renewal_outcome", "transition"].includes(settlementAction(form.module, form.fields)) ||
    form.module === "contract" && form.fields.status === "terminated");
}
