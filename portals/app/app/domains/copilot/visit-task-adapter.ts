import type { AppSession } from "../../(app)/lib/session";
import { can } from "../../authz/decide";
import { checkExecution, type ExecutionControl } from "../../agent/deadline";
import { AtlasClient, type AtlasContext } from "../../agent/atlas/client";
import { RunosClient } from "../../agent/runos/client";
import { getAccountDetail } from "../account/service";
import { getOpportunityDetail } from "../pipeline/service";
import { createVisit, readVisit, saveVisitPlan, confirmVisitPlan, recordVisitFeedback, scheduleVisitAction, recordVisitActionResult } from "../account/visit-service";
import { readVisitPlan, type VisitPlanContent } from "../account/lib/visit";
import type { RuleResult } from "../shared/result";
import type { BusinessForm } from "./lib/business-form";
import type { TaskObject, TaskSource } from "./lib/task-contract";
import { VISIT_TASK_ACTIONS, validateVisitTaskFields, visitTaskAction, visitTaskOperation } from "./lib/visit-task-form";
import { canDecideProposal } from "./lib/advisor-gate";
import { listVisitAdviceReports, publishVisitAdvice, readVisitAdviceReport, runVisitAdvice, type VisitAdviceDeps } from "./visit-advice-service";
import { visitTaskAdviceContext, visitTaskContext, type VisitTaskDependencies } from "./visit-task-context";
import { readVisitTaskSource, readVisitReportTaskSource } from "../../api/copilot/tasks/visit-detail";

function value<T>(result: RuleResult<T>): T { if (!result.ok) throw Error(result.violations[0]?.code ?? "visit_task_refused"); return result.value; }
function demand(condition: unknown, code: string): asserts condition { if (!condition) throw Error(code); }
const base = (session: AppSession) => ({ workspaceId: session.workspaceId, sub: session.user.sub, holder: session.authz, entitlement: session.entitlement });
function requireWrite(session: AppSession) { demand(can(session.authz, session.entitlement, "account.interaction.record", "data").allowed, "permission_denied"); }

async function validatePlan(session: AppSession, accountId: string, plan: VisitPlanContent, deps: VisitTaskDependencies) {
  const customer = value(await getAccountDetail({ ...base(session), store: session.stores.account() }, accountId));
  demand(plan.attendees.every(person => !person.contactId || customer.contacts.some(contact => contact.id === person.contactId && contact.status === "active")), "visit_attendee_unavailable");
  for (const id of plan.opportunityIds) demand(value(await getOpportunityDetail({ ...base(session), store: session.stores.pipeline() }, id)).accountId === accountId, "visit_scope_unavailable");
  if (plan.partners.length) {
    const context = visitTaskContext(session, deps), members = await context.members?.();
    demand(members && plan.partners.every(partner => members.some(member => member.sub === partner.memberSub && (member.status === undefined || member.status === "active"))), "visit_member_unavailable");
  }
}

export async function visitTaskConfiguration(session: AppSession, deps: VisitTaskDependencies = {}) {
  demand(can(session.authz, session.entitlement, "account.view", "data").allowed, "permission_denied");
  const writable = can(session.authz, session.entitlement, "account.interaction.record", "data").allowed;
  return { actions: writable ? [...VISIT_TASK_ACTIONS].filter(action => action !== "publish_report" || canDecideProposal(session.authz, session.entitlement, "account.visit.review").allowed) : [],
    operations: { create: "save", save_plan: "save", confirm_plan: "save", feedback: "save", correct_feedback: "save", schedule_action: "save", action_result: "save", publish_report: "publish" },
    analysis: ["prepare", "review"], sourceContract: "visit-task/1", timeZone: "Asia/Shanghai", defaultDurationMinutes: 60,
    planSchema: { schemaVersion: 1, opportunityIds: "Authorized same-customer UUID[]", goals: "{id,text,opportunityId:null|UUID,expectation:full|mostly|partial|explore,expectedResult}[]", attendees: "{contactId:null|UUID,externalName:null|string,roleAtTime:null|string}[]; exactly one contactId/externalName", plannedAt: "ISO instant with offset or null", timeZone: "Asia/Shanghai", durationMinutes: "15..480", mode: "solo|partner", partners: "{memberSub,role}[]", location: "string|null" },
    notes: "Formal native visit commands only. Existing targets are visits; account and actor never change. Action owners are the current user. Feedback/corrections preserve original raw text and exact opportunity scope. Reports generated from formal business sources are separate from private chat; publication requires selected report blockIds and explicit confirmation." };
}

