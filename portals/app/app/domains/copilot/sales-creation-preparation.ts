import { emptyOpportunityCreation, opportunityDraftFromInput, type OpportunityCreationInput, type OpportunityCreationResult } from "../pipeline/lib/opportunity-draft";
import { emptyVisitCreation, visitDraftFromInput, type VisitCreationInput, type VisitCreationResult } from "../account/lib/visit-draft";
import { emptyCampaignCreation, campaignDraftFromInput, type CampaignCreationInput, type CampaignCreationResult } from "../campaign/lib/creation";
import { emptyExecutionCreation, executionDraftFromInput, type ExecutionCreationInput, type ExecutionCreationResult } from "../campaign/lib/execution-creation";
import { CREATION_FIELDS, type DirectCreation } from "./lib/direct-creation";
import { referenceCreationText } from "./lib/reference-creation";
export interface SalesCreationPreparationDeps {
  opportunity?: (input: OpportunityCreationInput) => Promise<OpportunityCreationResult>;
  visit?: (input: VisitCreationInput) => Promise<VisitCreationResult>;
  campaign?: (input: CampaignCreationInput) => Promise<CampaignCreationResult>;
  execution?: (input: ExecutionCreationInput) => Promise<ExecutionCreationResult>;
}
/** One original short extractor only for unstructured supplied information.
 * Literal and empty commands need no token, research, history or skill. */
export async function prepareSalesCreation(state: DirectCreation, deps: SalesCreationPreparationDeps) {
  const text = referenceCreationText(state.command), values = state.fields;
  const empty = { fields: {}, sources: [] as string[] };
  if (/^(?:\u65b0\u589e|\u65b0\u5efa|\u6dfb\u52a0|\u589e\u52a0|\u521b\u5efa|\u767b\u8bb0|\u5b89\u6392)(?:\u4e00[\u4e2a\u6761\u6b21])?(?:\u5546\u673a|\u62dc\u8bbf|(?:\u8425\u9500)?\u6d3b\u52a8|(?:\u6d3b\u52a8)?\u6267\u884c\u9879)[\s\p{P}]*$/u.test(text)) return empty;
  let reply: { ok: boolean; patch?: object } | undefined;
  if (state.module === "opportunity") {
    if (opportunityDraftFromInput(text, { accounts: [], territories: [] }).literalOnly) return empty;
    reply = await deps.opportunity?.({ text, values: { ...emptyOpportunityCreation, ...values } });
  } else if (state.module === "visit") {
    if (visitDraftFromInput(text, []).literalOnly) return empty;
    reply = await deps.visit?.({ text, values: { ...emptyVisitCreation, ...values } });
  } else if (state.module === "campaign") {
    if (campaignDraftFromInput(text).literalOnly) return empty;
    reply = await deps.campaign?.({ text, values: { ...emptyCampaignCreation, ...values } });
  } else if (state.module === "execution") {
    if (executionDraftFromInput(text).literalOnly) return empty;
    reply = await deps.execution?.({ text, values: { ...emptyExecutionCreation, ...values } });
  }
  const fields = reply?.ok ? Object.fromEntries(Object.entries(reply.patch ?? {}).filter(([key, value]) =>
    (CREATION_FIELDS[state.module] as readonly string[]).includes(key) && typeof value === "string")) as Record<string, string> : {};
  return { fields, sources: [] as string[] };
}
