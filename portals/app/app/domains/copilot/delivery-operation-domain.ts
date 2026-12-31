import { businessPageHref } from "./lib/business-route";
import type { AppSession } from "../../(app)/lib/session";
import { can } from "../../authz/decide";
import { getDeliveryStore } from "../shared/registry";
import { upsertContract, upsertContractLine, removeContractLine, removeContract, editProject, cancelProject, upsertMilestone, removeMilestone, transitionInstalment, removeInstalment, recordRenewalOutcome, renewContract } from "../delivery/service";
import { CONTRACT_STATUSES, contractPhase, type ContractDraft } from "../delivery/lib/contract";
import { REVENUE_STATUSES, MILESTONE_STATUSES, type RevenueStatus } from "../delivery/lib/revenue";
import { ENGAGEMENT_TYPES } from "../delivery/lib/project";
import { money } from "../shared/money";
import { DELIVERY_OPERATIONS } from "./lib/delivery-operation";
import { readOperationLookup } from "./operation-lookup";
import { operationNumber, operationText, operationDay, operationMember } from "./operation-values";
import { resolveNamedTarget, lockNamedTarget, operationBase, namedResult, operationIssue as issue, type OperationReply } from "./named-operation-domain";
import { creationReady, type DirectCreation, type CreationResult } from "./lib/direct-creation";
export const isDeliveryOperation=(key:string)=>Object.hasOwn(DELIVERY_OPERATIONS,key);
export async function resolveDeliveryOperation(s:AppSession,state:DirectCreation):Promise<DirectCreation>{
  const aliases:Record<string,string>={"\u8ba1\u5212\u4e2d":"planned","\u5df2\u5f00\u7968":"invoiced","\u5df2\u5b9e\u6536":"settled","\u5b9e\u6536":"settled","\u5df2\u903e\u671f":"overdue","\u5df2\u6838\u9500":"written_off","\u5df2\u5b8c\u6210":"done","\u5b8c\u6210":"done","\u8fdb\u884c\u4e2d":"in_progress","\u672a\u5f00\u59cb":"pending","\u5df2\u751f\u6548":"active","\u8349\u7a3f":"draft","\u5df2\u7ec8\u6b62":"terminated"};
  if(aliases[state.fields.status!])state={...state,fields:{...state.fields,status:aliases[state.fields.status!]!}};
  if(state.module!=="milestone")return resolveNamedTarget(s,state,state.module as "contract"|"project"|"instalment",state.module==="instalment"?"projectRef":undefined);
  const fields={...state.fields};if(!fields.projectRef)return {...state,status:"needs_input",missing:["projectRef"]};
  const parent=await readOperationLookup(s,{kind:"project",term:fields.projectRef,...(fields.parentId?{id:fields.parentId}:{})});
  if(!parent.ok)throw Error("creation_denied");
  if(parent.result.state!=="found")return {...state,status:"needs_input",missing:["projectRef"],error:"account_unavailable"};
  const id=parent.result.record.id,rows=(await getDeliveryStore().listMilestones(s.workspaceId,id)).filter(row=>(row.id===fields.targetRef||row.name===fields.targetRef||String(row.sequence)===fields.targetRef)&&(!fields.targetId||row.id===fields.targetId));
  if(rows.length!==1)return {...state,fields:{...fields,parentId:id},status:"needs_input",missing:["targetId"],error:rows.length?"operation_choose_target":"operation_target_missing",choices:{targetId:rows.map(row=>({value:row.id,label:`${row.sequence} / ${row.name}`}))}};
  return creationReady({...state,fields:{...fields,targetId:rows[0]!.id,parentId:id,targetHref:parent.result.record.href,parentHref:parent.result.record.href}});
}
export async function writeDeliveryOperation(s:AppSession,state:DirectCreation):Promise<OperationReply>{
  await lockNamedTarget(s,state);const checked=await resolveDeliveryOperation(s,state);if(checked.status!=="ready")return issue(checked.error??"definition_invalid",checked.missing[0]);
  const f=checked.fields,op=checked.businessOperation!,key=op.key,ctx={...operationBase(s),store:getDeliveryStore()},id=f.targetId!;
  if(checked.module==="contract"){
    const row=await ctx.store.getContract(s.workspaceId,id);if(!row)return issue("operation_target_missing","targetId");
    const result=namedResult("contract",row,row.contractNo,f.targetHref!,row.accountId),saved=(r:{ok:boolean;violations?:readonly {code:string;field?:string}[]}):OperationReply=>r.ok?{result}:issue(r.violations?.[0]?.code??"definition_invalid",r.violations?.[0]?.field);
    if(key==="contract.delete"){const r=await removeContract(ctx,id);return r.ok?{result:{...result,removed:true,href:"/account"}}:saved(r);}
    if(key==="renewal.prepare")return {result:{...result,details:[{key:"status",value:contractPhase(row,new Date())},{key:"termEnd",value:row.termEnd?.toISOString().slice(0,10)??null},{key:"noticeDays",value:row.noticeDays},{key:"successor",value:row.renewedBy?"specified":"missing"}]}};
    if(key==="contract.renewal_outcome")return saved(await recordRenewalOutcome(ctx,id,{eventType:f.eventType!,reason:f.reason!}));
    if(key==="contract.line"||key==="contract.line_remove"){
      const product=await readOperationLookup(s,{kind:"product",term:f.productRef!});if(!product.ok||product.result.state!=="found")return issue("product_unavailable","productRef");
      const productId=product.result.record.id,lines=row.lines.filter(l=>l.productId===productId);if(lines.length>1)return issue("definition_invalid","productRef");
      if(key==="contract.line_remove")return lines[0]?saved(await removeContractLine(ctx,id,lines[0].id)):issue("product_unavailable","productRef");
      const quantity=operationNumber(f.quantity),unitPrice=operationNumber(f.unitPrice),termEnd=f.termEnd===undefined?lines[0]?.termEnd??null:operationDay(f.termEnd);
      if(quantity===null||quantity<=0)return issue("definition_invalid","quantity");if(unitPrice===null)return issue("amount_invalid","unitPrice");if(termEnd===undefined)return issue("date_invalid","termEnd");
      return saved(await upsertContractLine(ctx,id,{productId,quantity,unitPrice,termEnd},lines[0]?.id));
    }
    if(key==="contract.renew"){
      const start=operationDay(f.termStart),end=operationDay(f.termEnd),total=operationNumber(f.totalAmount);if(!start||!end)return issue("date_invalid",!start?"termStart":"termEnd");if(total===null)return issue("amount_invalid","totalAmount");
      const r=await renewContract(ctx,id,{contractNo:f.contractNo!,name:f.name!,accountId:row.accountId,opportunityId:row.opportunityId,totalAmount:total,currency:row.currency,termStart:start,termEnd:end,noticeDays:row.noticeDays,status:"draft",signedAt:null});
      return r.ok?{result:namedResult("contract",r.value,r.value.contractNo,`/delivery?read=contract&record=${r.value.id}`,r.value.accountId)}:saved(r);
    }
    const field=op.field!;let value:unknown=operationText(f[field]);
    if(["termStart","termEnd","signedAt"].includes(field)){value=operationDay(f[field]);if(value===undefined)return issue("date_invalid",field);}
    if(["totalAmount","noticeDays"].includes(field)){value=value===null?null:operationNumber(f[field]);if(value===null&&(field==="noticeDays"||operationText(f[field])!==null))return issue("amount_invalid",field);}
    if(field==="status"&&!(CONTRACT_STATUSES as readonly string[]).includes(f.status!))return issue("unknown_status",field);
    const input:ContractDraft={contractNo:row.contractNo,name:row.name,accountId:row.accountId,opportunityId:row.opportunityId,totalAmount:row.totalAmount,currency:row.currency,termStart:row.termStart,termEnd:row.termEnd,noticeDays:row.noticeDays,status:row.status,signedAt:row.signedAt,[field]:value};
    const changed=await upsertContract(ctx,input,id);
    return changed.ok?{result:{...result,name:changed.value.name}}:saved(changed);
  }
  if(checked.module==="project"){
    const row=await ctx.store.getProject(s.workspaceId,id);if(!row)return issue("operation_target_missing","targetId");
    const result=namedResult("project",row,row.projectNo,f.targetHref!,row.accountId),saved=(r:{ok:boolean;violations?:readonly {code:string;field?:string}[]}):OperationReply=>r.ok?{result}:issue(r.violations?.[0]?.code??"definition_invalid",r.violations?.[0]?.field);
    if(key==="project.cancel")return saved(await cancelProject(ctx,id));
    const field=op.field!;let value:unknown=operationText(f[field]);
    if(field==="contractAmount"){value=value===null?null:operationNumber(f[field]);if(value===null&&operationText(f[field])!==null)return issue("amount_invalid",field);}
    if(field==="endsAt"){value=operationDay(f[field]);if(value===undefined)return issue("date_invalid",field);}
    if(field==="managerName"){value=value===null?null:await operationMember(s,f.managerName!);if(value===null&&operationText(f[field])!==null)return issue("member_unavailable",field);}
    if(field==="engagementType"&&!(ENGAGEMENT_TYPES as readonly string[]).includes(f.engagementType!))return issue("definition_invalid",field);
    const changed=await editProject(ctx,id,{name:row.name,managerSub:row.managerSub,contractAmount:row.contractAmount?.amount??null,currency:row.currency,endsAt:row.endsAt,engagementType:row.engagementType,[field==="managerName"?"managerSub":field]:value});
    return changed.ok?{result:{...result,name:field==="name"?f.name!.trim():row.name}}:saved(changed);
  }
  const parentId=f.parentId!,parent=await ctx.store.getProject(s.workspaceId,parentId);if(!parent)return issue("operation_target_missing","projectRef");
  let result=namedResult("project",parent,parent.projectNo,f.parentHref??businessPageHref("project",parentId)!,parent.accountId),saved=(r:{ok:boolean;violations?:readonly {code:string;field?:string}[]}):OperationReply=>r.ok?{result}:issue(r.violations?.[0]?.code??"definition_invalid",r.violations?.[0]?.field);
  if(checked.module==="instalment"){
    const row=(await ctx.store.listInstalments(s.workspaceId,parentId)).find(r=>r.id===id);if(!row)return issue("operation_target_missing","targetId");
    result={...result,kind:"instalment",id,projectId:parentId,number:String(row.sequence)};
    if(key==="instalment.delete"){const removed=await removeInstalment(ctx,parentId,id);return removed.ok?{result:{...result,removed:true}}:saved(removed);}
    if(!(REVENUE_STATUSES as readonly string[]).includes(f.status!))return issue("unknown_status","status");
    if(f.actualAmount&&operationNumber(f.actualAmount)===null)return issue("amount_invalid","actualAmount");
    if(f.status==="settled"&&operationNumber(f.actualAmount)===null)return issue("actual_amount_required","actualAmount");
    const at=f.occurredAt?new Date(f.occurredAt):undefined;if(at&&(!Number.isFinite(at.getTime())||at>new Date()))return issue("date_invalid","occurredAt");
    const changed=await transitionInstalment(ctx,{projectId:parentId,instalmentId:id,to:f.status as RevenueStatus,...(f.actualAmount?{actualAmount:money(operationNumber(f.actualAmount)!,row.plannedAmount.currency)}:{}),at});
    return changed.ok?{result:{...result,details:[{key:"status",value:changed.value.status},{key:"plannedAmount",value:row.plannedAmount.amount,currency:row.plannedAmount.currency},{key:"actualAmount",value:f.status==="settled"?operationNumber(f.actualAmount):row.actualAmount?.amount??null,currency:row.plannedAmount.currency}]}}:saved(changed);
  }
  const row=(await ctx.store.listMilestones(s.workspaceId,parentId)).find(r=>r.id===id);if(!row)return issue("operation_target_missing","targetId");
  result={...result,kind:"milestone",id,projectId:parentId,name:row.name,number:String(row.sequence)};
  if(key==="milestone.delete"){const removed=await removeMilestone(ctx,parentId,row.sequence);return removed.ok?{result:{...result,removed:true}}:saved(removed);}
  const field=op.field!;let value:unknown=operationText(f[field]);
  if(["dueAt","completedAt"].includes(field)){value=operationDay(f[field]);if(value===undefined)return issue("date_invalid",field);}
  if(field==="status"&&!(MILESTONE_STATUSES as readonly string[]).includes(f.status!))return issue("unknown_status",field);
  let acceptance=row.acceptance;
  if(field==="acceptedAt"){
    const date=operationDay(f.acceptedAt);if(!date||!f.acceptedBy)return issue(!date?"date_invalid":"acceptor_required",!date?"acceptedAt":"acceptedBy");
    acceptance={at:date,by:f.acceptedBy,recordedBySub:s.user.sub};
  }
  const completedAt=field==="status"&&f.status==="done"?(operationDay(f.completedAt)??row.completedAt):field==="status"&&f.status!=="done"?null:row.completedAt;
  if(field==="status"&&f.status==="done"&&!completedAt)return issue("completion_required","completedAt");
  const changed=await upsertMilestone(ctx,parentId,{...row,acceptance,completedAt,...(field==="acceptedAt"?{}:{[field]:value})},{reason:f.reason??""});
  return changed.ok?{result:{...result,name:changed.value.name}}:saved(changed);
}
export async function readDeliveryOperationResult(s:AppSession,r:CreationResult):Promise<CreationResult|null>{
  const key=r.operation!,spec=DELIVERY_OPERATIONS[key as keyof typeof DELIVERY_OPERATIONS];if(!spec||!can(s.authz,s.entitlement,spec.permission,"data").allowed)return null;
  if(r.kind==="milestone"||r.kind==="instalment"){
    if(!r.projectId)return null;
    const parent=await readOperationLookup(s,{kind:"project",term:r.projectId,id:r.projectId});if(!parent.ok||parent.result.state!=="found")return null;
    if(r.removed)return r;
    const rows=r.kind==="milestone"?await getDeliveryStore().listMilestones(s.workspaceId,r.projectId):await getDeliveryStore().listInstalments(s.workspaceId,r.projectId);
    return rows.some(row=>row.id===r.id)?r:null;
  }
  if(r.removed)return r;
  const read=await readOperationLookup(s,{kind:r.kind as "contract"|"project",term:r.id,id:r.id});return read.ok&&read.result.state==="found"?r:null;
}
