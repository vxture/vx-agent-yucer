import type { AppSession } from "../../(app)/lib/session";
import { getAuthzStore } from "../../authz/store";
import { getVisitStore, getFieldStore } from "../shared/registry";
import { readVisit, saveVisitPlan, confirmVisitPlan, recordVisitFeedback, scheduleVisitAction, recordVisitActionResult } from "../account/visit-service";
import { resolveNamedTarget, operationBase, namedResult, operationIssue as issue, type OperationReply } from "./named-operation-domain";
import { operationMember, operationNumber, operationText } from "./operation-values";
import type { DirectCreation } from "./lib/direct-creation";
export const resolveVisitOperation=(s:AppSession,state:DirectCreation)=>resolveNamedTarget(s,state,"visit");
export async function writeVisitOperation(s:AppSession,state:DirectCreation):Promise<OperationReply>{
  const f=state.fields,op=state.businessOperation!,ctx={...operationBase(s),store:getVisitStore(),accountStore:s.stores.account(),pipelineStore:s.stores.pipeline(),fieldStore:getFieldStore(),members:()=>getAuthzStore().listMembers(s.workspaceId)};
  const read=await readVisit(ctx,f.targetId!);if(!read.ok)return issue(read.violations[0]!.code);const b=read.value,row=b.visit,id=row.id;
  const result=namedResult("visit",{id,name:row.subject},row.visitNo,`/copilot?visit=${id}`,row.accountId),command={requestId:state.requestId,revision:row.revision};
  const current=b.plans.find(plan=>plan.id===row.currentPlanId),saved=(r:{ok:boolean;violations?:readonly {code:string;field?:string}[]}):OperationReply=>r.ok?{result}:issue(r.violations?.[0]?.code??"definition_invalid",r.violations?.[0]?.field);
  if(op.key==="visit.edit"){
    if(!current)return issue("visit_plan_changed");const plan=structuredClone(current.content),field=op.field!;
    if(field==="location")plan.location=operationText(f.location);
    else if(field==="plannedAt"){if(f.plannedAt&&!/(?:Z|[+-]\d{2}:\d{2})$/.test(f.plannedAt))return issue("date_invalid",field);plan.plannedAt=operationText(f.plannedAt);}
    else if(field==="durationMinutes"){const minutes=operationNumber(f.durationMinutes);if(minutes===null)return issue("definition_invalid",field);plan.durationMinutes=minutes;}else return issue("definition_invalid");
    return saved(await saveVisitPlan(ctx,id,{...command,plan}));
  }
  if(op.key==="visit.confirm")return current?saved(await confirmVisitPlan(ctx,id,{...command,planRevisionId:current.id})):issue("visit_plan_changed");
  if(op.key==="visit.feedback"){
    const matches=(await s.stores.account().listContacts(s.workspaceId,row.accountId)).filter(p=>p.id===f.personRef||p.name===f.personRef);if(matches.length!==1)return issue("person_unavailable","personRef");
    return saved(await recordVisitFeedback(ctx,id,{...command,rawNote:f.rawNote,occurredAt:f.occurredAt,channel:f.channel,attendees:[{contactId:matches[0]!.id,externalName:null,roleAtTime:null}],memberSubs:[s.user.sub],opportunityIds:current?.content.opportunityIds??[],correctsFeedbackId:row.latestFeedbackId}));
  }
  if(op.key==="visit.action"){
    const ownerSub=await operationMember(s,f.ownerName!);if(!ownerSub)return issue("member_unavailable","ownerName");
    return saved(await scheduleVisitAction(ctx,id,{...command,statement:f.statement,ownerSub,dueAt:f.dueAt,planRevisionId:row.latestFeedbackId?null:row.confirmedPlanId,feedbackRevisionId:row.latestFeedbackId}));
  }
  if(op.key==="visit.action_result"){
    const actions=b.actions.filter(action=>action.id===f.actionRef||action.statement===f.actionRef);if(actions.length!==1)return issue("definition_invalid","actionRef");
    return saved(await recordVisitActionResult(ctx,id,{...command,actionId:actions[0]!.id,result:f.result,occurredAt:f.occurredAt}));
  }
  return issue("definition_invalid");
}
