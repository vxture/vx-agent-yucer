import type { ContractCreationInput, ContractCreationResult } from "../../domains/delivery/lib/contract-creation";
import { nativeCreationHandoff, requestNativeDraft } from "./native-creation-client";
const handoff = nativeCreationHandoff("/account/contract/new");
export const stageContractCreation = (scope: string, text: string, accountId?: string, opportunityId?: string, now = Date.now()) => handoff.stage(scope, text, { ...(accountId ? { account: accountId } : {}), ...(opportunityId ? { opportunity: opportunityId } : {}) }, now);
export const readContractCreation = handoff.read;
export const clearContractCreation = handoff.clear;
export const requestContractDraft = (input: ContractCreationInput, signal?: AbortSignal): Promise<ContractCreationResult> => requestNativeDraft<ContractCreationResult>("/api/contracts/draft", input, signal);
export function isContractCreationPage(path: string, params: { has: (key: string) => boolean }) { return path === "/account/contract/new" && !["xyTask", "xyForm"].some(k => params.has(k)); }
