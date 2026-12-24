import { can } from "../../authz/decide";
import { fail,violation,type RuleResult } from "../shared/result";
import { upsertSegment,type StrategyContext } from "./service";
import type { SegmentRecord } from "./store";
import { SEGMENT_STATUSES,type SegmentStatus } from "./lib/lifecycle";
import { SEGMENT_TEXT_FIELDS } from "./lib/segment-draft";
export interface NativeSegmentInput {createId:string;name:string;priority:number;status:string;criteria:import("./lib/lifecycle").SegmentCriteria;productIds?:readonly string[];solutionIds?:readonly string[]}
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
export async function createNativeSegment(ctx:StrategyContext,input:NativeSegmentInput):Promise<RuleResult<SegmentRecord>> {
  if(ctx.workspaceId!==ctx.entitlement.workspace_id || !can(ctx.holder,ctx.entitlement,"strategy.segment.upsert","data").allowed)return fail(violation("denied","segment creation unavailable"));
  const invalid=():RuleResult<SegmentRecord>=>fail(violation("invalid_form_fields","segment fields invalid"));
  if(!input || typeof input.createId!=="string" || !uuid.test(input.createId) || typeof input.name!=="string" || typeof input.criteria!=="object" || input.criteria===null || Array.isArray(input.criteria))return invalid();
  if(!(SEGMENT_STATUSES as readonly string[]).includes(input.status))return fail(violation("unknown_status","choose a segment status"));
  for(const key of SEGMENT_TEXT_FIELDS.filter(k=>k!=="name")) {const value=input.criteria[key as keyof typeof input.criteria];if(value!==undefined && typeof value!=="string")return invalid();}
  for(const values of [input.criteria.industries,input.criteria.regions,input.criteria.sizes??[],input.productIds??[],input.solutionIds??[]])if(!Array.isArray(values)||values.length>100||values.some(v=>typeof v!=="string"||v.length>128))return invalid();
  try { return await upsertSegment(ctx,{...input,segmentCode:"",status:input.status as SegmentStatus},"create",input.createId); } catch(error) {
    if(error instanceof Error && error.message==="creation_identity_conflict")return fail(violation("not_found","creation unavailable"));
    throw error;
  }
}
