import { listVisitAdvicePublications,listVisitAdviceReports,publishVisitAdvice,runVisitAdvice } from "../../../../domains/copilot/visit-advice-service";
import { readVisit } from "../../../../domains/account/visit-service";
import { errorResponse } from "../../../../platform/envelope";
import { visitAdviceContext } from "../../advice-context";
import { privateRequest,readTaskBody,visitResponse } from "../../http";
export const dynamic="force-dynamic";
export const runtime="nodejs";
type Params={params:Promise<{visitId:string}>};
export async function GET(_request:Request,{params}:Params) {
 try{const ctx=await visitAdviceContext();if(!ctx)return errorResponse(403,"VISIT_ACCESS_DENIED","visit access refused");const id=(await params).visitId;
 const visit=await readVisit(ctx,id);if(!visit.ok)return visitResponse(visit);
 const reports=await listVisitAdviceReports(ctx,id);if(!reports.ok)return visitResponse(reports);
 const publications=await listVisitAdvicePublications(ctx,{accountId:visit.value.visit.accountId,visitId:id});if(!publications.ok)return visitResponse(publications);
 return Response.json({reports:reports.value,publications:publications.value.filter(p=>p.visitId===id)},{headers:{"Cache-Control":"private, no-store"}});
 }catch{return errorResponse(503,"VISIT_ADVICE_UNAVAILABLE","visit advice unavailable");}
}
export async function POST(request:Request,{params}:Params) {
 const rejected=privateRequest(request);if(rejected)return rejected;const body=await readTaskBody(request);if(!body.ok)return body.response;
 const value=body.value as {command?:unknown;input?:unknown;capability?:unknown};if(!value||typeof value!=="object"||Array.isArray(value))return errorResponse(400,"VISIT_INVALID_INPUT","invalid advice command");
 try{const ctx=await visitAdviceContext();if(!ctx)return errorResponse(403,"VISIT_ACCESS_DENIED","visit access refused");const id=(await params).visitId;
 const visit=await readVisit(ctx,id);if(!visit.ok)return visitResponse(visit);
 if(value.command==="generate"&&Object.keys(value).every(k=>["command","capability"].includes(k)))return visitResponse(await runVisitAdvice(ctx,{visitId:id,capability:value.capability}));
 if(value.command==="publish"&&Object.keys(value).every(k=>["command","input"].includes(k))){
 const input=value.input as {reportId?:unknown};if(!input||typeof input!=="object"||Array.isArray(input))return errorResponse(400,"VISIT_INVALID_INPUT","invalid publication");
 const reports=await listVisitAdviceReports(ctx,id);if(!reports.ok)return visitResponse(reports);
 if(!reports.value.some(r=>r.id===input.reportId))return errorResponse(404,"VISIT_REPORT_NOT_FOUND","report unavailable");
 return visitResponse(await publishVisitAdvice(ctx,value.input));}
 return errorResponse(400,"VISIT_INVALID_COMMAND","unknown advice command");
 }catch{return errorResponse(503,"VISIT_ADVICE_UNAVAILABLE","visit advice unavailable");}
}
