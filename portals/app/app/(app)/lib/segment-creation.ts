import type { SegmentCreationInput,SegmentCreationResult } from "../../domains/strategy/lib/segment-creation";
import { nativeCreationHandoff,requestNativeDraft } from "./native-creation-client";
const handoff=nativeCreationHandoff("/segment/new");
export const stageSegmentCreation=(scope:string,text:string,now=Date.now())=>handoff.stage(scope,text,{},now);
export const readSegmentCreation=handoff.read;
export const clearSegmentCreation=handoff.clear;
export const requestSegmentDraft=(input:SegmentCreationInput,signal?:AbortSignal):Promise<SegmentCreationResult>=>requestNativeDraft<SegmentCreationResult>("/api/segments/draft",input,signal);
export function isSegmentCreationPage(path:string,params:{has:(key:string)=>boolean}) {return path==="/segment/new" && !["id","code","xyTask","xyForm"].some(k=>params.has(k));}
