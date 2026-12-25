import type { MilestoneCreationInput, MilestoneCreationResult, MilestoneCreationValues } from "../../domains/delivery/lib/milestone-creation";
import { validCloseDate } from "../../domains/pipeline/lib/opportunity-draft";
import { nativeCreationHandoff, requestNativeDraft } from "./native-creation-client";
const handoff = nativeCreationHandoff("/delivery/new");
export const stageMilestoneCreation = (scope: string, text: string, projectId?: string, now = Date.now()) => handoff.stage(scope, text, projectId ? { project: projectId } : {}, now);
export const readMilestoneCreation = handoff.read;
export const clearMilestoneCreation = handoff.clear;
export const requestMilestoneDraft = (input: MilestoneCreationInput, signal?: AbortSignal): Promise<MilestoneCreationResult> => requestNativeDraft<MilestoneCreationResult>("/api/milestones/draft", input, signal);
export function isMilestoneCreationPage(path: string, params: { has: (key: string) => boolean }) { return path === "/delivery/new" && !["edit", "xyTask", "xyForm"].some(key => params.has(key)); }
export function milestoneCreationValidation(form: MilestoneCreationValues) {
  const missing = (["projectId", "name", "sequence"] as const).filter(key => !form[key].trim());
  const invalidSequence = !/^\d+$/.test(form.sequence) || Number(form.sequence) > 2147483647;
  const invalidDate = !!form.dueAt && !validCloseDate(form.dueAt), longName = form.name.trim().length > 255;
  return { missing, invalidSequence, invalidDate, longName, ready: !missing.length && !invalidSequence && !invalidDate && !longName };
}
