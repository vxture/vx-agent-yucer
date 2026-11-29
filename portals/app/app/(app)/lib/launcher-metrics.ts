import { fail, violation, type RuleResult } from "../../domains/shared/result";
import type { DataScope } from "../../authz/scope";
import type { OpportunityRecord } from "../../domains/pipeline/store";
import { analysisRow, serializeAnalysisDeal } from "../../domains/pipeline/lib/attainment-analysis";
import type { TargetRecord } from "../../domains/planning/store";

export type LauncherMetricTone = "info" | "warn" | "bad" | "good";
/** A slash denotes a subset, never two unrelated quantities. Zero is measured. */
export function launcherCount(value: number, label: string, options: { total?: number; kind?: "total" | "active" | "pending"; overdue?: boolean } = {}) {
  let tone: LauncherMetricTone = "info";
  if (options.kind === "pending") tone = value > 0 ? "warn" : "good";
  if (options.overdue) tone = "bad";
  return { value: String(value), label, tone, ...(options.total === undefined ? {} : { total: options.total }) };
}

/** A rejected source is unknown, never an empty successful result. */
export async function readBoardSource<T>(read: () => Promise<RuleResult<T>>): Promise<RuleResult<T>> {
  try { return await read(); }
  catch { return fail(violation("board_read_failed", "board source unavailable")); }
}
export function boardSourceFailed(result: { ok: boolean; violations?: readonly { code: string }[] }) {
  return !result.ok && !!result.violations?.some(v => v.code === "board_read_failed");
}

/** Pick one period and one hierarchy level, never sum company and regional goals. */
function revenueTargetRows(rows: readonly TargetRecord[], scope: DataScope, now = new Date()) {
  const year = now.getUTCFullYear(), quarterNow = Math.floor(now.getUTCMonth() / 3) + 1;
  const normalized = (period: string) => /^\d{4}$/.test(period) ? `Y${period}` : period;
  const visible = rows.filter(t => t.status === "committed" && t.metric === "revenue" && t.targetValue.unit === "money" && (
    scope.kind === "workspace" ? t.scopeType === "workspace" : scope.kind === "own" ? t.scopeType === "owner" && t.ownerSub === scope.sub :
      t.scopeType === "territory" && scope.territoryIds.includes(t.territoryId ?? "")
  ));
  const rank = (period: string) => {
    const annual = /^(?:Y)?(\d{4})$/.exec(period), quarter = /^(\d{4})Q([1-4])$/.exec(period);
    if (annual) return Number(annual[1]) >= year ? (Number(annual[1]) - year) * 10 : Infinity;
    if (quarter) {
      const distance = (Number(quarter[1]) - year) * 4 + Number(quarter[2]) - quarterNow;
      return distance >= 0 ? (Number(quarter[1]) - year) * 10 + Number(quarter[2]) : Infinity;
    }
    return Infinity;
  };
  const period = visible.filter(t => Number.isFinite(rank(t.period))).sort((a,b) => rank(a.period) - rank(b.period))[0]?.period;
  return visible.filter(t => normalized(t.period) === normalized(period ?? "")).map(t => ({ ...t, period: normalized(t.period) }));
}

export function launcherRevenueTargets(rows: readonly TargetRecord[], scope: DataScope, now = new Date()) {
  const selected = revenueTargetRows(rows, scope, now);
  const sums = new Map<string, number>();
  for (const t of selected) if (t.targetValue.unit === "money") {
    sums.set(t.targetValue.currency, (sums.get(t.targetValue.currency) ?? 0) + t.targetValue.amount);
  }
  return [...sums].map(([currency, amount]) => ({ period: selected[0].period, currency, amount }));
}

function targetScopeKey(target: TargetRecord) {
  if (target.scopeType === "workspace") return "workspace";
  if (target.scopeType === "territory") return `territory:${target.territoryId}`;
  return `owner:${target.ownerSub}`;
}

/** Same live won-deal facts, date windows and unknown handling as attainment pages. */
export function launcherAttainment(targetRows: readonly TargetRecord[], deals: readonly OpportunityRecord[], scope: DataScope, now = new Date()) {
  const targets = revenueTargetRows(targetRows, scope, now);
  const groups = launcherRevenueTargets(targets, scope, now);
  const facts = deals.map(serializeAnalysisDeal);
  return groups.flatMap(group => {
    const selected = targets.filter(t => t.targetValue.unit === "money" && t.targetValue.currency === group.currency);
    let achieved = 0;
    for (const target of selected) {
      const scopeKey = targetScopeKey(target);
      const fact = analysisRow({ scope: scopeKey, name: "", period: group.period, currency: group.currency, targets: [], deals: facts, observedAt: now.toISOString() }).closed;
      if (fact.state !== "ready" || fact.value === null) return [];
      achieved += fact.value;
    }
    return group.amount > 0 ? [{ ...group, ratio: achieved / group.amount }] : [];
  });
}

/** Catalog lines have no member scope; intersect them with visible deals. */
export function pendingQuoteOpportunities(
  lines: readonly { opportunityId: string; needsApproval: boolean; approved: boolean }[],
  deals: readonly { id: string }[],
) {
  const visible = new Set(deals.map(d => d.id));
  return [...new Set(lines.filter(l => visible.has(l.opportunityId) && l.needsApproval && !l.approved).map(l => l.opportunityId))];
}
