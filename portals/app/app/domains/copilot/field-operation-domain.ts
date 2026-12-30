import { UUID } from "./lib/task-contract";
import type { AppSession } from "../../(app)/lib/session";
import { can } from "../../authz/decide";
import { getDeliveryStore, getFieldStore, getStrategyStore } from "../shared/registry";
import { updateAccountBasics, setAccountParent, reassignAccount, addAccountCollaborator, removeAccountCollaborator, recomputeHealth, closeAccountPlan, reopenAccountPlan, deleteEmptyAccount, upsertContact, searchExistingContacts, linkExistingContact, unlinkContact } from "../account/service";
import { writeAccountProfile } from "./account-profile-domain";
import { currentAccountReference } from "./lib/account-profile";
import { recordInteraction, createCommitment, closeCommitment } from "../account/field-service";
import { isChannel, isDirection, isCommitmentStatus } from "../account/lib/commitment";
import { CONTACT_STATUSES, type ContactStatus } from "../account/lib/contact";
import { FIELD_OPERATIONS } from "./lib/field-operation";
import { operationAccount, operationMember, operationNumber, operationText, operationDay } from "./operation-values";
import { resolveNamedTarget, lockNamedTarget, operationBase, operationIssue as issue, namedResult, type OperationReply } from "./named-operation-domain";
import { creationReady, type DirectCreation, type CreationResult } from "./lib/direct-creation";
import { resolvePipelineOperation, writePipelineOperation } from "./pipeline-operation-domain";
import { resolveVisitOperation, writeVisitOperation } from "./visit-operation-domain";

