import type { FormFields, FormModule } from "../../domains/copilot/lib/business-form";
import { UUID } from "../../domains/copilot/lib/task-contract";
export interface NativeSaveSnapshot { taskId:string;key:string;draftId:string;module:FormModule;targetId:string|null;fields:FormFields }
export interface NativeSaveReceipt { id:string;result:{object:{kind:string;id:string};version:string;href:string;operation:"save"} }
export interface NativeSaveDiagnostic { stage:"network"|"http"|"receipt_parse"|"receipt_validation";status:number|null;code:string }
export interface NativeSaveFeedback { kind:"refused"|"unknown";diagnostic?:NativeSaveDiagnostic }
const NATIVE_SAVE_ERROR_CODES = new Set([
  "NOT_ENTITLED", "POLICY_DENIED", "APPROVAL_REQUIRED", "QUOTA_EXCEEDED",
  "COPILOT_TASK_ORIGIN_DENIED", "COPILOT_TASK_BODY_TOO_LARGE", "COPILOT_TASK_BODY_INVALID",
  ...["ACCESS_CHANGED", "PERMISSION_DENIED", "DUPLICATE_CUSTOMER", "NOT_FOUND", "GRANT_UNAVAILABLE", "GRANT_REVOKED", "EXECUTION_UNAVAILABLE",
    "INVALID_EXECUTION_REQUEST", "METHOD_NOT_ALLOWED", "EXECUTION_PERSISTENCE_REQUIRED", "TASK_UNAVAILABLE",
    "TASK_NOT_ACTIVE", "RULE_CHANGED", "FORM_CHANGED", "NATIVE_FORM_CHANGED", "NATIVE_CREATION_ALREADY_SAVED",
    "NATIVE_BATCH_REQUIRES_REVIEW", "SOURCE_CHANGED", "PROPOSAL_CHANGED", "BUSINESS_ADAPTER_UNAVAILABLE",
    "AUTHORIZATION_EXPIRED", "EXECUTION_TARGET_CHANGED", "RECEIPT_SOURCE_UNAVAILABLE", "RECEIPT_SOURCE_CHANGED",
    "RECEIPT_ROUTE_UNAVAILABLE"].map(code => `COPILOT_EXECUTION_${code}`),
]);
function safeDiagnostic(value:unknown):NativeSaveDiagnostic|undefined {
  if(!value||typeof value!=="object")return;
  const v=value as Record<string,unknown>;
  if(typeof v.stage!=="string"||!["network","http","receipt_parse","receipt_validation"].includes(v.stage))return;
  return {stage:v.stage as NativeSaveDiagnostic["stage"],status:typeof v.status==="number"&&Number.isInteger(v.status)&&v.status>=100&&v.status<=599?v.status:null,
    code:typeof v.code==="string"&&NATIVE_SAVE_ERROR_CODES.has(v.code)?v.code:"unknown"};
}
export class NativeSaveFailure extends Error {
  constructor(kind:NativeSaveFeedback["kind"],readonly diagnostic:NativeSaveDiagnostic){super(`native_save_${kind}`);}
}
/** Never render an exception message, response body or arbitrary error fields. */
export function nativeSaveFeedback(error:unknown):NativeSaveFeedback {
  const message=error instanceof Error?error.message:"";
  const kind=["native_save_refused","native_binding_unavailable","form_sync_failed","native_form_changed","form_changed"].includes(message)?"refused":"unknown";
  const diagnostic=error instanceof NativeSaveFailure?safeDiagnostic(error.diagnostic):undefined;
  return {kind,...(diagnostic?{diagnostic}:{})};
}
export function nativeSaveDiagnosticText(diagnostic:NativeSaveDiagnostic):string|undefined {
  const safe=safeDiagnostic(diagnostic);
  return safe?JSON.stringify(safe):undefined;
}
function nativeSaveFailure(kind:NativeSaveFeedback["kind"],stage:NativeSaveDiagnostic["stage"],status:number|null,code="unknown"){
  const diagnostic=safeDiagnostic({stage,status,code})!;
  console.warn(`[xiaoyu-native-save] ${JSON.stringify(diagnostic)}`);
  return new NativeSaveFailure(kind,diagnostic);
}
async function nativeSaveErrorCode(response:Response):Promise<string>{
  try{
    const body:unknown=await response.clone().json();
    if(body&&typeof body==="object"&&!Array.isArray(body)&&"code" in body&&typeof body.code==="string"&&NATIVE_SAVE_ERROR_CODES.has(body.code))return body.code;
  }catch{/* An unreadable error envelope does not change the pending outcome. */}
  return "unknown";
}
/** A lost response retains the exact immutable request in RAM. Retrying never
 * synchronizes a new draft or falls back to a native server mutation. */
