import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { test } from "node:test";
import { Client } from "pg";
import type { AppSession } from "../../(app)/lib/session";
import { PERM_CODES } from "../../authz/catalog";
import { scopeAccountStore, scopePipelineStore } from "../../authz/scoped-stores";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { getAuthzStore } from "../../authz/store";
import { getPrismaClient } from "../../lib/db";
import { createAccount, upsertContact } from "../account/service";
import { createOpportunity } from "../pipeline/service";
import { getAccountStore, getPipelineStore, getFieldStore, getVisitStore, getVisitAdviceReportStore, getCopilotStore, getCatalogStore } from "../shared/registry";
import { readVisit } from "../account/visit-service";
import type { VisitPlanContent } from "../account/lib/visit";
import { unwrap } from "../shared/result";
import { businessBindings, accessSource } from "../../api/copilot/tasks/business";
import { readBusinessDetailSource } from "../../api/copilot/tasks/business-detail";
import { queryVisitTask, readVisitTaskSource, readVisitReportTaskSource } from "../../api/copilot/tasks/visit-detail";
import { prepareVisitTaskForm, runVisitTaskAdvice } from "./visit-task-adapter";
import { visitTaskContext, type VisitTaskDependencies } from "./visit-task-context";
import { loadVisitAdviceSnapshot } from "./visit-advice-source";
import type { VisitAdviceInput, VisitAdvice } from "./lib/visit-advice";
import { mergeForm } from "./lib/business-form";
import { TASK_RULE_VERSION, type TaskObject } from "./lib/task-contract";
import { PrismaTaskStore } from "./task-prisma-store";
import { PrismaCopilotStore } from "./prisma-store";
import type { TaskContext } from "./task-service";
import { executeStep, grantExecution, proposeExecution, readExecutions, type ExecutionContext } from "./execution-service";
import { writeBusinessForm } from "./execution-domain";
import type { AtlasClient } from "../../agent/atlas/client";
import type { RunosClient } from "../../agent/runos/client";

