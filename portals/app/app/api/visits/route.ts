import { createVisit } from "../../domains/account/visit-service";
import { errorResponse } from "../../platform/envelope";
import { visitRequestContext } from "./context";
import { visitOptions } from "./options";
import { privateRequest,readTaskBody,visitResponse } from "./http";
import { visitViewResponse } from "./view";
export const dynamic="force-dynamic";
export const runtime="nodejs";
export async function GET(request:Request) {
  try{const access=await visitRequestContext();if(!access)return errorResponse(403,"VISIT_ACCESS_DENIED","visit access refused");
    const params=new URL(request.url).searchParams;
    const accountId=params.get("account")??"",opportunityId=params.get("opportunity")??undefined;
    return visitResponse(await visitOptions(access.context,access.session,accountId,opportunityId));
  }catch{return errorResponse(503,"VISIT_UNAVAILABLE","visit service unavailable");}
}
export async function POST(request:Request) {
  const rejected=privateRequest(request);if(rejected)return rejected;
  const body=await readTaskBody(request);if(!body.ok)return body.response;
  try{const access=await visitRequestContext();if(!access)return errorResponse(403,"VISIT_ACCESS_DENIED","visit access refused");return await visitViewResponse(access.context,await createVisit(access.context,body.value));}
  catch{return errorResponse(503,"VISIT_UNAVAILABLE","visit service unavailable");}
}
