import type { AppSession } from "../../../(app)/lib/session";
import type { SegmentCreationInput,SegmentCreationResult } from "../../../domains/strategy/lib/segment-creation";
import { nativeDraftHttp } from "../../native-draft-http";
export function segmentDraftHttp(request:Request,deps:{session:()=>Promise<AppSession|null>;prepare:(session:AppSession,input:SegmentCreationInput,control:{signal:AbortSignal;deadlineAt:number})=>Promise<SegmentCreationResult>}) {return nativeDraftHttp(request,deps,"SEGMENT_DRAFT");}