const skip = process.env.DATABASE_URL ? false : "no DATABASE_URL";
async function cleanup(admin: Client, ws: string) {
  await admin.query("BEGIN");
  try {
    await admin.query("SET LOCAL session_replication_role=replica");
    const tables = await admin.query("SELECT c.table_schema,c.table_name FROM information_schema.columns c JOIN information_schema.tables t USING(table_schema,table_name) WHERE c.column_name='workspace_id' AND c.table_schema LIKE 'yucer\\_%' ESCAPE '\\' AND t.table_type='BASE TABLE' ORDER BY c.table_schema,c.table_name");
    for (const row of tables.rows) await admin.query(`DELETE FROM "${row.table_schema}"."${row.table_name}" WHERE workspace_id=$1`, [ws]);
    await admin.query("DELETE FROM local_authz.member WHERE workspace_id=$1", [ws]);
    await admin.query("COMMIT");
  } catch (error) { await admin.query("ROLLBACK"); throw error; }
  finally { await admin.end(); }
}
async function fixture(work: (f: Awaited<ReturnType<typeof setup>>) => Promise<void>) { const f = await setup(); try { await work(f); } finally { await cleanup(f.admin, f.ws); } }
async function setup() {
  const admin = new Client({ connectionString: process.env.TEST_ADMIN_DATABASE_URL ?? process.env.DATABASE_URL }); await admin.connect();
  const ws = randomUUID(), sub = "ai04-visit-owner", accounts = getAccountStore(), pipeline = getPipelineStore();
  try {
    await getAuthzStore().seeMember({ workspaceId: ws, sub, displayName: "AI04 visit owner" });
    const session = { workspaceId: ws, user: { sub, activeOrg: "ai04-test-tenant" }, accessToken: async () => "ai04-test-member-obo", scope: { kind: "workspace" },
      authz: { permissions: new Set(PERM_CODES) }, entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: ws, product: "yucer", tier: "enterprise" },
      stores: { account: () => scopeAccountStore(accounts, session.scope), pipeline: () => scopePipelineStore(pipeline, session.scope, session.user.sub) } } as unknown as AppSession;
    const base = { workspaceId: ws, sub, holder: session.authz, entitlement: session.entitlement };
    const account = unwrap(await createAccount({ ...base, store: accounts }, { name: "AI04 visit customer", region: null, province: null, industryId: null, segmentId: null, customerTypeId: null, customerSizeId: null, customerNatureId: null, creditCode: null, website: null, employeeCount: null }));
    const person = unwrap(await upsertContact({ ...base, store: accounts }, account.id, { name: "AI04 customer attendee", title: "Manager", department: "IT", status: "active", email: null, mobile: null, wechat: null }));
    const deal = (name: string) => createOpportunity({ ...base, store: pipeline, catalog: getCatalogStore() }, { name, accountId: account.id, territoryId: null, ownerSub: sub, requirement: `${name} native requirement`, amount: null, expectedCloseAt: null }).then(unwrap);
    const a = await deal("Equipment"), b = await deal("Knowledge");
    const deps: VisitTaskDependencies = { visits: getVisitStore(), field: getFieldStore(), reports: getVisitAdviceReportStore(), copilot: getCopilotStore(), refresh: async () => session,
      members: async () => [{ sub, name: "AI04 visit owner", status: "active" }] };
    const source = (object: TaskObject) => object.kind === "visit" ? readVisitTaskSource(session, object, deps) : object.kind === "visit_report" ? readVisitReportTaskSource(session, object, deps) : object.kind === "access" ? Promise.resolve(accessSource(session)) : readBusinessDetailSource(session, object);
    const taskStore = new PrismaTaskStore(), scope = { workspaceId: ws, actorSub: sub };
    const bindings = businessBindings(session, source);
    const task: TaskContext = { ...base, store: taskStore, sessions: new PrismaCopilotStore(), source, refresh: async () => task,
      business: { ...bindings, prepare: async form => (await prepareVisitTaskForm(session, form, source, accessSource(session), deps)) ?? bindings.prepare(form) } };
    const execution: ExecutionContext = { task, sessionHash: createHash("sha256").update(ws).digest("hex"), write: (form, operation, stepId) => {
      // writeBusinessForm owns the real dispatch. Visit publication needs the
      // same fresh server session used by native report APIs in this harness.
      return writeBusinessForm(session, form, operation, stepId);
    } };
    // The original report service requires refreshed request identity. The
    // task test injects this same authenticated session on both domain reads.
    const plan: VisitPlanContent = { schemaVersion: 1, opportunityIds: [a.id, b.id], goals: [{ id: randomUUID(), text: "Confirm equipment owner", opportunityId: a.id, expectation: "mostly", expectedResult: "A named data owner" }, { id: randomUUID(), text: "Explore knowledge access", opportunityId: b.id, expectation: "explore", expectedResult: "List unresolved permissions" }], attendees: [{ contactId: person.id, externalName: null, roleAtTime: "Technical evaluator" }], plannedAt: "2026-12-10T06:00:00Z", timeZone: "Asia/Shanghai", durationMinutes: 60, mode: "solo", partners: [], location: null };
    async function proposal(id: string | null, fields: Record<string, unknown>, operation: "save" | "publish" = "save") {
      const form = (await prepareVisitTaskForm(session, mergeForm(null, "visit", id, fields), source, accessSource(session), deps))!;
      const record = await taskStore.create(scope, `AI04 visit ${String(fields.action)}`, TASK_RULE_VERSION, [], randomUUID());
      assert.equal(await taskStore.mutate(scope, record.id, record.revision, { ruleVersion: TASK_RULE_VERSION, draft: { key: "visit", text: JSON.stringify(form), contractVersion: "business-form/1" } }), true);
      const draft = (await taskStore.load(scope, record.id, true))!.drafts.find(row => row.key === "visit")!;
      const step = await proposeExecution(execution, record.id, { key: "visit", draftId: draft.id, operation });
      return { record, step, form, grant: async (confirmed = true) => grantExecution(execution, record.id, { stepIds: [step.id], confirmedIds: confirmed ? [step.id] : [], mode: confirmed ? "ask_always" : "autonomous" }) };
    }
    const execute = async (id: string | null, fields: Record<string, unknown>, operation: "save" | "publish" = "save") => { const prepared = await proposal(id, fields, operation), grant = await prepared.grant(); const receipt = await executeStep(execution, prepared.record.id, { stepId: prepared.step.id, grantId: grant.id }); return { ...prepared, grant, receipt }; };
    const read = (id: string) => readVisit(visitTaskContext(session, deps), id).then(unwrap);
    const feedback = (extra: Record<string, unknown> = {}) => ({ action: "feedback", occurredAt: new Date().toISOString(), channel: "visit", rawNote: "Equipment: Customer named the pilot data owner.\nKnowledge: Access remains exploratory.", attendees: plan.attendees, opportunityIds: [a.id, b.id], ...extra });
    return { admin, ws, session, account, person, a, b, deps, source, taskStore, scope, task, execution, plan, proposal, execute, read, feedback };
  } catch (error) { await cleanup(admin, ws); throw error; }
}
function reportOutput(input: VisitAdviceInput): VisitAdvice {
  return { schemaVersion: 1, capability: "account.visit.review", visitId: input.visitId, accountId: input.account.id, planRevision: input.planRevision, feedbackRevision: input.feedbackRevision,
    blocks: input.goals.map(goal => { const evidence = input.feedback.find(row => row.goalIds.includes(goal.id)); return { id: `goal-comparison:${goal.id}`, type: "goal-comparison", schemaVersion: 1, goalId: goal.id, opportunityId: goal.opportunityId, actual: goal.expectation === "explore" ? "explored" : "mostly", summary: "Named ownership is known; permission checks remain open.", evidence: evidence ? [{ sourceId: evidence.id, sourceRevision: evidence.revision, quote: evidence.text }] : [] }; }), positive: [], gaps: [], mistakes: [], uncertain: [], actions: [] };
}

