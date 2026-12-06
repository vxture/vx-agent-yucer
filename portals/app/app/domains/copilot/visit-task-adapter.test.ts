import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import type { AppSession } from "../../(app)/lib/session";
import { PERM_CODES } from "../../authz/catalog";
import { scopeAccountStore, scopePipelineStore } from "../../authz/scoped-stores";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { InMemoryAccountStore, type AccountRecord, type ContactRecord } from "../account/store";
import { InMemoryFieldStore } from "../account/field-store";
import { InMemoryVisitStore, type VisitReceipt } from "../account/visit-store";
import { readVisit, type VisitContext } from "../account/visit-service";
import type { VisitPlanContent } from "../account/lib/visit";
import { InMemoryPipelineStore, type OpportunityRecord } from "../pipeline/store";
import { InMemoryCopilotStore } from "./store";
import { InMemoryVisitAdviceReportStore } from "./visit-advice-store";
import { loadVisitAdviceSnapshot } from "./visit-advice-source";
import { visitTaskAdviceContext, visitTaskContext, type VisitTaskDependencies } from "./visit-task-context";
import { prepareVisitTaskForm, writeVisitTaskForm, runVisitTaskAdvice } from "./visit-task-adapter";
import { validateVisitTaskFields, VISIT_TASK_ACTIONS } from "./lib/visit-task-form";
import type { BusinessForm, FormModule } from "./lib/business-form";
import type { TaskObject, TaskSource } from "./lib/task-contract";
import { readBusinessDetailSource } from "../../api/copilot/tasks/business-detail";
import { queryVisitTask, readVisitTaskSnapshot, readVisitTaskSource, readVisitReportTaskSource } from "../../api/copilot/tasks/visit-detail";
import { accessSource } from "../../api/copilot/tasks/business";
import type { AtlasClient, AtlasContext } from "../../agent/atlas/client";
import type { ChatRequest } from "../../agent/atlas/types";
import type { RunosClient } from "../../agent/runos/client";
import type { VisitAdvice, VisitAdviceInput } from "./lib/visit-advice";
import { BUSINESS_QUERY_TOKENS } from "./lib/business-query";
import { estimateTokens } from "../../agent/orchestrator/prompt";
import { unwrap } from "../shared/result";
import { InMemoryTaskStore } from "./task-store";
import { createPrivateTask, readPrivateTask, runPrivateTaskTurn, type TaskContext } from "./task-service";
import { ExecutionDeadlineError } from "../../agent/deadline";