export async function prepareVisitTaskForm(session: AppSession, form: BusinessForm, source: (object: TaskObject) => Promise<TaskSource | null>, access: TaskSource, deps: VisitTaskDependencies = {}): Promise<BusinessForm | null> {
  if (form.module !== "visit") return null;
  validateVisitTaskFields(form.fields, true); requireWrite(session);
  const action = visitTaskAction(form.fields), fields = form.fields;
  demand((action === "create") === (form.targetId === null), "saved_target_required");
  const sources: TaskSource[] = [access];
  const bind = async (object: TaskObject) => { const ref = await source(object); demand(ref, "source_unavailable"); if (!sources.some(row => row.kind === ref.kind && row.id === ref.id)) sources.push(ref); return ref; };
  const context = visitTaskContext(session, deps);
  let baseline: Record<string, unknown>, own: TaskSource | null = null;
  if (action === "create") {
    const accountId = String(fields.accountId);
    await bind({ kind: "account", id: accountId });
    const customer = value(await getAccountDetail({ ...base(session), store: session.stores.account() }, accountId));
    if (fields.sourceVisitId) {
      await bind({ kind: "visit", id: String(fields.sourceVisitId) });
      const previous = value(await readVisit(context, String(fields.sourceVisitId)));
      demand(previous.visit.accountId === accountId, "visit_source_scope");
    }
    if (fields.plan) { const plan = readVisitPlan(fields.plan); await validatePlan(session, accountId, plan, deps); for (const id of plan.opportunityIds) await bind({ kind: "opportunity", id }); }
    baseline = { action, context: { accountId, accountName: customer.account.name, ownerSub: session.user.sub } };
  } else {
    own = await bind({ kind: "visit", id: form.targetId! });
    if (form.baseVersion) demand(form.baseVersion === own.version, "source_changed");
    const bundle = value(await readVisit(context, form.targetId!)), visit = bundle.visit;
    await bind({ kind: "account", id: visit.accountId });
    baseline = { action, context: { accountId: visit.accountId, revision: visit.revision, status: visit.status, currentPlanId: visit.currentPlanId, confirmedPlanId: visit.confirmedPlanId, latestFeedbackId: visit.latestFeedbackId } };
    if (action === "save_plan" || action === "confirm_plan") {
      demand(visit.ownerSub === session.user.sub, "visit_not_owner");
      demand(!visit.latestFeedbackId && ["draft", "scheduled"].includes(visit.status), "visit_plan_frozen");
      const current = bundle.plans.find(row => row.id === visit.currentPlanId);
      if (action === "confirm_plan") demand(current && current.id === fields.planRevisionId && current.kind === "draft", "visit_plan_changed");
      const plan = action === "save_plan" ? readVisitPlan(fields.plan) : readVisitPlan(current!.content, true);
      await validatePlan(session, visit.accountId, plan, deps);
      for (const id of plan.opportunityIds) await bind({ kind: "opportunity", id });
      baseline.plan = current?.content ?? null;
    } else if (action === "feedback" || action === "correct_feedback") {
      demand(!["closed", "cancelled"].includes(visit.status), "visit_finished");
      const correction = action === "correct_feedback";
      demand(correction ? fields.correctsFeedbackId === visit.latestFeedbackId : !visit.latestFeedbackId, "visit_feedback_changed");
      const previous = correction ? bundle.feedback.find(row => row.id === fields.correctsFeedbackId) : undefined;
      if (correction) demand(previous?.createdBySub === session.user.sub, "visit_feedback_not_author");
      const customer = value(await getAccountDetail({ ...base(session), store: session.stores.account() }, visit.accountId));
      const attendees = fields.attendees as { contactId?: string | null }[];
      demand(attendees.every(person => !person.contactId || customer.contacts.some(contact => contact.id === person.contactId && contact.status === "active")), "visit_attendee_unavailable");
      for (const id of fields.opportunityIds as string[]) { demand(value(await getOpportunityDetail({ ...base(session), store: session.stores.pipeline() }, id)).accountId === visit.accountId, "visit_scope_unavailable"); await bind({ kind: "opportunity", id }); }
      if ((fields.memberSubs as string[] | undefined)?.length) {
        const members = await context.members?.();
        demand(members && (fields.memberSubs as string[]).every(sub => members.some(member => member.sub === sub && (member.status === undefined || member.status === "active"))), "visit_member_unavailable");
      }
      baseline.rawNote = previous?.interaction.rawNote ?? null;
    } else if (action === "schedule_action") {
      demand(visit.status !== "cancelled", "visit_finished");
      const plan = bundle.plans.find(row => row.id === fields.planRevisionId && row.kind === "confirmed" && row.id === visit.confirmedPlanId);
      const feedback = bundle.feedback.find(row => row.id === fields.feedbackRevisionId && row.id === visit.latestFeedbackId);
      demand(plan || feedback, "visit_action_basis_changed");
      const ids = plan?.content.opportunityIds ?? feedback!.opportunityIds;
      demand(fields.opportunityId == null || ids.includes(String(fields.opportunityId)), "visit_action_outside_scope");
      baseline.context = { ...baseline.context as object, ownerSub: session.user.sub };
    } else if (action === "action_result") {
      const target = bundle.actions.find(row => row.id === fields.actionId);
      demand(target, "not_found"); demand(target.ownerSub === session.user.sub, "visit_action_not_owner"); demand(!target.result, "visit_action_already_done");
      demand(Date.parse(String(fields.occurredAt)) <= Date.now(), "occurred_in_future");
      baseline.actionId = target.id; baseline.result = null;
    } else {
      const report = value(await readVisitAdviceReport(visitTaskAdviceContext(session, deps), String(fields.reportId)));
      demand(report.visitId === visit.id && report.current, "visit_advice_sources_changed");
      demand(canDecideProposal(session.authz, session.entitlement, report.capability).allowed, "permission_denied");
      const ids = fields.blockIds as string[], selected = report.content.blocks.filter(row => ids.includes(row.id));
      demand(selected.length === ids.length && (selected.length > 0 || report.content.blocks.length === 0), "visit_advice_invalid_selection");
      demand(fields.targetOpportunityId == null || (report.opportunityIds.includes(String(fields.targetOpportunityId)) && selected.every(block => block.opportunityId === fields.targetOpportunityId)), "visit_advice_invalid_scope");
      await bind({ kind: "visit_report", id: report.id });
      baseline.reportId = report.id; baseline.blockIds = []; baseline.targetOpportunityId = null;
      baseline.context = { ...baseline.context as object, reportCapability: report.capability, reportFingerprint: report.sourceFingerprint };
    }
  }
  for (const ref of sources) { const current = await source(ref); demand(current && current.version === ref.version, "source_changed"); }
  return { ...form, baseVersion: own?.version ?? null, sources, baseline };
}