test("AI04 service-role visit create/confirm/feedback/correction produce durable exact receipts and formal multi-deal sources", { skip }, () => fixture(async f => {
  assert.equal((await (await getPrismaClient()).$queryRaw<Array<{ current_user: string }>>`SELECT current_user`)[0]!.current_user, "yucer_svc");
  const created = await f.execute(null, { action: "create", accountId: f.account.id, subject: "AI04 native visit", plan: f.plan });
  const id = created.receipt.result.object.id, before = await f.read(id);
  const confirm = await f.proposal(id, { action: "confirm_plan", planRevisionId: before.visit.currentPlanId });
  const unconfirmed = await confirm.grant(false);
  await assert.rejects(executeStep(f.execution, confirm.record.id, { stepId: confirm.step.id, grantId: unconfirmed.id }), /human_decision_required/);
  const confirmGrant = await confirm.grant(); await executeStep(f.execution, confirm.record.id, { stepId: confirm.step.id, grantId: confirmGrant.id });
  const feedback = await f.execute(id, f.feedback()), again = await executeStep(f.execution, feedback.record.id, { stepId: feedback.step.id, grantId: feedback.grant.id });
  assert.equal(again.id, feedback.receipt.id);
  assert.equal((await readExecutions(f.execution, feedback.record.id)).receipts.length, 1);
  const original = (await f.read(id)).feedback[0]!;
  assert.equal(original.interaction.opportunityId, null); assert.deepEqual(original.opportunityIds.sort(), [f.a.id, f.b.id].sort());
  await f.execute(id, f.feedback({ action: "correct_feedback", correctsFeedbackId: original.id, rawNote: "Equipment: Corrected native evidence.", opportunityIds: [f.a.id] }));
  const current = await f.read(id); assert.equal(current.feedback.length, 2); assert.equal(current.feedback[0]!.interaction.rawNote, original.interaction.rawNote);
  assert.equal(current.feedback[1]!.interaction.correctsInteractionId, original.interactionId);
  // A later correction invalidates the old task's source closure, while its
  // immutable receipt remains persisted. It must not be revived as current.
  assert.equal(await (await getPrismaClient()).agentExecutionReceipt.count({ where: { workspaceId: f.ws, taskId: feedback.record.id } }), 1);
  const parent = await readVisitTaskSource(f.session, { kind: "visit", id }, f.deps); assert.equal(parent?.version, (await f.source({ kind: "visit", id }))?.version);
}));

