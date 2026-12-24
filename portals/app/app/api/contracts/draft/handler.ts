import type { AppSession } from "../../../(app)/lib/session";
import type { ContractCreationInput, ContractCreationResult } from "../../../domains/delivery/lib/contract-creation";
import { nativeDraftHttp } from "../../native-draft-http";
export function contractDraftHttp(request: Request, deps: { session: () => Promise<AppSession | null>; prepare: (session: AppSession, input: ContractCreationInput, control: { signal: AbortSignal; deadlineAt: number }) => Promise<ContractCreationResult> }) { return nativeDraftHttp(request, deps, "CONTRACT_DRAFT"); }