/** Called only inside the existing exact proposal/grant/receipt transaction.
 * The step ID is also the native command idempotency key; never model input. */
export async function writeVisitTaskForm(session: AppSession, form: BusinessForm, operation: "save" | "publish", stepId: string, deps: VisitTaskDependencies = {}): Promise<TaskObject | null> {
  if (form.module !== "visit") return null;
  validateVisitTaskFields(form.fields, true); demand(visitTaskOperation(form.fields) === operation, "operation_not_registered"); requireWrite(session);
  const action = visitTaskAction(form.fields), { action: _action, ...fields } = form.fields, context = visitTaskContext(session, deps);
  if (action === "create") {
    demand(form.targetId === null, "operation_not_registered");
    const result = value(await createVisit(context, { ...fields, requestId: stepId }));
    return { kind: "visit", id: result.visit.id };
  }
  demand(form.targetId, "saved_target_required");
  const bundle = value(await readVisit(context, form.targetId));
  // Native revision is sealed in preparation. Replaying the same exact step
  // reaches native receipt deduplication; new commands never silently rebase.
  const expected = (form.baseline?.context as { revision?: unknown } | undefined)?.revision;
  demand(Number.isSafeInteger(expected), "form_not_prepared");
  const input = { ...fields, requestId: stepId, revision: expected };
  if (action === "save_plan") value(await saveVisitPlan(context, form.targetId, input));
  else if (action === "confirm_plan") value(await confirmVisitPlan(context, form.targetId, input));
  else if (action === "feedback" || action === "correct_feedback") value(await recordVisitFeedback(context, form.targetId, input));
  else if (action === "schedule_action") value(await scheduleVisitAction(context, form.targetId, input));
  else if (action === "action_result") value(await recordVisitActionResult(context, form.targetId, input));
  else {
    demand(bundle.visit.revision === expected, "visit_conflict");
    const report = value(await readVisitAdviceReport(visitTaskAdviceContext(session, deps), String(fields.reportId)));
    demand(report.visitId === form.targetId, "not_found");
    value(await publishVisitAdvice(visitTaskAdviceContext(session, deps), { ...fields, requestId: stepId }));
  }
  return { kind: "visit", id: form.targetId };
}

