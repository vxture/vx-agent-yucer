import { readVisit } from "../../../../domains/account/visit-service";
import { readVisitAdviceReport } from "../../../../domains/copilot/visit-advice-service";
import { visitMarkdown } from "../../../../domains/account/lib/visit-export";
import { errorResponse } from "../../../../platform/envelope";
import { visitAdviceContext } from "../../advice-context";
import { visitResponse } from "../../http";
export const dynamic="force-dynamic";
export const runtime="nodejs";
export async function GET(request:Request,{params}:{params:Promise<{visitId:string}>}) {
 try{const ctx=await visitAdviceContext();if(!ctx)return errorResponse(403,"VISIT_ACCESS_DENIED","visit access refused");const id=(await params).visitId;
 const visit=await readVisit(ctx,id);if(!visit.ok)return visitResponse(visit);const reportId=new URL(request.url).searchParams.get("report");
 const report=reportId?await readVisitAdviceReport(ctx,reportId):null;if(report&&!report.ok)return visitResponse(report);
 if(report?.ok&&report.value.visitId!==id)return errorResponse(404,"VISIT_REPORT_NOT_FOUND","report unavailable");
 return new Response(visitMarkdown(visit.value,report?.ok?report.value:undefined),{headers:{"Content-Type":"text/markdown; charset=utf-8","Content-Disposition":`attachment; filename="visit-${id}.md"`,"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
 }catch{return errorResponse(503,"VISIT_EXPORT_UNAVAILABLE","visit export unavailable");}
}