export const isFieldOperation=(key:string)=>Object.hasOwn(FIELD_OPERATIONS,key);
const specOf=(key:string)=>FIELD_OPERATIONS[key as keyof typeof FIELD_OPERATIONS];
async function bindAccountProfile(s: AppSession, state: DirectCreation): Promise<DirectCreation> {
  if (state.businessOperation?.key !== "account.profile") return state;
  const tiers: Record<string, string> = { "\u666e\u901a\u7ea7": "standard", "\u5173\u952e\u7ea7": "key", "\u6218\u7565\u7ea7": "strategic" };
  const fields = { ...state.fields };
  if (fields.tier && Object.hasOwn(tiers, fields.tier)) fields.tier = tiers[fields.tier]!;
  if (!currentAccountReference(fields.targetRef ?? "") || !fields.targetId) return { ...state, fields };
  const row = await s.stores.account().getAccount(s.workspaceId, fields.targetId);
  if (!row) return { ...state, fields: { ...fields, targetId: "" }, status: "needs_input", missing: ["targetId"], error: "operation_target_missing" };
  return { ...state, fields: { ...fields, targetRef: row.accountNo || row.name } };
}
export async function resolveFieldOperation(s:AppSession,state:DirectCreation):Promise<DirectCreation>{
  state = await bindAccountProfile(s, state);
  const aliases:Record<string,string>={"phone":"call","\u7535\u8bdd":"call","\u4f1a\u8bae":"meeting","\u5373\u65f6\u6c9f\u901a":"im","\u62dc\u8bbf":"visit","\u90ae\u4ef6":"email","\u6211\u65b9\u627f\u8bfa":"we_owe","\u5bf9\u65b9\u627f\u8bfa":"they_owe","\u5df2\u5151\u73b0":"met","\u672a\u5151\u73b0":"missed","\u5df2\u8c41\u514d":"waived","\u5728\u804c":"active","\u5df2\u79bb\u804c":"left","\u65e0\u6548":"invalid"};
  const fieldsCopy={...state.fields};for(const field of ["channel","direction","status"])if(aliases[fieldsCopy[field]!])fieldsCopy[field]=aliases[fieldsCopy[field]!]!;state={...state,fields:fieldsCopy};
  if(state.module==="opportunity")return resolvePipelineOperation(s,state);
  if(state.module==="visit")return resolveVisitOperation(s,state);
  if(state.module!=="contact")return resolveNamedTarget(s,state,"account");
  const fields={...state.fields};
  if(!fields.companyName)return {...state,status:"needs_input",missing:["companyName"]};
  const accountId=await operationAccount(s,fields.companyName);if(!accountId)return {...state,status:"needs_input",missing:["companyName"],error:"account_unavailable"};
  const rows=(await s.stores.account().listContacts(s.workspaceId,accountId)).filter(row=>(row.id===fields.targetRef||row.name===fields.targetRef)&&(!fields.targetId||row.id===fields.targetId));
  if(rows.length!==1)return {...state,fields:{...fields,accountId},status:"needs_input",missing:["targetId"],error:rows.length?"operation_choose_target":"operation_target_missing",choices:{targetId:rows.map(row=>({value:row.id,label:`${row.name} / ${row.title??""} / ${row.department??""}`}))}};
  return creationReady({...state,fields:{...fields,targetId:rows[0]!.id,accountId,targetHref:`/account/${accountId}?contact=${rows[0]!.id}`}});
}
export async function writeFieldOperation(s:AppSession,state:DirectCreation):Promise<OperationReply>{
  await lockNamedTarget(s,state);
  const checked=await resolveFieldOperation(s,state);if(checked.status!=="ready")return issue(checked.error??"definition_invalid",checked.missing[0]);
  if(checked.module==="opportunity")return writePipelineOperation(s,checked);
  if(checked.module==="visit")return writeVisitOperation(s,checked);
  if(checked.module==="contact")return writeContact(s,checked);
  const f=checked.fields,key=checked.businessOperation!.key,ctx={...operationBase(s),store:s.stores.account(),strategy:getStrategyStore()},row=await ctx.store.getAccount(s.workspaceId,f.targetId!);
  if(!row)return issue("operation_target_missing","targetId");
  if(key==="account.profile") return writeAccountProfile(s,checked,row);
  const result=namedResult("account",row,row.accountNo,`/account/${row.id}`),success=(r:{ok:boolean;violations?:readonly {code:string;field?:string}[]}):OperationReply=>r.ok?{result}:issue(r.violations?.[0]?.code??"definition_invalid",r.violations?.[0]?.field);
  if(key==="account.edit"){
    const field=checked.businessOperation!.field!;if(!(specOf(key).fields as readonly string[]).includes(field))return issue("definition_invalid");
    const value=operationText(f[field]);let next: string|number|null=value;
    if(field==="employeeCount"){next=value===null?null:operationNumber(value);if(value!==null&&(next===null||!Number.isInteger(next)))return issue("definition_invalid",field);}
    if(field==="name"&&!value)return issue("name_required",field);
    const saved=await updateAccountBasics(ctx,row.id,{[field]:next});return saved.ok?{result:{...result,name:saved.value.name,change:{field,before:String(row[field as keyof typeof row]??""),after:String(next??"")}}}:issue(saved.violations[0]!.code,field);
  }
  if(key==="account.health"){const r=await recomputeHealth(ctx,row.id);return r.ok?{result:{...result,details:[{key:"score",value:r.value.score}]}}:issue(r.violations[0]!.code);}
  if(key==="account.parent"){const parent=operationText(f.companyName)===null?null:await operationAccount(s,f.companyName!);if(parent===null&&operationText(f.companyName)!==null)return issue("account_unavailable","companyName");return success(await setAccountParent(ctx,row.id,parent));}
  if(key==="account.assign"||key.startsWith("account.collaborator_")){
    const member=await operationMember(s,f.ownerName!);if(!member)return issue("member_unavailable","ownerName");
    const r=key==="account.assign"?await reassignAccount(ctx,row.id,member):key==="account.collaborator_add"?await addAccountCollaborator(ctx,row.id,member):await removeAccountCollaborator(ctx,row.id,member);
    return r.ok?{result:{...result,...(!await ctx.store.getAccount(s.workspaceId,row.id)?{transferred:true}:{})}}:success(r);
  }
  if(key==="account.plan_close"||key==="account.plan_reopen"){
    const plan=await ctx.store.getAccountPlanForPeriod(s.workspaceId,row.id,f.period!);if(!plan)return issue("plan_conflict","period");
    if(!plan.revision)return issue("plan_conflict","period");
    const target={id:plan.id,period:plan.period,revision:plan.revision};
    return success(key==="account.plan_close"?await closeAccountPlan(ctx,row.id,f.reason,target):await reopenAccountPlan(ctx,row.id,target));
  }
  if(key==="account.delete"){const r=await deleteEmptyAccount({...ctx,pipeline:s.stores.pipeline(),delivery:getDeliveryStore(),field:getFieldStore(),signal:s.stores.signal()},row.id);return r.ok?{result:{...result,removed:true,href:"/account"}}:success(r);}
  if(key==="contact.link"||key==="contact.unlink"){
    const candidates=key==="contact.unlink"?(await ctx.store.listContacts(s.workspaceId,row.id)).filter(p=>p.name===f.personRef||p.id===f.personRef):null;
    const found=candidates??(await searchExistingContacts(ctx,row.id,f.personRef!));
    const people=Array.isArray(found)?found:found.ok?found.value:[];
    const exact=people.filter(p=>p.name===f.personRef||p.id===f.personRef);if(exact.length!==1)return issue("person_unavailable","personRef");
    return success(key==="contact.link"?await linkExistingContact(ctx,row.id,exact[0]!.id):await unlinkContact(ctx,row.id,exact[0]!.id));
  }
  const fieldCtx={...operationBase(s),store:getFieldStore(),pipelineStore:s.stores.pipeline()};
  if(key==="interaction.record"){
    if(!isChannel(f.channel!))return issue("unknown_channel","channel");const at=new Date(f.occurredAt!);if(!Number.isFinite(at.getTime())||at>new Date())return issue("date_invalid","occurredAt");
    if(f.direction&&!["outbound","inbound"].includes(f.direction))return issue("definition_invalid","direction");
    const r=await recordInteraction(fieldCtx,{accountId:row.id,rawNote:f.rawNote!,occurredAt:at,channel:f.channel,direction:f.direction as "outbound"|"inbound"|undefined});return success(r);
  }
  if(key==="commitment.arrange"){
    if(!isDirection(f.direction!))return issue("definition_invalid","direction");const dueAt=new Date(f.dueAt!);if(!Number.isFinite(dueAt.getTime()))return issue("date_invalid","dueAt");
    const contacts=f.personRef?(await ctx.store.listContacts(s.workspaceId,row.id)).filter(p=>p.id===f.personRef||p.name===f.personRef):[];if(f.personRef&&contacts.length!==1)return issue("person_unavailable","personRef");
    return success(await createCommitment(fieldCtx,{accountId:row.id,direction:f.direction,statement:f.statement!,dueAt,counterpartContactId:contacts[0]?.id??null}));
  }
  if(key==="commitment.outcome"){
    const rows=(await fieldCtx.store.listCommitments(s.workspaceId,{accountId:row.id})).filter(c=>c.id===f.commitmentRef||c.statement===f.commitmentRef);if(rows.length!==1)return issue("definition_invalid","commitmentRef");
    if(!isCommitmentStatus(f.status!)||f.status==="open")return issue("unknown_status","status");
    if(f.interactionId&&!UUID.test(f.interactionId))return issue("evidence_required","interactionId");
    if(f.status==="met"&&!f.interactionId)return issue("evidence_required","interactionId");if(f.status==="waived"&&!f.reason)return issue("reason_required","reason");
    const at=f.occurredAt?new Date(f.occurredAt):undefined;if(at&&!Number.isFinite(at.getTime()))return issue("date_invalid","occurredAt");
    return success(await closeCommitment(fieldCtx,rows[0]!.id,{to:f.status,...(f.interactionId?{evidence:{kind:"interaction",id:f.interactionId}}:{}),waiveReason:f.reason,at}));
  }
  return issue("definition_invalid");
}
async function writeContact(s:AppSession,state:DirectCreation):Promise<OperationReply>{
  const f=state.fields,ctx={...operationBase(s),store:s.stores.account()},row=(await ctx.store.listContacts(s.workspaceId,f.accountId!)).find(p=>p.id===f.targetId);if(!row)return issue("operation_target_missing","targetId");
  const field=state.businessOperation!.field!;if(!(specOf("contact.edit").fields as readonly string[]).includes(field)||field==="companyName")return issue("definition_invalid");
  if(field==="status"&&!(CONTACT_STATUSES as readonly string[]).includes(f.status!))return issue("unknown_status","status");
  const r=await upsertContact(ctx,f.accountId!,{...row,status:row.status as ContactStatus,[field]:operationText(f[field])});return r.ok?{result:namedResult("contact",r.value,"",`/account/${f.accountId}?contact=${row.id}`,f.accountId)}:issue(r.violations[0]!.code,field);
}
export async function readFieldOperationResult(s:AppSession,r:CreationResult):Promise<CreationResult|null>{
  const key=r.operation!,spec=specOf(key);if(!spec||!can(s.authz,s.entitlement,spec.permission,"data").allowed)return null;
  if(r.transferred)return {...r,name:"",number:"",href:"/account",details:[{key:"access",value:"transferred"}],change:undefined};
  if(r.removed)return r;
  if(r.kind==="contact"){const rows=await s.stores.account().listContacts(s.workspaceId,r.accountId!);return rows.some(row=>row.id===r.id)?r:null;}
  const {readOperationLookup}=await import("./operation-lookup");
  const checked=await readOperationLookup(s,{kind:r.kind as "account"|"opportunity"|"visit",term:r.number||r.name,id:r.id});return checked.ok&&checked.result.state==="found"?r:null;
}