export type VisitTaskControl = ExecutionControl & Pick<AtlasContext,"observeTransport">;
export interface VisitTaskAnalysisInput { visitId: string; type: "prepare" | "review"; feedbackRevisionId?: string }
export async function runVisitTaskAdvice(session: AppSession, input: VisitTaskAnalysisInput, deps: VisitTaskDependencies = {}, modelDeps: VisitAdviceDeps = { atlasClient: new AtlasClient(), runosClient: new RunosClient() }, control: VisitTaskControl = {}) {
  demand(input && typeof input === "object" && !Array.isArray(input) && Object.keys(input).every(key => ["visitId", "type", "feedbackRevisionId"].includes(key)) && ["prepare", "review"].includes(input.type), "invalid_visit_analysis");
  checkExecution(control);
  const before = await readVisitTaskSource(session, { kind: "visit", id: input.visitId }, deps); demand(before, "source_unavailable");
  const context = visitTaskAdviceContext(session, deps), bundle = value(await readVisit(context, input.visitId));
  demand(input.type === "review" || input.feedbackRevisionId === undefined, "invalid_visit_analysis");
  if (input.type === "review") demand(bundle.visit.latestFeedbackId && (input.feedbackRevisionId === undefined || input.feedbackRevisionId === bundle.visit.latestFeedbackId), "visit_feedback_changed");
  context.subjectToken = (await session.accessToken()) ?? undefined;
  demand(context.subjectToken, "member_token_required");
  // Source refresh may reconstruct a read-only context. Preserve only this
  // session's current OBO token on refresh; no service-token fallback exists.
  const refresh = context.refresh;
  if (refresh) context.refresh = async () => { const next = await refresh(); if (!next) return null; next.subjectToken = (await session.accessToken()) ?? undefined; return next; };
  const withControl = (ctx: AtlasContext): AtlasContext => ({ ...ctx, ...control,
    deadlineAt: Math.min(ctx.deadlineAt ?? Infinity, control.deadlineAt ?? Infinity) === Infinity ? undefined : Math.min(ctx.deadlineAt ?? Infinity, control.deadlineAt ?? Infinity) });
  const controlledDeps: VisitAdviceDeps = { ...modelDeps, atlasClient: { chat: (profile, request, ctx) => modelDeps.atlasClient.chat(profile, request, withControl(ctx)),
    routeFor: modelDeps.atlasClient.routeFor ? (profile, ctx) => modelDeps.atlasClient.routeFor(profile, withControl(ctx)) : undefined } as AtlasClient };
  checkExecution(control);
  const result = await runVisitAdvice(context, { visitId: input.visitId, capability: input.type === "prepare" ? "account.visit.prepare" : "account.visit.review" }, controlledDeps);
  checkExecution(control);
  const generated = value(result);
  const parent = await readVisitTaskSource(session, { kind: "visit", id: input.visitId }, deps);
  demand(parent && parent.version === before.version, "source_changed");
  const object: TaskObject = { kind: "visit_report", id: generated.report.id };
  const reportSource = await readVisitReportTaskSource(session, object, deps); demand(reportSource, "source_unavailable");
  return { status: "visit_report_ready", object, report: { id: generated.report.id, visitId: generated.report.visitId, capability: generated.report.capability,
    current: true, blockIds: generated.report.content.blocks.map(row => row.id), opportunityIds: generated.report.opportunityIds },
    sources: [parent, reportSource], cached: generated.cached, saved: true, published: false,
    note: "A formal report was generated from authorized visit sources. Private task chat was not copied. Read report blocks and explicitly select publish_report before team publication." };
}

