import { createHash } from "node:crypto";
import type { AppSession } from "../../../(app)/lib/session";
import { getAccountDetail, buyingRolesFor, healthHistory, accountPlanHistory } from "../../../domains/account/service";
import { listCommitments } from "../../../domains/account/field-service";
import { readInteractionDetails, readAccountContactPolicy, readAccountRelations, readAccountDecisionChains } from "../../../domains/account/detail-read-service";
import type { FieldStore } from "../../../domains/account/field-store";
import type { CatalogStore } from "../../../domains/catalog/store";
import { listOpportunityLines, dealApprovals } from "../../../domains/catalog/service";
import { getOpportunityDetail, listPipeline, stageHistory, evidenceOf, competitionOf, claimHistory, winLossReviewOf, listExitCriteria } from "../../../domains/pipeline/service";
import { readStageDefinitions } from "../../../domains/pipeline/stage-read-service";
import { getFieldStore, getCatalogStore } from "../../../domains/shared/registry";
import type { RuleResult } from "../../../domains/shared/result";
import { businessQueryPage, validBusinessField, BUSINESS_QUERY_TOKENS } from "../../../domains/copilot/lib/business-query";
import { estimateTokens } from "../../../agent/orchestrator/prompt";
import type { TaskObject, TaskSource } from "../../../domains/copilot/lib/task-contract";

export const BUSINESS_DETAIL_CONTRACT = "business-detail/1";
export const DETAIL_RECORD_ID = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,159}$/;
export type BusinessDetailObject = TaskObject & { kind: "account" | "opportunity" };
export interface BusinessDetailRow { recordId: string; data: Record<string, unknown> }
export interface BusinessDetailSection {
  status: "available" | "empty" | "unavailable";
  rows: BusinessDetailRow[];
  reason?: "permission_denied" | "read_failed" | "parent_unavailable";
  scope: "object" | "customer" | "authorized_customer_opportunities" | "workspace_configuration";
}
export interface BusinessDetailSnapshot {
  object: BusinessDetailObject;
  version: string;
  sections: Record<string, BusinessDetailSection>;
}
export interface BusinessDetailStores { field?: FieldStore; catalog?: CatalogStore }

function canonical(value: unknown): unknown {
  if (value instanceof Date) return value.toISOString();
  if (value instanceof Map) return [...value].sort(([a], [b]) => String(a).localeCompare(String(b))).map(([key, item]) => [key, canonical(item)]);
  if (Array.isArray(value)) return value.map(canonical);
  if (value !== null && typeof value === "object") return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).filter(([, item]) => item !== undefined).map(([key, item]) => [key, canonical(item)]));
  return typeof value === "bigint" ? value.toString() : value;
}
const hash = (value: unknown) => createHash("sha256").update(JSON.stringify(canonical(value))).digest("hex");
const dataObject = (value: unknown): Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : { value };
function rowsOf(value: unknown): BusinessDetailRow[] {
  const values = value === null || value === undefined ? [] : Array.isArray(value) ? value : [value];
  return values.map(value => {
    const data = dataObject(value);
    const recordId = typeof data.id === "string" ? data.id : typeof data.opportunityId === "string" ? data.opportunityId : hash(data);
    return { recordId, data };
  }).sort((a, b) => a.recordId.localeCompare(b.recordId));
}
function available(value: unknown, scope: BusinessDetailSection["scope"] = "object"): BusinessDetailSection {
  const rows = rowsOf(value);
  return { status: rows.length ? "available" : "empty", rows, scope };
}
function unavailable(scope: BusinessDetailSection["scope"], reason: BusinessDetailSection["reason"] = "parent_unavailable"): BusinessDetailSection {
  return { status: "unavailable", rows: [], reason, scope };
}
async function section<T>(read: () => Promise<RuleResult<T>>, scope: BusinessDetailSection["scope"] = "object", map: (value: T) => unknown = value => value): Promise<BusinessDetailSection> {
  try {
    const result = await read();
    if (!result.ok) return unavailable(scope, result.violations.some(v => v.field === "authorization") ? "permission_denied" : result.violations.some(v => v.code === "not_found") ? "parent_unavailable" : "read_failed");
    return available(map(result.value), scope);
  } catch { return unavailable(scope, "read_failed"); }
}

