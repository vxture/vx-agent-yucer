import type { AppSession } from "../../../(app)/lib/session";
import type { MilestoneCreationInput, MilestoneCreationResult } from "../../../domains/delivery/lib/milestone-creation";
import { nativeDraftHttp } from "../../native-draft-http";
export function milestoneDraftHttp(request: Request, deps: { session: () => Promise<AppSession | null>; prepare: (session: AppSession, input: MilestoneCreationInput, control: { signal: AbortSignal; deadlineAt: number }) => Promise<MilestoneCreationResult> }) { return nativeDraftHttp(request, deps, "MILESTONE_DRAFT"); }