function fixture(visits = new InMemoryVisitStore()) {
  const ws = randomUUID(), accountId = randomUUID(), otherAccountId = randomUUID(), a = randomUUID(), b = randomUUID(), person = randomUUID();
  const accounts = new InMemoryAccountStore(), pipeline = new InMemoryPipelineStore(), field = new InMemoryFieldStore(), copilot = new InMemoryCopilotStore(), reports = new InMemoryVisitAdviceReportStore();
  const account = (id: string): AccountRecord => ({ id, workspaceId: ws, name: `Customer ${id}`, accountNo: "ACC-01", ownerSub: "alice", tier: "standard", status: "prospect", industryId: null, industry: null, customerTypeId: null, customerType: null, customerSizeId: null, customerSize: null, customerNatureId: null, customerNature: null, region: null, province: null, segmentId: null, healthScore: null, creditCode: null, website: null, employeeCount: null, parentId: null });
  const contact: ContactRecord = { id: person, workspaceId: ws, accountId, name: "Alex", title: "Manager", department: "IT", email: null, mobile: null, wechat: null, status: "active", sortOrder: 0 };
  accounts.seed({ accounts: [account(accountId), account(otherAccountId)], contacts: [contact] });
  const deal = (id: string, name: string): OpportunityRecord => ({ id, workspaceId: ws, accountId, name, opportunityNo: name, ownerSub: "alice", requirement: `Requirement ${name}`, stage: "qualify", forecastCategory: "pipeline", amount: null, currency: "CNY", probability: null, expectedCloseAt: null, closedAt: null, status: "open", sourceProjectId: null, createdAt: new Date(), planId: null, campaignId: null, territoryId: null, contractTypeId: null, businessFormId: null });
  const dealA = deal(a, "Equipment"), dealB = deal(b, "Knowledge"); pipeline.seed([dealA, dealB]);
  const session = { workspaceId: ws, user: { sub: "alice", activeOrg: "tenant" }, accessToken: async () => "current-member-obo", scope: { kind: "workspace" },
    authz: { permissions: new Set(PERM_CODES) }, entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: ws, product: "yucer", tier: "enterprise" },
    stores: { account: () => scopeAccountStore(accounts, session.scope), pipeline: () => scopePipelineStore(pipeline, session.scope, session.user.sub) } } as unknown as AppSession;
  const deps: VisitTaskDependencies = { visits, field, reports, copilot, members: async () => [{ sub: "alice", status: "active" }, { sub: "partner", status: "active" }] };
  const source = (object: TaskObject): Promise<TaskSource | null> => object.kind === "visit" ? readVisitTaskSource(session, object, deps) : object.kind === "visit_report" ? readVisitReportTaskSource(session, object, deps) : object.kind === "access" ? Promise.resolve(accessSource(session)) : readBusinessDetailSource(session, object, { field });
  const plan: VisitPlanContent = { schemaVersion: 1, opportunityIds: [a, b], goals: [{ id: randomUUID(), text: "Confirm pilot scope", opportunityId: a, expectation: "mostly", expectedResult: "Name the data owner" }, { id: randomUUID(), text: "Explore access", opportunityId: b, expectation: "explore", expectedResult: "List unresolved access checks" }], attendees: [{ contactId: person, externalName: null, roleAtTime: "Technical evaluator" }], plannedAt: "2026-12-10T06:00:00Z", timeZone: "Asia/Shanghai", durationMinutes: 60, mode: "solo", partners: [], location: null };
  const form = (targetId: string | null, fields: Record<string, unknown>): BusinessForm => ({ module: "visit" as FormModule, targetId, fields, manualFields: [], sources: [], baseVersion: null });
  const prepare = async (targetId: string | null, fields: Record<string, unknown>) => (await prepareVisitTaskForm(session, form(targetId, fields), source, accessSource(session), deps))!;
  const write = async (targetId: string | null, fields: Record<string, unknown>, stepId = randomUUID()) => { const prepared = await prepare(targetId, fields); return (await writeVisitTaskForm(session, prepared, fields.action === "publish_report" ? "publish" : "save", stepId, deps))!; };
  const create = () => write(null, { action: "create", accountId, subject: "Joint customer visit", plan });
  const bundle = (id: string) => readVisit(visitTaskContext(session, deps), id).then(unwrap);
  const feedback = (extra: Record<string, unknown> = {}) => ({ action: "feedback", occurredAt: new Date().toISOString(), channel: "visit", rawNote: "Equipment: Customer named the pilot data owner.\nKnowledge: Access scope remains exploratory.", attendees: plan.attendees, opportunityIds: [a, b], ...extra });
  const query = (id: string, section: string, extra: Record<string, unknown> = {}) => queryVisitTask(session, { id, section, ...extra }, accessSource(session), deps);
  return { ws, accountId, otherAccountId, a, b, person, dealA, dealB, accounts, pipeline, field, copilot, reports, visits, deps, source, session, plan, form, prepare, write, create, bundle, feedback, query };
}
function output(input: VisitAdviceInput, review: boolean): VisitAdvice {
  const envelope = { schemaVersion: 1 as const, visitId: input.visitId, accountId: input.account.id, planRevision: input.planRevision, feedbackRevision: input.feedbackRevision };
  if (!review) return { ...envelope, capability: "account.visit.prepare", blocks: input.goals.map(goal => ({ id: `goal-preparation:${goal.id}`, type: "goal-preparation", schemaVersion: 1, goalId: goal.id, opportunityId: goal.opportunityId, attendeeIds: input.attendees.map(row => row.id), focus: ["Confirm the next practical step"], opening: "Please explain the current process.", questions: ["Who confirms the next step?"], prepare: ["Bring the checklist"], fallback: "Record the unknown items", sources: [] })) };
  return { ...envelope, capability: "account.visit.review", blocks: input.goals.map(goal => { const evidence = input.feedback.find(row => row.goalIds.includes(goal.id)); return { id: `goal-comparison:${goal.id}`, type: "goal-comparison", schemaVersion: 1, goalId: goal.id, opportunityId: goal.opportunityId, actual: goal.expectation === "explore" ? "explored" : "mostly", summary: "The data contact is known; access checks remain unresolved.", evidence: evidence ? [{ sourceId: evidence.id, sourceRevision: evidence.revision, quote: evidence.text }] : [] }; }), positive: [], gaps: [], mistakes: [], uncertain: [], actions: [] };
}
function model(f: ReturnType<typeof fixture>, visitId: string, review = false, beforeReply?: () => Promise<void>) {
  const requests: ChatRequest[] = [], contexts: AtlasContext[] = [];
  const deps = { atlasClient: { chat: async (_profile: unknown, request: ChatRequest, ctx: AtlasContext) => {
    requests.push(request); contexts.push(ctx);
    const source = unwrap(await loadVisitAdviceSnapshot(visitTaskContext(f.session, f.deps), visitId, review ? "account.visit.review" : "account.visit.prepare"));
    await beforeReply?.();
    return { id: randomUUID(), message: { role: "assistant", content: JSON.stringify(output(source.input, review)) }, modelCode: "test-model", usage: { promptTokens: 1, completionTokens: 1, totalTokens: 2 } };
  } } as unknown as AtlasClient, runosClient: { discover: async () => assert.fail("snapshot reports must not discover tools") } as unknown as RunosClient,
    advisorMeter: { admit: () => ({ ok: true as const }), record: async (_workspace: string, id: string) => id } };
  return { deps, requests, contexts };
}

