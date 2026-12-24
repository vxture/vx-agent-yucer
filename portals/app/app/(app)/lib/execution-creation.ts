import type { ExecutionCreationInput, ExecutionCreationResult } from "../../domains/campaign/lib/execution-creation";
import { nativeCreationHandoff, requestNativeDraft } from "./native-creation-client";
const handoff = nativeCreationHandoff("/campaign/new");
export const stageExecutionCreation = (scope: string, text: string, campaignId?: string, now = Date.now()) => handoff.stage(scope, text, campaignId ? { campaign: campaignId } : {}, now);
export const readExecutionCreation = handoff.read;
export const clearExecutionCreation = handoff.clear;
export const requestExecutionDraft = (input: ExecutionCreationInput, signal?: AbortSignal): Promise<ExecutionCreationResult> => requestNativeDraft<ExecutionCreationResult>("/api/campaigns/executions/draft", input, signal);
export function isExecutionCreationPage(path: string, params: { has: (key: string) => boolean }) {
  return path === "/campaign/new" && !["execution", "xyTask", "xyForm"].some(k => params.has(k));
}
