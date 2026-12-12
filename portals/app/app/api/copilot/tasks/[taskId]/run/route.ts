import { AtlasClient } from "../../../../../agent/atlas/client";
import { requireCopilotMemberToken } from "../../../member-token";
import { tenantIdOf } from "../../../../../(app)/lib/session";
import type { UpstreamRun } from "../../../../../domains/copilot/lib/task-run";
import { taskRequestContext } from "../../context";
import { errorResponse } from "../../../../../platform/envelope";
import { readTaskRunHttp,stopTaskRunHttp } from "./handler";
export const dynamic="force-dynamic";
export const runtime="nodejs";
type Route={params:Promise<{taskId:string}>};
export async function GET(request:Request,route:Route):Promise<Response>{
 return readTaskRunHttp(request,(await route.params).taskId,taskRequestContext,async(access,taskId,attempt)=>{
  const ticket=await requireCopilotMemberToken(access.session);if(ticket instanceof Response)return ticket;
  const tenantId=tenantIdOf(access.session);if(!tenantId)return errorResponse(403,"COPILOT_TASK_ACCESS_DENIED","task access refused");
  try {const value=await new AtlasClient().callLifecycle(attempt.callTaskId??taskId,attempt.logicalCallId!,attempt.transportAttemptId!,{taskId,workspaceId:access.context.workspaceId,tenantId,subjectToken:ticket.subjectToken,deadlineAt:Date.now()+5000});return {available:true,value:value as UpstreamRun["value"]};}
  catch{return {available:false};} // Unknown observation is never proof of no spend.
 });
}
export async function POST(request:Request,route:Route):Promise<Response>{return stopTaskRunHttp(request,(await route.params).taskId,taskRequestContext);}
