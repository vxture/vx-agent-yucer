import type { AppSession } from "../../(app)/lib/session";
import { can } from "../../authz/decide";
import { canReadReportingScope } from "../../authz/forecast-scope";
import { getCatalogStore, getPlanningStore, getSalesPlanStore, getStrategyStore } from "../shared/registry";
import { createTarget, updateTarget, removeTarget, listTerritories } from "../planning/service";
import { changeSalesPlan, readSalesPlan } from "../planning/plan-service";
import { emptyContent, newKey, planVersions } from "../planning/plan-model";
import { TARGET_METRICS, type TargetMetric } from "../planning/lib/target";
import { resolveForecastTargetBasis } from "../planning/effective-targets";
import { designateAccount, getAccountDetail, listMarketDivisions } from "../account/service";
import { salesRegionTerritories } from "../../(app)/lib/sales-regions";
import { attainmentHref } from "../../(app)/lib/attainment-workspace";
import { forecastScopeKey } from "../../(app)/lib/forecast-scope";
import { forecastNewLogos } from "../pipeline/cooperation-read";
import { forecastHistory, getOpportunityDetail, listWinLossReasons, recordWinLossReview, submitForecast } from "../pipeline/service";
import { planSnapshot, type ForecastScope, type ForecastTotals } from "../pipeline/lib/forecast";
import { readOperationLookup } from "./operation-lookup";
import { creationReady, type CreationResult, type DirectCreation } from "./lib/direct-creation";
import { PLANNING_OPERATIONS } from "./lib/planning-operation";
import type { BusinessOperationKey } from "./lib/business-operation";

const base = (s: AppSession) => ({ workspaceId: s.workspaceId, sub: s.user.sub, holder: s.authz, entitlement: s.entitlement });
const numeric = (value: string | undefined) => value !== undefined && /^\d+(?:\.\d+)?$/.test(value) && Number.isFinite(Number(value)) && Number(value) <= Number.MAX_SAFE_INTEGER ? Number(value) : null;
const issue = (code: string, field?: string) => ({ issue: code, field });
type Reply = { result: CreationResult } | { issue: string; field?: string };
const isYear = (value: string) => /^(?:20\d{2}|21\d{2}|2200)$/.test(value);
export const isPlanningOperation = (key: string) => Object.hasOwn(PLANNING_OPERATIONS, key);
const specOf = (key: BusinessOperationKey) => PLANNING_OPERATIONS[key as keyof typeof PLANNING_OPERATIONS];
const planContext = (s: AppSession) => ({ ...base(s), store: getSalesPlanStore(), strategy: getStrategyStore(), scope: s.scope });