test("AI04 real report persistence preserves visit parent source and publishes only confirmed selected opportunity blocks", { skip }, () => fixture(async f => {
  const created = await f.execute(null, { action: "create", accountId: f.account.id, subject: "AI04 report visit", plan: f.plan }), id = created.receipt.result.object.id;
  await f.execute(id, { action: "confirm_plan", planRevisionId: (await f.read(id)).visit.currentPlanId }); await f.execute(id, f.feedback());
  const sourceBefore = await readVisitTaskSource(f.session, { kind: "visit", id }, f.deps), bundle = await f.read(id); let calls = 0;
  const generated = await runVisitTaskAdvice(f.session, { visitId: id, type: "review", feedbackRevisionId: bundle.visit.latestFeedbackId! }, f.deps, {
    atlasClient: { chat: async () => { calls++; const source = unwrap(await loadVisitAdviceSnapshot(visitTaskContext(f.session, f.deps), id, "account.visit.review")); return { id: randomUUID(), modelCode: "mock-native-report", message: { role: "assistant", content: JSON.stringify(reportOutput(source.input)) }, usage: { promptTokens: 1, completionTokens: 1, totalTokens: 2 } }; } } as unknown as AtlasClient,
    runosClient: {} as RunosClient, advisorMeter: { admit: () => ({ ok: true as const }), record: async (_ws, key) => key },
  });
  assert.equal(calls, 1); assert.deepEqual(await readVisitTaskSource(f.session, { kind: "visit", id }, f.deps), sourceBefore);
  const reports = await queryVisitTask(f.session, { id, section: "reports" }, accessSource(f.session), f.deps); assert.equal(reports.returnedCount, 1);
  assert.ok(reports.sources.some(row => row.kind === "visit_report"));
  const report = (await getVisitAdviceReportStore().report(f.ws, generated.object.id))!, block = report.content.blocks.find(row => row.opportunityId === f.a.id)!;
  const prepared = await f.proposal(id, { action: "publish_report", reportId: report.id, targetOpportunityId: f.a.id, blockIds: [block.id] }, "publish");
  const unconfirmed = await prepared.grant(false);
  await assert.rejects(executeStep(f.execution, prepared.record.id, { stepId: prepared.step.id, grantId: unconfirmed.id }), /human_decision_required/);
  // Publication's normal writeBusinessForm dispatcher uses a request-session
  // resolver. This isolated harness passes its verified session explicitly to
  // the same adapter while retaining exact execution transactions and receipts.
  const { writeVisitTaskForm } = await import("./visit-task-adapter");
  const execution = { ...f.execution, write: async (form: Parameters<typeof writeBusinessForm>[1], operation: "save" | "publish", stepId: string) => (await writeVisitTaskForm(f.session, form, operation, stepId, f.deps))! };
  const grant = await prepared.grant(), receipt = await executeStep(execution, prepared.record.id, { stepId: prepared.step.id, grantId: grant.id });
  assert.equal(receipt.result.operation, "publish");
  const publications = await getVisitAdviceReportStore().publications(f.ws, { visitId: id }); assert.equal(publications.length, 1); assert.deepEqual(publications[0]!.blockIds, [block.id]); assert.equal(publications[0]!.targetOpportunityId, f.a.id);
  assert.equal(publications[0]!.content.blocks.length, 1);
}));

test("AI04 visit feedback and execution receipt share rollback; historical revoked opportunity hides the entire visit", { skip }, () => fixture(async f => {
  const created = await f.execute(null, { action: "create", accountId: f.account.id, subject: "AI04 rollback visit", plan: f.plan }), id = created.receipt.result.object.id;
  const prepared = await f.proposal(id, f.feedback()), grant = await prepared.grant();
  await assert.rejects(executeStep({ ...f.execution, write: async (...args) => { await f.execution.write(...args); throw Error("receipt_interrupted"); } }, prepared.record.id, { stepId: prepared.step.id, grantId: grant.id }), /receipt_interrupted/);
  assert.equal((await f.read(id)).feedback.length, 0); assert.equal((await getFieldStore().listInteractions(f.ws)).length, 0);
  assert.equal((await readExecutions(f.execution, prepared.record.id)).receipts.length, 0);
  await executeStep(f.execution, prepared.record.id, { stepId: prepared.step.id, grantId: grant.id });
  const restricted = { ...f.session, scope: { kind: "own" as const, sub: "different-owner", accountIds: [] }, stores: { ...f.session.stores, account: () => scopeAccountStore(getAccountStore(), { kind: "own", sub: f.session.user.sub, accountIds: [] }), pipeline: () => scopePipelineStore(getPipelineStore(), { kind: "own", sub: "different-owner", accountIds: [] }) } };
  assert.equal(await readVisitTaskSource(restricted, { kind: "visit", id }, { ...f.deps, refresh: async () => restricted }), null);
}));
