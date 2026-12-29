import { can } from "../../authz/decide";
import { listProjects, readContractBasics, readProjectInstalments, type DeliveryContext } from "../delivery/service";
import type { ProjectRecord, ContractBasicRecord } from "../delivery/store";
import { readVisitBasics, type VisitContext } from "../account/visit-service";
import type { AccountContext } from "../account/service";
import type { PipelineContext } from "../pipeline/service";
import type { LookupInput, LookupRecord, LookupResult } from "./lib/basic-lookup";
import type { LookupReply } from "./basic-lookup-service";
import { UUID } from "./lib/task-contract";
import { DELIVERY_LOOKUP_TERM_LIMIT, isDeliveryLookupKind, instalmentSequence } from "./lib/delivery-lookup";

export type DeliveryLookupContext = Omit<DeliveryContext, "store"> & {
  accounts: AccountContext["store"]; pipeline: PipelineContext["store"];
  deliveryStore?: () => DeliveryContext["store"]; visitStore?: () => VisitContext["store"];
};
type Fields = Extract<LookupResult, { state: "found" }>["fields"];
const day = (d: Date | null) => d?.toISOString().slice(0, 10) ?? null;
const projectIdentity = (r: ProjectRecord): LookupRecord => ({ id: r.id, name: r.name, number: r.projectNo, delivery: { status: r.status },
  href: `/delivery?read=project&record=${encodeURIComponent(r.id)}` });
const exactTerm = (raw: string) => UUID.test(raw) ? raw.toLowerCase() : /^(?:VIS|PRJ|PROJ|CTR|CON)-[A-Z0-9-]+$/i.test(raw) ? raw.toUpperCase() : raw;

export async function readDeliveryLookup(ctx: DeliveryLookupContext, input: unknown): Promise<LookupReply> {
  if (ctx.entitlement.workspace_id !== ctx.workspaceId || !can(ctx.holder, ctx.entitlement, "copilot.ask", "data").allowed) return { ok: false, error: "denied" };
  return readDeliveryRecord(ctx, input);
}

/** The same original-domain read backs the native source view without requiring
 * the assistant feature. Every business gate and scoped parent still applies. */