test("visit command contracts reject mixed actions, caller authority and invalid structured inputs", () => {
  for (const fields of [{ action: "feedback", ownerSub: "other" }, { action: "feedback", revision: 8 }, { action: "create", requestId: randomUUID() }, { action: "save_plan", rawNote: "Mixed" }, { action: "action_result", result: "", actionId: randomUUID(), occurredAt: new Date().toISOString() }, { action: "schedule_action", statement: "Follow up", dueAt: new Date().toISOString() }, { action: "feedback", channel: "unknown" }, { action: "publish_report", blockIds: ["same", "same"] }]) assert.throws(() => validateVisitTaskFields(fields, true));
  assert.deepEqual(VISIT_TASK_ACTIONS, ["create", "save_plan", "confirm_plan", "feedback", "correct_feedback", "schedule_action", "action_result", "publish_report"]);
});

test("private preparation does not write; create, plan save and confirmation call native revisioned commands", async () => {
  const f = fixture(), prepared = await f.prepare(null, { action: "create", accountId: f.accountId, subject: "Visit", plan: f.plan });
  assert.equal((await f.visits.list(f.ws)).length, 0);
  const step = randomUUID(), created = (await writeVisitTaskForm(f.session, prepared, "save", step, f.deps))!;
  assert.deepEqual(await writeVisitTaskForm(f.session, prepared, "save", step, f.deps), created);
  assert.equal((await f.visits.list(f.ws)).length, 1);
  await f.write(created.id, { action: "save_plan", plan: { ...f.plan, durationMinutes: 90 } });
  const current = await f.bundle(created.id);
  assert.equal(current.plans.length, 2); assert.equal(current.visit.revision, 2);
  await f.write(created.id, { action: "confirm_plan", planRevisionId: current.visit.currentPlanId });
  const confirmed = await f.bundle(created.id);
  assert.equal(confirmed.visit.status, "scheduled"); assert.equal(confirmed.plans.at(-1)!.kind, "confirmed");
  assert.equal((await f.field.listInteractions(f.ws)).length, 0);
  await assert.rejects(writeVisitTaskForm(f.session, prepared, "publish", randomUUID(), f.deps), /operation_not_registered/);
});

