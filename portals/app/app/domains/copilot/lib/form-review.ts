import { CATALOG_TEXT_LIMITS } from "../../catalog/lib/text-limits";
import { SEGMENT_TEXT_LIMITS } from "../../strategy/lib/segment-text-limits";
import type { BusinessForm, FormFields, FormModule } from "./business-form";
import { ACCOUNT_EDIT_FIELDS, OPPORTUNITY_ACTION_FIELDS, opportunityAction } from "./account-opportunity-form";
import { isSettlementModule,SETTLEMENT_ACTION_FIELDS,settlementAction } from "./settlement-form";

export interface ReviewOption { value: string; label: string }
export interface FormReviewCatalog { labels: Record<string, string>; options: Record<string, ReviewOption[]>;
  visit?:Awaited<ReturnType<typeof import("../visit-task-adapter").visitTaskReviewCatalog>> }
export interface ReviewField { path: string; kind?: "select" | "number" | "long" | "date" | "fixed"; choices?: string; required?: boolean; max?: number; min?: number }
export const REVIEW_FIELDS: Record<FormModule, readonly ReviewField[]> = {
  visit:[{path:"action",kind:"fixed"}],
  contract:[{path:"action",kind:"fixed"},{path:"contractNo",max:64},{path:"name",max:255},{path:"accountId",kind:"select",choices:"accounts"},
    {path:"opportunityId",kind:"select",choices:"opportunities"},{path:"totalAmount",kind:"number",min:0},{path:"currency",max:3},
    {path:"termStart",kind:"date"},{path:"termEnd",kind:"date"},{path:"noticeDays",kind:"number",min:0,max:365},
    {path:"status",kind:"select",choices:"contractStatuses"},{path:"signedAt",kind:"date"},{path:"parentContractId",kind:"select",choices:"contracts"},
    {path:"lineId",kind:"select",choices:"lines"},{path:"productId",kind:"select",choices:"products"},{path:"quantity",kind:"number",min:0},
    {path:"unitPrice",kind:"number",min:0},{path:"eventType",kind:"select",choices:"renewalEvents"},{path:"reason",kind:"long",max:255}],
  project:[{path:"action",kind:"fixed"},{path:"projectNo",max:64},{path:"name",max:255},{path:"accountId",kind:"select",choices:"accounts"},
    {path:"opportunityId",kind:"select",choices:"opportunities"},{path:"managerSub",kind:"select",choices:"members"},{path:"contractAmount",kind:"number",min:0},
    {path:"currency",max:3},{path:"endsAt",kind:"date"},{path:"engagementType",kind:"select",choices:"engagementTypes"},
    {path:"milestoneId",kind:"select",choices:"milestones"},{path:"sequence",kind:"number",min:0},{path:"dueAt",kind:"date"},
    {path:"completedAt",kind:"date"},{path:"status",kind:"select",choices:"milestoneStatuses"},{path:"acceptanceAt",kind:"date"},
    {path:"acceptanceBy",max:255},{path:"reason",kind:"long",max:2000}],
  instalment:[{path:"action",kind:"fixed"},{path:"projectId",kind:"select",choices:"projects"},{path:"milestoneId",kind:"select",choices:"milestones"},
    {path:"plannedAmount",kind:"number",min:0},{path:"currency",max:3},{path:"dueAt",kind:"date"},{path:"to",kind:"select",choices:"revenueStatuses"},
    {path:"actualAmount",kind:"number",min:0},{path:"at",kind:"date"}],
  campaign: [{path:"campaignNo",max:64,required:true},{path:"name",max:255,required:true},{path:"planId",kind:"select",choices:"strategies"},{path:"segmentId",kind:"select",choices:"segments"},{path:"channel",max:64},{path:"budgetAmount",kind:"number",min:0},{path:"currency",max:3,required:true},{path:"ownerSub",kind:"select",choices:"members"},{path:"startsAt",kind:"date"},{path:"endsAt",kind:"date"}],
  execution: [{path:"campaignId",kind:"select",choices:"campaigns",required:true},{path:"title",max:255,required:true},{path:"actionType",kind:"select",choices:"actionTypes"},{path:"assigneeSub",kind:"select",choices:"members"},{path:"dueAt",kind:"date"},{path:"status",kind:"select",choices:"executionStatus"}],
  lead: [{path:"subject",max:160,required:true},{path:"companyName",max:255,required:true},{path:"summary",kind:"long",max:500},{path:"accountId",kind:"select",choices:"accounts"},{path:"contactId",kind:"select",choices:"contacts"},{path:"contactName",max:255},{path:"ownerSub",kind:"select",choices:"members"},{path:"nextFollowUpOn",kind:"date"},{path:"campaignId",kind:"select",choices:"campaigns"}],
  account: [
    {path:"name",required:true,max:200}, {path:"tier",kind:"select",choices:"tier"},
    {path:"industryId",kind:"select",choices:"industries"}, {path:"customerSizeId",kind:"select",choices:"customerSizes"},
    {path:"customerTypeId",kind:"select",choices:"customerTypes"}, {path:"customerNatureId",kind:"select",choices:"customerNatures"},
    {path:"region",kind:"select",choices:"regions"}, {path:"province",kind:"select",choices:"provinces"},
    {path:"segmentId",kind:"select",choices:"segments"}, {path:"employeeCount",kind:"number",min:0},
    {path:"creditCode",max:18}, {path:"website",max:500},
  ],
  opportunity: [
    {path:"action",kind:"fixed",required:true},
    {path:"name",required:true,max:255}, {path:"requirement",kind:"long",required:true,max:5000},
    {path:"amount",kind:"number",min:0}, {path:"expectedCloseAt",kind:"date"},
    {path:"customerBudget",kind:"number",min:0},
    {path:"contractTypeId",kind:"select",choices:"contractTypes"},
    {path:"businessFormId",kind:"select",choices:"businessForms"},
    {path:"to",kind:"select",choices:"stages",required:true}, {path:"reason",kind:"long",max:2000},
    {path:"statement",kind:"long",max:2000,required:true},
    {path:"direction",kind:"select",choices:"directions",required:true},
    {path:"dueAt",kind:"date",required:true},
    {path:"counterpartContactId",kind:"select",choices:"contacts"},
  ],
  segment: [
    {path:"name",required:true,max:SEGMENT_TEXT_LIMITS.name}, {path:"status",kind:"select",choices:"status"},
    ...(["needSummary","customerNeed","buyingScenario","expectedOutcome","entryBarrier"] as const).map(key=>({path:`criteria.${key}`,kind:"long" as const,max:SEGMENT_TEXT_LIMITS[key]})),
  ],
  solution: [{path:"name",required:true,max:CATALOG_TEXT_LIMITS.name},{path:"novelty",kind:"select",choices:"novelty"},
    {path:"summary",kind:"long",max:CATALOG_TEXT_LIMITS.summary},{path:"scenario",kind:"long",max:CATALOG_TEXT_LIMITS.scenario}],
  strategy: [{path:"name",required:true,max:200},{path:"period",max:200},{path:"strategyTypeId",kind:"select",choices:"strategyTypes"},
    {path:"ownerSub",kind:"select",choices:"members"},{path:"objective",kind:"long",max:2000},{path:"changeReason",kind:"long",max:2000}],
  sales_plan: [{path:"year",kind:"number",required:true,min:2000,max:2200},{path:"content.allocationNote",kind:"long",max:2000},{path:"content.capacityNote",kind:"long",max:2000}],
};
/** An action is fixed when the private draft is created. The compact editor
 * never changes the meaning of an already prepared operation. */