export async function resolvePlanningOperation(session: AppSession, state: DirectCreation): Promise<DirectCreation> {
  const op = state.businessOperation!, spec = specOf(op.key), fields = { ...state.fields };
  const aliases: Record<string, string> = { "\u6536\u5165": "revenue", "\u65b0\u5ba2": "new_logo", "\u5546\u673a": "pipeline", "\u6bdb\u5229": "margin", "\u516c\u53f8": "workspace", "\u5168\u516c\u53f8": "workspace", "\u6211\u7684": "owner", "\u533a\u57df": "territory", "\u8349\u7a3f": "draft", "\u627f\u8bfa": "committed", "\u5173\u95ed": "closed", "\u6218\u7565": "strategic", "\u5173\u952e": "key", "\u666e\u901a": "standard" };
  for (const key of ["metric", "scopeType", "status", "tier"]) if (fields[key] && aliases[fields[key]!]) fields[key] = aliases[fields[key]!]!;
  if (op.key.startsWith("forecast.") && !fields.currency) fields.currency = (await getCatalogStore().getPricingPolicy(session.workspaceId)).defaultCurrency;
  let next = creationReady({ ...state, fields });
  if (!spec.target) return next;
  const term = fields.targetRef ?? op.originalTarget;
  if (op.key.startsWith("sales_plan.")) {
    if (!isYear(term)) return { ...next, status: "needs_input", missing: ["targetId"], error: "period_invalid" };
    const plan = await readSalesPlan(planContext(session), Number(term)), draft = plan && planVersions(plan, new Date().toISOString()).draft;
    if (op.key === "sales_plan.target" && plan && !draft) {
      fields.targetId = plan.id; fields.targetHref = `/planning?year=${term}`;
      return creationReady({ ...next, fields });
    }
    if (!plan || !draft || fields.targetId && fields.targetId !== draft.id) return { ...next, status: "needs_input", missing: ["targetId"], error: "saved_draft_required" };
    fields.targetId = draft.id; fields.targetHref = `/planning?year=${term}&revision=${draft.id}`;
    return creationReady({ ...next, fields });
  }
  const kind = op.key.startsWith("target.") ? "sales_target" : op.key === "account.designate" ? "account" : "opportunity";
  const read = await readOperationLookup(session, { kind, term, ...(fields.targetId ? { id: fields.targetId } : {}) });
  if (!read.ok) throw Error(read.error === "denied" ? "creation_denied" : "creation_result_unavailable");
  const result = read.result;
  if (result.state === "found") {
    fields.targetId = result.record.id; fields.targetHref = result.record.href;
    if (op.key === "account.designate" && fields.period) {
      const previous = await session.stores.account().getAccountPlanForPeriod(session.workspaceId, result.record.id, fields.period);
      if (previous) {
        fields.contactCadenceDays ??= String(previous.contactCadenceDays); fields.execCadenceDays ??= String(previous.execCadenceDays);
        if (previous.targetAmount !== null) fields.targetAmount ??= String(previous.targetAmount);
      }
    }
    return creationReady({ ...next, fields });
  }
  const candidates = result.state === "choose" ? result.candidates : [];
  delete fields.targetId;
  next = { ...next, fields, status: "needs_input", missing: ["targetId"], error: candidates.length ? "operation_choose_target" : "operation_target_missing", choices: { targetId: candidates.map(row => ({ value: row.id, label: `${row.name} \u00b7 ${row.number}${row.target ? ` / ${row.target.metric} / ${row.target.scopeType} / ${row.target.scopeName ?? ""} / ${row.target.amount}` : ""}` })) } };
  return next;
}

export async function writePlanningOperation(session: AppSession, state: DirectCreation): Promise<Reply> {
  const key = state.businessOperation!.key;
  if (key.startsWith("sales_plan.")) return writePlan(session, state);
  if (key.startsWith("target.")) return writeTarget(session, state);
  if (key.startsWith("forecast.")) return writeForecast(session, state);
  if (key === "account.designate") return writeDesignation(session, state);
  return writeWinLoss(session, state);
}

