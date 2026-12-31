import { can } from "../../authz/decide";
import type { DataScope } from "../../authz/scope";
import { readStrategyBasics, type StrategyContext } from "../strategy/service";
import { listTargets, readSalesTarget, listTerritories, type PlanningContext } from "../planning/service";
import { readSalesPlan, type SalesPlanContext } from "../planning/plan-service";
import { PlanError } from "../planning/plan-values";
import { planVersions, activeReleases } from "../planning/plan-state";
import type { SalesPlanStore } from "../planning/plan-store";
import type { TargetRecord } from "../planning/store";
import type { LookupReply } from "./basic-lookup-service";
import type { LookupInput, LookupRecord, LookupResult } from "./lib/basic-lookup";
import { isPlanningLookupKind, PLANNING_LOOKUP_TERM_LIMIT, type PlanningRevisionState } from "./lib/planning-lookup";
import { UUID } from "./lib/task-contract";
import { planningAssumptionFields } from "./planning-assumption-fields";

export type PlanningLookupContext = Omit<PlanningContext, "store"> & {
  scope?: DataScope; planningStore?: () => PlanningContext["store"]; salesPlanStore?: () => SalesPlanStore;
  strategyStore?: () => StrategyContext["store"]; lookupNow?: () => Date;
};
type Fields = Extract<LookupResult, { state: "found" }>["fields"];
const text = (key: Fields[number]["key"], value: string | null): Fields[number] => ({ key, value: value?.slice(0, 1600) || null, ...(value && value.length > 1600 ? { truncated: true } : {}) });

/** Minimal original reads; no member directory, analysis snapshots, achievement,
 * business writes, initializing catalogs or generic model/task/history work. */
export async function readPlanningLookup(ctx: PlanningLookupContext, value: unknown): Promise<LookupReply> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return { ok: false, error: "invalid_input" };
  const input = value as LookupInput;
  if (!isPlanningLookupKind(input.kind) || Object.keys(input).some(k => !["kind", "term", "id"].includes(k)) ||
    typeof input.term !== "string" || !input.term.trim() || input.term.length > PLANNING_LOOKUP_TERM_LIMIT ||
    input.id !== undefined && (typeof input.id !== "string" || !UUID.test(input.id))) return { ok: false, error: "invalid_input" };
  const kind = input.kind, raw = input.term.trim(), id = input.id?.toLowerCase();
  if (kind === "sales_plan" && !/^(?:20\d{2}|21\d{2}|2200)$/.test(raw)) return { ok: false, error: "invalid_input" };
  if (ctx.entitlement.workspace_id !== ctx.workspaceId || !can(ctx.holder, ctx.entitlement, "copilot.ask", "data").allowed ||
    !can(ctx.holder, ctx.entitlement, kind === "strategy" ? "strategy.plan.view" : "planning.target.view", "data").allowed ||
    kind === "sales_plan" && ctx.scope?.kind !== "workspace") return { ok: false, error: "denied" };
  const missing = (): LookupReply => ({ ok: true, result: { state: "missing", kind } });
  const readAt = (ctx.lookupNow?.() ?? new Date()).toISOString();
  try {
    if (kind === "strategy") {
      if (!ctx.strategyStore) return { ok: false, error: "unavailable" };
      const term = /^(?:STR|PLAN)-[A-Z0-9-]+$/i.test(raw) ? raw.toUpperCase() : raw;
      const found = await readStrategyBasics({ ...ctx, store: ctx.strategyStore() }, { term, ...(id ? { id } : {}) });
      if (!found.ok) return { ok: false, error: "denied" };
      const identity = (r: typeof found.value[number]): LookupRecord => ({ id: r.id, name: r.name, number: r.planNo, strategyVersion: r.versionNo ?? null, href: `/strategy/${r.id}` });
      if (!found.value.length) return missing();
      if (found.value.length > 1) return { ok: true, result: { state: "choose", kind, candidates: found.value.slice(0, 20).map(identity), more: found.value.length > 20 } };
      const row = found.value[0]!;
      return { ok: true, result: { state: "found", kind, record: identity(row), readAt, fields: [
        { key: "strategyStatus", value: row.status }, { key: "period", value: row.period }, { key: "versionNo", value: row.versionNo ?? null },
        { key: "publication", value: row.published ? "published" : "draft" }, { key: "strategyTypeName", value: row.strategyTypeName }, text("objective", row.objective),
        { key: "approvedAt", value: row.approvedAt?.toISOString() ?? null }] } };
    }
    if (kind === "sales_plan") {
      if (!ctx.salesPlanStore) return { ok: false, error: "unavailable" };
      const year = Number(raw), plan = await readSalesPlan({ ...ctx, scope: ctx.scope!, now: ctx.lookupNow, store: ctx.salesPlanStore() } satisfies SalesPlanContext, year);
      if (!plan) return missing();
      const state = planVersions(plan, readAt), editable = can(ctx.holder, ctx.entitlement, "planning.target.update", "ui").allowed;
      const visible = plan.revisions.filter(r => r.state === "sealed" || r.state === "draft" && editable);
      const row = id ? visible.find(r => r.id === id) : state.current ?? (editable ? state.draft : null) ?? state.scheduled ?? visible.at(-1);
      if (!row || !visible.some(r => r.id === row.id)) return missing();
      const href = (revision: string) => `/planning?year=${year}&revision=${encodeURIComponent(revision)}`;
      const status = (revision: string): PlanningRevisionState => revision === state.current?.id ? "current" : revision === state.scheduled?.id ? "scheduled" : revision === state.draft?.id ? "draft" : "historical";
      const release = activeReleases(plan, readAt).find(e => e.revisionId === row.id);
      const lines = row.content.targets;
      return { ok: true, result: { state: "found", kind, record: { id: row.id, name: raw, number: "", href: href(row.id) }, readAt,
        fields: [{ key: "period", value: raw }, { key: "versionNo", value: row.version }, { key: "planningState", value: status(row.id) },
          { key: "planningClosed", value: state.closed ? "closed" : "open" }, { key: "effectiveAt", value: release?.effectiveAt ?? null }, ...planningAssumptionFields(row.content.assumptions)],
        planning: { versions: visible.slice(0, 20).map(r => ({ id: r.id, version: r.version, state: status(r.id), href: href(r.id) })), versionTotal: visible.length,
          targets: lines.slice(0, 10).map(line => ({ period: line.period, metric: line.metric, workspaceScope: line.scope === "workspace",
            scopeName: row.content.regions.find(r => `territory:${r.id}` === line.scope)?.name ?? null, target: line.target, currency: line.currency })), targetTotal: lines.length } } };
    }
    return readSalesTargetBasics(ctx, raw, id, readAt);
  } catch (error) {
    return { ok: false, error: error instanceof PlanError && ["plan_denied", "plan_scope_required", "plan_source_permission", "strategy_source_permission"].includes(error.code) ? "denied" : "unavailable" };
  }
}

