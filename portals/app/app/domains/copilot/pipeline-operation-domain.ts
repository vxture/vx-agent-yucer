import type { AppSession } from "../../(app)/lib/session";
import { exitSnapshotFor } from "../../(app)/pipeline/exit-snapshot";
import { updateCommercialTerms, advanceStage, abandonOpportunity, recordEvidence, recordCompetitor, saveDecisionCriterion, replaceOpportunityLines, approveLineDiscount, type CommercialTermsInput } from "../pipeline/service";
import { setBuyingRole, removeBuyingRole } from "../account/service";
import { DECISION_ROLES, STANCES, type DecisionRole, type Stance } from "../account/lib/health";
import { getCatalogStore, getFieldStore } from "../shared/registry";
import { money } from "../shared/money";
import { resolveNamedTarget, operationBase, namedResult, operationIssue as issue, type OperationReply } from "./named-operation-domain";
import { readOperationLookup } from "./operation-lookup";
import { operationNumber, operationText, operationDay, operationMember } from "./operation-values";
import { creationReady, type DirectCreation } from "./lib/direct-creation";
export async function resolvePipelineOperation(s:AppSession,state:DirectCreation){
  const next=await resolveNamedTarget(s,state,"opportunity");
  if(!next.fields.targetId)return next;
  if(state.businessOperation!.key.startsWith("buying_role.")){
    const deal=await s.stores.pipeline().getOpportunity(s.workspaceId,next.fields.targetId);
    if(!deal)return next;
    const candidates=(await s.stores.account().listContacts(s.workspaceId,deal.accountId)).filter(row=>!next.fields.personRef||row.id===next.fields.personRef||row.name===next.fields.personRef);
    const choices={...next.choices,personRef:candidates.map(row=>({value:row.id,label:`${row.name} / ${row.title??""} / ${row.department??""}`}))};
    if(candidates.length===1&&next.fields.personRef)return creationReady({...next,fields:{...next.fields,personRef:candidates[0]!.id},choices});
    return {...next,choices,status:"needs_input" as const,missing:["personRef"],...(next.fields.personRef?{error:"person_unavailable"}:{})};
  }
  if(state.businessOperation!.key!=="opportunity.stage")return next;
  const rows=await s.stores.pipeline().listStageDefinitions(s.workspaceId);
  const ref=next.fields.stage,matched=rows.filter(row=>row.stageCode===ref||row.name===ref);
  if(ref&&matched.length===1)return creationReady({...next,fields:{...next.fields,stage:matched[0]!.stageCode},choices:{...next.choices,stage:rows.map(row=>({value:row.stageCode,label:row.name}))}});
  return {...next,choices:{...next.choices,stage:rows.map(row=>({value:row.stageCode,label:row.name}))}};
}
export async function writePipelineOperation(s:AppSession,state:DirectCreation):Promise<OperationReply>{
  const f=state.fields,op=state.businessOperation!,key=op.key,ctx={...operationBase(s),store:s.stores.pipeline()},row=await ctx.store.getOpportunity(s.workspaceId,f.targetId!);if(!row)return issue("operation_target_missing","targetId");
  const result=namedResult("opportunity",row,row.opportunityNo,`/pipeline/${row.id}`);
  const saved=(r:{ok:boolean;violations?:readonly {code:string;field?:string}[]}):OperationReply=>r.ok?{result}:issue(r.violations?.[0]?.code??"definition_invalid",r.violations?.[0]?.field);
  if(key==="opportunity.edit"){
    const field=op.field!,text=operationText(f[field]);let input:CommercialTermsInput;
    if(field==="amount"||field==="customerBudget"||field==="probability"){
      const n=text===null?null:operationNumber(text);if(text!==null&&n===null)return issue("amount_invalid",field);
      if(field==="probability"&&n===null)return issue("definition_invalid",field);
      input=field==="amount"?{amount:n===null?null:money(n,row.currency)}:field==="customerBudget"?{customerBudget:n}:{probability:n!};
    }else if(field==="expectedCloseAt"){const date=operationDay(f[field]);if(date===undefined)return issue("date_invalid",field);input={expectedCloseAt:date};}
    else if(field==="ownerName"){const owner=await operationMember(s,f.ownerName!);if(!owner)return issue("member_unavailable",field);input={ownerSub:owner};}
    else if(field==="name"||field==="requirement")input={[field]:text??""};else return issue("definition_invalid");
    const r=await updateCommercialTerms(ctx,row.id,input,new Date(),{source:"manual"});
    return r.ok?{result:{...result,name:r.value.name,...(!await ctx.store.getOpportunity(s.workspaceId,row.id)?{transferred:true}:{})}}:saved(r);
  }
  if(key==="opportunity.category")return saved(await updateCommercialTerms(ctx,row.id,{forecastCategory:f.forecastCategory as CommercialTermsInput["forecastCategory"],reason:f.reason},new Date(),{source:"manual"}));
  if(key==="opportunity.stage"){
    const exitCheck=await exitSnapshotFor(s,row.id);
    return saved(await advanceStage(ctx,row.id,{to:f.stage!,reason:f.reason,reopen:f.reopen==="true",...(f.reasonCode?{exitReason:{code:f.reasonCode,note:f.reason}}:{}),...(exitCheck?{exitCheck}:{})}));
  }
  if(key==="opportunity.abandon")return saved(await abandonOpportunity(ctx,row.id,{reasonCode:f.reasonCode!,note:f.note}));
  if(key.startsWith("buying_role.")){
    const contacts=(await s.stores.account().listContacts(s.workspaceId,row.accountId)).filter(p=>p.id===f.personRef||p.name===f.personRef);if(contacts.length!==1)return issue("person_unavailable","personRef");
    const accountCtx={...operationBase(s),store:s.stores.account()};
    if(key==="buying_role.remove")return saved(await removeBuyingRole(accountCtx,row.id,contacts[0]!.id));
    if(!(DECISION_ROLES as readonly string[]).includes(f.buyingRole!))return issue("definition_invalid","buyingRole");
    const influence=operationText(f.influence)===null?null:operationNumber(f.influence);if(f.influence&&influence===null)return issue("definition_invalid","influence");
    const stance=operationText(f.stance);if(stance!==null&&!(STANCES as readonly string[]).includes(stance))return issue("definition_invalid","stance");
    return saved(await setBuyingRole(accountCtx,row.id,contacts[0]!.id,f.buyingRole as DecisionRole,influence,stance as Stance|null));
  }
  if(key==="criterion.save")return saved(await saveDecisionCriterion(ctx,row.id,{statement:f.statement!,shapedBy:f.shapedBy,fit:f.fit,fitNote:f.fitNote}));
  if(key==="evidence.record"||key==="competition.record"){
    const citable=new Set<string>();if(f.interactionId){const rows=await getFieldStore().listInteractions(s.workspaceId,{opportunityId:row.id,readableOpportunityIds:[row.id]});for(const r of rows)citable.add(r.id);}
    return key==="evidence.record"?saved(await recordEvidence(ctx,row.id,{slot:f.slot!,statement:f.statement!,interactionId:f.interactionId},citable)):saved(await recordCompetitor(ctx,row.id,{competitorName:f.competitor!,present:f.present!=="false",isIncumbent:f.isIncumbent==="true",interactionId:f.interactionId},citable));
  }
  if(key==="quote.line"||key==="quote.approve"){
    const product=await readOperationLookup(s,{kind:"product",term:f.productRef!});if(!product.ok||product.result.state!=="found")return issue("product_unavailable","productRef");
    const catalog=getCatalogStore(),productId=product.result.record.id;
    if(key==="quote.approve")return saved(await approveLineDiscount({...ctx,catalog},{opportunityId:row.id,productId,reason:f.reason!}));
    const quantity=operationNumber(f.quantity),unitPrice=operationNumber(f.unitPrice);if(quantity===null||quantity<=0)return issue("definition_invalid","quantity");if(unitPrice===null)return issue("amount_invalid","unitPrice");
    const old=await catalog.listLines(s.workspaceId,row.id),drafts=old.filter(l=>l.productId!==productId).map(l=>({productId:l.productId,quantity:l.quantity,unitPrice:l.unitPrice,solutionId:l.solutionId,customNote:l.customNote}));drafts.push({productId,quantity,unitPrice,solutionId:old.find(l=>l.productId===productId)?.solutionId??null,customNote:old.find(l=>l.productId===productId)?.customNote??null});
    const r=await replaceOpportunityLines({...ctx,catalog},row.id,drafts);return r.ok?{result:{...result,details:[{key:"amount",value:r.value.amount,currency:row.currency},{key:"needsApproval",value:r.value.needsApproval}]}}:saved(r);
  }
  return issue("definition_invalid");
}