/** One full authorized snapshot supplies BOTH the returned fields and their
 * version. No second read may attach a newer version to older returned text.
 * The task source verifier reloads this same contract before delivering output.
 * Unreadable sections contain no data or hidden counts in the source digest. */
async function loadBusinessDetailSnapshot(session: AppSession, object: TaskObject, stores: BusinessDetailStores = {}): Promise<BusinessDetailSnapshot | null> {
  if (object.kind !== "account" && object.kind !== "opportunity") return null;
  const identity: BusinessDetailObject = { kind: object.kind, id: object.id };
  const base = { workspaceId: session.workspaceId, sub: session.user.sub, holder: session.authz, entitlement: session.entitlement };
  const accountContext = { ...base, store: session.stores.account() };
  const pipelineContext = { ...base, store: session.stores.pipeline() };
  const fieldContext = { ...base, store: stores.field ?? getFieldStore(), pipelineStore: pipelineContext.store };
  const catalogContext = { ...base, store: stores.catalog ?? getCatalogStore() };
  const sections: Record<string, BusinessDetailSection> = {};
  let accountId: string, deal: Awaited<ReturnType<typeof getOpportunityDetail>> | undefined;
  let account: Awaited<ReturnType<typeof getAccountDetail>> | null;
  if (object.kind === "opportunity") {
    deal = await getOpportunityDetail(pipelineContext, object.id);
    if (!deal?.ok) return null;
    accountId = deal.value.accountId;
    sections.record = available(deal.value);
    account = await getAccountDetail(accountContext, accountId);
    sections.customer = account?.ok ? available(account.value.account, "customer") : unavailable("customer");
  } else {
    accountId = object.id;
    account = await getAccountDetail(accountContext, accountId);
    if (!account?.ok) return null;
    sections.record = available(account.value.account);
  }
  sections.contacts = account?.ok ? available(account.value.contacts, "customer") : unavailable("customer");
  const visibleDeals = await listPipeline(pipelineContext, { includeClosed: true });
  const relatedDeals = visibleDeals?.ok ? visibleDeals.value.filter(row => row.accountId === accountId) : null;
  const visibleIds = new Set(relatedDeals?.map(row => row.id) ?? []);
  const ownFilter = object.kind === "opportunity" ? { accountId, opportunityId: object.id } : { accountId };
  const assignments: Array<Promise<void>> = [];
  const load = <T>(name: string, read: () => Promise<RuleResult<T>>, scope: BusinessDetailSection["scope"] = "object", map?: (value: T) => unknown) => {
    assignments.push(section(read, scope, map).then(value => { sections[name] = value; }));
  };
  sections[object.kind === "account" ? "opportunities" : "related_opportunities"] = relatedDeals ? available(relatedDeals.filter(row => object.kind === "account" || row.id !== object.id), "authorized_customer_opportunities") : unavailable("authorized_customer_opportunities");
  // Pass-through graph APIs require a prior scoped customer read. The deal IDs
  // supplied to the account graph must come only from the scoped pipeline.
  if (account?.ok) {
    load("relations", () => readAccountRelations(accountContext, accountId), "customer");
    const chainDeals = object.kind === "opportunity" && deal?.ok ? [deal.value] : relatedDeals;
    if (chainDeals) {
      load("buying_chain", () => readAccountDecisionChains(accountContext, accountId, chainDeals.map(row => ({ id: row.id, name: row.name }))));
      load("buying_roles", async () => {
        const results = await Promise.all(chainDeals.map(row => buyingRolesFor(accountContext, row.id)));
        const denied = results.find(row => !row.ok);
        const people = new Set(account.value.contacts.map(row => row.id));
        return denied && !denied.ok ? denied : { ok: true as const, value: results.flatMap(row => row.ok ? row.value : []).filter(row => people.has(row.personId)) };
      });
    } else {
      sections.buying_chain = unavailable("object");
      sections.buying_roles = unavailable("object");
    }
    load("interactions", () => readInteractionDetails(fieldContext, ownFilter), object.kind === "account" ? "authorized_customer_opportunities" : "object");
    load("commitments", () => listCommitments(fieldContext, ownFilter), object.kind === "account" ? "authorized_customer_opportunities" : "object", rows => rows.filter(row => row.accountId === accountId && (object.kind === "opportunity" ? row.opportunityId === object.id : row.opportunityId === null || visibleIds.has(row.opportunityId))));
    load("contact_recency_policy", () => readAccountContactPolicy(fieldContext), "workspace_configuration");
  } else {
    for (const name of ["relations", "buying_chain", "buying_roles", "interactions", "commitments", "contact_recency_policy"]) sections[name] = unavailable("customer");
  }
  if (object.kind === "account") {
    load("health_history", () => healthHistory(accountContext, accountId, { limit: 2147483647 }));
    load("account_plan", () => accountPlanHistory(accountContext, accountId));
  } else {
    load("stage_history", () => stageHistory(pipelineContext, object.id));
    load("claim_history", () => claimHistory(pipelineContext, object.id), "object", value => value.events);
    load("evidence", () => evidenceOf(pipelineContext, object.id), "object", value => Object.entries(value).map(([slot, state]) => ({ id: slot, ...state })));
    load("competition", () => competitionOf(pipelineContext, object.id), "object", value => {
      const rivalIds = new Set(value.entries.map(row => row.competitorId).filter(Boolean));
      // Historical workspace-wide win rates include other deals; they are not
      // an authorized fact about this object and do not enter this snapshot.
      return [
        ...value.entries.map(row => ({ ...row, id: `entry:${row.id}`, recordType: "entry" })),
        ...value.criteria.map(row => ({ ...row, id: `criterion:${row.id}`, recordType: "criterion" })),
        ...value.competitors.filter(row => rivalIds.has(row.id)).map(row => ({ ...row, id: `competitor:${row.id}`, recordType: "competitor" })),
      ];
    });
    load("products", () => listOpportunityLines(catalogContext), "object", rows => rows.filter(row => row.opportunityId === object.id));
    load("discount_approvals", () => dealApprovals(catalogContext, object.id));
    load("win_loss_review", () => winLossReviewOf(pipelineContext, object.id));
    load("stage_definitions", () => readStageDefinitions(pipelineContext), "workspace_configuration");
    load("exit_criteria", () => listExitCriteria(pipelineContext), "workspace_configuration");
  }
  await Promise.all(assignments);
  if (Object.values(sections).some(value => value.reason === "read_failed")) throw Error("business_detail_unavailable");
  const normalized = canonical(sections) as BusinessDetailSnapshot["sections"];
  return { object: identity, sections: normalized, version: hash({ contract: BUSINESS_DETAIL_CONTRACT, object: identity, sections: normalized }) };
}

