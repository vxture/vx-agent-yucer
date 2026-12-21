"use client";
import {useEffect,useId,useState} from "react";
import {Banner,Button,Field,FieldLabel,Input,NativeSelect,Textarea} from "@vxture/design-ui";
import {useMessages} from "../lib/i18n/provider";
import {useXiaoyu} from "./xiaoyu-provider";
import {useXiaoyuForm} from "./use-xiaoyu-form";
import {mergeFormFields,type BusinessForm,type FormFields} from "../../domains/copilot/lib/business-form";
import {fieldPatch,pathValue,readableText,reviewFieldsFor,type FormReviewCatalog} from "../../domains/copilot/lib/form-review";
import { leadContacts } from "../lead/workspace-actions";
import { VisitTaskFields } from "./visit-task-fields";
import { isSettlementModule,SETTLEMENT_ACTION_FIELDS,settlementAction } from "../../domains/copilot/lib/settlement-form";
const fieldTextStyle={fontSize:"var(--body-font-size)",lineHeight:"var(--body-line-height)"};
/** Compact controls bind to the same private native form contract and validator.
 * Saving here retains a draft; execution is still the original receipt flow. */
export function XiaoyuFormSupplement({taskId,formKey,form,catalog,disabled}:{taskId:string;formKey:string;form:BusinessForm;catalog:FormReviewCatalog;disabled:boolean}){
  const {XIAOYU_FORMS:T,LEAD_WORKSPACE_TEXT:W}=useMessages();
  const {client,busy,bundle}=useXiaoyu();
  const [values,setValues]=useState<FormFields>(()=>mergeFormFields(structuredClone(form.baseline??{}),form.fields));
  const [saving,setSaving]=useState(false);
  const [contacts,setContacts]=useState<{value:string;label:string}[]>([]);
  const [contactsReady,setContactsReady]=useState(false);
  const [contactsError,setContactsError]=useState(false);
  const [contactsRetry,setContactsRetry]=useState(0);
  const accountId=values.accountId;
  const signature=JSON.stringify(values),draftId=bundle?.drafts.find(draft=>draft.key===formKey)?.id;
  const [preview,setPreview]=useState<{signature:string;catalog:FormReviewCatalog}|null>(null);
  const [previewFailed,setPreviewFailed]=useState(false);
  useEffect(()=>{
    if(!isSettlementModule(form.module)||!draftId)return;
    const controller=new AbortController();setPreviewFailed(false);
    const timer=setTimeout(()=>{
      const allowed=(SETTLEMENT_ACTION_FIELDS[form.module as keyof typeof SETTLEMENT_ACTION_FIELDS] as Record<string,readonly string[]>)[settlementAction(form.module as keyof typeof SETTLEMENT_ACTION_FIELDS,values)]!;
      const fields=Object.fromEntries(Object.entries(JSON.parse(signature) as FormFields).filter(([key])=>allowed.includes(key)));
      void fetch(`/api/copilot/tasks/${taskId}/forms`,{method:"POST",cache:"no-store",signal:controller.signal,headers:{"content-type":"application/json"},
        body:JSON.stringify({key:formKey,draftId,fields})}).then(async response=>{
          if(!response.ok)throw Error("catalog_unavailable");
          const result=await response.json() as {catalogs:Record<string,FormReviewCatalog>};
          if(!controller.signal.aborted&&result.catalogs[formKey])setPreview({signature,catalog:result.catalogs[formKey]!});
        }).catch(()=>{if(!controller.signal.aborted)setPreviewFailed(true);});
    },150);
    return()=>{clearTimeout(timer);controller.abort();};
  },[taskId,formKey,draftId,signature,form.module]);
  const currentCatalog=preview?.signature===signature?{...catalog,...preview.catalog,labels:{...preview.catalog.labels,...catalog.labels}}:catalog;
  useEffect(()=>{
    if(form.module!=="lead")return;
    let stale=false;setContacts([]);setContactsReady(false);setContactsError(false);
    if(!accountId){setContactsReady(true);return;}
    void leadContacts(String(accountId)).then(result=>{
      if(stale)return;
      if(result.ok){setContacts((result.contacts??[]).map(c=>({value:c.id,label:c.name})));setContactsReady(true);}
      else setContactsError(true);
    }).catch(()=>{if(!stale)setContactsError(true);});
    return()=>{stale=true;};
  },[form.module,accountId,contactsRetry]);
  const id=useId();
  const binding=useXiaoyuForm(form.module,form.targetId,values,fields=>setValues(previous=>mergeFormFields(previous,fields)),{taskId,key:formKey,publishContext:false,draftId});
  const unavailable=binding.state==="error";
  const locked=disabled||busy||saving||binding.state==="loading"||binding.state==="off";
  const label=(path:string)=>T.labels[path.split(".").at(-1) as keyof typeof T.labels]??T.fields;
  return <div className="space-y-md" data-form-supplement>
    {form.module==="account"&&!form.targetId?<p className="text-body-small text-muted-foreground">{T.registrationHint}</p>:null}
    {form.module==="visit"?<VisitTaskFields form={form} values={values} catalog={catalog} disabled={locked} onChange={patch=>setValues(previous=>mergeFormFields(previous,patch))}/>:null}
    <div className="grid grid-cols-1 gap-x-lg gap-y-md @lg:grid-cols-2 @3xl:grid-cols-3">
      {reviewFieldsFor({...form,fields:values}).map(field=>{
        const raw=pathValue(values,field.path),value=raw===null||raw===undefined?"":String(raw);
        const display=readableText(value,catalog.labels,"");
        const set=(next:string)=>setValues(previous=>{
          let patch=fieldPatch(field.path,field.kind==="number"?(next===""?null:Number(next)):field.kind==="select"||field.kind==="date"?next||null:next);
          if(form.module==="lead"&&field.path==="accountId")patch={...patch,contactId:null,contactName:null};
          if(form.module==="lead"&&field.path==="contactId")patch={...patch,contactName:contacts.find(c=>c.value===next)?.label??null};
          if(isSettlementModule(form.module)&&field.path==="accountId")patch={...patch,opportunityId:null};
          if(form.module==="instalment"&&field.path==="projectId")patch={...patch,milestoneId:null};
          if(form.module==="instalment"&&field.path==="to"&&next!=="settled"){
            const {actualAmount:_amount,at:_at,...rest}=previous;
            return mergeFormFields(rest,patch);
          }
          return mergeFormFields(previous,patch);
        });
        const isNumber=field.kind==="number",maximum=isNumber?undefined:field.max;
        const options=form.module==="lead"&&field.choices==="contacts"?contacts:field.choices?currentCatalog.options[field.choices]??[]:[];
        const controlId=`${id}-${field.path}`;
        const fieldLocked=locked||!!form.targetId&&["campaignNo","campaignId"].includes(field.path)||form.module==="lead"&&field.path==="contactName"&&!!values.contactId||field.path==="contactId"&&(!accountId||!contactsReady);
        const source=form.fieldEvidence?.find(e=>e.field===field.path && e.value===raw);
        return <Field key={field.path} className={field.kind==="long"?"@lg:col-span-2 @3xl:col-span-3":""}>
          <div className="flex items-center justify-between gap-sm"><FieldLabel htmlFor={controlId} required={field.required}>{label(field.path)}</FieldLabel>
            {maximum?<span className="text-body-small text-muted-foreground">{value.length}/{maximum}</span>:null}</div>
          {field.kind==="fixed"?<p id={controlId} className="text-body">{catalog.labels[value]??T.values[value as keyof typeof T.values]??T.referenceUnavailable}</p>:field.kind==="select"?<NativeSelect style={fieldTextStyle} id={controlId} value={value} onChange={e=>set(e.target.value)} disabled={fieldLocked}>
            <option value="">{T.choose}</option>
            {value && !options.some(o=>o.value===value)?<option value={value}>{catalog.labels[value]??T.referenceUnavailable}</option>:null}
            {options.map(o=><option key={o.value} value={o.value}>{readableText(o.label,catalog.labels,T.referenceUnavailable)}</option>)}
          </NativeSelect>:field.kind==="long"?<Textarea style={fieldTextStyle} className="min-h-0 resize-y" id={controlId} rows={2} value={display} maxLength={maximum} onChange={e=>set(e.target.value)} disabled={fieldLocked} />:
          <Input style={fieldTextStyle} id={controlId} type={isNumber?"number":field.kind==="date"?"date":"text"} min={isNumber?field.min:undefined} max={isNumber?field.max:undefined} maxLength={maximum} value={display} required={field.required} onChange={e=>set(e.target.value)} disabled={fieldLocked}/>}
          {source?<p className="text-body-small text-muted-foreground">{T.extracted}: {source.sourceId}</p>:null}
          {field.path==="contactId"&&contactsError?<p role="status" className="text-body-small text-warning-text">{W.loadContactsFailed}<Button size="sm" variant="ghost" disabled={locked} onClick={()=>setContactsRetry(n=>n+1)}>{W.retry}</Button></p>:null}
        </Field>;
      })}
    </div>
    {previewFailed?<p role="status" className="text-body-small text-warning-text">{T.choicesUnavailable}</p>:null}
    <div className="flex flex-wrap items-center gap-sm">
      <Button size="md" variant="secondary" disabled={locked} onClick={()=>{setSaving(true);void binding.sync().then(()=>client.refresh()).catch(()=>{}).finally(()=>setSaving(false));}}>{T.retain}</Button>
      <span className="text-body-small text-muted-foreground" role="status">{unavailable?T.unavailable:binding.state==="dirty"?T.syncing:T.draftOnly}</span>
      {unavailable?<Button size="md" variant="ghost" onClick={binding.retry}>{T.retry}</Button>:null}
    </div>
    {unavailable?<Banner tone="warning" title={T.unavailable}/>:null}
  </div>;
}
