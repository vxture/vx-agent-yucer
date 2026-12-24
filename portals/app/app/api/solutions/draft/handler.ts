import type { AppSession } from "../../../(app)/lib/session";
import type { SolutionCreationInput, SolutionCreationResult } from "../../../domains/catalog/lib/solution-creation";
import { nativeDraftHttp } from "../../native-draft-http";
export function solutionDraftHttp(request: Request, deps: { session: () => Promise<AppSession | null>; prepare: (session: AppSession, input: SolutionCreationInput, control: { signal: AbortSignal; deadlineAt: number }) => Promise<SolutionCreationResult> }) { return nativeDraftHttp(request, deps, "SOLUTION_DRAFT"); }
