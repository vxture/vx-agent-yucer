import type { AppSession } from "../../../(app)/lib/session";
import type { InstalmentCreationInput, InstalmentCreationResult } from "../../../domains/delivery/lib/instalment-creation";
import { nativeDraftHttp } from "../../native-draft-http";
export function instalmentDraftHttp(request: Request, deps: { session: () => Promise<AppSession | null>; prepare: (session: AppSession, input: InstalmentCreationInput, control: { signal: AbortSignal; deadlineAt: number }) => Promise<InstalmentCreationResult> }) { return nativeDraftHttp(request, deps, "INSTALMENT_DRAFT"); }
