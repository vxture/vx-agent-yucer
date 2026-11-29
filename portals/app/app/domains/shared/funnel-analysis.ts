import type { LeadRecord, SignalRecord } from "../signal/store";
import type { OpportunityRecord } from "../pipeline/store";
import type { ProjectRecord, InstalmentRecord } from "../delivery/store";
import { totalsByCurrency } from "./money";
import { currentExitReasons, currentExitRecords, readFunnel, type StageInput } from "./funnel";
import { FUNNEL_STAGES, type FunnelStage } from "./funnel-exit";

export type DataKey = FunnelStage | "accounts" | "campaigns" | "exits";
export type ReadFailure = "denied" | "upgrade" | "unavailable";
export type LeadSource = "manual" | "signal" | "campaign" | "signal_campaign";
export interface FunnelSnapshot {
  signals: Pick<SignalRecord, "id" | "subject" | "status" | "detectedAt">[];
  leads: LeadRecord[];
  opportunities: OpportunityRecord[];
  projects: ProjectRecord[];
  instalments: InstalmentRecord[];
  accounts: { id: string; name: string; region: string | null }[];
  campaigns: { id: string; name: string; status: string }[];
  exits: { stage: FunnelStage; subjectId: string; reasonCode: string; decidedAt: Date }[];
  errors: Partial<Record<DataKey, ReadFailure>>;
  stageAge: Record<string, { days: number; limit: number }> | null;
  asOf: string;
  today: string;
}
export interface CohortFilter { period: string; source: string; owner: string; region: string; }
export const ALL_COHORT: CohortFilter = { period: "all", source: "all", owner: "all", region: "all" };
export function leadSource(l: Pick<LeadRecord, "campaignId" | "signalId">): LeadSource {
  return l.campaignId ? l.signalId ? "signal_campaign" : "campaign" : l.signalId ? "signal" : "manual";
}
/** Beijing calendar, end exclusive. Invalid input never silently widens a query. */
export function cohortPeriod(value: string): { start: number; end: number } | null {
  if (value === "all") return { start: -Infinity, end: Infinity };
  const match = /^(?:Y(20\d{2}|21\d{2})|(20\d{2}|21\d{2})Q([1-4]))$/.exec(value);
  if (!match) return null;
  const year = Number(match[1] ?? match[2]), quarter = match[3] ? Number(match[3]) : null;
  const month = quarter === null ? 0 : (quarter - 1) * 3;
  return { start: Date.UTC(year, month, 1, -8), end: Date.UTC(year + (quarter === null ? 1 : 0), quarter === null ? 0 : month + 3, 1, -8) };
}
export function cohortLeads(data: FunnelSnapshot, filter: CohortFilter): LeadRecord[] {
  const period = cohortPeriod(filter.period);
  if (!period) return [];
  const accounts = new Map(data.accounts.map(a => [a.id, a]));
  return data.leads.filter(l => {
    const created = new Date(l.createdAt).getTime(), source = leadSource(l);
    const region = l.accountId ? accounts.get(l.accountId)?.region : null;
    const ownerMatches = filter.owner === "all" || (filter.owner === "unowned" ? !l.ownerSub : l.ownerSub === filter.owner);
    return created >= period.start && created < period.end &&
      (filter.source === "all" || filter.source === source || filter.source.startsWith("campaign:") && l.campaignId === filter.source.slice(9)) &&
      ownerMatches &&
      (filter.region === "all" || (filter.region === "unknown" ? !region : region === filter.region));
  });
}
export type DemandFate = "new" | "working" | "qualified" | "ended" | "openDeal" | "lostDeal" | "won" | "delivering" | "delivered" | "collected" | "downstreamUnknown";
export type AttentionKind = "unowned" | "due" | "qualified" | "stalled";
export interface DemandPath {
  lead: LeadRecord;
  opportunity: OpportunityRecord | null;
  projects: ProjectRecord[];
  instalments: InstalmentRecord[];
  fate: DemandFate;
  attention: AttentionKind[];
}
export function demandPaths(data: FunnelSnapshot, leads: readonly LeadRecord[]): DemandPath[] {
  const deals = new Map(data.opportunities.map(o => [o.id, o]));
  const projects = new Map<string, ProjectRecord[]>(), receipts = new Map<string, InstalmentRecord[]>();
  for (const p of data.projects) if (p.opportunityId) projects.set(p.opportunityId, [...(projects.get(p.opportunityId) ?? []), p]);
  for (const r of data.instalments) receipts.set(r.projectId, [...(receipts.get(r.projectId) ?? []), r]);
  return leads.map(lead => {
    const opportunity = lead.status === "converted" && lead.convertedOpportunityId ? deals.get(lead.convertedOpportunityId) ?? null : null;
    const linked = opportunity ? projects.get(opportunity.id) ?? [] : [];
    const active = linked.filter(p => p.status !== "cancelled");
    const instalments = active.flatMap(p => receipts.get(p.id) ?? []);
    let fate: DemandFate = lead.status === "disqualified" ? "ended" : lead.status === "converted" ? "downstreamUnknown" : lead.status;
    if (opportunity) {
      fate = opportunity.status === "open" ? "openDeal" : ["lost", "abandoned"].includes(opportunity.status) ? "lostDeal" : "won";
      if (opportunity.status === "won" && !data.errors.project && active.length) {
        fate = active.every(p => ["delivered", "closed"].includes(p.status)) ? "delivered" : "delivering";
        if (!data.errors.revenue && instalments.some(i => i.status === "settled" && (i.actualAmount?.amount ?? 0) > 0)) fate = "collected";
      }
    }
    const open = !["converted", "disqualified"].includes(lead.status);
    const attention: AttentionKind[] = [];
    if (open && !lead.ownerSub) attention.push("unowned");
    if (open && lead.nextFollowUpOn && lead.nextFollowUpOn <= data.today) attention.push("due");
    if (lead.status === "qualified") attention.push("qualified");
    if (opportunity?.status === "open" && data.stageAge?.[opportunity.id] && data.stageAge[opportunity.id].days > data.stageAge[opportunity.id].limit) attention.push("stalled");
    return { lead, opportunity, projects: linked, instalments, fate, attention };
  });
}
const unique = <T extends { id: string }>(rows: readonly T[]) => [...new Map(rows.map(r => [r.id, r])).values()];
export function cohortAnalysis(data: FunnelSnapshot, filter: CohortFilter) {
  const paths = demandPaths(data, cohortLeads(data, filter));
  const opportunities = unique(paths.flatMap(p => p.opportunity ? [p.opportunity] : []));
  const projects = unique(paths.flatMap(p => p.projects));
  const instalments = unique(paths.flatMap(p => p.instalments));
  const ended = new Map<FunnelStage, ReadonlySet<string>>([
    ["lead", new Set(paths.filter(p => p.lead.status === "disqualified").map(p => p.lead.id))],
    ["opportunity", new Set(opportunities.filter(o => ["lost", "abandoned"].includes(o.status)).map(o => o.id))],
    ["project", new Set(projects.filter(p => p.status === "cancelled").map(p => p.id))],
    ["revenue", new Set(instalments.filter(i => i.status === "written_off").map(i => i.id))],
  ]);
  const exitRecords = currentExitRecords(data.exits, ended);
  const missingReasons = [...ended].map(([stage, ids]) => ({ stage, count: ids.size - exitRecords.filter(e => e.stage === stage).length })).filter(r => r.count > 0);
  const linked = paths.filter(p => p.opportunity).length;
  return {
    paths, opportunities, projects, instalments,
    converted: paths.filter(p => p.lead.status === "converted").length,
    linked, won: paths.filter(p => p.opportunity?.status === "won").length,
    delivered: paths.filter(p => p.projects.some(r => ["delivered", "closed"].includes(r.status))).length,
    collected: paths.filter(p => p.instalments.some(i => i.status === "settled" && (i.actualAmount?.amount ?? 0) > 0)).length,
    unknownLinks: paths.filter(p => p.lead.status === "converted" && !p.opportunity).length,
    sharedLinks: linked - opportunities.length,
    amounts: {
      open: totalsByCurrency(opportunities.filter(o => o.status === "open").flatMap(o => o.amount ? [o.amount] : [])),
      won: totalsByCurrency(opportunities.filter(o => o.status === "won").flatMap(o => o.amount ? [o.amount] : [])),
      received: totalsByCurrency(instalments.filter(i => i.status === "settled").flatMap(i => i.actualAmount ? [i.actualAmount] : [])),
    },
    missingAmounts: opportunities.filter(o => ["won", "open"].includes(o.status) && !o.amount).length,
    ended, reasons: exitRecords.map(e => ({ stage: e.stage, reasonCode: e.reasonCode })), exitRecords, missingReasons,
    hasEnded: [...ended.values()].some(ids => ids.size > 0),
  };
}
export function inventoryAnalysis(data: FunnelSnapshot) {
  const byStage = Object.fromEntries(FUNNEL_STAGES.map(s => [s, { open: 0, advanced: 0, exited: 0 }])) as Record<FunnelStage, StageInput>;
  const ended = new Map<FunnelStage, Set<string>>(FUNNEL_STAGES.map(s => [s, new Set()]));
  const put = (stage: FunnelStage, id: string, part: keyof StageInput) => { byStage[stage] = { ...byStage[stage], [part]: byStage[stage][part] + 1 }; if (part === "exited") ended.get(stage)!.add(id); };
  data.signals.forEach(s => put("signal", s.id, s.status === "promoted" ? "advanced" : ["dismissed", "duplicate"].includes(s.status) ? "exited" : "open"));
  data.leads.forEach(l => put("lead", l.id, l.status === "converted" ? "advanced" : l.status === "disqualified" ? "exited" : "open"));
  data.opportunities.forEach(o => put("opportunity", o.id, o.status === "won" ? "advanced" : o.status === "open" ? "open" : "exited"));
  data.projects.forEach(p => put("project", p.id, ["delivered", "closed"].includes(p.status) ? "advanced" : p.status === "cancelled" ? "exited" : "open"));
  data.instalments.forEach(i => put("revenue", i.id, i.status === "settled" ? "advanced" : i.status === "written_off" ? "exited" : "open"));
  return readFunnel(byStage, currentExitReasons(data.exits, ended));
}
