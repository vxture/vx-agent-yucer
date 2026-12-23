import type { AppSession } from "../../../(app)/lib/session";
import type { LeadDraftInput, LeadDraftResult } from "../../../domains/signal/lib/lead-draft";
import { nativeDraftHttp } from "../../native-draft-http";
export const leadDraftHttp = (request: Request, deps: {
  session: () => Promise<AppSession | null>;
  prepare: (session: AppSession, input: LeadDraftInput, control: { signal: AbortSignal; deadlineAt: number }) => Promise<LeadDraftResult>;
}): Promise<Response> => nativeDraftHttp(request, deps, "LEAD_DRAFT");
