import type { SolutionCreationInput, SolutionCreationResult } from "../../domains/catalog/lib/solution-creation";
import { nativeCreationHandoff, requestNativeDraft } from "./native-creation-client";
const handoff = nativeCreationHandoff("/solution/new");
export const stageSolutionCreation = (scope: string, text: string, now = Date.now()) => handoff.stage(scope, text, {}, now);
export const readSolutionCreation = handoff.read;
export const clearSolutionCreation = handoff.clear;
export const requestSolutionDraft = (input: SolutionCreationInput, signal?: AbortSignal): Promise<SolutionCreationResult> => requestNativeDraft<SolutionCreationResult>("/api/solutions/draft", input, signal);
export function isSolutionCreationPage(path: string, params: { has: (key: string) => boolean }) { return path === "/solution/new" && !["id", "code", "xyTask", "xyForm"].some(k => params.has(k)); }