/** Original target read destination also works without the assistant feature. */
export async function readSalesTargetBasics(ctx: PlanningLookupContext, termInput: string, id?: string, readAt = new Date().toISOString()): Promise<LookupReply> {
  if (typeof termInput !== "string" || id !== undefined && typeof id !== "string") return { ok: false, error: "invalid_input" };
  const kind = "sales_target", raw = termInput.trim();
  id = id?.toLowerCase();
  if (!raw || raw.length > PLANNING_LOOKUP_TERM_LIMIT || id !== undefined && !UUID.test(id)) return { ok: false, error: "invalid_input" };
  if (ctx.entitlement.workspace_id !== ctx.workspaceId || !can(ctx.holder, ctx.entitlement, "planning.target.view", "data").allowed) return { ok: false, error: "denied" };
  const missing = (): LookupReply => ({ ok: true, result: { state: "missing", kind } });
  try {
    if (!ctx.planningStore) return { ok: false, error: "unavailable" };
    const source = { ...ctx, store: ctx.planningStore() }, term = UUID.test(raw) ? raw.toLowerCase() : raw;
    // Use the original effective-target store: a published projection must not
    // fall back to obsolete raw target rows or a draft's planned values.
    const found = UUID.test(term) ? await readSalesTarget(source, term) : await listTargets(source, { period: term });
    if (!found.ok) return { ok: false, error: "denied" };
    const rows = (Array.isArray(found.value) ? found.value : found.value ? [found.value] : []).filter(r => !id || r.id === id);
    if (!rows.length) return missing();
    const territories = rows.some(r => r.scopeType === "territory") ? await listTerritories(source, { includeRetired: true }).catch(() => null) : null;
    const scopeName = (r: TargetRecord) => r.scopeType === "territory" && territories?.ok ? territories.value.find(t => t.id === r.territoryId)?.name ?? null : null;
    const identity = (r: TargetRecord): LookupRecord => ({ id: r.id, name: r.period, number: "", href: `/planning?target=${encodeURIComponent(r.id)}`,
      target: { metric: r.metric, scopeType: r.scopeType, scopeName: scopeName(r), status: r.status, amount: r.targetValue.amount, currency: r.targetValue.unit === "money" ? r.targetValue.currency : null } });
    if (rows.length > 1) return { ok: true, result: { state: "choose", kind, candidates: rows.slice(0, 20).map(identity), more: rows.length > 20 } };
    const row = rows[0]!;
    return { ok: true, result: { state: "found", kind, record: identity(row), readAt, fields: [
      { key: "period", value: row.period }, { key: "targetStatus", value: row.status }, { key: "targetMetric", value: row.metric }, { key: "targetScope", value: row.scopeType },
      ...(row.scopeType !== "workspace" ? [{ key: "targetScopeName" as const, value: scopeName(row), unavailable: !scopeName(row) }] : []),
      row.targetValue.unit === "money" ? { key: "targetMoney", value: row.targetValue.amount, currency: row.targetValue.currency } : { key: "targetCount", value: row.targetValue.amount },
      { key: "targetSource", value: row.managedBySalesPlan ? "published" : "registered" }] } };
  } catch { return { ok: false, error: "unavailable" }; }
}
