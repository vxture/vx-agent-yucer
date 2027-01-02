"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Banner, Button, Field, FieldDescription, FieldLabel, Input, NativeSelect } from "@vxture/design-ui";
import { useMessages } from "../lib/i18n/provider";
import { useMemberDirectory } from "../lib/member-names";
import { MemberPicker } from "./member-picker";
import { FormActions, FormFields, FormPage } from "./form-page";
import { Section } from "./help-section";
import { StrategyInfoCard, StrategyInfoContent } from "./strategy-info-card";
import { NativeCreationAssistant } from "./native-creation-assistant";
import { Tag } from "./tag";
import { clearProjectCreation, projectCreationValidation, readProjectCreation, requestProjectDraft } from "../lib/project-creation";
import { projectDraftFromInput, emptyProjectCreation, mergeProjectSuggestions, type ProjectChoices, type ProjectCreationField, type ProjectCreationInput, type ProjectCreationResult, type ProjectCreationValues } from "../../domains/delivery/lib/project-creation";
import type { NativeProjectInput } from "../../domains/delivery/native-project-service";
import { businessPageHref } from "../../domains/copilot/lib/business-route";
type SavedProject={id:string;name:string;projectNo:string};
export function ProjectCreationForm({accounts,opportunities,initialAccountId,initialOpportunityId,defaultCurrency,scope,canAssist,onCreate,onAssist=requestProjectDraft}:Omit<ProjectChoices,"members">&{
  readonly initialAccountId?:string;readonly initialOpportunityId?:string;readonly defaultCurrency:string;readonly scope:string;readonly canAssist:boolean;
  readonly onCreate:(input:NativeProjectInput)=>Promise<{ok:boolean;error?:string;project?:SavedProject}>;
  readonly onAssist?:(input:ProjectCreationInput,signal?:AbortSignal)=>Promise<ProjectCreationResult>;
}){
  const {PROJECT_CREATION_TEXT:T,DELIVERY_TEXT:D,PROJECT_FORM_ERROR:E}=useMessages();
  const router=useRouter(),params=useSearchParams(),lock=useRef(false),id=useRef<string|null>(null),controller=useRef<AbortController|null>(null);
  const edited=useRef(new Set<ProjectCreationField>()),manual=useRef(new Set<ProjectCreationField>()),members=useMemberDirectory().filter(m=>m.active!==false);
  const choices={accounts,opportunities,members};
  const [form,setForm]=useState<ProjectCreationValues>(()=>({...emptyProjectCreation,currency:defaultCurrency,accountId:initialAccountId??"",companyName:accounts.find(a=>a.id===initialAccountId)?.name??"",opportunityId:initialOpportunityId??"",opportunityName:opportunities.find(o=>o.id===initialOpportunityId)?.name??""}));
  const [pending,setPending]=useState(false),[error,setError]=useState<string|null>(null),[saved,setSaved]=useState<SavedProject>();
  function set(key:ProjectCreationField,value:string){
    edited.current.add(key);manual.current.add(key);
    const dependents:Partial<Record<ProjectCreationField,ProjectCreationField[]>>={accountId:["companyName","opportunityId","opportunityName"],opportunityId:["opportunityName"],managerSub:["managerName"]};
    for(const dep of dependents[key]??[]){edited.current.add(dep);manual.current.add(dep);}
    if(key==="currency")value=value.toUpperCase();
    const related:Partial<ProjectCreationValues>={};
    if(key==="accountId")Object.assign(related,{companyName:accounts.find(a=>a.id===value)?.name??"",opportunityId:"",opportunityName:""});
    if(key==="opportunityId")related.opportunityName=opportunities.find(o=>o.id===value)?.name??"";
    if(key==="managerSub")related.managerName=members.find(m=>m.sub===value)?.name??"";
    setForm(current=>({...current,...related,[key]:value}));
  }
  const validation=projectCreationValidation(form),labels={accountId:D.formAccount,projectNo:D.formProjectNo,name:D.formProjectName,currency:D.formCurrency,engagementType:D.formEngagement};
  const errors=[validation.invalidAmount&&T.invalidAmount,!!form.currency&&validation.invalidCurrency&&T.invalidCurrency,validation.invalidDate&&E.invalid_date,validation.longNo&&T.longNo,validation.longName&&T.longName].filter(Boolean);
  async function save(){
    if(lock.current||!validation.ready)return;
    lock.current=true;controller.current?.abort();setPending(true);setError(null);id.current??=crypto.randomUUID();
    try{
      const result=await onCreate({createId:id.current,accountId:form.accountId,projectNo:form.projectNo.trim(),name:form.name.trim(),opportunityId:form.opportunityId||null,managerSub:form.managerSub||null,contractAmount:form.contractAmount?Number(form.contractAmount):null,currency:form.currency,endsAt:form.endsAt||null,engagementType:form.engagementType});
      if(!result.ok||!result.project){setError(E[result.error??"save_failed"]??T.retained);lock.current=false;return;}
      setSaved(result.project);clearProjectCreation(scope,params.get("start"));
    }catch{lock.current=false;setError(T.retained);}finally{setPending(false);}
  }
  if(saved)return <div className="flex flex-col gap-lg"><Banner tone="success" title={T.saved} description={T.savedHint}/><StrategyInfoCard><StrategyInfoContent><p>{saved.name}</p><p className="text-body-small text-muted-foreground">{saved.projectNo}</p></StrategyInfoContent></StrategyInfoCard><div className="flex justify-end"><Button render={<Link href={businessPageHref("project",saved.id)??"/delivery"} />} nativeButton={false}>{T.open}</Button></div></div>;
  const lengths:Partial<Record<ProjectCreationField,number>>={projectNo:64,name:255};
  const input=(key:"projectNo"|"name"|"currency"|"contractAmount"|"endsAt",label:string,required=false,type="text")=><Field><FieldLabel required={required} htmlFor={`project-create-${key}`}>{label}</FieldLabel><Input id={`project-create-${key}`} type={type} aria-required={required||undefined} maxLength={lengths[key]} value={form[key]} disabled={pending} onInput={e=>set(key,e.currentTarget.value)} onChange={e=>set(key,e.target.value)}/></Field>;
  return <FormPage form={<div className="flex flex-col gap-xl">
    {canAssist?<NativeCreationAssistant directModule="project" value={form} scope={scope} disabled={pending} edited={edited} manual={manual} controller={controller} id="project-creation-input" dataAttribute="data-project-assistant" labels={T} readSeed={readProjectCreation} onAssist={onAssist}
      parse={text=>{const local=projectDraftFromInput(text);return {patch:local.patch,reply:local.literalOnly?T.ready:undefined};}}
      merge={(current,patch,touched)=>mergeProjectSuggestions(current,patch,touched,choices)} onPatch={patch=>setForm(current=>mergeProjectSuggestions(current,patch,edited.current,choices))}/>:null}
    <Section title={T.basics} action={<Tag tone="neutral">{T.planning}</Tag>}><StrategyInfoCard><StrategyInfoContent><FormFields>
      <Field><FieldLabel htmlFor="project-create-account" required>{D.formAccount}</FieldLabel><NativeSelect id="project-create-account" aria-required value={form.accountId} disabled={pending} onChange={e=>set("accountId",e.target.value)}><option value="">{D.formPickAccount}</option>{accounts.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</NativeSelect>{form.companyName&&!form.accountId?<FieldDescription>{T.unmatched(form.companyName)}</FieldDescription>:null}</Field>
      {input("projectNo",D.formProjectNo,true)}{input("name",D.formProjectName,true)}
      <Field><FieldLabel htmlFor="project-create-engagement" required>{D.formEngagement}</FieldLabel><NativeSelect id="project-create-engagement" aria-required value={form.engagementType} disabled={pending} onChange={e=>set("engagementType",e.target.value)}><option value="">{T.chooseType}</option><option value="one_off">{D.engagementOneOff}</option><option value="subscription">{D.engagementSubscription}</option></NativeSelect></Field>
      {input("currency",D.formCurrency,true)}
      <Field><FieldLabel htmlFor="project-create-opportunity">{D.formDeal}</FieldLabel><NativeSelect id="project-create-opportunity" value={form.opportunityId} disabled={pending||!form.accountId} onChange={e=>set("opportunityId",e.target.value)}><option value="">{D.formNone}</option>{opportunities.filter(o=>o.accountId===form.accountId).map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</NativeSelect>{form.opportunityName&&!form.opportunityId?<FieldDescription>{T.unmatchedOpportunity(form.opportunityName)}</FieldDescription>:null}</Field>
    </FormFields><p className="text-body-small text-muted-foreground">{T.frozen}</p>{validation.missing.length?<output className="text-body-small text-muted-foreground">{T.missing(validation.missing.map(k=>labels[k]).join(T.separator))}</output>:null}{errors.map(message=><p key={String(message)} role="alert" className="text-body-small text-destructive-text">{message}</p>)}</StrategyInfoContent></StrategyInfoCard></Section>
    <Section title={T.details}><StrategyInfoCard><StrategyInfoContent><FormFields>
      <Field><FieldLabel htmlFor="project-create-manager">{D.formManager}</FieldLabel><MemberPicker id="project-create-manager" label={D.formManager} value={form.managerSub} disabled={pending} onValueChange={value=>set("managerSub",value)}/>{form.managerName&&!form.managerSub?<FieldDescription>{T.unmatchedManager(form.managerName)}</FieldDescription>:null}</Field>
      {input("contractAmount",D.formAmount,false,"number")}{input("endsAt",D.formEnds,false,"date")}
    </FormFields><p className="text-body-small text-muted-foreground">{T.optional}</p></StrategyInfoContent></StrategyInfoCard></Section>
    <FormActions saveLabel={T.create} discardLabel={T.cancel} onSave={()=>void save()} onDiscard={()=>{controller.current?.abort();router.push("/delivery");}} pending={pending} saveDisabled={!validation.ready}/>{error?<Banner tone="danger" title={T.failed} description={error}/>:null}
  </div>}/>;
}
