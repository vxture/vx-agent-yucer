import type { AppSession } from "../../../../(app)/lib/session";
import type { ExecutionCreationInput, ExecutionCreationResult } from "../../../../domains/campaign/lib/execution-creation";
import { nativeDraftHttp } from "../../../native-draft-http";
export function executionDraftHttp(request: Request, deps: {
  session: () => Promise<AppSession | null>;
  prepare: (session: AppSession, input: ExecutionCreationInput, control: { signal: AbortSignal; deadlineAt: number }) => Promise<ExecutionCreationResult>;
}) { return nativeDraftHttp(request, deps, "EXECUTION_DRAFT"); }
