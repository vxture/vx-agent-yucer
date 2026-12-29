import { isSettlementCreation } from "./lib/settlement-creation";
import { prepareSettlementCreation, type SettlementCreationPreparationDeps } from "./settlement-creation-preparation";
import { isSalesCreation } from "./lib/sales-creation";
import { prepareSalesCreation, type SalesCreationPreparationDeps } from "./sales-creation-preparation";
import { needsCompanyLookup } from "../account/company-lookup";
import { REGISTRATION_DRAFT_FIELDS, type RegistrationDraftValues } from "../account/lib/registration-draft";
import type { RegistrationAssistInput, RegistrationAssistResult } from "../account/registration-service";
import { LEAD_DRAFT_FIELDS, leadDraftFromInput, type LeadDraftInput, type LeadDraftResult, type LeadDraftValues } from "../signal/lib/lead-draft";
import { CREATION_FIELDS, type DirectCreation } from "./lib/direct-creation";
import { prepareReferenceCreation, type ReferenceCreationPreparationDeps } from "./reference-creation-preparation";

/** Business preparation policy belongs to the short domain workflow, not the
 * HTTP adapter. Dependencies are lazy: literal work needs no model token. */
export async function prepareDirectCreation(state: DirectCreation, deps: {
  customer: (input: RegistrationAssistInput) => Promise<RegistrationAssistResult>;
  lead: (input: LeadDraftInput) => Promise<LeadDraftResult>;
} & ReferenceCreationPreparationDeps & SalesCreationPreparationDeps & SettlementCreationPreparationDeps): Promise<{ fields: Record<string, string>; sources: string[] }> {
  if (state.catalogUpdate || state.businessOperation || ["strategy", "sales_plan", "sales_target"].includes(state.module)) return { fields: {}, sources: [] };
  if (isSettlementCreation(state.module)) return prepareSettlementCreation(state, deps);
  if (isSalesCreation(state.module)) return prepareSalesCreation(state, deps);
  if (state.module !== "account" && state.module !== "lead") return prepareReferenceCreation(state, deps);
  const empty = { fields: {}, sources: [] };
  const patch = (values: object) => Object.fromEntries(Object.entries(values).filter(([key, value]) =>
    (CREATION_FIELDS[state.module] as readonly string[]).includes(key) && typeof value === "string")) as Record<string, string>;
  if (state.module === "account") {
    if (!state.fields.name || !needsCompanyLookup(state.command, state.fields.name) ||
      /(?:\u53ea|\u4ec5)(?:\u767b\u8bb0|\u586b|\u4fdd\u5b58)(?:\u540d\u79f0|\u516c\u53f8\u540d)|\u4e0d(?:\u7528|\u8981)(?:\u67e5|\u641c)|\b(?:name only|no research)\b/i.test(state.command)) return empty;
    const values = Object.fromEntries(REGISTRATION_DRAFT_FIELDS.map(key => [key, state.fields[key] ?? ""])) as RegistrationDraftValues;
    const reply = await deps.customer({ text: state.command, values });
    return reply.ok ? { fields: patch(reply.patch), sources: reply.sources.flatMap(source => source.url ? [source.url] : []).slice(0, 1) } : empty;
  }
  if (state.fields.companyName && state.fields.subject || leadDraftFromInput(state.command).companyOnly) return empty;
  const values = Object.fromEntries(LEAD_DRAFT_FIELDS.map(key => [key, state.fields[key] ?? ""])) as unknown as LeadDraftValues;
  const reply = await deps.lead({ text: state.command, values });
  return reply.ok ? { fields: patch(reply.patch), sources: [] } : empty;
}
