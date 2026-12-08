import type { FormFields, FormModule } from "../../domains/copilot/lib/business-form";
import { UUID } from "../../domains/copilot/lib/task-contract";
export interface NativeSaveSnapshot { taskId:string;key:string;draftId:string;module:FormModule;targetId:string|null;fields:FormFields }
export interface NativeSaveReceipt { id:string;result:{object:{kind:string;id:string};version:string;href:string;operation:"save"} }
const NATIVE_SAVE_ERROR_CODES = new Set([
  "NOT_ENTITLED", "POLICY_DENIED", "APPROVAL_REQUIRED", "QUOTA_EXCEEDED",
  "COPILOT_TASK_ORIGIN_DENIED", "COPILOT_TASK_BODY_TOO_LARGE", "COPILOT_TASK_BODY_INVALID",
  ...["ACCESS_CHANGED", "NOT_FOUND", "GRANT_UNAVAILABLE", "GRANT_REVOKED", "EXECUTION_UNAVAILABLE",
    "INVALID_EXECUTION_REQUEST", "METHOD_NOT_ALLOWED", "EXECUTION_PERSISTENCE_REQUIRED", "TASK_UNAVAILABLE",
    "TASK_NOT_ACTIVE", "RULE_CHANGED", "FORM_CHANGED", "NATIVE_FORM_CHANGED", "NATIVE_CREATION_ALREADY_SAVED",
    "NATIVE_BATCH_REQUIRES_REVIEW", "SOURCE_CHANGED", "PROPOSAL_CHANGED", "BUSINESS_ADAPTER_UNAVAILABLE",
    "AUTHORIZATION_EXPIRED", "EXECUTION_TARGET_CHANGED", "RECEIPT_SOURCE_UNAVAILABLE", "RECEIPT_SOURCE_CHANGED",
    "RECEIPT_ROUTE_UNAVAILABLE"].map(code => `COPILOT_EXECUTION_${code}`),
]);
function nativeSaveDiagnostic(stage:"network"|"http"|"receipt_parse"|"receipt_validation",status:number|null,code="unknown"){
  console.warn("[xiaoyu-native-save]",{stage,status,code});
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
  constructor(private readonly request:typeof fetch=fetch){}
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
    catch{nativeSaveDiagnostic("network",null);this.unknown=true;throw Error("native_save_unknown");}
    if(!response.ok){
      nativeSaveDiagnostic("http",response.status,await nativeSaveErrorCode(response));
      if(response.status>=400&&response.status<500&&!this.unknown){this.pending=null;throw Error("native_save_refused");}
      this.unknown=true;throw Error("native_save_unknown");
    }
    let receipt:NativeSaveReceipt;
    try{receipt=await response.json() as NativeSaveReceipt;}catch{nativeSaveDiagnostic("receipt_parse",response.status);this.unknown=true;throw Error("native_save_unknown");}
    if(!receipt||!UUID.test(receipt.id)||receipt.result?.operation!=="save"||receipt.result.object?.kind!==frozen.module||
      !UUID.test(receipt.result.object.id)||frozen.targetId!==null&&receipt.result.object.id!==frozen.targetId||
      typeof receipt.result.version!=="string"||!receipt.result.version||typeof receipt.result.href!=="string"||!receipt.result.href.startsWith("/")||receipt.result.href.startsWith("//")){nativeSaveDiagnostic("receipt_validation",response.status);this.unknown=true;throw Error("native_save_unknown");}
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
