import { randomUUID } from "node:crypto";
import type { AppSession } from "../../(app)/lib/session";
import { can } from "../../authz/decide";
import { getAuthzStore } from "../../authz/store";
import { listAccounts } from "../account/service";
import { createVisit, readVisit, type VisitContext } from "../account/visit-service";
import { emptyVisitCreation, visitCreationPlan, visitDraftFromInput, validVisitLocal } from "../account/lib/visit-draft";
import { createNativeOpportunity } from "../pipeline/native-creation-service";
import { getOpportunityDetail } from "../pipeline/service";
import { opportunityDraftFromInput } from "../pipeline/lib/opportunity-draft";
import { listTerritories } from "../planning/service";
import { pricingPolicy } from "../catalog/service";
import { createNativeCampaign } from "../campaign/native-creation-service";
import { createNativeExecution } from "../campaign/native-execution-service";
import { validCampaignDay } from "../campaign/lib/creation";
import { listCampaigns, listPlans, listSegments } from "../strategy/service";
import { planAcceptsNewWork } from "../strategy/lib/lifecycle";
import { getCatalogStore, getPlanningStore, getStrategyStore, getVisitStore } from "../shared/registry";
import type { RuleResult } from "../shared/result";
import { creationReady, type CreationChoice, type CreationResult, type DirectCreation } from "./lib/direct-creation";
import { businessPageHref } from "./lib/business-route";

