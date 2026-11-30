import { listVisitAdvicePublications } from "../../../domains/copilot/visit-advice-service";
import { errorResponse } from "../../../platform/envelope";
import { visitAdviceContext } from "../advice-context";
import { visitResponse } from "../http";
export const dynamic="force-dynamic";
export const runtime="nodejs";
export async function GET(request:Request) {
 try{const ctx=await visitAdviceContext();if(!ctx)return errorResponse(403,"VISIT_ACCESS_DENIED","visit access refused");const params=new URL(request.url).searchParams;
 const accountId=params.get("account")??undefined,opportunityId=params.get("opportunity")??undefined;
 if(!accountId&&!opportunityId)return errorResponse(400,"VISIT_INVALID_INPUT","business target required");
 return visitResponse(await listVisitAdvicePublications(ctx,{accountId,opportunityId}));
 }catch{return errorResponse(503,"VISIT_ADVICE_UNAVAILABLE","visit advice unavailable");}
}
