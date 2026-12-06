import { createHash } from "node:crypto";
import type { AppSession } from "../../../(app)/lib/session";
import { can } from "../../../authz/decide";
import { estimateTokens } from "../../../agent/orchestrator/prompt";
import { getAccountDetail, listAccounts } from "../../../domains/account/service";
import { getOpportunityDetail, listPipeline } from "../../../domains/pipeline/service";
import { listContracts, listProjects, projectView } from "../../../domains/delivery/service";
import { contractPhase, contractRenewalAnchor, daysToTermEnd, noticeDeadline } from "../../../domains/delivery/lib/contract";
import { assessRenewal, planRenewal } from "../../../domains/delivery/lib/renewal";
import { getDeliveryStore } from "../../../domains/shared/registry";
import type { ContractRecord, DeliveryStore, InstalmentRecord, ProjectRecord } from "../../../domains/delivery/store";
import { businessQueryPage, validBusinessField, BUSINESS_QUERY_TOKENS } from "../../../domains/copilot/lib/business-query";
import { isSettlementModule, type SettlementModule } from "../../../domains/copilot/lib/settlement-form";
import type { TaskObject, TaskSource } from "../../../domains/copilot/lib/task-contract";
import { DETAIL_RECORD_ID, type BusinessDetailSection } from "./business-detail";

export const SETTLEMENT_DETAIL_CONTRACT = "settlement-detail/1";
export interface SettlementStores { delivery?: DeliveryStore }
export interface SettlementSnapshot {
  object: TaskObject & { kind: SettlementModule };
  version: string;
  sections: Record<string, BusinessDetailSection>;
}
export const settlementContext = (session: AppSession, stores: SettlementStores = {}) => ({
  workspaceId: session.workspaceId, sub: session.user.sub, holder: session.authz, entitlement: session.entitlement,
  store: stores.delivery ?? getDeliveryStore(),
});
const baseOf = (session: AppSession) => ({ workspaceId: session.workspaceId, sub: session.user.sub, holder: session.authz, entitlement: session.entitlement });
function canonical(value: unknown): unknown {
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(canonical);
  if (value !== null && typeof value === "object") return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).filter(([, item]) => item !== undefined).map(([key, item]) => [key, canonical(item)]));
  return typeof value === "bigint" ? value.toString() : value;
}
const digest = (value: unknown) => createHash("sha256").update(JSON.stringify(canonical(value))).digest("hex");
const row = (value: unknown) => value && typeof value === "object" ? value as Record<string, unknown> : { value };
function section(value: unknown, scope: BusinessDetailSection["scope"] = "object"): BusinessDetailSection {
  const values = value === null || value === undefined ? [] : Array.isArray(value) ? value : [value];
  const rows = values.map(item => { const data = row(item); return { recordId: typeof data.id === "string" ? data.id : digest(data), data }; }).sort((a, b) => a.recordId.localeCompare(b.recordId));
  return { status: rows.length ? "available" : "empty", rows, scope };
}
const unavailable = (scope: BusinessDetailSection["scope"] = "object"): BusinessDetailSection => ({ status: "unavailable", rows: [], reason: "permission_denied", scope });
const allowed = (session: AppSession, action: Parameters<typeof can>[2]) => can(session.authz, session.entitlement, action, "data").allowed;
function unwrap<T>(result: { ok: true; value: T } | { ok: false; violations: Array<{ code: string; field?: string }> }): T {
  if (!result.ok) throw Error(result.violations[0]?.code ?? "permission_denied");
  return result.value;
}
/** Delivery stores are workspace-only. Both parents must pass the user's scoped
 * account/pipeline stores, including the same-customer relation, before exposure. */
export async function settlementParents(session: AppSession, record: { accountId: string; opportunityId: string | null }) {
  const base = baseOf(session);
  const account = await getAccountDetail({ ...base, store: session.stores.account() }, record.accountId);
  if (!account.ok) return null;
  const opportunity = record.opportunityId ? await getOpportunityDetail({ ...base, store: session.stores.pipeline() }, record.opportunityId) : null;
  if (record.opportunityId && (!opportunity?.ok || opportunity.value.accountId !== record.accountId)) return null;
  return { customer: account.value.account, opportunity: opportunity?.ok ? opportunity.value : null };
}
async function parentSet(session: AppSession) {
  const base = baseOf(session), accounts = unwrap(await listAccounts({ ...base, store: session.stores.account() }));
  const deals = await listPipeline({ ...base, store: session.stores.pipeline() }, { includeClosed: true });
  const customerIds = new Set(accounts.map(item => item.id));
  const byDeal = new Map((deals.ok ? deals.value : []).filter(item => customerIds.has(item.accountId)).map(item => [item.id, item]));
  return { customerIds, byDeal, permits: (record: { accountId: string; opportunityId: string | null }) => customerIds.has(record.accountId) && (!record.opportunityId || byDeal.get(record.opportunityId)?.accountId === record.accountId) };
}
function contractHead(contract: ContractRecord, visibleIds: Set<string>) {
  const { lines: _lines, events: _events, renewedFromContractId, renewedBy, ...head } = contract;
  return { ...head,
    ...(renewedFromContractId && visibleIds.has(renewedFromContractId) ? { renewedFromContractId } : {}),
    ...(renewedBy && visibleIds.has(renewedBy) ? { renewedBy } : {}),
  };
}
/** Lists contain only authorized parent facts. Child content is read by section;
 * hidden contracts/projects cannot change these visible records or versions. */
