import { allowedRevenueMoves, type RevenueStatus } from "../delivery/lib/revenue";
import type { AppSession } from "../../(app)/lib/session";
import { getPrismaClient, prismaEnabled } from "../../lib/db";
import type { LookupKind } from "./lib/basic-lookup";
import { readOperationLookup } from "./operation-lookup";
import { creationReady, type DirectCreation, type CreationResult } from "./lib/direct-creation";

export const operationBase = (s: AppSession) => ({ workspaceId: s.workspaceId, sub: s.user.sub, holder: s.authz, entitlement: s.entitlement });
export const operationIssue = (issue: string, field?: string) => ({ issue, field });
export type OperationReply = { result: CreationResult } | { issue: string; field?: string };
export async function resolveNamedTarget(s: AppSession, state: DirectCreation, kind: LookupKind, parentField?: string): Promise<DirectCreation> {
  const fields={...state.fields},term=fields.targetRef??state.businessOperation!.originalTarget;
  if(parentField&&!fields[parentField])return {...state,status:"needs_input",missing:[parentField]};
  const read=await readOperationLookup(s,{kind,term,...(fields.targetId?{id:fields.targetId}:{}),...(parentField?{parentTerm:fields[parentField],...(fields.parentId?{parentId:fields.parentId}:{})}:{})});
  if(!read.ok)throw Error(read.error==="denied"?"creation_denied":"creation_result_unavailable");
  if(read.result.state==="found") {
    const status=read.result.fields.find(row=>row.key==="revenueStatus")?.value;
    const choices=state.businessOperation!.key === "instalment.transition" && typeof status === "string" ? {status:allowedRevenueMoves(status as RevenueStatus).map(value=>({value,label:value}))}:state.choices;
    return creationReady({...state,choices,fields:{...fields,targetId:read.result.record.id,targetHref:read.result.record.href,...(read.result.parent?{parentId:read.result.parent.id,parentHref:read.result.parent.href}:{})}});
  }
  const choose=read.result.state==="choose"?read.result:null,key=choose?.selection==="parent"?"parentId":"targetId";
  delete fields.targetId;
  return {...state,fields,status:"needs_input",missing:[key],error:choose?"operation_choose_target":"operation_target_missing",choices:{[key]:choose?.candidates.map(row=>({value:row.id,label:`${row.name} / ${row.number}`}))??[]}};
}
export async function lockNamedTarget(s: AppSession, state: DirectCreation) {
  if(!prismaEnabled()||!state.fields.targetId)return;
  const db=await getPrismaClient(),ws=s.workspaceId,id=state.fields.targetId;
  switch(state.module){
    case "account": await db.$queryRaw`SELECT id FROM yucer_core.account WHERE workspace_id=${ws}::uuid AND id=${id}::uuid FOR UPDATE`;break;
    case "contact": await db.$queryRaw`SELECT id FROM yucer_core.person WHERE workspace_id=${ws}::uuid AND id=${id}::uuid FOR UPDATE`;break;
    case "opportunity": await db.$queryRaw`SELECT id FROM yucer_pipeline.opportunity WHERE workspace_id=${ws}::uuid AND id=${id}::uuid FOR UPDATE`;break;
    case "visit": await db.$queryRaw`SELECT id FROM yucer_field.visit WHERE workspace_id=${ws}::uuid AND id=${id}::uuid FOR UPDATE`;break;
    case "contract": await db.$queryRaw`SELECT id FROM yucer_delivery.contract WHERE workspace_id=${ws}::uuid AND id=${id}::uuid FOR UPDATE`;break;
    case "project": await db.$queryRaw`SELECT id FROM yucer_delivery.project WHERE workspace_id=${ws}::uuid AND id=${id}::uuid FOR UPDATE`;break;
    case "milestone": await db.$queryRaw`SELECT id FROM yucer_delivery.project_milestone WHERE workspace_id=${ws}::uuid AND id=${id}::uuid FOR UPDATE`;break;
    case "instalment": await db.$queryRaw`SELECT id FROM yucer_delivery.revenue_schedule WHERE workspace_id=${ws}::uuid AND id=${id}::uuid FOR UPDATE`;break;
    default:throw Error("definition_invalid");
  }
}
export function namedResult(kind: CreationResult["kind"], row:{id:string;name:string}, number:string, href:string, accountId?:string):CreationResult{return {kind,id:row.id,name:row.name,number,href,...(accountId?{accountId}:{})};}