export function reviewFieldsFor(form: BusinessForm): readonly ReviewField[] {
  if(isSettlementModule(form.module)){
    const allowed=(SETTLEMENT_ACTION_FIELDS[form.module] as Record<string,readonly string[]>)[settlementAction(form.module,form.fields)]!;
    return REVIEW_FIELDS[form.module].filter(field=>allowed.includes(field.path)&&
      !(form.module==="contract"&&form.fields.lineId&&field.path==="productId")&&
      !(form.module==="project"&&form.fields.milestoneId&&field.path==="sequence")&&
      !(form.module==="contract"&&field.path==="lineId"&&!form.fields.lineId)&&
      !(form.module==="project"&&field.path==="milestoneId"&&!form.fields.milestoneId)&&
      !(form.module==="instalment"&&form.fields.action==="transition"&&form.fields.to!=="settled"&&["actualAmount","at"].includes(field.path)))
      .map(field=>["lineId",...(form.module==="project"?["milestoneId"]:[])].includes(field.path)?{...field,kind:"fixed" as const}:field);
  }
  if (form.module === "account" && form.targetId) return REVIEW_FIELDS.account.filter(field => (ACCOUNT_EDIT_FIELDS as readonly string[]).includes(field.path));
  if (form.module !== "opportunity") return REVIEW_FIELDS[form.module];
  const fields: readonly string[] = OPPORTUNITY_ACTION_FIELDS[opportunityAction(form.fields)];
  return REVIEW_FIELDS.opportunity.filter(field => fields.includes(field.path));
}
export function formReviewTitle(form: BusinessForm, labels: Record<string,string>, fallback: string): string {
  const name = form.fields.name ?? form.fields.subject ?? form.fields.title ??
    (form.targetId ? labels[form.targetId] : undefined) ?? form.baseline?.name ?? fallback;
  return readableText(String(name), labels, fallback);
}
/** These registered actions use the controlled task editor. The customer
 * creation page is not an editor for an existing customer's basic fields. */