export async function listSettlementRecords(session: AppSession, kind: string, stores: SettlementStores = {}): Promise<Array<{ object: TaskObject; data: unknown }>> {
  if (!isSettlementModule(kind)) return [];
  const ctx = settlementContext(session, stores), parents = await parentSet(session);
  if (kind === "contract") {
    const contracts = unwrap(await listContracts(ctx)).filter(parents.permits), ids = new Set(contracts.map(item => item.id));
    return contracts.map(contract => ({ object: { kind, id: contract.id }, data: contractHead(contract, ids) }));
  }
  const projects = unwrap(await listProjects(ctx)).filter(parents.permits);
  if (kind === "project") {
    const contractIds = allowed(session, "delivery.contract.view") ? new Set(unwrap(await listContracts(ctx)).filter(parents.permits).map(item => item.id)) : new Set<string>();
    return projects.map(project => { const { contractId, ...head } = project;
      return { object: { kind, id: project.id }, data: { ...head, ...(contractId === null || contractIds.has(contractId) ? { contractId } : {}) } }; });
  }
  if (!allowed(session, "delivery.revenue.view")) throw Error("permission_denied");
  const projectIds = new Set(projects.map(item => item.id));
  return (await ctx.store.listInstalments(session.workspaceId)).filter(item => projectIds.has(item.projectId)).map(data => ({ object: { kind, id: data.id }, data }));
}

/** A scoped raw object for controlled adapters. Missing/denied is null; storage
 * failures throw, so a temporary outage is never mistaken for a missing row. */
