import { createHash } from "node:crypto";
import type { AppSession } from "../../../(app)/lib/session";
import { listVisits, readVisit } from "../../../domains/account/visit-service";
import type { VisitBundle } from "../../../domains/account/visit-store";
import { visitId } from "../../../domains/account/lib/visit";
import { listVisitAdvicePublications, listVisitAdviceReports, readVisitAdviceReport } from "../../../domains/copilot/visit-advice-service";
import { loadVisitAdviceSnapshot } from "../../../domains/copilot/visit-advice-source";
import { visitTaskAdviceContext, visitTaskContext, type VisitTaskDependencies } from "../../../domains/copilot/visit-task-context";
import { businessQueryPage, BUSINESS_QUERY_TOKENS, validBusinessField } from "../../../domains/copilot/lib/business-query";
import type { TaskObject, TaskSource } from "../../../domains/copilot/lib/task-contract";
import { estimateTokens } from "../../../agent/orchestrator/prompt";
import { readBusinessDetailSource, DETAIL_RECORD_ID, type BusinessDetailSection } from "./business-detail";

export const VISIT_TASK_SOURCE_CONTRACT = "visit-task/1";
function stable(value: unknown): unknown {
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined).sort(([a], [b]) => a.localeCompare(b)).map(([key, v]) => [key, stable(v)]));
  return value;
}
const hash = (value: unknown) => createHash("sha256").update(JSON.stringify(stable(value))).digest("hex");
const denied = (codes: string[]) => codes.some(code => ["not_found", "permission_denied", "feature_not_in_tier", "no_product_access", "no_data_access", "visit_scope_unavailable"].includes(code));
function resultValue<T>(result: { ok: true; value: T } | { ok: false; violations: { code: string }[] }): T {
  if (!result.ok) throw Error(result.violations[0]?.code ?? "visit_task_unavailable");
  return result.value;
}
function section(value: unknown, scope: BusinessDetailSection["scope"] = "object"): BusinessDetailSection {
  const rows = (value == null ? [] : Array.isArray(value) ? value : [value]).map(value => {
    const data = value as Record<string, unknown>, recordId = typeof data.id === "string" ? data.id : hash(data);
    return { recordId, data };
  }).sort((a, b) => a.recordId.localeCompare(b.recordId));
  return { status: rows.length ? "available" : "empty", rows, scope };
}
export interface VisitTaskSnapshot {
  object: { kind: "visit"; id: string };
  version: string;
  bundle: VisitBundle;
  sections: Record<string, BusinessDetailSection>;
  relatedSources: TaskSource[];
}

/** Formal history is one authorization closure. Reports are immutable separate
 * objects: generating a report must not invalidate its own parent task source. */