async function writePlan(session: AppSession, state: DirectCreation): Promise<Reply> {
  const fields = state.fields, op = state.businessOperation!, year = fields.year ?? fields.targetRef ?? op.originalTarget;
  if (!isYear(year)) return issue("period_invalid", op.key === "sales_plan.draft" ? "year" : "targetId");
  const ctx = planContext(session), plan = await readSalesPlan(ctx, Number(year)), versions = plan ? planVersions(plan, new Date().toISOString()) : null, draft = versions?.draft;
  if (op.key !== "sales_plan.draft" && state.fields.targetId !== draft?.id && !(op.key === "sales_plan.target" && plan?.id === state.fields.targetId && !draft)) return issue("plan_conflict", "targetId");
  const content = structuredClone(draft?.content ?? versions?.current?.content ?? emptyContent(Number(year), [], (await getCatalogStore().getPricingPolicy(session.workspaceId)).defaultCurrency));
  let command: Parameters<typeof changeSalesPlan>[1]["command"];
  if (op.key === "sales_plan.publish") {
    if (!draft) return issue("saved_draft_required", "targetId");
    const effectiveAt = fields.effectiveAt ? new Date(fields.effectiveAt) : null;
    if (effectiveAt && (!Number.isFinite(effectiveAt.getTime()) || !/^\d{4}-\d{2}-\d{2}$/.test(fields.effectiveAt!) || effectiveAt.toISOString().slice(0, 10) !== fields.effectiveAt)) return issue("date_invalid", "effectiveAt");
    command = { kind: "release", revisionId: draft.id, editToken: draft.editToken, reason: fields.reason!, ...((fields.allocationNote !== undefined || fields.capacityNote !== undefined) ? { completionNotes: { ...(fields.allocationNote !== undefined ? { allocationNote: fields.allocationNote } : {}), ...(fields.capacityNote !== undefined ? { capacityNote: fields.capacityNote } : {}) } } : {}), ...(effectiveAt ? { effectiveAt: effectiveAt.toISOString() } : {}) };
  } else {
    if (op.key === "sales_plan.target") {
      if (numeric(fields.value) === null || !(TARGET_METRICS as readonly string[]).includes(fields.metric!)) return issue("definition_invalid", "value");
      const period = /^\d{4}$/.test(fields.period!) ? `Y${fields.period}` : fields.period!;
      const candidates = content.targets.filter(row => row.scope === "workspace" && row.period === period && row.metric === fields.metric);
      if (candidates.length > 1 || !content.periods.some(row => row.key === period)) return issue("definition_invalid", "period");
      if (candidates[0]) candidates[0].target = fields.value!;
      else content.targets.push({ key: newKey(), scope: "workspace", period, metric: fields.metric as TargetMetric, currency: fields.metric === "new_logo" ? null : content.targets.find(row => row.currency)?.currency ?? (await getCatalogStore().getPricingPolicy(session.workspaceId)).defaultCurrency, floor: null, target: fields.value!, stretch: null, note: "" });
    } else if (op.key === "sales_plan.edit") {
      if (!op.field || !["assumptions", "allocationNote", "capacityNote"].includes(op.field)) return issue("definition_invalid");
      content[op.field as "assumptions" | "allocationNote" | "capacityNote"] = fields[op.field]!;
    } else if (fields.assumptions !== undefined) content.assumptions = fields.assumptions;
    command = draft ? { kind: "save", revisionId: draft.id, editToken: draft.editToken, content } : { kind: "draft", content };
  }
  const saved = await changeSalesPlan(ctx, { year: Number(year), expectedEventNo: plan?.events.at(-1)?.no ?? 0, requestKey: state.requestId, command });
  const selected = planVersions(saved, new Date().toISOString());
  const row = op.key === "sales_plan.publish" ? saved.revisions.find(row => row.id === draft?.id) : selected.draft;
  return row ? { result: { kind: "sales_plan", id: row.id, name: year, number: year, href: `/planning?year=${year}&revision=${row.id}`, details: [{ key: "status", value: row.state }, { key: "version", value: row.version ?? "draft" }] } } : issue("creation_result_unavailable");
}

async function writeTarget(session: AppSession, state: DirectCreation): Promise<Reply> {
  const op = state.businessOperation!, f = state.fields, ctx = { ...base(session), store: getPlanningStore(), catalog: getCatalogStore() };
  if (op.key === "target.create") {
    if (numeric(f.value) === null || !(TARGET_METRICS as readonly string[]).includes(f.metric!) || !["workspace", "owner", "territory"].includes(f.scopeType!)) return issue("definition_invalid", "value");
    let territoryId: string | null = null;
    if (f.scopeType === "territory") { territoryId = await territory(session, f.territoryName); if (!territoryId) return issue("region_unknown", "territoryName"); }
    const saved = await createTarget(ctx, { scope: { period: f.period!, metric: f.metric as TargetMetric, scopeType: f.scopeType as "workspace" | "owner" | "territory", territoryId, ownerSub: f.scopeType === "owner" ? session.user.sub : null }, amount: numeric(f.value)!, ...(f.currency ? { currency: f.currency } : {}) });
    return saved.ok ? { result: { kind: "sales_target", id: saved.value.id, name: saved.value.period, number: saved.value.period, href: `/planning?target=${saved.value.id}`, details: [{ key: "value", value: saved.value.targetValue.amount, currency: saved.value.targetValue.unit === "money" ? saved.value.targetValue.currency : undefined }] } } : issue(saved.violations[0]!.code, saved.violations[0]!.field);
  }
  const id = f.targetId!, read = await readOperationLookup(session, { kind: "sales_target", term: f.targetRef!, id });
  if (!read.ok || read.result.state !== "found") return issue("operation_target_missing", "targetId");
  const identity: CreationResult = { kind: "sales_target", id, name: read.result.record.name, number: f.targetRef!, href: `/planning?target=${id}` };
  if (op.key === "target.delete") { const saved = await removeTarget(ctx, id); return saved.ok ? { result: { ...identity, removed: true, href: "/planning" } } : issue(saved.violations[0]!.code); }
  if (op.field === "value" && numeric(f.value) === null || op.field === "status" && !["draft", "committed", "closed"].includes(f.status!)) return issue("definition_invalid", op.field);
  const saved = await updateTarget(ctx, id, op.field === "status" ? { status: f.status as "draft" | "committed" | "closed" } : { amount: numeric(f.value)! });
  return saved.ok ? { result: identity } : issue(saved.violations[0]!.code, saved.violations[0]!.field);
}