export async function readSettlementRecord(session: AppSession, object: TaskObject, stores: SettlementStores = {}) {
  if (!isSettlementModule(object.kind)) return null;
  const ctx = settlementContext(session, stores);
  if (object.kind === "contract") {
    if (!allowed(session, "delivery.contract.view")) return null;
    const contract = await ctx.store.getContract(session.workspaceId, object.id);
    if (!contract || !await settlementParents(session, contract)) return null;
    return { kind: "contract" as const, record: contract };
  }
  if (!allowed(session, "delivery.project.view") || object.kind === "instalment" && !allowed(session, "delivery.revenue.view")) return null;
  if (object.kind === "project") {
    const project = await ctx.store.getProject(session.workspaceId, object.id);
    return project && await settlementParents(session, project) ? { kind: "project" as const, record: project } : null;
  }
  const instalment = (await ctx.store.listInstalments(session.workspaceId)).find(item => item.id === object.id);
  if (!instalment) return null;
  const project = await ctx.store.getProject(session.workspaceId, instalment.projectId);
  return project && await settlementParents(session, project) ? { kind: "instalment" as const, record: instalment, project } : null;
}
async function loadSettlementSnapshot(session: AppSession, object: TaskObject, stores: SettlementStores = {}): Promise<SettlementSnapshot | null> {
  const held = await readSettlementRecord(session, object, stores);
  if (!held || !isSettlementModule(object.kind)) return null;
  const ctx = settlementContext(session, stores), identity = { kind: object.kind, id: object.id };
  const parentRecord = held.kind === "instalment" ? held.project : held.record;
  const parents = await settlementParents(session, parentRecord);
  if (!parents) return null;
  const sections: Record<string, BusinessDetailSection> = { customer: section(parents.customer, "customer"), opportunity: section(parents.opportunity) };
  // Same workspace list and scoped parents give a safe lineage and related list.
  const scope = await parentSet(session);
  const contracts = allowed(session, "delivery.contract.view") ? unwrap(await listContracts(ctx)).filter(scope.permits) : null;
  const contractIds = new Set(contracts?.map(item => item.id) ?? []);
  if (held.kind === "contract") {
    const contract = held.record;
    // Do not return the original head if the list changed underneath this read.
    const live = contracts?.find(item => item.id === contract.id);
    if (!live || digest(live) !== digest(contract)) throw Error("settlement_detail_unavailable");
    sections.record = section(contractHead(contract, contractIds));
    sections.lines = section(contract.lines);
    sections.renewal_events = section(contract.events.filter(event => !event.successorContractId || contractIds.has(event.successorContractId)));
    sections.renewal = section({ phase: contractPhase({ ...contract, renewedBy: contract.renewedBy && contractIds.has(contract.renewedBy) ? contract.renewedBy : null }, new Date()), daysToTermEnd: daysToTermEnd(contract, new Date()), noticeDeadline: noticeDeadline(contract) });
    sections.projects = allowed(session, "delivery.project.view") ? section(unwrap(await listProjects(ctx)).filter(scope.permits).filter(project => project.contractId === contract.id), "authorized_customer_opportunities") : unavailable();
  } else {
    const project = held.kind === "project" ? held.record : held.project;
    const view = unwrap(await projectView(ctx, project.id));
    if (digest(view.project) !== digest(project)) throw Error("settlement_detail_unavailable");
    const { contractId, ...head } = project;
    const projectData = { ...head, ...(contractId === null || contractIds.has(contractId) ? { contractId } : {}) };
    if (held.kind === "instalment") {
      const instalment = view.instalments.find(item => item.id === held.record.id);
      if (!instalment || digest(instalment) !== digest(held.record)) throw Error("settlement_detail_unavailable");
      sections.record = section(instalment);
      sections.project = section(projectData);
      sections.milestone = section(view.milestones.filter(item => item.id === instalment.milestoneId));
    } else {
      sections.record = section(projectData);
      sections.milestones = section(view.milestones);
      sections.plan_changes = section(view.planChanges);
      sections.instalments = allowed(session, "delivery.revenue.view") ? section(view.instalments) : unavailable();
      sections.collections = allowed(session, "delivery.revenue.view") ? section(view.collections) : unavailable();
      sections.progress = section({ progress: view.progress, reportedHealth: view.reportedHealth, derivedHealth: view.derivedHealth, healthOverriddenBecause: view.healthOverriddenBecause });
      sections.contract = contractId === null ? section(null) : contracts && contractIds.has(contractId) ? section(contractHead(contracts.find(item => item.id === contractId)!, contractIds)) : unavailable();
      // Derive from this exact authorized snapshot, never from renewalDraft's
      // workspace-wide contract walk. A hidden anchor is unavailable, not absent.
      if (contractId && (!contracts || !contractIds.has(contractId))) sections.renewal = unavailable();
      else {
        const contractMap = new Map((contracts ?? []).map(item => [item.id, item]));
        const successors = new Map((contracts ?? []).filter(item => item.renewedFromContractId && contractIds.has(item.renewedFromContractId)).map(item => [item.renewedFromContractId!, item.id]));
        const anchor = contractId ? contractRenewalAnchor(contractId, contractMap, successors) : null;
        const policy = await ctx.store.getRenewalPolicy(session.workspaceId);
        const renewable = { id: project.id, name: project.name, accountId: project.accountId, engagementType: project.engagementType,
          status: project.status, endsAt: anchor?.endsAt ?? project.endsAt, contractAmount: project.contractAmount?.amount ?? null, currency: project.currency, derivedHealth: view.derivedHealth };
        const verdict = assessRenewal(renewable, new Date(), { windowDays: policy.windowDays, alreadyRenewed: !!anchor?.inProgress || [...scope.byDeal.values()].some(item => item.sourceProjectId === project.id) });
        const draft = planRenewal(renewable, verdict);
        sections.renewal = section({ verdict, ...(draft.ok ? { draft: draft.value } : {}), anchor, policy });
      }
    }
  }
  const normalized = canonical(sections) as Record<string, BusinessDetailSection>;
  return { object: identity, sections: normalized, version: digest({ contract: SETTLEMENT_DETAIL_CONTRACT, object: identity, sections: normalized }) };
}
export async function readSettlementSnapshot(session: AppSession, object: TaskObject, stores?: SettlementStores): Promise<SettlementSnapshot | null> {
  try { return await loadSettlementSnapshot(session, object, stores); } catch { throw Error("settlement_detail_unavailable"); }
}
export async function readSettlementSource(session: AppSession, object: TaskObject, stores?: SettlementStores): Promise<TaskSource | null> {
  const snapshot = await readSettlementSnapshot(session, object, stores);
  return snapshot ? { ...snapshot.object, version: snapshot.version } : null;
}
export function settlementSnapshotMatchesRecord(snapshot: SettlementSnapshot, value: unknown): boolean {
  return digest(snapshot.sections.record?.rows[0]?.data) === digest(value);
}
export interface SettlementQuery {
  kind: SettlementModule; id: string; section?: string; recordId?: string; query?: string; offset?: number; limit?: number; fields?: string[]; textOffset?: number;
}
function ownPath(value: unknown, path: string) {
  let current = value;
  for (const key of path.split(".")) {
    if (!current || typeof current !== "object" || !Object.hasOwn(current, key)) return false;
    current = (current as Record<string, unknown>)[key];
  }
  return true;
}
export async function querySettlementDetail(session: AppSession, input: SettlementQuery, access: TaskSource, stores?: SettlementStores) {
  if (input.recordId !== undefined && !DETAIL_RECORD_ID.test(input.recordId) || input.fields?.some(field => !validBusinessField(field))) throw Error("business_query_denied");
  if (input.offset !== undefined && (!Number.isSafeInteger(input.offset) || input.offset < 0) || input.limit !== undefined && (!Number.isInteger(input.limit) || input.limit < 1 || input.limit > 50) || input.textOffset !== undefined && (!Number.isSafeInteger(input.textOffset) || input.textOffset < 0)) throw Error("business_query_denied");
  const name = input.section ?? "record", noPage = { records: [] as Awaited<ReturnType<typeof businessQueryPage>>["records"], limited: false, returnedCount: null, matchedCount: null, offset: input.offset ?? 0, nextOffset: null,
    detail: true, recordState: "No row page was read; unavailable and unsupported never mean empty business data." };
  let snapshot: SettlementSnapshot | null;
  try { snapshot = await readSettlementSnapshot(session, input, stores); }
  catch { return { ...noPage, status: "unavailable", reason: "read_failed", section: name, sources: [access], contract: SETTLEMENT_DETAIL_CONTRACT }; }
  if (!snapshot) return { ...noPage, status: "unavailable", reason: "object_unavailable", section: name, sources: [access], contract: SETTLEMENT_DETAIL_CONTRACT };
  const source = { ...snapshot.object, version: snapshot.version }, envelope = { ...noPage, object: snapshot.object, section: name, sources: [access, source], contract: SETTLEMENT_DETAIL_CONTRACT };
  if (name === "capabilities") return { ...envelope, status: "available", sections: Object.fromEntries(Object.entries(snapshot.sections).map(([key, value]) => [key, { status: value.status, scope: value.scope }])), coverage: "Current authorized parent and child records only; renewal is derived, not a separate entity." };
  const selected = snapshot.sections[name];
  if (!selected) return { ...envelope, status: "unsupported", reason: "section_unsupported", availableSections: Object.keys(snapshot.sections) };
  if (selected.status === "unavailable") return { ...envelope, status: "unavailable", reason: selected.reason };
  const rows = (input.recordId ? selected.rows.filter(item => item.recordId === input.recordId) : selected.rows).map(item => ({ object: { ...snapshot.object, id: item.recordId }, data: { ...item.data, recordId: item.recordId } }));
  if (input.fields?.length && rows.length) {
    const unsupportedFields = input.fields.filter(field => !rows.some(item => ownPath(item.data, field)));
    if (unsupportedFields.length) return { ...envelope, status: "unsupported", reason: "field_unsupported", unsupportedFields, availableFields: [...new Set(rows.flatMap(item => Object.keys(item.data)))].sort((a, b) => a < b ? -1 : a > b ? 1 : 0) };
  }
  if (input.textOffset !== undefined && !input.recordId && selected.rows.length !== 1) throw Error("business_query_denied");
  const fields = input.fields ?? [...new Set(rows.flatMap(item => Object.keys(item.data)))].sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
  const page = await businessQueryPage(rows, { id: input.recordId ?? (selected.rows.length === 1 ? selected.rows[0]?.recordId : undefined), query: input.query, offset: input.offset, limit: input.limit, fields: fields.length ? fields : undefined, textOffset: input.textOffset }, access, async () => source, BUSINESS_QUERY_TOKENS - 320);
  const query = (input.query ?? "").toLocaleLowerCase(), matched = rows.filter(item => !query || JSON.stringify(item.data).toLocaleLowerCase().includes(query)).sort((a, b) => a.object.id.localeCompare(b.object.id));
  const result = { ...envelope, ...page, records: page.records.map((item, index) => ({ ...item, recordId: matched[(input.offset ?? 0) + index]!.object.id })), sources: envelope.sources, status: page.matchedCount ? "available" : "empty", scope: selected.scope };
  if (estimateTokens(JSON.stringify(result)) > BUSINESS_QUERY_TOKENS) throw Error("business_query_too_large");
  return result;
}
