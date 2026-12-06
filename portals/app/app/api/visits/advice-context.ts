import { tenantIdOf } from "../../(app)/lib/session";
import { getCopilotStore,getVisitAdviceReportStore } from "../../domains/shared/registry";
import type { VisitAdviceContext } from "../../domains/copilot/visit-advice-service";
import { visitRequestContext } from "./context";
export async function visitAdviceContext():Promise<VisitAdviceContext|null> {
 const access=await visitRequestContext();if(!access)return null;
 const tenantId=tenantIdOf(access.session)??"";
 const subjectToken=await access.session.accessToken();
 return {...access.context,copilotStore:getCopilotStore(),reportStore:getVisitAdviceReportStore(),tenantId,scope:access.session.scope,
 // Generation rejects missing member identity in runVisitAdvice; read-only
 // report/history access still works without a usable inference ticket.
 subjectToken:subjectToken?.trim()?subjectToken:undefined,refresh:visitAdviceContext};
}
