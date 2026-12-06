import { UUID } from "./task-contract";

export const ACCOUNT_EDIT_FIELDS = ["name", "region", "province", "industryId", "segmentId", "customerTypeId", "customerSizeId", "customerNatureId", "creditCode", "website", "employeeCount"] as const;
export const OPPORTUNITY_ACTIONS = ["edit", "advance", "commitment"] as const;
export type OpportunityFormAction = (typeof OPPORTUNITY_ACTIONS)[number];
export const OPPORTUNITY_ACTION_FIELDS = {
  edit: ["action", "name", "requirement", "amount", "expectedCloseAt", "customerBudget", "contractTypeId", "businessFormId"],
  advance: ["action", "to", "reason"],
  commitment: ["action", "statement", "direction", "dueAt", "counterpartContactId"],
} as const;
export const OPPORTUNITY_FIELDS = [...new Set(Object.values(OPPORTUNITY_ACTION_FIELDS).flat())];
export function opportunityAction(fields: Record<string, unknown>): OpportunityFormAction {
  if (!(OPPORTUNITY_ACTIONS as readonly unknown[]).includes(fields.action)) throw Error("invalid_form_action");
  return fields.action as OpportunityFormAction;
}
export function formDay(value: unknown): string | null {
  if (value === null) return null;
  if (value instanceof Date) return Number.isFinite(value.getTime()) ? value.toISOString().slice(0, 10) : null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw Error("invalid_form_fields");
  const date = new Date(`${value}T00:00:00Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw Error("invalid_form_fields");
  return value;
}
/** Partial patches may omit action; final preparation always names one action. */
export function validateOpportunityFields(fields: Record<string, unknown>, ready = false): void {
  const invalid = () => { throw Error("invalid_form_fields"); };
  if (fields.action !== undefined || ready) {
    const action = opportunityAction(fields), allowed: readonly string[] = OPPORTUNITY_ACTION_FIELDS[action];
    if (Object.keys(fields).some(key => !allowed.includes(key))) throw Error("form_action_fields_mixed");
  }
  for (const [key, max] of [["name", 255], ["requirement", 5000], ["to", 80], ["reason", 2000], ["statement", 2000]] as const) {
    const value = fields[key];
    if (value !== undefined && (typeof value !== "string" || [...value].length > max || /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(value))) invalid();
    if (["name", "requirement", "to", "statement"].includes(key) && value !== undefined && !String(value).trim()) invalid();
  }
  for (const key of ["amount", "customerBudget"]) if (fields[key] !== undefined && fields[key] !== null &&
    (typeof fields[key] !== "number" || !Number.isFinite(fields[key]) || Number(fields[key]) < 0 || Number(fields[key]) > Number.MAX_SAFE_INTEGER)) invalid();
  for (const key of ["contractTypeId", "businessFormId", "counterpartContactId"]) if (fields[key] !== undefined && fields[key] !== null &&
    (typeof fields[key] !== "string" || !UUID.test(fields[key]))) invalid();
  for (const key of ["expectedCloseAt", "dueAt"]) if (fields[key] !== undefined) formDay(fields[key]);
  if (fields.direction !== undefined && !["we_owe", "they_owe"].includes(String(fields.direction))) invalid();
  if (!ready) return;
  const action = opportunityAction(fields);
  if (action === "edit" && Object.keys(fields).filter(key => key !== "action").length === 0) throw Error("empty_patch");
  if (action === "advance" && !fields.to) invalid();
  if (action === "commitment" && (!fields.statement || !fields.direction || !fields.dueAt)) invalid();
}
export function validateAccountEdit(fields: Record<string, unknown>): void {
  if (Object.keys(fields).some(key => !(ACCOUNT_EDIT_FIELDS as readonly string[]).includes(key))) throw Error("account_edit_field_not_registered");
  if (!Object.keys(fields).length) throw Error("empty_patch");
}
