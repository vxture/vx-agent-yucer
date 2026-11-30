import type { AppSession } from "./session";
import { listSignals, listLeads, workspaceExits } from "../../domains/signal/service";
import { listPipeline, stageChangeTimestamps, stallRules } from "../../domains/pipeline/service";
import { listProjects, funnelInstalments } from "../../domains/delivery/service";
import { listAccounts } from "../../domains/account/service";
import { listCampaigns } from "../../domains/strategy/service";
import { getDeliveryStore, getStrategyStore } from "../../domains/shared/registry";
import { daysAtStage, enteredStageAt, stallLineFor } from "../../domains/pipeline/lib/forecast-rule";
import { currentExitRecords } from "../../domains/shared/funnel";
import type { FunnelStage } from "../../domains/shared/funnel-exit";
import type { RuleResult } from "../../domains/shared/result";
import type { DataKey, FunnelSnapshot, ReadFailure } from "../../domains/shared/funnel-analysis";

/** Reads only gated business services; each failure leaves other stages usable. */
export async function readFunnelWorkspace(session: AppSession, now = new Date()): Promise<FunnelSnapshot> {
  const base = { workspaceId: session.workspaceId, sub: session.user.sub, holder: session.authz, entitlement: session.entitlement };
  const signal = { ...base, store: session.stores.signal() }, pipeline = { ...base, store: session.stores.pipeline() };
  const delivery = { ...base, store: getDeliveryStore() };
  const errors: FunnelSnapshot["errors"] = {};
  async function read<T>(key: DataKey | null, run: () => Promise<RuleResult<T>>): Promise<T | null> {
    try {
      const result = await run();
      if (result.ok) return result.value;
      const codes = result.violations.map(v => v.code);
      const failure: ReadFailure = codes.includes("permission_denied") ? "denied" : codes.includes("feature_not_in_tier") ? "upgrade" : "unavailable";
      if (key) errors[key] = failure;
    } catch { if (key) errors[key] = "unavailable"; }
    return null;
  }
  const [signals, leads, opportunities, projects, instalments, accounts, campaigns, exits, moved, rules] = await Promise.all([
    read("signal", () => listSignals(signal)), read("lead", () => listLeads(signal)),
    read("opportunity", () => listPipeline(pipeline, { includeClosed: true })),
    read("project", () => listProjects(delivery)), read("revenue", () => funnelInstalments(delivery)),
    read("accounts", () => listAccounts({ ...base, store: session.stores.account() })),
    read("campaigns", () => listCampaigns({ ...base, store: getStrategyStore() })),
    read("exits", () => workspaceExits(signal)),
    read(null, () => stageChangeTimestamps(pipeline)), read(null, () => stallRules(pipeline)),
  ]);
  const stageAge: NonNullable<FunnelSnapshot["stageAge"]> = {};
  if (moved && rules && opportunities) for (const o of opportunities) {
    const days = daysAtStage({ lastStageChangeAt: enteredStageAt(moved.get(o.id), o.createdAt) }, now);
    if (days !== null && Number.isFinite(days)) stageAge[o.id] = { days: Math.max(days, 0), limit: stallLineFor({ stallDaysOverride: rules.overrideFor(o.businessFormId) }, rules.thresholds) };
  }
  const ended = new Map<FunnelStage, ReadonlySet<string>>([
    ["signal", new Set((signals ?? []).filter(s => ["dismissed", "duplicate"].includes(s.status)).map(s => s.id))],
    ["lead", new Set((leads ?? []).filter(l => l.status === "disqualified").map(l => l.id))],
    ["opportunity", new Set((opportunities ?? []).filter(o => ["lost", "abandoned"].includes(o.status)).map(o => o.id))],
    ["project", new Set((projects ?? []).filter(p => p.status === "cancelled").map(p => p.id))],
    ["revenue", new Set((instalments ?? []).filter(i => i.status === "written_off").map(i => i.id))],
  ]);
  return {
    signals: (signals ?? []).map(s => ({ id: s.id, subject: s.subject, status: s.status, detectedAt: s.detectedAt })),
    leads: leads ?? [], opportunities: opportunities ?? [], projects: projects ?? [], instalments: instalments ?? [],
    accounts: (accounts ?? []).map(a => ({ id: a.id, name: a.name, region: a.region })),
    campaigns: (campaigns ?? []).map(c => ({ id: c.id, name: c.name, status: c.status })),
    exits: currentExitRecords(exits ?? [], ended).map(e => ({ stage: e.stage, subjectId: e.subjectId, reasonCode: e.reasonCode, decidedAt: e.decidedAt })),
    errors, stageAge: moved && rules && opportunities ? stageAge : null,
    asOf: now.toISOString(), today: new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit" }).format(now),
  };
}
