import { tenantIdOf } from "../../(app)/lib/session";
import { getCopilotStore,getVisitAdviceReportStore } from "../../domains/shared/registry";
import type { VisitAdviceContext } from "../../domains/copilot/visit-advice-service";
import { visitRequestContext } from "./context";
export async function visitAdviceContext():Promise<VisitAdviceContext|null> {
 const access=await visitRequestContext();if(!access)return null;
 const tenantId=tenantIdOf(access.session)??"";
 return {...access.context,copilotStore:getCopilotStore(),reportStore:getVisitAdviceReportStore(),tenantId,scope:access.session.scope,
 subjectToken:(await access.session.accessToken())??undefined,refresh:visitAdviceContext};
}