export async function visitTaskReviewCatalog(session: AppSession, form: BusinessForm, deps: VisitTaskDependencies = {}) {
  if (form.module !== "visit") return null;
  const accountId = form.targetId ? value(await readVisit(visitTaskContext(session, deps), form.targetId)).visit.accountId : String(form.fields.accountId ?? "");
  if (!accountId) return { contacts: [], opportunities: [], reports: [] };
  const account = value(await getAccountDetail({ ...base(session), store: session.stores.account() }, accountId));
  const bundle = form.targetId ? value(await readVisit(visitTaskContext(session, deps), form.targetId)) : null;
  const reports = bundle ? value(await listVisitAdviceReports(visitTaskAdviceContext(session, deps), bundle.visit.id)) : [];
  let members: { sub: string; name: string; status?: string }[] = [], membersAvailable = true;
  try { members = (await visitTaskContext(session, deps).members?.() ?? []).map(row => ({ ...row, name: "name" in row && typeof row.name === "string" ? row.name : row.sub })); } catch { membersAvailable = false; }
  if (!members.some(row => row.sub === session.user.sub)) members.unshift({ sub: session.user.sub, name: session.user.displayName ?? session.user.sub, status: "active" });
  const opportunities = can(session.authz, session.entitlement, "pipeline.view", "data").allowed ? await session.stores.pipeline().listOpportunities(session.workspaceId, { accountId, includeClosed: true }) : [];
  return { subject:bundle?.visit.subject,account: { id: account.account.id, name: account.account.name }, contacts: account.contacts.filter(row => row.status === "active"),
    opportunities: opportunities.map(row => ({ id: row.id, name: row.name })), members: members.filter(row => row.status === undefined || row.status === "active"), membersAvailable,
    currentPlan: bundle?.plans.find(row => row.id === bundle.visit.currentPlanId) ?? null,
    confirmedPlan: bundle?.plans.find(row => row.id === bundle.visit.confirmedPlanId) ?? null,
    latestFeedback: bundle?.feedback.find(row => row.id === bundle.visit.latestFeedbackId) ?? null,
    actions: bundle?.actions ?? [], reports: reports.map(row => ({ id: row.id, capability: row.capability, current: row.current, content: row.content,
      plan: bundle?.plans.find(plan => plan.id === row.planRevisionId)?.content ?? null, createdAt: row.createdAt.toISOString(),
      blocks: row.content.blocks.map(block => ({ id: block.id, opportunityId: block.opportunityId, goalId: block.goalId })) })) };
}
