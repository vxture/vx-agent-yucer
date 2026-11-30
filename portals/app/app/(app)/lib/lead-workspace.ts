import type { LeadRecord } from "../../domains/signal/store";

export interface LeadWorkspaceRow extends LeadRecord {
  displaySubject: string | null;
  displaySummary: string | null;
  sourceDerived: boolean;
  accountName: string | null;
  region: string | null;
  sourceLabel: string;
  sourceHref: string | null;
  opportunityVisible: boolean;
  attribution: string | null;
  exitReason: string | null;
}
export const leadActive = (r: LeadRecord) => !["converted", "disqualified"].includes(r.status);
export function filterLeads(rows: readonly LeadWorkspaceRow[], scope: string, query: string, today: string) {
  const text = query.trim().toLocaleLowerCase();
  return rows.filter(r => (scope === "all" || scope === "open" && leadActive(r) || scope === "unowned" && leadActive(r) && !r.ownerSub ||
    scope === "due" && leadActive(r) && !!r.nextFollowUpOn && r.nextFollowUpOn <= today || scope === "qualified" && r.status === "qualified" || scope === r.status) &&
    (!text || [r.displaySubject, r.displaySummary, r.companyName, r.accountName, r.leadNo, r.contactName].some(v => v?.toLocaleLowerCase().includes(text))));
}
export function leadNext(r: LeadWorkspaceRow): "final" | "needDemand" | "needOwner" | "needAccount" | "ready" | "working" {
  if (!leadActive(r)) return "final";
  if (!r.displaySubject) return "needDemand";
  if (!r.ownerSub) return "needOwner";
  if (!r.accountId) return "needAccount";
  return r.status === "qualified" ? "ready" : "working";
}

/** Work due first, then ownership gaps, then ready demand; terminal receipts last. */
export function orderLeadQueue(rows: readonly LeadWorkspaceRow[], today: string) {
  const rank = (r: LeadWorkspaceRow) => !leadActive(r) ? 5 : r.nextFollowUpOn && r.nextFollowUpOn <= today ? 0 : !r.ownerSub ? 1 : r.status === "qualified" && r.displaySubject ? 2 : r.nextFollowUpOn ? 3 : 4;
  return [...rows].sort((a, b) => rank(a) - rank(b) || (a.nextFollowUpOn ?? "9999").localeCompare(b.nextFollowUpOn ?? "9999") || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}