export async function readVisitTaskSnapshot(session: AppSession, id: string, deps?: VisitTaskDependencies): Promise<VisitTaskSnapshot | null> {
  const context = visitTaskContext(session, deps);
  const result = await readVisit(context, visitId(id, "visitId"));
  if (!result.ok) {
    if (denied(result.violations.map(row => row.code))) return null;
    throw Error("visit_task_unavailable");
  }
  const bundle = result.value, plan = bundle.plans.find(row => row.id === bundle.visit.currentPlanId), currentFeedback = bundle.feedback.find(row => row.id === bundle.visit.latestFeedbackId);
  const feedback = await Promise.all(bundle.feedback.map(async row => ({ ...row, current: row.id === bundle.visit.latestFeedbackId,
    participants: await context.fieldStore!.listParticipants(context.workspaceId, row.interactionId) })));
  const relatedSources: TaskSource[] = [];
  const objects: TaskObject[] = [{ kind: "account", id: bundle.visit.accountId }, ...[...new Set([...bundle.plans.flatMap(row => row.content.opportunityIds), ...bundle.feedback.flatMap(row => row.opportunityIds), ...bundle.actions.flatMap(row => row.opportunityId ? [row.opportunityId] : [])])].sort((a, b) => a < b ? -1 : a > b ? 1 : 0).map(id => ({ kind: "opportunity" as const, id }))];
  for (const object of objects) {
    const source = await readBusinessDetailSource(session, object, { field: deps?.field });
    if (!source) return null;
    relatedSources.push(source);
  }
  if (bundle.visit.sourceVisitId) {
    const source = await readVisitTaskSource(session, { kind: "visit", id: bundle.visit.sourceVisitId }, deps);
    if (!source) return null;
    relatedSources.push(source);
  }
  const advice = visitTaskAdviceContext(session, deps);
  const publications = resultValue(await listVisitAdvicePublications(advice, { visitId: id }));
  const sections: Record<string, BusinessDetailSection> = {
    record: section(bundle.visit), current_plan: section(plan ?? null), plan_history: section(bundle.plans),
    goals: section(plan?.content.goals ?? []), feedback: section(feedback), current_feedback: section(currentFeedback ? feedback.find(row => row.id === currentFeedback.id) : null),
    actions: section(bundle.actions), publications: section(publications),
  };
  for (const [name, capability] of [["prepare_context", "account.visit.prepare"], ["review_context", "account.visit.review"]] as const) {
    const snapshot = await loadVisitAdviceSnapshot(context, id, capability);
    sections[name] = snapshot.ok ? section(snapshot.value) : { status: "unavailable", rows: [], reason: "parent_unavailable", scope: "object" };
  }
  const object = { kind: "visit" as const, id: bundle.visit.id };
  return { object, bundle, sections, relatedSources, version: hash({ contract: VISIT_TASK_SOURCE_CONTRACT, object, sections, relatedSources }) };
}
export async function readVisitTaskSource(session: AppSession, object: TaskObject, deps?: VisitTaskDependencies): Promise<TaskSource | null> {
  if (object.kind !== "visit") return null;
  const snapshot = await readVisitTaskSnapshot(session, object.id, deps);
  return snapshot ? { ...snapshot.object, version: snapshot.version } : null;
}
export async function readVisitReportTaskSource(session: AppSession, object: TaskObject, deps?: VisitTaskDependencies): Promise<TaskSource | null> {
  if (object.kind !== "visit_report") return null;
  const result = await readVisitAdviceReport(visitTaskAdviceContext(session, deps), object.id);
  if (!result.ok) {
    if (denied(result.violations.map(row => row.code))) return null;
    throw Error("visit_task_unavailable");
  }
  const parent = await readVisitTaskSource(session, { kind: "visit", id: result.value.visitId }, deps);
  if (!parent) return null;
  return { ...object, version: hash({ contract: VISIT_TASK_SOURCE_CONTRACT, report: result.value, parent }) };
}
export interface VisitTaskQuery {
  kind?: "visit";
  id?: string;
  accountId?: string;
  opportunityId?: string;
  section?: string;
  recordId?: string;
  query?: string;
  offset?: number;
  limit?: number;
  fields?: string[];
  textOffset?: number;
}
function validQuery(input: VisitTaskQuery) {
  if (input.id !== undefined) visitId(input.id, "visitId");
  if (input.accountId !== undefined) visitId(input.accountId, "accountId");
  if (input.opportunityId !== undefined) visitId(input.opportunityId, "opportunityId");
  if (!input.id && !input.accountId && !input.opportunityId) throw Error("visit_filter_required");
  if (input.id && (input.accountId || input.opportunityId)) throw Error("business_query_denied");
  if (input.recordId !== undefined && (!input.id || !DETAIL_RECORD_ID.test(input.recordId))) throw Error("business_query_denied");
  if (input.section !== undefined && (!input.id || typeof input.section !== "string" || input.section.length > 80)) throw Error("business_query_denied");
  if (input.fields !== undefined && (!Array.isArray(input.fields) || input.fields.length < 1 || input.fields.length > 10 || input.fields.some(field => !validBusinessField(field)))) throw Error("business_query_denied");
  if (input.offset !== undefined && (!Number.isSafeInteger(input.offset) || input.offset < 0 || input.offset > 1000000)) throw Error("business_query_denied");
  if (input.limit !== undefined && (!Number.isSafeInteger(input.limit) || input.limit < 1 || input.limit > 20)) throw Error("business_query_denied");
  if (input.textOffset !== undefined && (!input.id || !input.fields || input.fields.length !== 1 || !Number.isSafeInteger(input.textOffset) || input.textOffset < 0)) throw Error("business_query_denied");
  if (input.query !== undefined && (typeof input.query !== "string" || input.query.length > 200)) throw Error("business_query_denied");
}
function hasPath(value: unknown, path: string) {
  let next = value;
  for (const key of path.split(".")) {
    if (!next || typeof next !== "object" || !Object.hasOwn(next, key)) return false;
    next = (next as Record<string, unknown>)[key];
  }
  return true;
}

