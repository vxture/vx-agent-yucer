import { AtlasClient } from "../../../agent/atlas/client";
import { resolveFreshAppSession,tenantIdOf } from "../../../(app)/lib/session";
import { getCopilotStore } from "../../../domains/shared/registry";
import { prepareNativeSegmentDraft } from "../../../domains/strategy/segment-creation-service";
import { segmentDraftHttp } from "./handler";
export const dynamic="force-dynamic";
export const runtime="nodejs";
export function POST(request:Request) {return segmentDraftHttp(request,{session:resolveFreshAppSession,prepare:async(s,input,control)=>prepareNativeSegmentDraft({workspaceId:s.workspaceId,sub:s.user.sub,holder:s.authz,entitlement:s.entitlement},input,{...control,tenantId:tenantIdOf(s),subjectToken:(await s.accessToken())??undefined,copilotStore:getCopilotStore(),atlasClient:new AtlasClient()})});}