export async function readBusinessDetailSnapshot(session: AppSession, object: TaskObject, stores?: BusinessDetailStores): Promise<BusinessDetailSnapshot | null> {
  try { return await loadBusinessDetailSnapshot(session, object, stores); }
  catch { throw Error("business_detail_unavailable"); }
}

export async function readBusinessDetailSource(session: AppSession, object: TaskObject, stores?: BusinessDetailStores): Promise<TaskSource | null> {
  const snapshot = await readBusinessDetailSnapshot(session, object, stores);
  return snapshot ? { ...snapshot.object, version: snapshot.version } : null;
}

export function businessDetailMatchesRecord(snapshot: BusinessDetailSnapshot, value: unknown): boolean {
  return hash(snapshot.sections.record?.rows[0]?.data) === hash(value);
}

export interface BusinessDetailQuery {
  kind: "account" | "opportunity";
  id: string;
  section?: string;
  recordId?: string;
  query?: string;
  offset?: number;
  limit?: number;
  fields?: string[];
  textOffset?: number;
}
function ownPath(value: unknown, path: string): boolean {
  let current = value;
  for (const key of path.split(".")) {
    if (current === null || typeof current !== "object" || !Object.hasOwn(current, key)) return false;
    current = (current as Record<string, unknown>)[key];
  }
  return true;
}

/** Section pagination is within one explicitly identified parent object.
 * recordId is a child-row selector, never authority to read a different parent. */
