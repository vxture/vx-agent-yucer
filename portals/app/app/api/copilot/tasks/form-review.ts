import type { AppSession } from "../../../(app)/lib/session";
import { ALL_PROVINCES } from "../../../domains/shared/provinces";
import { readBusinessForm, type FormModule } from "../../../domains/copilot/lib/business-form";
import type { FormReviewCatalog, ReviewOption } from "../../../domains/copilot/lib/form-review";
import type { TaskBundle } from "../../../domains/copilot/task-store";
import { businessBindings, businessRecords } from "./business";
import { readTaskSource } from "./context";
import { getAccountDetail } from "../../../domains/account/service";
import { getOpportunityDetail } from "../../../domains/pipeline/service";
import { readStageDefinitions } from "../../../domains/pipeline/stage-read-service";
import { visitTaskReviewCatalog } from "../../../domains/copilot/visit-task-adapter";
import { settlementFormReviewCatalog } from "../../../domains/copilot/settlement-forms";

const record = (v:unknown):Record<string,unknown> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string,unknown> : {};
function choices(value: unknown): ReviewOption[] {
  if(!Array.isArray(value))return [];
  return value.flatMap(v=>{
    if(typeof v === "string")return [{value:v,label:v}];
    const row=record(v),value=row.id??row.sub,name=row.name;
    return typeof value === "string" && typeof name === "string" ? [{value,label:name}] : [];
  });
}
/** Names are resolved on demand through scoped domain reads; never stored in
 * private form snapshots or cached across members/workspaces. */
export async function formReviewCatalog(session: AppSession, bundle: TaskBundle): Promise<Record<string,FormReviewCatalog>> {
  const forms=bundle.drafts.filter(d=>d.contractVersion==="business-form/1").map(d=>({key:d.key,form:readBusinessForm(d.text)}));
  const contracts=new Map<FormModule, Record<string,unknown>>();
  const bindings=businessBindings(session,object=>readTaskSource(session,object));
  for(const {form} of forms)if(!contracts.has(form.module)){
    contracts.set(form.module,record((await bindings.contract(form.module,Number(form.fields.year)||undefined)).configuration));
  }
  const labels: Record<string,string>={};
  const configuration=new Map<FormModule,Record<string,ReviewOption[]>>();
  for(const [module,config] of contracts){
    const groups=Object.fromEntries(Object.entries(record(config.vocabulary)).map(([key,value])=>[key,choices(value)]));
    for(const key of ["strategyTypes","members","options"])if(config[key])groups[key]=choices(config[key]);
    for(const rows of Object.values(groups))for(const row of rows)labels[row.value]=row.label;
    if(module==="account")groups.provinces=ALL_PROVINCES.map(v=>({value:v,label:v}));
    configuration.set(module,groups);
  }
  // Only resolve related business records when the form actually references
  // them. These services apply the current user's domain scope and permission.
  const relationKinds=new Map<string,Set<string>>();
  const visit=(value:unknown,key="")=>{
    if(Array.isArray(value)){for(const row of value)visit(row,key);return;}
    if(value && typeof value==="object"){for(const [k,v] of Object.entries(value))visit(v,k);return;}
    if(typeof value!=="string" || !value)return;
    const kind=/^campaignId$/.test(key)?"campaign":/^planId$/.test(key)?"strategy":/^(?:parentId|expectedParentId|accountId)$/.test(key)?"account":/^segmentId$/.test(key)?"segment":/^productIds?$/.test(key)?"product":/^solutionIds?$/.test(key)?"solution":null;
    if(kind){const ids=relationKinds.get(kind)??new Set<string>();ids.add(value);relationKinds.set(kind,ids);}
  };
  for(const {form} of forms){visit(form.fields);visit(form.baseline);}
  for(const [kind,ids] of relationKinds){
    if([...ids].every(id=>Object.hasOwn(labels,id)))continue;
    for(const row of await businessRecords(session,kind)){
      const data=record(row.data),name=(kind==="solution"?record(data.solution):data).name;
      if(typeof name==="string")labels[row.object.id]=name;
    }
  }
  return Object.fromEntries(await Promise.all(forms.map(async ({key,form})=>{
    const options={...configuration.get(form.module)};
    const settlement=await settlementFormReviewCatalog(session,form);
    if(settlement)for(const [name,items]of Object.entries(settlement.vocabulary))options[name]=choices(items);
    const visit=await visitTaskReviewCatalog(session,form);
    const itemLabels={...labels};
    if(visit){
      if(form.targetId&&visit.subject)itemLabels[form.targetId]=visit.subject;
      for(const row of visit.contacts??[])itemLabels[row.id]=row.name;
      for(const row of visit.opportunities??[])itemLabels[row.id]=row.name;
    }
    const base={workspaceId:session.workspaceId,sub:session.user.sub,holder:session.authz,entitlement:session.entitlement};
    if(form.targetId&&["contract","project","instalment"].includes(form.module)){
      const rows=await businessRecords(session,form.module);
      const row=record(rows.find(row=>row.object.id===form.targetId)?.data);
      const name=row.name??row.contractNo??row.projectNo;
      if(typeof name==="string")itemLabels[form.targetId]=name;
    }
    if(form.targetId && form.module==="account"){
      const detail=await getAccountDetail({...base,store:session.stores.account()},form.targetId);
      if(detail.ok)itemLabels[form.targetId]=detail.value.account.name;
    }
    if(form.targetId && form.module==="opportunity"){
      const ctx={...base,store:session.stores.pipeline()};
      const detail=await getOpportunityDetail(ctx,form.targetId);
      if(detail.ok){
        itemLabels[form.targetId]=detail.value.name;
        const [customer,stages]=await Promise.all([
          getAccountDetail({...base,store:session.stores.account()},detail.value.accountId),
          readStageDefinitions(ctx),
        ]);
        options.contacts=customer.ok?customer.value.contacts.filter(contact=>contact.status==="active").map(contact=>({value:contact.id,label:contact.name})):[];
        for(const option of options.contacts)itemLabels[option.value]=option.label;
        const current=stages.ok?stages.value.find(stage=>stage.stageCode===detail.value.stage):undefined;
        options.stages=stages.ok&&current&&detail.value.status==="open"&&!current.isTerminal
          ?stages.value.filter(stage=>!stage.isTerminal&&stage.sortOrder>current.sortOrder).map(stage=>({value:stage.stageCode,label:stage.name})):[];
        if(stages.ok)for(const stage of stages.value)itemLabels[stage.stageCode]=stage.name;
      } else { options.contacts=[];options.stages=[]; }
    }
    const accountId=Object.hasOwn(form.fields,"accountId")?form.fields.accountId:form.baseline?.accountId;
    if(form.module==="lead" && typeof accountId==="string"){
      const detail=await getAccountDetail({workspaceId:session.workspaceId,sub:session.user.sub,holder:session.authz,entitlement:session.entitlement,store:session.stores.account()},accountId);
      options.contacts=detail.ok?detail.value.contacts.filter(c=>c.status==="active").map(c=>({value:c.id,label:c.name})):[];
      for(const row of options.contacts)itemLabels[row.value]=row.label;
    }
    for(const items of Object.values(options))for(const option of items)itemLabels[option.value]=option.label;
    return [key,{labels:itemLabels,options,...(visit?{visit}:{})}];
  })));
}