async function territory(session: AppSession, reference?: string): Promise<string | null> {
  if (!reference) return null;
  const ctx = base(session), [territories, divisions] = await Promise.all([listTerritories({ ...ctx, store: getPlanningStore() }), listMarketDivisions({ ...ctx, store: session.stores.account() })]);
  if (!territories.ok || !divisions.ok) throw Error("creation_denied");
  const matches = salesRegionTerritories(divisions.value, territories.value).filter(row => row.id === reference || row.name === reference || row.territoryCode === reference);
  return matches.length === 1 ? matches[0]!.id : null;
}

async function writeForecast(session: AppSession, state: DirectCreation): Promise<Reply> {
  const f = state.fields, op = state.businessOperation!, ctx = { ...base(session), store: session.stores.pipeline(), catalog: getCatalogStore(), accounts: session.stores.account(), completeCooperationRoster: session.scope.kind === "workspace" };
  if (!can(session.authz, session.entitlement, "pipeline.forecast.view", "data").allowed) throw Error("creation_denied");
  if (!["workspace", "owner", "territory"].includes(f.scopeType!)) return issue("definition_invalid", "scopeType");
  const territoryId = f.scopeType === "territory" ? await territory(session, f.territoryName) : null;
  if (f.scopeType === "territory" && !territoryId) return issue("region_unknown", "territoryName");
  const scope: ForecastScope = { scopeType: f.scopeType as ForecastScope["scopeType"], territoryId, ownerSub: f.scopeType === "owner" ? session.user.sub : null };
  if (!canReadReportingScope(session.scope, scope, session.user.sub)) throw Error("creation_denied");
  const currency = (await ctx.catalog.getPricingPolicy(ctx.workspaceId)).defaultCurrency;
  if (f.currency !== currency) return issue("currency_mismatch", "currency");
  const period = /^Y?\d{4}$/i.test(f.period!) ? `Y${f.period!.replace(/^Y/i, "")}` : f.period!.toUpperCase();
  const basis = await resolveForecastTargetBasis(getPlanningStore(), getSalesPlanStore(), ctx.workspaceId, { period, ...scope }, currency);
  const preview = planSnapshot({ period, scope, currency, opportunities: await ctx.store.listOpportunities(ctx.workspaceId, { includeClosed: true }), verifiedNewLogoCount: await forecastNewLogos(ctx, period, scope) });
  if (!preview.ok) return issue(preview.violations[0]!.code, "period");
  let totals: ForecastTotals = preview.value;
  if (op.key === "forecast.submit") {
    if (f.callAmount && numeric(f.callAmount) === null) return issue("definition_invalid", "callAmount");
    const saved = await submitForecast(ctx, { period, scope, currency, snapshotId: state.requestId, targetBasis: basis, confirmedTotals: preview.value, ...(f.callAmount || f.reason ? { call: { amount: f.callAmount ? numeric(f.callAmount) : null, note: f.reason || null } } : {}) });
    if (!saved.ok) return issue(saved.violations[0]!.code);
    totals = saved.value;
  }
  return { result: { kind: "forecast", id: state.requestId, name: period, number: period, href: forecastResultHref(period, scope), reportingScope: scope, details: forecastDetails(totals) } };
}
const forecastResultHref = (period: string, scope: ForecastScope) => attainmentHref({ period, scope: forecastScopeKey(scope), view: "review" });
function forecastDetails(totals: ForecastTotals): NonNullable<CreationResult["details"]> {
  const rows: NonNullable<CreationResult["details"]> = ([
    ["closedAmount", totals.closedAmount], ["commitAmount", totals.commitAmount], ["bestCaseAmount", totals.bestCaseAmount], ["pipelineAmount", totals.pipelineAmount],
  ] as const).map(([key, value]) => ({ key, value: value.amount, currency: value.currency }));
  rows.push({ key: "newLogoCount", value: totals.newLogoCount });
  return rows;
}