export async function queryVisitTask(session: AppSession, input: VisitTaskQuery, access: TaskSource, deps?: VisitTaskDependencies) {
  validQuery(input);
  const noPage = { records: [] as Awaited<ReturnType<typeof businessQueryPage>>["records"], sources: [access], returnedCount: null, matchedCount: null, limited: false,
    offset: input.offset ?? 0, nextOffset: null, detail: true, recordState: "Formal authorized visit sources only; unavailable is not empty." };
  if (!input.id) {
    const result = await listVisits(visitTaskContext(session, deps), { accountId: input.accountId, opportunityId: input.opportunityId });
    if (!result.ok) return { ...noPage, status: "unavailable", reason: "object_unavailable" };
    const rows = result.value.map(data => ({ object: { kind: "visit" as const, id: data.id }, data }));
    return businessQueryPage(rows, input, access, async object => {
      const snapshot = await readVisitTaskSnapshot(session, object.id, deps);
      if (!snapshot) return null;
      if (hash(snapshot.bundle.visit) !== hash(rows.find(row => row.object.id === object.id)?.data)) throw Error("source_changed");
      return { ...snapshot.object, version: snapshot.version };
    });
  }
  let snapshot: VisitTaskSnapshot | null;
  try { snapshot = await readVisitTaskSnapshot(session, input.id, deps); }
  catch { return { ...noPage, status: "unavailable", reason: "read_failed" }; }
  if (!snapshot) return { ...noPage, status: "unavailable", reason: "object_unavailable" };
  const source: TaskSource = { ...snapshot.object, version: snapshot.version }, name = input.section ?? "record";
  const sources = [access, source], envelope = { ...noPage, sources, object: snapshot.object, section: name, contract: VISIT_TASK_SOURCE_CONTRACT };
  if (name === "capabilities") return { ...envelope, status: "available", sections: { ...Object.fromEntries(Object.entries(snapshot.sections).map(([key, value]) => [key, { status: value.status, scope: value.scope }])), reports: { status: "available", scope: "object" } },
    note: "Feedback retains exact opportunityIds and original text. Latest feedback is current; earlier revisions are history. Reports are formal generated drafts; only publications are selected team results. No private chat is copied." };
  let selected = snapshot.sections[name];
  if (name === "reports") {
    const reports = resultValue(await listVisitAdviceReports(visitTaskAdviceContext(session, deps), input.id));
    selected = section(reports);
  }
  if (!selected) return { ...envelope, status: "unsupported", reason: "section_unsupported" };
  if (selected.status === "unavailable") return { ...envelope, status: "unavailable", reason: selected.reason };
  const filtered = selected.rows.filter(row => !input.recordId || input.recordId === row.recordId);
  if (input.fields?.some(field => filtered.length && !filtered.some(row => hasPath(row.data, field)))) return { ...envelope, status: "unsupported", reason: "field_unsupported" };
  if (input.textOffset !== undefined && !input.recordId && selected.rows.length !== 1) throw Error("business_query_denied");
  const rows = filtered.map(row => ({ object: { kind: "visit" as const, id: row.recordId }, data: row.data }));
  const page = await businessQueryPage(rows, { ...input, id: input.recordId ?? (selected.rows.length === 1 ? selected.rows[0]?.recordId : undefined), fields: input.fields ?? [...new Set(rows.flatMap(row => Object.keys(row.data)))].sort((a, b) => a < b ? -1 : a > b ? 1 : 0) }, access, async object => {
    if (name !== "reports") return source;
    const report = filtered.find(row => row.recordId === object.id)!;
    // Data and version bind this exact report snapshot, with the already read
    // parent source, rather than rereading a newer report behind older text.
    const ref: TaskSource = { kind: "visit_report", id: object.id, version: hash({ contract: VISIT_TASK_SOURCE_CONTRACT, report: report.data, parent: source }) };
    return ref;
  }, BUSINESS_QUERY_TOKENS - 320);
  const query = input.query?.toLocaleLowerCase();
  const matched = rows.filter(row => !query || JSON.stringify(row.data).toLocaleLowerCase().includes(query)).sort((a, b) => a.object.id.localeCompare(b.object.id));
  const output = { ...envelope, ...page, records: page.records.map((row, index) => ({ ...row, recordId: matched[(input.offset ?? 0) + index]!.object.id })),
    sources: [...sources, ...(name === "reports" ? page.records.map(row => row.source) : [])], status: page.matchedCount ? "available" : "empty", scope: selected.scope,
    note: "Formal visit records only. Follow nextOffset with the same filters. Select recordId and one field for textPage continuation. Earlier feedback/plans remain history; current marks the latest. Per-goal and feedback opportunityIds are exact attribution, never interchangeable budgets or roles." };
  if (estimateTokens(JSON.stringify(output)) > BUSINESS_QUERY_TOKENS) throw Error("business_query_too_large");
  return output;
}
