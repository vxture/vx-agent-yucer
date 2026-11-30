import type { AppSession } from "../../(app)/lib/session";
import { getAuthzStore } from "../../authz/store";
import { getStrategyStore } from "../shared/registry";
import { listCampaigns, campaignReturn, createCampaign, editCampaign, upsertExecution } from "../strategy/service";
import { createLead, listLeads, updateLeadDetails } from "../signal/service";
import { mergeFormFields, fieldsFor, type BusinessForm } from "./lib/business-form";
import { isReconForm, reconFormFields, validateReconReady, RECON_FORM_ACTIONS } from "./lib/recon-form";
import { can } from "../../authz/decide";
import type { ExecutionDraft } from "../strategy/lib/lifecycle";
import type { RuleResult } from "../shared/result";
const requireResult = <T>(r:RuleResult<T>):T => {if(!r.ok)throw Error(r.violations[0]?.code??"business_write_refused");return r.value;};
import type { TaskObject } from "./lib/task-contract";
const nullable = (value:unknown) => typeof value === "string" && value.trim() ? value.trim() : null;
const date = (value:unknown) => value ? new Date(`${value}T00:00:00Z`) : null;
/** One write through the original domain service inside the execution transaction. */
export async function writeReconForm(session:AppSession,form:BusinessForm):Promise<TaskObject|null> {
  if (!isReconForm(form.module)) return null;
  if (!can(session.authz,session.entitlement,RECON_FORM_ACTIONS[form.module as keyof typeof RECON_FORM_ACTIONS],"data").allowed) throw Error("permission_denied");
  fieldsFor(form.module,form.fields);
  const base = {workspaceId:session.workspaceId,sub:session.user.sub,holder:session.authz,entitlement:session.entitlement};
  const strategy = {...base,store:getStrategyStore()}, members=getAuthzStore();
  let original:Record<string,unknown>={};
  if (form.targetId) {
    if (form.module === "campaign") original = requireResult(await listCampaigns(strategy)).find(c=>c.id===form.targetId) as unknown as Record<string,unknown>;
    if (form.module === "execution") {
      const campaignId=String(form.fields.campaignId??form.baseline?.campaignId??"");
      original = requireResult(await campaignReturn(strategy,campaignId)).executions.find(e=>e.id===form.targetId) as unknown as Record<string,unknown>;
    }
    if (form.module === "lead") original = requireResult(await listLeads({...base,store:session.stores.signal()})).find(l=>l.id===form.targetId) as unknown as Record<string,unknown>;
    if (!original) throw Error("source_unavailable");
    if (form.module === "lead" && ["converted","disqualified"].includes(String(original.status))) throw Error("lead_final");
    for (const key of form.module === "campaign" ? ["campaignNo"] : ["campaignId"]) if (form.fields[key] !== undefined && (form.fields[key]||null)!==(original[key]||null)) throw Error("invalid_form_relation");
  }
  const f=mergeFormFields(reconFormFields(form.module,original),form.fields);
  validateReconReady(form.module,f);
  for (const key of ["ownerSub","assigneeSub"]) if (f[key] && f[key] !== original[key] && !(await members.listMembers(session.workspaceId)).some(m=>m.status==="active" && m.sub===f[key])) throw Error("invalid_form_owner");
  if (form.module === "campaign") {
    const input={name:String(f.name??""),planId:nullable(f.planId),segmentId:nullable(f.segmentId),channel:nullable(f.channel),budgetAmount:typeof f.budgetAmount==="number"?f.budgetAmount:null,currency:String(f.currency??""),ownerSub:nullable(f.ownerSub),startsAt:date(f.startsAt),endsAt:date(f.endsAt)};
    const row=form.targetId?requireResult(await editCampaign(strategy,form.targetId,input)):requireResult(await createCampaign(strategy,{...input,campaignNo:String(f.campaignNo??"")}));
    return {kind:"campaign",id:row.id};
  }
  if (form.module === "execution") {
    const row=requireResult(await upsertExecution(strategy,String(f.campaignId??""),{id:form.targetId,title:String(f.title??""),actionType:String(f.actionType??"outreach") as ExecutionDraft["actionType"],assigneeSub:nullable(f.assigneeSub),dueAt:date(f.dueAt),status:String(f.status??"pending") as ExecutionDraft["status"]}));
    return {kind:"execution",id:row.id};
  }
  const ctx={...base,store:session.stores.signal(),accounts:session.stores.account(),members,campaigns:strategy.store};
  const input={companyName:String(f.companyName??""),contactName:nullable(f.contactName),subject:nullable(f.subject),summary:nullable(f.summary),accountId:nullable(f.accountId),contactId:nullable(f.contactId),ownerSub:nullable(f.ownerSub),nextFollowUpOn:nullable(f.nextFollowUpOn)};
  const row=form.targetId?requireResult(await updateLeadDetails(ctx,form.targetId,input)):requireResult(await createLead(ctx,{...input,campaignId:nullable(f.campaignId)}));
  return {kind:"lead",id:row.id};
}