async function writeWinLoss(session: AppSession, state: DirectCreation): Promise<Reply> {
  const f = state.fields, ctx = { ...base(session), store: session.stores.pipeline() }, read = await getOpportunityDetail(ctx, f.targetId!);
  if (!read.ok) return issue(read.violations[0]!.code);
  let primaryReasonId: string | null = null;
  if (f.reasonName) { const choices = await listWinLossReasons(ctx); if (!choices.ok) return issue(choices.violations[0]!.code); const matches = choices.value.filter(row => row.name === f.reasonName); if (matches.length !== 1) return issue("reason_not_found", "reasonName"); primaryReasonId = matches[0]!.id; }
  const saved = await recordWinLossReview(ctx, read.value.id, { primaryReasonId, lessons: f.lessons || null, competitor: f.competitor || null });
  return saved.ok ? { result: { kind: "opportunity", id: read.value.id, name: read.value.name, number: read.value.opportunityNo, href: `/pipeline/${read.value.id}` } } : issue(saved.violations[0]!.code, saved.violations[0]!.field);
}

async function writeDesignation(session: AppSession, state: DirectCreation): Promise<Reply> {
  const f = state.fields, ctx = { ...base(session), store: session.stores.account() }, read = await getAccountDetail(ctx, f.targetId!);
  if (!read.ok) return issue(read.violations[0]!.code);
  if (!["standard", "key", "strategic"].includes(f.tier!)) return issue("unknown_tier", "tier");
  const previous = f.period ? await ctx.store.getAccountPlanForPeriod(ctx.workspaceId, read.value.account.id, f.period) : null;
  if (f.tier === "strategic" && (!f.period || numeric(f.targetAmount) === null)) return issue("plan_required", !f.period ? "period" : "targetAmount");
  if (f.period && !previous && (!f.contactCadenceDays || !f.execCadenceDays)) return issue("cadence_positive", "contactCadenceDays");
  const saved = await designateAccount(ctx, { accountId: read.value.account.id, tier: f.tier as "standard" | "key" | "strategic", ...(f.period ? { plan: { period: f.period, targetAmount: f.targetAmount ? numeric(f.targetAmount) : previous?.targetAmount ?? null,
    contactCadenceDays: f.contactCadenceDays ? Number(f.contactCadenceDays) : previous!.contactCadenceDays, execCadenceDays: f.execCadenceDays ? Number(f.execCadenceDays) : previous!.execCadenceDays,
    ...(previous?.revision ? { expectedTarget: { id: previous.id, period: previous.period, revision: previous.revision } } : {}) } } : {}) });
  return saved.ok ? { result: { kind: "account", id: read.value.account.id, name: read.value.account.name, number: read.value.account.accountNo, href: `/account/${read.value.account.id}` } } : issue(saved.violations[0]!.code, saved.violations[0]!.field);
}

export async function readPlanningOperationResult(session: AppSession, receipt: CreationResult): Promise<CreationResult | null> {
  if (receipt.kind === "forecast") {
    const scope = receipt.reportingScope;
    if (!scope || !canReadReportingScope(session.scope, scope, session.user.sub) || !can(session.authz, session.entitlement, "pipeline.forecast.view", "data").allowed) return null;
    const href = forecastResultHref(receipt.number, scope);
    if (receipt.operation === "forecast.prepare") return { ...receipt, href };
    const rows = await forecastHistory({ ...base(session), store: session.stores.pipeline() }, receipt.number, scope);
    const row = rows.ok ? rows.value.find(row => row.id === receipt.id && row.submittedBySub === session.user.sub) : null;
    return row ? { ...receipt, href, details: forecastDetails(row) } : null;
  }
  if (receipt.kind === "sales_target" && receipt.removed) return can(session.authz, session.entitlement, "planning.target.view", "data").allowed ? receipt : null;
  const kind = receipt.kind === "sales_plan" ? "sales_plan" : receipt.kind === "sales_target" ? "sales_target" : receipt.kind === "account" ? "account" : "opportunity";
  const read = await readOperationLookup(session, { kind, term: receipt.number || receipt.name, id: receipt.id });
  return read.ok && read.result.state === "found" ? { ...receipt, name: read.result.record.name } : null;
}
