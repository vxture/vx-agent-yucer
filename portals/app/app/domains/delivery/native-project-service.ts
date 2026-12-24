import { can } from "../../authz/decide";
import { fail, violation, type RuleResult } from "../shared/result";
import type { AccountStore } from "../account/store";
import type { PipelineStore } from "../pipeline/store";
import { validCloseDate } from "../pipeline/lib/opportunity-draft";
import { createProject, type DeliveryContext } from "./service";
import type { ProjectRecord } from "./store";
import type { ProjectEngagement } from "./lib/project";
export interface NativeProjectInput { createId:string; accountId:string; projectNo:string; name:string; opportunityId:string|null; managerSub:string|null; contractAmount:number|null; currency:string; endsAt:string|null; engagementType:string }
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
function validAmount(value:unknown){return value===null||typeof value==="number"&&Number.isFinite(value)&&value<1e16&&/^\d+(?:\.\d{1,2})?$/.test(String(value));}
function validInput(input:NativeProjectInput){
  return input&&typeof input.createId==="string"&&uuid.test(input.createId)&&typeof input.accountId==="string"&&uuid.test(input.accountId)&&typeof input.name==="string"&&input.name.length<=255&&typeof input.projectNo==="string"&&input.projectNo.length<=64&&typeof input.currency==="string"&&/^[A-Z]{3}$/.test(input.currency)&&validAmount(input.contractAmount)&&(input.opportunityId===null||typeof input.opportunityId==="string"&&uuid.test(input.opportunityId))&&(input.managerSub===null||typeof input.managerSub==="string"&&input.managerSub.length>0&&input.managerSub.length<=128);
}
export async function createNativeProject(ctx:DeliveryContext&{accounts:AccountStore;pipeline:PipelineStore;managerAvailable:(sub:string)=>Promise<boolean>},input:NativeProjectInput):Promise<RuleResult<ProjectRecord>>{
  if(ctx.workspaceId!==ctx.entitlement.workspace_id||!(["delivery.project.upsert","account.view"] as const).every(p=>can(ctx.holder,ctx.entitlement,p,"data").allowed))return fail(violation("denied","project creation unavailable"));
  if(!validInput(input))return fail(violation("invalid_form_fields","invalid project fields"));
  if(input.endsAt!==null&&!(typeof input.endsAt==="string"&&validCloseDate(input.endsAt)))return fail(violation("invalid_date","use a calendar date"));
  if(!["one_off","subscription"].includes(input.engagementType))return fail(violation("unknown_engagement","choose delivery type"));
  if(input.managerSub&&!await ctx.managerAvailable(input.managerSub))return fail(violation("manager_unavailable","choose an available project manager"));
  const account=await ctx.accounts.getAccount(ctx.workspaceId,input.accountId);
  const deal=input.opportunityId&&can(ctx.holder,ctx.entitlement,"pipeline.view","data").allowed?await ctx.pipeline.getOpportunity(ctx.workspaceId,input.opportunityId):undefined;
  try{return await createProject(ctx,{...input,engagementType:input.engagementType as ProjectEngagement,endsAt:input.endsAt?new Date(`${input.endsAt}T00:00:00Z`):null},{accountFound:!!account,opportunityAccountId:deal?.accountId},input.createId);}
  catch(error){
    if(error instanceof Error&&error.message==="project_creation_conflict")return fail(violation("creation_changed","original project creation differs"));
    throw error;
  }
}