test("feedback and author corrections append original text with exact multi-deal scope and freeze pre-visit goals", async () => {
  const f = fixture(), created = await f.create();
  const before = await f.bundle(created.id);
  await f.write(created.id, { action: "confirm_plan", planRevisionId: before.visit.currentPlanId });
  const firstInput = f.feedback(), step = randomUUID(), prepared = await f.prepare(created.id, firstInput);
  await writeVisitTaskForm(f.session, prepared, "save", step, f.deps);
  await writeVisitTaskForm(f.session, prepared, "save", step, f.deps);
  let current = await f.bundle(created.id);
  assert.equal(current.feedback.length, 1); assert.equal(current.feedback[0]!.interaction.rawNote, firstInput.rawNote);
  assert.deepEqual(current.feedback[0]!.opportunityIds, [f.a, f.b]); assert.equal(current.feedback[0]!.interaction.opportunityId, null);
  assert.equal(current.feedback[0]!.planRevisionId, current.visit.confirmedPlanId);
  await assert.rejects(f.prepare(created.id, { action: "save_plan", plan: f.plan }), /visit_plan_frozen/);
  await assert.rejects(f.prepare(created.id, f.feedback()), /visit_feedback_changed/);
  const original = current.feedback[0]!, next = f.feedback({ action: "correct_feedback", correctsFeedbackId: original.id, rawNote: "Corrected exact source for Equipment.", opportunityIds: [f.a] });
  await f.write(created.id, next); current = await f.bundle(created.id);
  assert.equal(current.feedback.length, 2); assert.equal(current.feedback[0]!.interaction.rawNote, firstInput.rawNote);
  assert.equal(current.feedback[1]!.interaction.correctsInteractionId, original.interactionId);
  assert.deepEqual(current.feedback[1]!.opportunityIds, [f.a]);
  const page = await f.query(created.id, "feedback");
  assert.equal(page.returnedCount, 2); assert.ok(JSON.stringify(page).includes("correctsFeedbackId"));
  f.session.user.sub = "other";
  await assert.rejects(f.prepare(created.id, { ...next, correctsFeedbackId: current.visit.latestFeedbackId }), /visit_feedback_not_author/);
});

test("internal visit actions and results do not silently create customer commitments", async () => {
  const f = fixture(), created = await f.create(); await f.write(created.id, f.feedback());
  let current = await f.bundle(created.id);
  await f.write(created.id, { action: "schedule_action", statement: "Prepare the access checklist", dueAt: "2026-12-10T06:00:00Z", opportunityId: f.b, feedbackRevisionId: current.visit.latestFeedbackId });
  current = await f.bundle(created.id);
  assert.equal(current.actions.length, 1); assert.equal(current.actions[0]!.ownerSub, "alice"); assert.equal(current.actions[0]!.opportunityId, f.b);
  await f.write(created.id, { action: "action_result", actionId: current.actions[0]!.id, result: "Checklist prepared and reviewed", occurredAt: new Date().toISOString() });
  current = await f.bundle(created.id); assert.equal(current.actions[0]!.status, "done");
  assert.equal((await f.field.listCommitments(f.ws)).length, 0);
  await assert.rejects(f.prepare(created.id, { action: "action_result", actionId: current.actions[0]!.id, result: "Duplicate", occurredAt: new Date().toISOString() }), /visit_action_already_done/);
});

