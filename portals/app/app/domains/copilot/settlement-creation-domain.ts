import type { AppSession } from "../../(app)/lib/session";
import { can } from "../../authz/decide";
import { getAuthzStore } from "../../authz/store";
import { listAccounts } from "../account/service";
import { pricingPolicy } from "../catalog/service";
import { getCatalogStore, getDeliveryStore } from "../shared/registry";
import { createNativeContract } from "../delivery/native-contract-service";
import { createNativeProject } from "../delivery/native-project-service";
import { createNativeMilestone } from "../delivery/native-milestone-service";
import { createNativeInstalment } from "../delivery/native-instalment-service";
import { nextSequence } from "../delivery/lib/suggest";
import { validCloseDate } from "../pipeline/lib/opportunity-draft";
import type { ProjectRecord } from "../delivery/store";
import type { RuleResult } from "../shared/result";
import { creationReady, type CreationChoice, type CreationResult, type DirectCreation } from "./lib/direct-creation";
import { businessPageHref } from "./lib/business-route";

const base = (s: AppSession) => ({ workspaceId: s.workspaceId, sub: s.user.sub, holder: s.authz, entitlement: s.entitlement });
const context = (s: AppSession) => ({ ...base(s), store: getDeliveryStore() });
const allowed = (s: AppSession, permission: Parameters<typeof can>[2]) => s.workspaceId === s.entitlement.workspace_id && can(s.authz, s.entitlement, permission, "data").allowed;
const same = (a: string, b: string) => a.normalize("NFKC").trim().toLowerCase() === b.normalize("NFKC").trim().toLowerCase();
function rowsOf<T>(result: RuleResult<T>): T { if (!result.ok) throw Error("creation_denied"); return result.value; }
function select(fields: Record<string, string>, id: string, alias: string, rows: readonly { id: string; name: string; number?: string }[]) {
  const ref = fields[alias] || fields[id];
  const matches = rows.filter(row => fields[id] === row.id && (!fields[alias] || [row.name, row.number ?? ""].some(v => same(v, fields[alias]!))));
  const found = matches.length === 1 ? matches : rows.filter(row => !!ref && [row.id, row.name, row.number ?? ""].some(v => same(v, ref)));
  fields[id] = found.length === 1 ? found[0]!.id : "";
  if (fields[id]) fields[alias] = found[0]!.name;
  else if (ref) fields[alias] = ref;
  return !!ref && !fields[id];
}
const choicesOf = (rows: readonly { id: string; name: string; number?: string }[]): CreationChoice[] => rows.map(r => ({ value: r.id, label: `${r.name}${r.number ? ` \u00b7 ${r.number}` : ""}` }));
function finish(state: DirectCreation, fields: Record<string, string>, choices: Record<string, CreationChoice[]>, extra: string[] = []) {
  const next = creationReady({ ...state, fields, choices }), missing = [...new Set([...next.missing, ...extra])];
  return { ...next, missing, status: missing.length ? "needs_input" as const : next.status };
}
async function accounts(s: AppSession) { return rowsOf(await listAccounts({ ...base(s), store: s.stores.account() })); }
async function deals(s: AppSession, accountId?: string) { return allowed(s, "pipeline.view") ? s.stores.pipeline().listOpportunities(s.workspaceId, { includeClosed: true, ...(accountId ? { accountId } : {}) }) : []; }
/** Delivery persistence is workspace scoped. Always filter through BOTH original
 * member-scoped parents before exposing a project or any of its children. */
