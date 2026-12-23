import type { OpportunityCreationInput, OpportunityCreationResult } from "../../domains/pipeline/lib/opportunity-draft";
import { nativeCreationHandoff, requestNativeDraft } from "./native-creation-client";
const handoff = nativeCreationHandoff("/pipeline/new");
export const stageOpportunityCreation = (scope: string, text: string, accountId?: string, now = Date.now()) => handoff.stage(scope, text, accountId ? { account: accountId } : {}, now);
export const readOpportunityCreation = handoff.read;
export const clearOpportunityCreation = handoff.clear;
export const requestOpportunityDraft = (input: OpportunityCreationInput, signal?: AbortSignal): Promise<OpportunityCreationResult> => requestNativeDraft<OpportunityCreationResult>("/api/pipeline/opportunity-draft", input, signal);
export function isOpportunityCreationPage(path: string, params: { has: (key: string) => boolean }): boolean {
  return path === "/pipeline/new" && !["xyTask", "xyForm"].some(key => params.has(key));
}