test("native changes after preparation refuse stale visit revisions instead of silently replacing human work", async () => {
  const f = fixture(), created = await f.create(), first = await f.prepare(created.id, { action: "save_plan", plan: { ...f.plan, durationMinutes: 90 } });
  await f.write(created.id, { action: "save_plan", plan: { ...f.plan, durationMinutes: 120 } });
  await assert.rejects(writeVisitTaskForm(f.session, first, "save", randomUUID(), f.deps), /visit_conflict/);
  assert.equal((await f.bundle(created.id)).plans.at(-1)!.content.durationMinutes, 120);
});

test("formal prepare/review analysis uses current member OBO and deadline, creates immutable report refs without private chat", async () => {
  const f = fixture(), created = await f.create(), before = await readVisitTaskSource(f.session, created, f.deps);
  const privateSession = await f.copilot.createSession(f.ws, { actorSub: "alice", subjectType: "account", subjectId: f.accountId });
  await f.copilot.appendMessage(f.ws, { sessionId: privateSession.id, role: "user", content: "DO_NOT_COPY_PRIVATE_TASK_CHAT" });
  const scripted = model(f, created.id), deadlineAt = Date.now() + 60000;
  const generated = await runVisitTaskAdvice(f.session, { visitId: created.id, type: "prepare" }, f.deps, scripted.deps, { deadlineAt });
  assert.equal(generated.object.kind, "visit_report"); assert.equal(generated.saved, true); assert.equal(generated.published, false);
  assert.equal(scripted.contexts[0]!.subjectToken, "current-member-obo"); assert.equal(scripted.contexts[0]!.deadlineAt, deadlineAt);
  assert.ok(!JSON.stringify(scripted.requests).includes("DO_NOT_COPY_PRIVATE_TASK_CHAT"));
  assert.deepEqual(await readVisitTaskSource(f.session, created, f.deps), before);
  assert.ok(generated.sources.some(row => row.kind === "visit_report"));
  assert.equal((await f.reports.publications(f.ws, { visitId: created.id })).length, 0);
  const reports = await f.query(created.id, "reports");
  assert.equal(reports.returnedCount, 1); assert.ok(reports.sources.some(row => row.kind === "visit_report"));
  assert.deepEqual(await readVisitReportTaskSource(f.session, generated.object, f.deps), generated.sources.find(row => row.kind === "visit_report"));
  await assert.rejects(runVisitTaskAdvice(f.session, { visitId: created.id, type: "review" }, f.deps, scripted.deps), /visit_feedback_changed/);
  f.session.accessToken = async () => null;
  await assert.rejects(runVisitTaskAdvice(f.session, { visitId: created.id, type: "prepare" }, f.deps, scripted.deps), /member_token_required/);
  assert.equal(scripted.requests.length, 1);
});

test("explicit report publication selects exact blocks and target deal; stale reports cannot become team material", async () => {
  const f = fixture(), created = await f.create(), before = await f.bundle(created.id);
  await f.write(created.id, { action: "confirm_plan", planRevisionId: before.visit.currentPlanId });
  await f.write(created.id, f.feedback());
  const current = await f.bundle(created.id), scripted = model(f, created.id, true);
  const generated = await runVisitTaskAdvice(f.session, { visitId: created.id, type: "review", feedbackRevisionId: current.visit.latestFeedbackId! }, f.deps, scripted.deps);
  const report = (await f.reports.report(f.ws, generated.object.id))!;
  const block = report.content.blocks.find(row => row.opportunityId === f.a)!;
  await assert.rejects(f.prepare(created.id, { action: "publish_report", reportId: report.id, blockIds: [block.id], targetOpportunityId: f.b }), /visit_advice_invalid_scope/);
  const prepared = await f.prepare(created.id, { action: "publish_report", reportId: report.id, blockIds: [block.id], targetOpportunityId: f.a });
  await assert.rejects(writeVisitTaskForm(f.session, prepared, "save", randomUUID(), f.deps), /operation_not_registered/);
  const step = randomUUID(); await writeVisitTaskForm(f.session, prepared, "publish", step, f.deps); await writeVisitTaskForm(f.session, prepared, "publish", step, f.deps);
  const published = await f.reports.publications(f.ws, { visitId: created.id });
  assert.equal(published.length, 1); assert.deepEqual(published[0]!.blockIds, [block.id]); assert.equal(published[0]!.targetOpportunityId, f.a);
  assert.equal(published[0]!.content.blocks.length, 1); assert.ok(!JSON.stringify(published[0]!.content).includes(f.plan.goals[1]!.id));
  await f.accounts.updateAccount(f.ws, f.accountId, { name: "Human updated customer name" });
  const stale = await f.query(created.id, "reports", { recordId: report.id, fields: ["current"] });
  assert.deepEqual(stale.records[0]!.record, { current: false });
  await assert.rejects(f.prepare(created.id, { action: "publish_report", reportId: report.id, blockIds: [block.id], targetOpportunityId: f.a }), /visit_advice_sources_changed/);
});

