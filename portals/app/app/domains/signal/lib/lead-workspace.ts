import { fail, ok, violation, type RuleResult } from "../../shared/result";

export interface LeadDetails {
  companyName: string;
  contactName: string | null;
  subject?: string | null;
  summary?: string | null;
  accountId?: string | null;
  contactId?: string | null;
  ownerSub?: string | null;
  nextFollowUpOn?: string | null;
}

/** Normalize only supplied fields. Absence must not erase a historical fact. */
export function normalizeLeadDetails(input: LeadDetails): RuleResult<LeadDetails> {
  if (!input || typeof input !== "object") return fail(violation("company_required", "company is required", "companyName"));
  const companyName = typeof input.companyName === "string" ? input.companyName.trim() : "";
  const contactName = typeof input.contactName === "string" ? input.contactName.trim() || null : null;
  if (!companyName) return fail(violation("company_required", "company is required", "companyName"));
  if ([...companyName].length > 255 || (contactName && [...contactName].length > 255))
    return fail(violation("details_too_long", "name is too long", "companyName"));
  const result: LeadDetails = { companyName, contactName };
  for (const key of ["subject", "summary"] as const) {
    if (input[key] === undefined) continue;
    if (input[key] !== null && typeof input[key] !== "string") return fail(violation("demand_invalid", "invalid demand", key));
    const value = input[key]?.trim() || null;
    if (key === "subject" && !value) return fail(violation("subject_required", "demand subject is required", key));
    if (value && [...value].length > (key === "subject" ? 160 : 500)) return fail(violation("demand_too_long", "demand is too long", key));
    result[key] = value;
  }
  if (input.nextFollowUpOn !== undefined) {
    const date = input.nextFollowUpOn;
    if (date !== null && (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date))
      return fail(violation("follow_up_invalid", "invalid follow-up date", "nextFollowUpOn"));
    result.nextFollowUpOn = date;
  }
  for (const key of ["accountId", "contactId", "ownerSub"] as const) {
    if (input[key] === undefined) continue;
    if (input[key] !== null && (typeof input[key] !== "string" || !input[key].trim())) return fail(violation("selection_unavailable", "invalid selection", key));
    result[key] = input[key];
  }
  return ok(result);
}