async function visibleProjects(s: AppSession, accountId?: string) {
  if (!allowed(s, "delivery.project.view")) throw Error("creation_denied");
  const [customers, projects] = await Promise.all([accounts(s), getDeliveryStore().listProjects(s.workspaceId, accountId ? { accountId } : {})]);
  const ids = new Set(customers.map(a => a.id));
  const scoped = projects.filter(p => p.workspaceId === s.workspaceId && ids.has(p.accountId) && (!accountId || p.accountId === accountId));
  const opportunities = scoped.some(p => p.opportunityId) ? await deals(s) : [];
  return scoped.filter(p => !p.opportunityId || opportunities.some(o => o.id === p.opportunityId && o.accountId === p.accountId));
}
async function parentAvailable(s: AppSession, row: { accountId: string; opportunityId: string | null }) {
  if (!allowed(s, "account.view") || !await s.stores.account().getAccount(s.workspaceId, row.accountId)) return false;
  if (!row.opportunityId) return true;
  const deal = allowed(s, "pipeline.view") ? await s.stores.pipeline().getOpportunity(s.workspaceId, row.opportunityId) : null;
  return deal?.workspaceId === s.workspaceId && deal.accountId === row.accountId;
}
async function resolveHead(s: AppSession, state: DirectCreation) {
  const fields = { ...state.fields }, choices: Record<string, CreationChoice[]> = {}, missing: string[] = [];
  const customers = await accounts(s);
  if (!fields.accountId && !fields.companyName && fields.opportunityId && allowed(s, "pipeline.view")) {
    const deal = await s.stores.pipeline().getOpportunity(s.workspaceId, fields.opportunityId);
    if (deal && customers.some(a => a.id === deal.accountId)) fields.accountId = deal.accountId;
  }
  const rows = customers.map(a => ({ id: a.id, name: a.name, number: a.accountNo }));
  select(fields, "accountId", "companyName", rows); choices.accountId = choicesOf(rows);
  if (fields.opportunityId || fields.opportunityName) {
    const opportunities = fields.accountId ? await deals(s, fields.accountId) : [];
    const dealRows = opportunities.filter(o => o.accountId === fields.accountId).map(o => ({ id: o.id, name: o.name, number: o.opportunityNo }));
    choices.opportunityId = choicesOf(dealRows);
    if (select(fields, "opportunityId", "opportunityName", dealRows)) missing.push("opportunityId");
  }
  if (!Object.hasOwn(fields, "currency")) {
    if (state.module === "contract") fields.currency = "CNY";
    else {
      const policy = await pricingPolicy({ ...base(s), store: getCatalogStore() });
      fields.currency = policy.ok ? policy.value.defaultCurrency : "CNY";
    }
  }
  if (state.module === "contract" && !Object.hasOwn(fields, "noticeDays")) fields.noticeDays = "30";
  if (state.module === "project" && (fields.managerSub || fields.managerName)) {
    const members = (await getAuthzStore().listMembers(s.workspaceId)).filter(m => m.status === "active").map(m => ({ id: m.sub, name: m.displayName?.trim() || m.sub }));
    choices.managerSub = choicesOf(members);
    if (select(fields, "managerSub", "managerName", members)) missing.push("managerSub");
  }
  return finish(state, fields, choices, missing);
}
async function resolveChild(s: AppSession, state: DirectCreation) {
  const fields = { ...state.fields }, choices: Record<string, CreationChoice[]> = {};
  const projects = (await visibleProjects(s, fields.accountId)).filter(p => state.module === "milestone" ? ["planning", "active", "on_hold"].includes(p.status) : !["closed", "cancelled"].includes(p.status));
  const projectRows = projects.map(p => ({ id: p.id, name: p.name, number: p.projectNo }));
  select(fields, "projectId", "projectRef", projectRows); choices.projectId = choicesOf(projectRows);
  const project = projects.find(p => p.id === fields.projectId);
  const milestones = project ? await getDeliveryStore().listMilestones(s.workspaceId, project.id) : [];
  if (state.module === "milestone") {
    if (project && !Object.hasOwn(fields, "sequence")) fields.sequence = String(nextSequence(milestones, project.id));
  } else {
    choices.milestoneId = choicesOf(milestones.map(m => ({ id: m.id, name: m.name, number: String(m.sequence) })));
    select(fields, "milestoneId", "milestoneRef", milestones.map(m => ({ id: m.id, name: m.name, number: String(m.sequence) })));
    if (project && !Object.hasOwn(fields, "currency")) fields.currency = project.currency;
  }
  return finish(state, fields, choices, state.module === "milestone" && project && !fields.sequence ? ["sequence"] : []);
}
export async function resolveSettlementCreation(s: AppSession, state: DirectCreation) {
  return state.module === "contract" || state.module === "project" ? resolveHead(s, state) : resolveChild(s, state);
}
function invalidField(state: DirectCreation) {
  const f = state.fields;
  for (const key of ["name", "contractNo", "projectNo"]) if (f[key] && f[key]!.length > (key === "name" ? 255 : 64)) return { issue: "invalid_form_fields", field: key };
  const dateKeys = state.module === "contract" ? ["termStart", "termEnd", "signedAt"] : [state.module === "project" ? "endsAt" : "dueAt"];
  for (const key of dateKeys) if (f[key] && !validCloseDate(f[key]!)) return { issue: "invalid_date", field: key };
  if (f.termStart && f.termEnd && f.termEnd < f.termStart) return { issue: "invalid_date", field: "termEnd" };
  const amountKey = state.module === "contract" ? "totalAmount" : state.module === "project" ? "contractAmount" : "plannedAmount";
  const amount = f[amountKey];
  if (amount && (!/^\d+(?:\.\d{1,2})?$/.test(amount) || Number(amount) >= 1e16 || state.module === "instalment" && Number(amount) <= 0)) return { issue: "invalid_amount", field: amountKey };
  if (f.currency && !/^[A-Z]{3}$/.test(f.currency)) return { issue: "invalid_currency", field: "currency" };
  if (state.module === "contract" && (!/^\d{1,3}$/.test(f.noticeDays ?? "") || Number(f.noticeDays) > 365)) return { issue: "invalid_notice", field: "noticeDays" };
  if (state.module === "milestone" && (!/^\d+$/.test(f.sequence ?? "") || Number(f.sequence) > 2147483647)) return { issue: "invalid_sequence", field: "sequence" };
  return null;
}
function saved<T>(state: DirectCreation, value: RuleResult<T>, receipt: (row: T) => Omit<CreationResult, "kind">) {
  if (value.ok) return { result: { ...receipt(value.value), kind: state.module } satisfies CreationResult };
  const issue = value.violations[0]?.code ?? "creation_refused";
  const fields: Record<string, string> = { account_unavailable: "accountId", account_missing: "accountId", opportunity_unavailable: "opportunityId", opportunity_account_mismatch: "opportunityId", unknown_engagement: "engagementType", manager_unavailable: "managerSub", contract_no_taken: "contractNo", project_no_taken: "projectNo", sequence_taken: "sequence", gate_not_found: "milestoneId", currency_mismatch: "currency", project_settled: "projectId" };
  return { issue, field: value.violations[0]?.field ?? fields[issue] };
}
const projectHref = (id: string) => businessPageHref("project", id)!;
const contractHref = (accountId: string) => `/account/${encodeURIComponent(accountId)}?ledger=contracts#account-business`;
const instalmentHref = (project: ProjectRecord) => `/collection?${new URLSearchParams({ account: project.accountId, project: project.id })}`;
export async function writeSettlementCreation(s: AppSession, state: DirectCreation) {
  const invalid = invalidField(state); if (invalid) return invalid;
  const f = state.fields, ctx = context(s);
  if (state.module === "contract" || state.module === "project") {
    if (!await parentAvailable(s, { accountId: f.accountId!, opportunityId: f.opportunityId || null })) return { issue: "account_unavailable", field: "accountId" };
    const parent = { ...ctx, accounts: s.stores.account(), pipeline: s.stores.pipeline() };
    if (state.module === "contract") return saved(state, await createNativeContract(parent, {
      createId: state.requestId, accountId: f.accountId!, contractNo: f.contractNo!, name: f.name!, opportunityId: f.opportunityId || null,
      totalAmount: f.totalAmount ? Number(f.totalAmount) : null, currency: f.currency!, termStart: f.termStart || null, termEnd: f.termEnd || null, signedAt: f.signedAt || null, noticeDays: Number(f.noticeDays),
    }), row => ({ id: row.id, name: row.name, number: row.contractNo, accountId: row.accountId, href: contractHref(row.accountId) }));
    return saved(state, await createNativeProject({ ...parent, managerAvailable: async sub => (await getAuthzStore().listMembers(s.workspaceId)).some(m => m.sub === sub && m.status === "active") }, {
      createId: state.requestId, accountId: f.accountId!, projectNo: f.projectNo!, name: f.name!, opportunityId: f.opportunityId || null, managerSub: f.managerSub || null,
      contractAmount: f.contractAmount ? Number(f.contractAmount) : null, currency: f.currency!, endsAt: f.endsAt || null, engagementType: f.engagementType!,
    }), row => ({ id: row.id, name: row.name, number: row.projectNo, accountId: row.accountId, href: projectHref(row.id) }));
  }
  const project = await ctx.store.getProject(s.workspaceId, f.projectId!);
  if (!project || f.accountId && project.accountId !== f.accountId || !await parentAvailable(s, project)) return { issue: "project_unavailable", field: "projectId" };
  if (state.module === "milestone") return saved(state, await createNativeMilestone(ctx, {
    createId: state.requestId, projectId: project.id, name: f.name!, sequence: Number(f.sequence), dueAt: f.dueAt || null,
  }), row => ({ id: row.id, name: row.name, number: String(row.sequence), accountId: project.accountId, projectId: project.id, href: projectHref(project.id) }));
  if (f.currency !== project.currency) return { issue: "currency_mismatch", field: "currency" };
  return saved(state, await createNativeInstalment(ctx, {
    createId: state.requestId, projectId: project.id, milestoneId: f.milestoneId!, plannedAmount: Number(f.plannedAmount), currency: f.currency!, dueAt: f.dueAt || null,
  }), row => ({ id: row.id, name: project.name, number: String(row.sequence), accountId: project.accountId, projectId: project.id, href: instalmentHref(project) }));
}
export async function readSettlementCreationResult(s: AppSession, receipt: CreationResult): Promise<CreationResult | null> {
  const ctx = context(s);
  if (receipt.kind === "contract") {
    if (!allowed(s, "delivery.contract.view")) return null;
    const row = await ctx.store.getContract(s.workspaceId, receipt.id);
    return row && await parentAvailable(s, row) ? { ...receipt, name: row.name, number: row.contractNo, accountId: row.accountId, href: contractHref(row.accountId) } : null;
  }
  if (!allowed(s, "delivery.project.view")) return null;
  const project = await ctx.store.getProject(s.workspaceId, receipt.kind === "project" ? receipt.id : receipt.projectId ?? "");
  if (!project || !await parentAvailable(s, project)) return null;
  if (receipt.kind === "project") return { ...receipt, name: project.name, number: project.projectNo, href: projectHref(project.id) };
  if (receipt.kind === "milestone") {
    const row = (await ctx.store.listMilestones(s.workspaceId, project.id)).find(m => m.id === receipt.id);
    return row ? { ...receipt, name: row.name, number: String(row.sequence), href: projectHref(project.id) } : null;
  }
  if (!allowed(s, "delivery.revenue.view")) return null;
  const row = (await ctx.store.listInstalments(s.workspaceId, project.id)).find(i => i.id === receipt.id);
  return row ? { ...receipt, name: project.name, number: String(row.sequence), href: instalmentHref(project) } : null;
}