test("formal multi-deal history, derived reports and original feedback all refuse after one historical scope is revoked", async () => {
  const f = fixture(), created = await f.create(); await f.write(created.id, f.feedback());
  const initial = await readVisitTaskSnapshot(f.session, created.id, f.deps); assert.ok(initial);
  f.pipeline.seed([{ ...f.dealB, ownerSub: "another-owner" }]); f.session.scope = { kind: "own", sub: "alice", accountIds: [] };
  assert.equal(await readVisitTaskSnapshot(f.session, created.id, f.deps), null);
  const unreadable = await f.query(created.id, "feedback"); assert.equal("status" in unreadable && unreadable.status, "unavailable"); assert.equal(unreadable.matchedCount, null);
  const list = await queryVisitTask(f.session, { accountId: f.accountId }, accessSource(f.session), f.deps); assert.equal(list.returnedCount, 0);
  await assert.rejects(f.prepare(created.id, { action: "save_plan", plan: f.plan }), /source_unavailable/);
});

test("long formal feedback is pageable to the end with stable parent versions and explicit history attribution", async () => {
  const f = fixture(), created = await f.create(), raw = "\u539f\u59cb\u53cd\u9988. ".repeat(1000); await f.write(created.id, f.feedback({ rawNote: raw }));
  const current = await f.bundle(created.id), recordId = current.feedback[0]!.id; let textOffset: number | null = 0, text = "";
  const source = await readVisitTaskSource(f.session, created, f.deps);
  while (textOffset !== null) {
    const page = await f.query(created.id, "feedback", { recordId, fields: ["interaction.rawNote"], textOffset });
    assert.ok(estimateTokens(JSON.stringify(page)) <= BUSINESS_QUERY_TOKENS);
    const row = page.records[0]!; text += (row.record as Record<string, string>)["interaction.rawNote"]; assert.deepEqual(row.source, source); textOffset = row.textPage!.nextOffset;
  }
  assert.equal(text, raw);
  const unsupported = await f.query(created.id, "unregistered_private_chat"); assert.equal("status" in unsupported && unsupported.status, "unsupported");
});

test("native feedback receipt failure rolls back original evidence and revision together", async () => {
  class FailingVisits extends InMemoryVisitStore { fail = false; override async appendReceipt(receipt: VisitReceipt) { if (this.fail) throw Error("injected_receipt_failure"); return super.appendReceipt(receipt); } }
  const visits = new FailingVisits(), f = fixture(visits), created = await f.create(), prepared = await f.prepare(created.id, f.feedback());
  visits.fail = true; await assert.rejects(writeVisitTaskForm(f.session, prepared, "save", randomUUID(), f.deps), /injected_receipt_failure/);
  assert.equal((await f.bundle(created.id)).visit.revision, 1); assert.equal((await f.field.listInteractions(f.ws)).length, 0);
});

test("a report generated while its formal source changes is not returned as valid task material", async () => {
  const f = fixture(), created = await f.create(), scripted = model(f, created.id, false, async () => { await f.accounts.updateAccount(f.ws, f.accountId, { name: "Customer renamed during generation" }); });
  await assert.rejects(runVisitTaskAdvice(f.session, { visitId: created.id, type: "prepare" }, f.deps, scripted.deps), /visit_advice_sources_changed/);
  assert.equal((await f.reports.reports(f.ws, created.id)).length, 0);
});

