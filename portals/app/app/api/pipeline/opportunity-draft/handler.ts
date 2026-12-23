import type { AppSession } from "../../../(app)/lib/session";
import type { OpportunityCreationInput, OpportunityCreationResult } from "../../../domains/pipeline/lib/opportunity-draft";
import { nativeDraftHttp } from "../../native-draft-http";
export const opportunityDraftHttp = (request: Request, deps: {
  session: () => Promise<AppSession | null>;
  prepare: (session: AppSession, input: OpportunityCreationInput, control: { signal: AbortSignal; deadlineAt: number }) => Promise<OpportunityCreationResult>;
}): Promise<Response> => nativeDraftHttp(request, deps, "OPPORTUNITY_DRAFT");
