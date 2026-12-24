import type { ProjectCreationInput, ProjectCreationResult, ProjectCreationValues } from "../../domains/delivery/lib/project-creation";
import { validCloseDate } from "../../domains/pipeline/lib/opportunity-draft";
import { nativeCreationHandoff, requestNativeDraft } from "./native-creation-client";
const handoff=nativeCreationHandoff("/delivery/project");
export const stageProjectCreation=(scope:string,text:string,accountId?:string,opportunityId?:string,now=Date.now())=>handoff.stage(scope,text,{...(accountId?{account:accountId}:{}),...(opportunityId?{opportunity:opportunityId}:{})},now);
export const readProjectCreation=handoff.read;
export const clearProjectCreation=handoff.clear;
export const requestProjectDraft=(input:ProjectCreationInput,signal?:AbortSignal):Promise<ProjectCreationResult>=>requestNativeDraft<ProjectCreationResult>("/api/projects/draft",input,signal);
export function isProjectCreationPage(path:string,params:{has:(key:string)=>boolean}){return path==="/delivery/project"&&!["id","xyTask","xyForm"].some(k=>params.has(k));}
export function projectCreationValidation(form:ProjectCreationValues){
  const required=["accountId","projectNo","name","currency","engagementType"] as const;
  const missing=required.filter(k=>!form[k].trim());
  const errors={invalidDate:!!form.endsAt&&!validCloseDate(form.endsAt),invalidAmount:!!form.contractAmount&&(!/^\d+(?:\.\d{1,2})?$/.test(form.contractAmount)||Number(form.contractAmount)>=1e16),invalidCurrency:!/^[A-Z]{3}$/.test(form.currency),invalidType:!["one_off","subscription"].includes(form.engagementType),longNo:form.projectNo.trim().length>64,longName:form.name.trim().length>255};
  return {missing,...errors,ready:!missing.length&&Object.values(errors).every(e=>!e)};
}