test("visit source backend failures remain recoverable and do not become empty facts or replacement source versions", async () => {
  const f = fixture(), created = await f.create(), before = await readVisitTaskSource(f.session, created, f.deps), load = f.visits.load.bind(f.visits);
  f.visits.load = async () => { throw Error("backend unavailable"); };
  await assert.rejects(readVisitTaskSource(f.session, created, f.deps), /backend unavailable/);
  const page = await f.query(created.id, "record"); assert.equal("status" in page && page.status, "unavailable"); assert.equal(page.matchedCount, null);
  assert.deepEqual(page.sources, [accessSource(f.session)]);
  f.visits.load = load; assert.deepEqual(await readVisitTaskSource(f.session, created, f.deps), before);
});

test("visit analysis refuses expired outer deadlines before calling the model", async () => {
  const f = fixture(), created = await f.create(), scripted = model(f, created.id);
  await assert.rejects(runVisitTaskAdvice(f.session, { visitId: created.id, type: "prepare" }, f.deps, scripted.deps, { deadlineAt: Date.now() - 1 }), ExecutionDeadlineError);
  assert.equal(scripted.requests.length, 0); assert.equal((await f.reports.reports(f.ws, created.id)).length, 0);
});

test("the continuous task tool calls the formal visit analysis service and binds only actual report references", async () => {
  const f = fixture(), created = await f.create(), scripted = model(f, created.id), store = new InMemoryTaskStore();
  let outerCalls = 0, analysisCalls = 0;
  const c: TaskContext = { workspaceId: f.ws, sub: "alice", holder: f.session.authz, entitlement: f.session.entitlement, store,
    sessions: f.copilot, source: f.source, refresh: async () => c,
    business: { access: accessSource(f.session), query: input => queryVisitTask(f.session, input, accessSource(f.session), f.deps),
      prepare: async form => (await prepareVisitTaskForm(f.session, form, f.source, accessSource(f.session), f.deps))!,
      analyzeVisit: async (input, control) => { analysisCalls++; return runVisitTaskAdvice(f.session, input as unknown as Parameters<typeof runVisitTaskAdvice>[1], f.deps, scripted.deps, control); } } };
  const task = unwrap(await createPrivateTask(c, { goal: "Prepare this visit using formal business sources", requestId: randomUUID(), targets: [created] }));
  const result = await runPrivateTaskTurn(c, task.id, { revision: task.revision, requestId: randomUUID(), question: "Generate the preparation report" }, {
    tenantId: "tenant", subjectToken: "current-member-obo", atlasClient: { chat: async () => {
      outerCalls++;
      return { id: randomUUID(), message: outerCalls === 1 ? { role: "assistant", content: "", toolCalls: [{ id: "visit-analysis", name: "request_visit_analysis", arguments: { visitId: created.id, type: "prepare" } }] } : { role: "assistant", content: "The formal report is ready for review; no team publication occurred." }, usage: { promptTokens: 1, completionTokens: 1, totalTokens: 2 } };
    } } as unknown as AtlasClient, runosClient: { findCapabilities: async () => [] } as unknown as RunosClient,
    meter: { admit: () => ({ ok: true as const }), record: async () => "recorded" } });
  assert.equal(result.ok, true); assert.equal(analysisCalls, 1); assert.equal(scripted.requests.length, 1);
  const saved = unwrap(await readPrivateTask(c, task.id));
  assert.ok(saved.references.some(row => row.kind === "visit_report")); assert.ok(saved.references.some(row => row.kind === "visit"));
  assert.equal((await f.reports.publications(f.ws, { visitId: created.id })).length, 0);
  const report = (await f.reports.reports(f.ws, created.id))[0]!;
  assert.ok(!JSON.stringify(report.input).includes("Generate the preparation report"));
});
