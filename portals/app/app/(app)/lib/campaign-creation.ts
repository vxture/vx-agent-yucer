import type { CampaignCreationInput, CampaignCreationResult } from "../../domains/campaign/lib/creation";
import { nativeCreationHandoff, requestNativeDraft } from "./native-creation-client";
const handoff = nativeCreationHandoff("/campaign/create");
export const stageCampaignCreation = (scope: string, text: string, now = Date.now()) => handoff.stage(scope, text, {}, now);
export const readCampaignCreation = handoff.read;
export const clearCampaignCreation = handoff.clear;
export const requestCampaignDraft = (input: CampaignCreationInput, signal?: AbortSignal): Promise<CampaignCreationResult> => requestNativeDraft<CampaignCreationResult>("/api/campaigns/draft", input, signal);
export function isCampaignCreationPage(path: string, params: { has: (key: string) => boolean }) {
  return path === "/campaign/create" && !["id", "no", "xyTask", "xyForm"].some(k => params.has(k));
}