const base = (s: AppSession) => ({ workspaceId: s.workspaceId, sub: s.user.sub, holder: s.authz, entitlement: s.entitlement });
const strategy = (s: AppSession) => ({ ...base(s), store: getStrategyStore(), memberDirectory: getAuthzStore() });
const visit = (s: AppSession): VisitContext => ({ ...base(s), store: getVisitStore(), accountStore: s.stores.account(), pipelineStore: s.stores.pipeline() });
const normalize = (v: string) => v.normalize("NFKC").trim().toLowerCase();
const same = (a: string, b: string) => normalize(a) === normalize(b);
const rowsOf = <T>(r: RuleResult<T>): T => { if (!r.ok) throw Error("creation_denied"); return r.value; };
const choice = (r: { id: string; name: string }): CreationChoice => ({ value: r.id, label: r.name });
function selected(fields: Record<string, string>, id: string, name: string, choices: readonly CreationChoice[]) {
  const ref = fields[name] || fields[id];
  const current = choices.find(row => row.value === fields[id] && (!fields[name] || same(row.label, fields[name]!)));
  const matches = current ? [current] : choices.filter(row => !!ref && (row.value === ref || same(row.label, ref)));
  fields[id] = matches.length === 1 ? matches[0]!.value : "";
  if (fields[id]) fields[name] = matches[0]!.label;
  return !fields[id] && !!ref;
}
function resolved(state: DirectCreation, fields: Record<string, string>, choices: Record<string, CreationChoice[]>, extra: string[] = []) {
  const next = creationReady({ ...state, fields, choices }), missing = [...new Set([...next.missing, ...extra])];
  return { ...next, missing, status: missing.length ? "needs_input" as const : next.status };
}
async function resolveCustomer(session: AppSession, state: DirectCreation) {
  const accounts = rowsOf(await listAccounts({ ...base(session), store: session.stores.account() }));
  const fields = { ...state.fields }, choices: Record<string, CreationChoice[]> = {}, missing: string[] = [];
  if (!state.answers.length && !fields.accountId && !fields.companyName) {
    const literal = state.module === "visit" ? visitDraftFromInput(state.command, accounts) : opportunityDraftFromInput(state.command, { accounts, territories: [] });
    if (literal.patch.companyName) fields.companyName = literal.patch.companyName;
  }
  if (state.module === "visit" && fields.opportunityId && !fields.accountId && !fields.companyName) {
    const deal = await getOpportunityDetail({ ...base(session), store: session.stores.pipeline() }, fields.opportunityId);
    if (deal.ok && accounts.some(a => a.id === deal.value.accountId)) fields.accountId = deal.value.accountId;
  }
  // Explicit customer text beats a page default; native IDs remain scope checked.
  const byId = accounts.find(a => a.id === fields.accountId), ref = fields.companyName || fields.accountId;
  const matches = byId && (!fields.companyName || same(byId.name, fields.companyName)) ? [byId]
    : accounts.filter(a => !!ref && (same(a.name, ref) || same(a.accountNo, ref)));
  fields.accountId = matches.length === 1 ? matches[0]!.id : "";
  if (fields.accountId) fields.companyName = matches[0]!.name;
  choices.accountId = accounts.map(a => ({ value: a.id, label: `${a.name} \u00b7 ${a.accountNo}` }));
  if (state.module === "opportunity" && (fields.territoryId || fields.territoryName)) {
    choices.territoryId = rowsOf(await listTerritories({ ...base(session), store: getPlanningStore() })).filter(t => t.status === "active").map(choice);
    if (selected(fields, "territoryId", "territoryName", choices.territoryId)) missing.push("territoryId");
  }
  if (state.module === "visit" && (fields.opportunityId || fields.opportunityName)) {
    if (!can(session.authz, session.entitlement, "pipeline.view", "data").allowed) throw Error("creation_denied");
    const opportunities = await session.stores.pipeline().listOpportunities(session.workspaceId);
    choices.opportunityId = opportunities.filter(o => o.accountId === fields.accountId).map(o => ({ value: o.id, label: `${o.name} \u00b7 ${o.opportunityNo}` }));
    const ref = fields.opportunityName || fields.opportunityId;
    const byId = opportunities.find(o => o.accountId === fields.accountId && o.id === fields.opportunityId && (!fields.opportunityName || [o.name, o.opportunityNo].some(v => same(v, fields.opportunityName!))));
    const matches = byId ? [byId] : opportunities.filter(o => o.accountId === fields.accountId && !!ref && [o.name, o.opportunityNo].some(v => same(v, ref)));
    fields.opportunityId = matches.length === 1 ? matches[0]!.id : "";
    if (fields.opportunityId) fields.opportunityName = matches[0]!.name;
    else missing.push("opportunityId");
  }
  return resolved(state, fields, choices, missing);
}
async function resolveMember(session: AppSession, fields: Record<string, string>, id: string, name: string, choices: Record<string, CreationChoice[]>, missing: string[]) {
  if (!fields[id] && !fields[name]) return;
  choices[id] = (await getAuthzStore().listMembers(session.workspaceId)).filter(m => m.status === "active").map(m => ({ value: m.sub, label: m.displayName?.trim() || m.sub }));
  if (selected(fields, id, name, choices[id])) missing.push(id);
}
async function resolveCampaign(session: AppSession, state: DirectCreation) {
  const fields = { ...state.fields }, choices: Record<string, CreationChoice[]> = {}, missing: string[] = [], ctx = strategy(session);
  fields.campaignNo ||= `CAMP-${state.requestId.replaceAll("-", "").toUpperCase()}`;
  if (!fields.currency) {
    const policy = await pricingPolicy({ ...base(session), store: getCatalogStore() });
    fields.currency = policy.ok ? policy.value.defaultCurrency : "CNY";
  }
  if (fields.planId || fields.planName) {
    const plans = rowsOf(await listPlans(ctx)).filter(p => planAcceptsNewWork(p.status));
    choices.planId = plans.map(choice);
    if (selected(fields, "planId", "planName", choices.planId)) missing.push("planId");
  }
  if (fields.segmentId || fields.segmentName) {
    const plan = fields.planId ? await ctx.store.getPlan(session.workspaceId, fields.planId) : null;
    choices.segmentId = rowsOf(await listSegments(ctx)).filter(s => !plan || plan.targetMarkets?.some(m => m.segmentId === s.id)).map(choice);
    if (selected(fields, "segmentId", "segmentName", choices.segmentId)) missing.push("segmentId");
  }
  await resolveMember(session, fields, "ownerSub", "ownerName", choices, missing);
  return resolved(state, fields, choices, missing);
}
async function resolveExecution(session: AppSession, state: DirectCreation) {
  const fields = { ...state.fields }, choices: Record<string, CreationChoice[]> = {}, missing: string[] = [];
  const campaigns = rowsOf(await listCampaigns(strategy(session))).filter(c => !["completed", "cancelled"].includes(c.status));
  choices.campaignId = campaigns.map(c => ({ value: c.id, label: `${c.name} \u00b7 ${c.campaignNo}` }));
  const ref = fields.campaignName || fields.campaignId;
  const byId = campaigns.find(c => c.id === fields.campaignId && (!fields.campaignName || [c.name, c.campaignNo].some(v => same(v, fields.campaignName!))));
  const matches = byId ? [byId] : campaigns.filter(c => !!ref && [c.name, c.campaignNo].some(v => same(v, ref)));
  fields.campaignId = matches.length === 1 ? matches[0]!.id : "";
  if (fields.campaignId) fields.campaignName = matches[0]!.name;
  await resolveMember(session, fields, "assigneeSub", "assigneeName", choices, missing);
  return resolved(state, fields, choices, missing);
}
export async function resolveSalesCreation(session: AppSession, state: DirectCreation): Promise<DirectCreation> {
  if (state.module === "opportunity" || state.module === "visit") return resolveCustomer(session, state);
  return state.module === "campaign" ? resolveCampaign(session, state) : resolveExecution(session, state);
}
function issueField(kind: CreationResult["kind"], code: string, field: string | undefined, fields: Record<string, string>) {
  const aliases: Record<string, string> = { budgetAmount: "budget", attendees: "attendeeNames", externalName: "attendeeNames", goals: "goal", opportunityIds: "opportunityId" };
  if (field) return aliases[field] ?? field;
  if (code === "invalid_date") return kind === "execution" ? "dueAt" : fields.startsAt && !validCampaignDay(fields.startsAt) ? "startsAt" : "endsAt";
  const names: Record<string, string> = { currency_required: "currency", campaign_no_required: "campaignNo", campaign_no_taken: "campaignNo", budget_negative: "budget", invalid_form_owner: kind === "execution" ? "assigneeSub" : "ownerSub", unknown_action_type: "actionType", title_required: "title" };
  return names[code];
}
function saved<T>(state: DirectCreation, kind: CreationResult["kind"], result: RuleResult<T>, values: (row: T) => { id: string; name: string; number: string; accountId?: string; campaignId?: string }) {
  if (!result.ok) {
    const issue = result.violations[0]?.code ?? "creation_refused";
    return { issue, field: issueField(kind, issue, result.violations[0]?.field, state.fields) };
  }
  const row = values(result.value);
  return { result: { ...row, kind, href: businessPageHref(kind, row.id)! } satisfies CreationResult };
}
export async function writeSalesCreation(session: AppSession, state: DirectCreation) {
  const f = state.fields, ctx = base(session);
  if (state.module === "opportunity") return saved(state, "opportunity", await createNativeOpportunity({ ...ctx, store: session.stores.pipeline(),
    accounts: session.stores.account(), planning: getPlanningStore(), catalog: getCatalogStore() }, {
    name: f.name!, accountId: f.accountId!, requirement: f.requirement!, territoryId: f.territoryId || null,
    amount: f.amount ? Number(f.amount) : null, expectedCloseAt: f.expectedCloseAt || null,
  }), o => ({ id: o.id, name: o.name, number: o.opportunityNo }));
  if (state.module === "visit" && f.plannedAt && !validVisitLocal(f.plannedAt)) return { issue: "invalid_date", field: "plannedAt" };
  if (state.module === "visit" && f.mode && !["solo", "partner"].includes(f.mode)) return { issue: "invalid_visit_input", field: "mode" };
  if (state.module === "visit") return saved(state, "visit", await createVisit(visit(session), {
    requestId: state.requestId, accountId: f.accountId, subject: f.subject,
    plan: visitCreationPlan({ ...emptyVisitCreation, ...f }, randomUUID(), f.opportunityId || undefined),
  }), b => ({ id: b.visit.id, name: b.visit.subject, number: b.visit.visitNo, accountId: b.visit.accountId }));
  if (state.module === "campaign") return saved(state, "campaign", await createNativeCampaign(strategy(session), {
    name: f.name!, campaignNo: f.campaignNo!, currency: f.currency!, channel: f.channel || null, budgetAmount: f.budget ? Number(f.budget) : null,
    planId: f.planId || null, segmentId: f.segmentId || null, ownerSub: f.ownerSub || null, startsAt: f.startsAt || null, endsAt: f.endsAt || null,
  }), c => ({ id: c.id, name: c.name, number: c.campaignNo }));
  return saved(state, "execution", await createNativeExecution(strategy(session), { createId: state.requestId, campaignId: f.campaignId!, title: f.title!,
    actionType: f.actionType || "outreach", assigneeSub: f.assigneeSub || null, dueAt: f.dueAt || null,
  }), e => ({ id: e.id, name: e.title, number: "", campaignId: e.campaignId }));
}
export async function readSalesCreationResult(session: AppSession, result: CreationResult): Promise<CreationResult | null> {
  const ctx = base(session);
  if (result.kind === "opportunity") {
    const row = await getOpportunityDetail({ ...ctx, store: session.stores.pipeline() }, result.id);
    return row.ok ? { ...result, name: row.value.name, number: row.value.opportunityNo, href: businessPageHref("opportunity", result.id)! } : null;
  }
  if (result.kind === "visit") {
    const row = await readVisit(visit(session), result.id);
    return row.ok ? { ...result, name: row.value.visit.subject, number: row.value.visit.visitNo, href: businessPageHref("visit", result.id)! } : null;
  }
  const campaigns = await listCampaigns(strategy(session));
  if (!campaigns.ok) return null;
  if (result.kind === "campaign") {
    const row = campaigns.value.find(c => c.id === result.id);
    return row ? { ...result, name: row.name, number: row.campaignNo, href: businessPageHref("campaign", row.id)! } : null;
  }
  if (!can(session.authz, session.entitlement, "campaign.execution.view", "data").allowed) return null;
  for (const campaign of campaigns.value.filter(c => c.id === result.campaignId)) {
    const row = (await getStrategyStore().listExecutions(session.workspaceId, campaign.id)).find(e => e.id === result.id);
    if (row) return { ...result, name: row.title, href: businessPageHref("execution", row.id)! };
  }
  return null;
}