export function usesCompactTaskEditor(form: BusinessForm): boolean {
  return ["opportunity","visit","contract","project","instalment"].includes(form.module) || (form.module === "account" && form.targetId !== null);
}
const UUID_TEXT = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
/** Display only. Internal keys, form snapshots and URL targets stay untouched. */
export function readableText(text: string, labels: Record<string,string> = {}, unavailable = "\u5173\u8054\u4fe1\u606f\u5f85\u6838\u5bf9"): string {
  return text.replace(/\b(?:[A-Z]+-)?[0-9a-f]{32}(?:[0-9a-f]{32})?\b/gi, unavailable)
    .replace(UUID_TEXT, id => labels[id.toLowerCase()] ?? unavailable);
}
/** Keep useful business numbers; generated storage tokens add no sales context. */
export function readableBusinessNumber(value: string): string {
  return /(?:[0-9a-f]{32}|[0-9a-f]{8}-[0-9a-f-]{27})/i.test(value) ? "" : value;
}
export function pathValue(fields: FormFields, path: string): unknown {
  return path.split(".").reduce<unknown>((v,key)=>v && typeof v === "object" ? (v as FormFields)[key] : undefined, fields);
}
export function fieldPatch(path: string, value: unknown): FormFields {
  return path.split(".").reverse().reduce<unknown>((v,key)=>({[key]:v}),value) as FormFields;
}
export function reviewValue(value: unknown, labels: Record<string,string>, copy: {empty:string;unavailable:string;yes:string;no:string;entries:string}, depth = 0, field = ""): string {
  if (value === null || value === undefined || value === "") return copy.empty;
  if (typeof value === "boolean") return value ? copy.yes : copy.no;
  if (typeof value === "number") return String(value);
  if (typeof value === "string") return readableText(labels[value] ?? (/(?:Ids?|Sub)$/.test(field)?copy.unavailable:value),labels,copy.unavailable);
  if (depth > 3) return copy.entries;
  if (Array.isArray(value)) return value.length ? value.map(v=>reviewValue(v,labels,copy,depth+1,field)).join(" / ") : copy.empty;
  if (typeof value === "object") {
    const row=value as FormFields;
    const entries=Object.entries(row).filter(([k])=>!/(?:^id$|^key$|version|schemaVersion)/i.test(k));
    return entries.length ? entries.map(([key,v])=>reviewValue(v,labels,copy,depth+1,key)).join(" \u00b7 ") : copy.entries;
  }
  return copy.empty;
}
