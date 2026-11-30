import { confirmVisitPlan,readVisit,recordVisitFeedback,saveVisitPlan,scheduleVisitAction,recordVisitActionResult } from "../../../domains/account/visit-service";
import { errorResponse } from "../../../platform/envelope";
import { visitRequestContext } from "../context";
import { privateRequest,readTaskBody,visitResponse } from "../http";
import { visitViewResponse } from "../view";
export const dynamic="force-dynamic";
export const runtime="nodejs";
type Params={params:Promise<{visitId:string}>};
export async function GET(_request:Request,{params}:Params) {
  try{const access=await visitRequestContext();if(!access)return errorResponse(403,"VISIT_ACCESS_DENIED","visit access refused");return await visitViewResponse(access.context,await readVisit(access.context,(await params).visitId));}
  catch{return errorResponse(503,"VISIT_UNAVAILABLE","visit service unavailable");}
}
export async function POST(request:Request,{params}:Params) {
  const rejected=privateRequest(request);if(rejected)return rejected;
  const body=await readTaskBody(request);if(!body.ok)return body.response;
  const v=body.value as {command?:unknown;input?:unknown};
  if(!v||typeof v!=="object"||Array.isArray(v)||Object.keys(v).some(k=>!["command","input"].includes(k)))return errorResponse(400,"VISIT_INVALID_INPUT","invalid visit command");
  try{const access=await visitRequestContext();if(!access)return errorResponse(403,"VISIT_ACCESS_DENIED","visit access refused");const id=(await params).visitId;
    switch(v.command){case "savePlan":return await visitViewResponse(access.context,await saveVisitPlan(access.context,id,v.input));
      case "confirmPlan":return await visitViewResponse(access.context,await confirmVisitPlan(access.context,id,v.input));
      case "recordFeedback":return await visitViewResponse(access.context,await recordVisitFeedback(access.context,id,v.input));
      case "scheduleAction":return await visitViewResponse(access.context,await scheduleVisitAction(access.context,id,v.input));
      case "recordActionResult":return await visitViewResponse(access.context,await recordVisitActionResult(access.context,id,v.input));
      default:return errorResponse(400,"VISIT_INVALID_COMMAND","unknown visit command");}
  }catch{return errorResponse(503,"VISIT_UNAVAILABLE","visit service unavailable");}
}
