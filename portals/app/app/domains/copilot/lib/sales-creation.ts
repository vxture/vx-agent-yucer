import { isOpportunityCreation, opportunityDraftFromInput } from "../../pipeline/lib/opportunity-draft";
import { isVisitCreation, visitDraftFromInput } from "../../account/lib/visit-draft";
import { campaignDraftFromInput, isCampaignCreation } from "../../campaign/lib/creation";
import { executionDraftFromInput, isExecutionCreation } from "../../campaign/lib/execution-creation";
import { referenceCreationText } from "./reference-creation";

export type SalesCreationModule = "opportunity" | "visit" | "campaign" | "execution";
export const SALES_CREATION_FIELDS = {
  opportunity: ["name", "companyName", "accountId", "requirement", "territoryName", "territoryId", "amount", "expectedCloseAt"],
  visit: ["subject", "companyName", "accountId", "plannedAt", "durationMinutes", "mode", "attendeeNames", "location", "goal", "opportunityName", "opportunityId"],
  campaign: ["name", "campaignNo", "channel", "budget", "currency", "startsAt", "endsAt", "planName", "planId", "segmentName", "segmentId", "ownerName", "ownerSub"],
  execution: ["title", "campaignName", "campaignId", "actionType", "assigneeName", "assigneeSub", "dueAt"],
} as const;
export const isSalesCreation = (module: string): module is SalesCreationModule => Object.hasOwn(SALES_CREATION_FIELDS, module);

/** Creation never silently includes a stage change, dispatch or completion. */
export function salesCreationIntent(text: string): SalesCreationModule | null {
  if (/(?:\u63a8\u8fdb\u9636\u6bb5|\u8d62\u5355|\u8f93\u5355|\u786e\u8ba4\u8ba1\u5212|(?:\u5e76|\u7136\u540e|\u540c\u65f6|\u518d|\u76f4\u63a5)(?:\u81ea\u52a8)?(?:\u53d1\u9001|\u53d1\u5e03|\u542f\u52a8)|\u542f\u52a8\u6d3b\u52a8|\u6807\u8bb0\u5b8c\u6210|\u72b6\u6001\s*[:\uff1a])|\b(?:(?:and|then)\s+(?:publish|send|launch)|mark complete|status\s*:)\b/i.test(text)) return null;
  const matches = ([ ["opportunity", isOpportunityCreation], ["visit", isVisitCreation], ["campaign", isCampaignCreation], ["execution", isExecutionCreation] ] as const)
    .filter(([, test]) => test(text));
  return matches.length === 1 ? matches[0]![0] : null;
}
export function salesCreationFields(module: SalesCreationModule, text: string): Record<string, string> {
  const input = referenceCreationText(text);
  const patch = module === "opportunity" ? opportunityDraftFromInput(input, { accounts: [], territories: [] }).patch
    : module === "visit" ? visitDraftFromInput(input, []).patch
    : module === "campaign" ? campaignDraftFromInput(input).patch : executionDraftFromInput(input).patch;
  const fields = Object.fromEntries(Object.entries(patch).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
  if (module === "visit") {
    const opportunity = /(?:\u5173\u8054\u5546\u673a|opportunity)\s*:\s*([^,;\n]+)/i.exec(input)?.[1]?.trim();
    if (opportunity) fields.opportunityName = opportunity;
  }
  return fields;
}
