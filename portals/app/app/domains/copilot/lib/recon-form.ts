import { EXECUTION_ACTION_TYPES, EXECUTION_STATUSES } from "../../strategy/lib/lifecycle";
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const isReconForm = (module: string) => ["campaign", "execution", "lead"].includes(module);
export const RECON_FORM_ACTIONS = {
  campaign: "campaign.upsert",
  execution: "campaign.execution.upsert",
  lead: "signal.lead.upsert",
} as const;
export function reconPageHref(module: string, id?: string, create = false): string | null {
  if (module === "campaign") return create ? "/campaign/create" : id ? `/campaign?focus=${id}` : "/campaign";
  if (module === "execution") return id ? `/campaign/new?execution=${id}` : "/campaign/new";
  if (module === "lead" || module === "signal") return create && module === "lead" ? "/lead/new" : id ? `/${module}?focus=${id}` : `/${module}`;
  return module === "funnel" ? "/funnel" : null;
}
export function reconDay(value: unknown): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(String(value));
  if (!Number.isFinite(date.getTime())) throw Error("invalid_form_fields");
  return date.toISOString().slice(0, 10);
}
/** Private drafts may be incomplete; supplied fields must still be well typed. */
export function validateReconFields(module: string, fields: Record<string, unknown>): void {
  if (!isReconForm(module)) return;
  const invalid = () => { throw Error("invalid_form_fields"); };
  const limits: Record<string,number> = { campaignNo:64,name:255,title:255,companyName:255,contactName:255,subject:160,summary:500,channel:64,currency:3,ownerSub:128,assigneeSub:128 };
  for (const [key,max] of Object.entries(limits)) if (key in fields && fields[key] !== null && (typeof fields[key] !== "string" || [...(fields[key] as string)].length > max)) invalid();
  for (const key of ["accountId","contactId","campaignId","planId","segmentId"]) if (fields[key] !== undefined && fields[key] !== null && fields[key] !== "" && (typeof fields[key] !== "string" || !UUID.test(fields[key] as string))) invalid();
  for (const key of ["startsAt","endsAt","dueAt","nextFollowUpOn"]) if (fields[key] !== undefined && fields[key] !== null && fields[key] !== "" && (typeof fields[key] !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(fields[key] as string) || reconDay(fields[key]) !== fields[key])) invalid();
  if (fields.budgetAmount !== undefined && fields.budgetAmount !== null && (typeof fields.budgetAmount !== "number" || !Number.isFinite(fields.budgetAmount) || fields.budgetAmount < 0)) invalid();
  if (fields.currency && !/^[A-Z]{3}$/.test(String(fields.currency))) invalid();
  if (fields.startsAt && fields.endsAt && String(fields.endsAt) < String(fields.startsAt)) invalid();
  if (module === "execution") {
    if (fields.actionType !== undefined && !(EXECUTION_ACTION_TYPES as readonly unknown[]).includes(fields.actionType)) invalid();
    if (fields.status !== undefined && !(EXECUTION_STATUSES as readonly unknown[]).includes(fields.status)) invalid();
  }
}
/** Preparation is stricter than an incomplete private draft. */
export function validateReconReady(module: string, fields: Record<string, unknown>): void {
  validateReconFields(module, fields);
  const required = module === "campaign" ? ["campaignNo", "name", "currency"] : module === "execution" ? ["campaignId", "title"] : ["companyName", "subject"];
  if (required.some(key => typeof fields[key] !== "string" || !String(fields[key]).trim())) throw Error("invalid_form_fields");
}
/** Same field representation in private drafts and native browser controls. */
export function reconFormFields(module: string, record: Record<string,unknown>): Record<string,unknown> {
  if (!isReconForm(module)) return record;
  const fields = { ...record };
  if (module === "campaign") fields.budgetAmount = typeof record.budgetAmount === "object" && record.budgetAmount ? (record.budgetAmount as {amount:number}).amount : record.budgetAmount;
  for (const key of ["startsAt","endsAt","dueAt"]) if (key in fields) fields[key] = reconDay(fields[key]);
  return fields;
}
