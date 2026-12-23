import type { AppSession } from "../../../(app)/lib/session";
import type { VisitCreationInput, VisitCreationResult } from "../../../domains/account/lib/visit-draft";
import { nativeDraftHttp } from "../../native-draft-http";
export function visitDraftHttp(request: Request, deps: {
  session: () => Promise<AppSession | null>;
  prepare: (session: AppSession, input: VisitCreationInput, control: { signal: AbortSignal; deadlineAt: number }) => Promise<VisitCreationResult>;
}) { return nativeDraftHttp(request, deps, "VISIT_DRAFT"); }
