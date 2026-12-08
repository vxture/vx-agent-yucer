import { tenantIdOf } from "../../(app)/lib/session";
import { getCopilotStore,getVisitAdviceReportStore } from "../../domains/shared/registry";
import type { VisitAdviceContext } from "../../domains/copilot/visit-advice-service";
import { visitRequestContext } from "./context";
export type VisitAdviceAccessMode = "read" | "generate";
export interface VisitAdviceContextDependencies {
 requestContext: typeof visitRequestContext;
 copilotStore: typeof getCopilotStore;
 reportStore: typeof getVisitAdviceReportStore;
}
const CONTEXT_DEPENDENCIES:VisitAdviceContextDependencies={requestContext:visitRequestContext,copilotStore:getCopilotStore,reportStore:getVisitAdviceReportStore};
export async function visitAdviceContext(mode:VisitAdviceAccessMode="read",dependencies:VisitAdviceContextDependencies=CONTEXT_DEPENDENCIES):Promise<VisitAdviceContext|null> {
 const access=await dependencies.requestContext();if(!access)return null;
 const tenantId=tenantIdOf(access.session)??"";
 const subjectToken=mode==="generate"?await access.session.accessToken():undefined;
 return {...access.context,copilotStore:dependencies.copilotStore(),reportStore:dependencies.reportStore(),tenantId,scope:access.session.scope,
 // Reports and publications use current product access/scoped stores only.
 // Generation and every one of its refreshes require a fresh member ticket;
 // runVisitAdvice refuses a missing ticket before reaching model service mode.
 subjectToken:subjectToken?.trim()?subjectToken:undefined,refresh:()=>visitAdviceContext(mode,dependencies)};
}
