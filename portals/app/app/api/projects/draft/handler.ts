import type { AppSession } from "../../../(app)/lib/session";
import type { ProjectCreationInput, ProjectCreationResult } from "../../../domains/delivery/lib/project-creation";
import { nativeDraftHttp } from "../../native-draft-http";
export function projectDraftHttp(request: Request, deps: { session: () => Promise<AppSession | null>; prepare: (session: AppSession, input: ProjectCreationInput, control: { signal: AbortSignal; deadlineAt: number }) => Promise<ProjectCreationResult> }) { return nativeDraftHttp(request, deps, "PROJECT_DRAFT"); }
