import type { VisitCreationInput, VisitCreationResult } from "../../domains/account/lib/visit-draft";
import { nativeCreationHandoff, requestNativeDraft } from "./native-creation-client";
const handoff = nativeCreationHandoff("/account/visit/new");
export const stageVisitCreation = (scope: string, text: string, accountId?: string, opportunityId?: string, now = Date.now()) => handoff.stage(scope, text, { ...(accountId ? { account: accountId } : {}), ...(opportunityId ? { opportunity: opportunityId } : {}) }, now);
export const readVisitCreation = handoff.read;
export const clearVisitCreation = handoff.clear;
export const requestVisitDraft = (input: VisitCreationInput, signal?: AbortSignal): Promise<VisitCreationResult> => requestNativeDraft<VisitCreationResult>("/api/visits/draft", input, signal);
export function isVisitCreationPage(path: string, params: { has: (key: string) => boolean }): boolean {
  return path === "/account/visit/new" && !["xyTask", "xyForm"].some(key => params.has(key));
}