export async function queryBusinessDetail(session: AppSession, input: BusinessDetailQuery, access: TaskSource, stores?: BusinessDetailStores) {
  if (input.recordId !== undefined && !DETAIL_RECORD_ID.test(input.recordId)) throw Error("business_query_denied");
  if (input.fields?.some(field => !validBusinessField(field))) throw Error("business_query_denied");
  const name = input.section ?? "record";
  const noPage = { records: [] as Awaited<ReturnType<typeof businessQueryPage>>["records"], limited: false, returnedCount: null, matchedCount: null, offset: input.offset ?? 0, nextOffset: null,
    detail: true, recordState: "No row page was read; consult status. Unavailable and unsupported are never empty business data." };
  let snapshot: BusinessDetailSnapshot | null;
  try { snapshot = await readBusinessDetailSnapshot(session, input, stores); }
  catch { return { ...noPage, status: "unavailable", section: name, reason: "read_failed", sources: [access], contract: BUSINESS_DETAIL_CONTRACT }; }
  if (!snapshot) return { ...noPage, status: "unavailable", section: name, reason: "object_unavailable", sources: [access], contract: BUSINESS_DETAIL_CONTRACT };
  const source: TaskSource = { ...snapshot.object, version: snapshot.version };
  const envelope = { ...noPage, object: snapshot.object, section: name, contract: BUSINESS_DETAIL_CONTRACT, sources: [access, source] };
  if (name === "capabilities") return { ...envelope, status: "available", sections: Object.fromEntries(Object.entries(snapshot.sections).map(([key, value]) => [key, { status: value.status, scope: value.scope }])),
    paging: "offset/limit; recordId selects one child row; fields selects exact dot paths; textOffset pages one string field on a selected row.",
    coverage: "Only currently authorized records. Empty means no readable rows, never no activity across inaccessible deals.",
    sourceVersionContract: BUSINESS_DETAIL_CONTRACT };
  const selected = snapshot.sections[name];
  if (!selected) return { ...envelope, status: "unsupported", reason: "section_unsupported", availableSections: Object.keys(snapshot.sections) };
  if (selected.status === "unavailable") return { ...envelope, status: "unavailable", reason: selected.reason, scope: selected.scope };
  const filtered = input.recordId ? selected.rows.filter(row => row.recordId === input.recordId) : selected.rows;
  const data = filtered.map(row => ({ object: { ...snapshot.object, id: row.recordId }, data: { ...row.data, recordId: row.recordId } }));
  if (input.fields?.length && data.length) {
    const unsupported = input.fields.filter(field => !data.some(row => ownPath(row.data, field)));
    if (unsupported.length) return { ...envelope, status: "unsupported", reason: "field_unsupported", unsupportedFields: unsupported,
      availableFields: [...new Set(data.flatMap(row => Object.keys(row.data)))].sort((a, b) => a < b ? -1 : a > b ? 1 : 0) };
  }
  if (input.textOffset !== undefined && !input.recordId && selected.rows.length !== 1) throw Error("business_query_denied");
  const fields = input.fields ?? [...new Set(data.flatMap(row => Object.keys(row.data)))].sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
  const page = await businessQueryPage(data, { id: input.recordId ?? (selected.rows.length === 1 ? selected.rows[0]?.recordId : undefined),
    query: input.query, offset: input.offset, limit: input.limit, fields: fields.length ? fields : undefined, textOffset: input.textOffset }, access, async () => source, BUSINESS_QUERY_TOKENS - 320);
  const query = (input.query ?? "").toLocaleLowerCase();
  const matched = data.filter(row => !query || JSON.stringify(row.data).toLocaleLowerCase().includes(query)).sort((a, b) => a.object.id.localeCompare(b.object.id));
  const result = { ...envelope, ...page, records: page.records.map((row, index) => ({ ...row, recordId: matched[(input.offset ?? 0) + index]!.object.id })), sources: envelope.sources, status: page.matchedCount ? "available" : "empty", scope: selected.scope,
    note: "Authorized section rows only. Follow nextOffset with identical filters. Use recordId plus fields for complete text via textPage.nextOffset. truncatedPaths marks excerpts. Contacts are the customer roster; buying roles and commitments retain their exact opportunityId. Missing fields are not negative evidence." };
  if (estimateTokens(JSON.stringify(result)) > BUSINESS_QUERY_TOKENS) throw Error("business_query_too_large");
  return result;
}