export async function readDeliveryRecord(ctx: DeliveryLookupContext, value: unknown): Promise<LookupReply> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return { ok: false, error: "invalid_input" };
  const input = value as LookupInput;
  if (!isDeliveryLookupKind(input.kind) || Object.keys(input).some(k => !["kind", "term", "id", "parentTerm", "parentId"].includes(k)) ||
    typeof input.term !== "string" || !input.term.trim() || input.term.length > DELIVERY_LOOKUP_TERM_LIMIT ||
    input.id !== undefined && (typeof input.id !== "string" || !UUID.test(input.id)) ||
    input.parentTerm !== undefined && (typeof input.parentTerm !== "string" || !input.parentTerm.trim() || input.parentTerm.length > DELIVERY_LOOKUP_TERM_LIMIT) ||
    input.parentId !== undefined && (typeof input.parentId !== "string" || !UUID.test(input.parentId) || !input.parentTerm) ||
    input.kind !== "instalment" && (input.parentTerm !== undefined || input.parentId !== undefined)) return { ok: false, error: "invalid_input" };
  const kind = input.kind, term = exactTerm(input.term.trim()), id = input.id?.toLowerCase();
  const action = kind === "visit" ? "account.view" : kind === "contract" ? "delivery.contract.view" : kind === "project" ? "delivery.project.view" : "delivery.revenue.view";
  if (ctx.entitlement.workspace_id !== ctx.workspaceId || !can(ctx.holder, ctx.entitlement, action, "data").allowed ||
    !can(ctx.holder, ctx.entitlement, "account.view", "data").allowed ||
    kind === "instalment" && !can(ctx.holder, ctx.entitlement, "delivery.project.view", "data").allowed) return { ok: false, error: "denied" };
  if (kind === "instalment" && !input.parentTerm) return { ok: true, result: { state: "need_parent", kind } };
  const readAt = new Date().toISOString();
  const missing = (parent = false): LookupReply => ({ ok: true, result: { state: "missing", kind, ...(parent ? { missingParent: true } : {}) } });
  try {
    if (kind === "visit") {
      if (!ctx.visitStore) return { ok: false, error: "unavailable" };
      const rows = await readVisitBasics({ ...ctx, store: ctx.visitStore(), accountStore: ctx.accounts, pipelineStore: ctx.pipeline }, { term, ...(id ? { id } : {}) });
      if (!rows.ok) return { ok: false, error: "denied" };
      const identity = (r: typeof rows.value[number]): LookupRecord => ({ id: r.visit.id, name: r.visit.subject, number: r.visit.visitNo,
        delivery: { status: r.visit.status, dueAt: r.plan?.content.plannedAt ?? null }, href: `/copilot?visit=${encodeURIComponent(r.visit.id)}&account=${encodeURIComponent(r.visit.accountId)}` });
      if (!rows.value.length) return missing();
      if (rows.value.length > 1) return { ok: true, result: { state: "choose", kind, candidates: rows.value.slice(0, 20).map(identity), more: rows.value.length > 20 } };
      const row = rows.value[0]!, plan = row.plan?.content, goals = plan?.goals.map(g => g.text).filter(Boolean).join("\n") || null;
      return { ok: true, result: { state: "found", kind, record: identity(row), readAt, fields: [
        { key: "visitStatus", value: row.visit.status }, { key: "visitRevision", value: row.visit.revision }, { key: "visitPlanState", value: row.plan?.kind ?? null },
        { key: "visitPlannedAt", value: plan?.plannedAt ?? null }, { key: "visitLocation", value: plan?.location ?? null }, { key: "durationMinutes", value: plan?.durationMinutes ?? null },
        { key: "visitGoals", value: goals?.slice(0, 1600) ?? null, ...(goals && goals.length > 1600 ? { truncated: true } : {}) },
        { key: "visitFeedback", value: row.visit.latestFeedbackId ? "recorded" : null }, { key: "visitSource", value: row.visit.sourceVisitId ? "recorded" : null }] } };
    }
    if (!ctx.deliveryStore) return { ok: false, error: "unavailable" };
    const source = { ...ctx, store: ctx.deliveryStore() };
    // Request-local exact parent reads, never a workspace customer/deal roster.
    const parents = new Map<string, Promise<{ name: string; deal: string | null } | null>>();
    const parent = (row: { accountId: string; opportunityId: string | null }) => {
      const key = `${row.accountId}:${row.opportunityId ?? ""}`;
      if (!parents.has(key)) parents.set(key, (async () => {
        const account = await ctx.accounts.getAccount(ctx.workspaceId, row.accountId);
        if (!account || account.workspaceId !== ctx.workspaceId) return null;
        if (!row.opportunityId) return { name: account.name, deal: null };
        if (!can(ctx.holder, ctx.entitlement, "pipeline.view", "data").allowed) return null;
        const deal = await ctx.pipeline.getOpportunity(ctx.workspaceId, row.opportunityId);
        return deal?.workspaceId === ctx.workspaceId && deal.accountId === row.accountId ? { name: account.name, deal: deal.name } : null;
      })());
      return parents.get(key)!;
    };
    if (kind === "contract") {
      const rows = await readContractBasics(source, { term, ...(id ? { id } : {}) });
      if (!rows.ok) return { ok: false, error: "denied" };
      const visible: Array<{ row: ContractBasicRecord; facts: { name: string; deal: string | null } }> = [];
      for (const row of rows.value) { const facts = await parent(row); if (facts) visible.push({ row, facts }); }
      const identity = ({ row }: typeof visible[number]): LookupRecord => ({ id: row.id, name: row.name, number: row.contractNo, delivery: { status: row.status }, href: `/delivery?read=contract&record=${encodeURIComponent(row.id)}` });
      if (!visible.length) return missing();
      if (visible.length > 1) return { ok: true, result: { state: "choose", kind, candidates: visible.slice(0, 20).map(identity), more: visible.length > 20 } };
      const { row, facts } = visible[0]!;
      return { ok: true, result: { state: "found", kind, record: identity(visible[0]!), readAt, fields: [
        { key: "registeredAccount", value: facts.name }, { key: "linkedOpportunity", value: facts.deal }, { key: "contractStatus", value: row.status },
        { key: "registeredContractAmount", value: row.totalAmount, currency: row.currency }, { key: "signedAt", value: day(row.signedAt) },
        { key: "termStart", value: day(row.termStart) }, { key: "termEnd", value: day(row.termEnd) }, { key: "noticeDays", value: row.noticeDays },
        { key: "contractOrigin", value: row.renewedFromContractId ? "renewal" : "registered" }] } };
    }
    const result = await listProjects(source, { term: kind === "instalment" ? exactTerm(input.parentTerm!.trim()) : term, ...((kind === "instalment" ? input.parentId : id) ? { id: (kind === "instalment" ? input.parentId : id)!.toLowerCase() } : {}) });
    if (!result.ok) return { ok: false, error: "denied" };
    const visible: Array<{ row: ProjectRecord; facts: { name: string; deal: string | null } }> = [];
    for (const row of result.value) { const facts = await parent(row); if (facts) visible.push({ row, facts }); }
    if (!visible.length) return missing(kind === "instalment");
    if (visible.length > 1) return { ok: true, result: { state: "choose", kind, candidates: visible.slice(0, 20).map(v => projectIdentity(v.row)), more: visible.length > 20, ...(kind === "instalment" ? { selection: "parent" } : {}) } };
    const { row: project, facts } = visible[0]!;
    if (kind === "project") return { ok: true, result: { state: "found", kind, record: projectIdentity(project), readAt, fields: [
      { key: "registeredAccount", value: facts.name }, { key: "linkedOpportunity", value: facts.deal }, { key: "projectStatus", value: project.status },
      { key: "registeredProjectAmount", value: project.contractAmount?.amount ?? null, currency: project.contractAmount?.currency ?? project.currency },
      { key: "endsAt", value: day(project.endsAt) }, { key: "engagementType", value: project.engagementType },
      { key: "projectManager", value: null, unavailable: !!project.managerSub }] } };
    const sequence = instalmentSequence(term);
    if (sequence === undefined && !UUID.test(term)) return { ok: false, error: "invalid_input" };
    const items = await readProjectInstalments(source, project.id, { ...(id ? { id } : UUID.test(term) ? { id: term } : {}), ...(sequence ? { sequence } : {}) });
    if (!items.ok) return items.violations.some(v => v.code === "not_found") ? missing(true) : { ok: false, error: "unavailable" };
    if (!items.value.length) return missing();
    const row = items.value[0]!;
    // UUID term and selected id stay conjunctive, just like number/name choices.
    if (UUID.test(term) && row.id !== term) return missing();
    const record: LookupRecord = { id: row.id, name: String(row.sequence), number: "", delivery: { status: row.status, sequence: row.sequence, dueAt: day(row.dueAt) },
      href: `/delivery?read=instalment&record=${encodeURIComponent(row.id)}&project=${encodeURIComponent(project.id)}` };
    const fields: Fields = [{ key: "instalmentSequence", value: row.sequence }, { key: "revenueStatus", value: row.status },
      { key: "plannedRevenue", value: row.plannedAmount.amount, currency: row.plannedAmount.currency },
      { key: "actualRevenue", value: row.actualAmount?.amount ?? null, currency: row.actualAmount?.currency ?? row.plannedAmount.currency },
      { key: "dueAt", value: day(row.dueAt) }, { key: "settledAt", value: day(row.settledAt) }];
    return { ok: true, result: { state: "found", kind, record, parent: projectIdentity(project), fields, readAt } };
  } catch { return { ok: false, error: "unavailable" }; }
}