export class XiaoyuNativeSave {
  private pending:NativeSaveSnapshot|null=null;
  private inflight:Promise<NativeSaveReceipt>|null=null;
  private unknown=false;
  constructor(private readonly request:typeof fetch=(input,init)=>fetch(input,init)){}
  get snapshot(){return this.pending?structuredClone(this.pending):null;}
  save(prepare:()=>Promise<NativeSaveSnapshot>):Promise<NativeSaveReceipt>{
    if(this.inflight)return this.inflight;
    const run=this.run(prepare);this.inflight=run;
    void run.finally(()=>{if(this.inflight===run)this.inflight=null;}).catch(()=>{});
    return run;
  }
  private async run(prepare:()=>Promise<NativeSaveSnapshot>):Promise<NativeSaveReceipt>{
    if(!this.pending)this.pending=structuredClone(await prepare());
    const frozen=this.pending;
    let response:Response;
    try{response=await this.request(`/api/copilot/tasks/${frozen.taskId}/execution`,{method:"POST",headers:{"content-type":"application/json"},
      body:JSON.stringify({action:"native_save",key:frozen.key,draftId:frozen.draftId,module:frozen.module,targetId:frozen.targetId,fields:frozen.fields})});}
    catch{this.unknown=true;throw nativeSaveFailure("unknown","network",null);}
    if(!response.ok){
      const code=await nativeSaveErrorCode(response);
      if(response.status>=400&&response.status<500&&!this.unknown){this.pending=null;throw nativeSaveFailure("refused","http",response.status,code);}
      this.unknown=true;throw nativeSaveFailure("unknown","http",response.status,code);
    }
    let receipt:NativeSaveReceipt;
    try{receipt=await response.json() as NativeSaveReceipt;}catch{this.unknown=true;throw nativeSaveFailure("unknown","receipt_parse",response.status);}
    if(!receipt||!UUID.test(receipt.id)||receipt.result?.operation!=="save"||receipt.result.object?.kind!==frozen.module||
      !UUID.test(receipt.result.object.id)||frozen.targetId!==null&&receipt.result.object.id!==frozen.targetId||
      typeof receipt.result.version!=="string"||!receipt.result.version||typeof receipt.result.href!=="string"||!receipt.result.href.startsWith("/")||receipt.result.href.startsWith("//")){this.unknown=true;throw nativeSaveFailure("unknown","receipt_validation",response.status);}
    this.pending=null;this.unknown=false;return receipt;
  }
}

export const NATIVE_SAVE_EVENT="xiaoyu:native-save";
export interface NativeSaveEvent { taskId:string;key:string;requests:Array<()=>Promise<NativeSaveReceipt>> }
/** Every bound submitter must find exactly one matching mounted form. Missing
 * or invalid bindings are failures, never permission for a direct write. */
export async function saveBoundNativeForm(taskId:string|null,key:string|null):Promise<NativeSaveReceipt|null>{
  if(taskId===null&&key===null)return null;
  if(!taskId||!UUID.test(taskId)||!key||!/^[a-zA-Z0-9_-]{1,64}$/.test(key))throw Error("native_binding_unavailable");
  const detail:NativeSaveEvent={taskId,key,requests:[]};
  window.dispatchEvent(new CustomEvent(NATIVE_SAVE_EVENT,{detail}));
  if(detail.requests.length!==1)throw Error("native_binding_unavailable");
  return detail.requests[0]!();
}
