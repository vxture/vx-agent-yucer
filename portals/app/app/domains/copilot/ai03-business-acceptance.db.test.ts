import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { test } from "node:test";
import { Client } from "pg";
import type { AppSession } from "../../(app)/lib/session";
import { PERM_CODES } from "../../authz/catalog";
import { scopeAccountStore, scopePipelineStore } from "../../authz/scoped-stores";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { getPrismaClient } from "../../lib/db";
import { accessSource, businessBindings } from "../../api/copilot/tasks/business";
import { queryBusinessDetail, readBusinessDetailSnapshot } from "../../api/copilot/tasks/business-detail";
import { createAccount, linkContacts, setBuyingRole, updateAccountBasics, upsertContact } from "../account/service";
import { createCommitment, recordInteraction } from "../account/field-service";
import { createOpportunity, getOpportunityDetail, updateCommercialTerms } from "../pipeline/service";
import { getAccountStore, getCatalogStore, getFieldStore, getPipelineStore, getStrategyStore } from "../shared/registry";
import { unwrap } from "../shared/result";
import { executeStep, grantExecution, proposeExecution, readExecutions, type ExecutionContext } from "./execution-service";
import { writeBusinessForm } from "./execution-domain";
import { mergeForm, type BusinessForm, type FormModule } from "./lib/business-form";
import { TASK_RULE_VERSION, type TaskObject, type TaskSource } from "./lib/task-contract";
import { PrismaCopilotStore } from "./prisma-store";
import { PrismaTaskStore } from "./task-prisma-store";
import { createPrivateTask, runPrivateTaskTurn, readPrivateTask, savePrivateTaskInput, type TaskContext } from "./task-service";
import type { AtlasClient } from "../../agent/atlas/client";
import type { RunosClient } from "../../agent/runos/client";

const skip = process.env.DATABASE_URL ? false : "no DATABASE_URL";
async function fixture(work: (f: Awaited<ReturnType<typeof setup>>) => Promise<void>) {
  const f = await setup();
  try { await work(f); }
  finally { await cleanup(f.admin, f.workspaceId); }
}
async function cleanup(admin: Client, workspaceId: string) {
    // Test-admin only, limited to this test's random workspace. Original
    // application writes below always use yucer_svc and existing domain verbs.
    await admin.query("BEGIN");
    try {
      await admin.query("SET LOCAL session_replication_role=replica");
      const tables = await admin.query("SELECT c.table_schema,c.table_name FROM information_schema.columns c JOIN information_schema.tables t USING(table_schema,table_name) WHERE c.column_name='workspace_id' AND c.table_schema LIKE 'yucer\\_%' ESCAPE '\\' AND t.table_type='BASE TABLE' ORDER BY c.table_schema,c.table_name");
      for (const row of tables.rows) await admin.query(`DELETE FROM "${row.table_schema}"."${row.table_name}" WHERE workspace_id=$1`, [workspaceId]);
      await admin.query("COMMIT");
    } catch (error) { await admin.query("ROLLBACK"); throw error; }
    finally { await admin.end(); }
}
async function setup() {
  const admin = new Client({ connectionString: process.env.TEST_ADMIN_DATABASE_URL ?? process.env.DATABASE_URL });
  await admin.connect();
  const workspaceId = randomUUID(), sub = "ai03-acceptance-owner", accountStore = getAccountStore(), pipelineStore = getPipelineStore();
  try {
  const session = { workspaceId, user: { sub }, scope: { kind: "workspace" }, authz: { permissions: new Set(PERM_CODES) },
    entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: workspaceId, product: "yucer", tier: "enterprise" },
    stores: { account: () => accountStore, pipeline: () => pipelineStore } } as unknown as AppSession;
  const base = { workspaceId, sub, holder: session.authz, entitlement: session.entitlement };
  const accountCtx = { ...base, store: accountStore, strategy: getStrategyStore() };
  const pipelineCtx = { ...base, store: pipelineStore, catalog: getCatalogStore() };
  const fieldCtx = { ...base, store: getFieldStore(), pipelineStore };
  const account = unwrap(await createAccount(accountCtx, { name: "AI03 customer", region: null, province: null, industryId: null,
    segmentId: null, customerTypeId: null, customerSizeId: null, customerNatureId: null, creditCode: null, website: "https://original.example", employeeCount: 400, tier: "standard" }));
  const other = unwrap(await createAccount(accountCtx, { name: "AI03 other customer", region: null, province: null, industryId: null,
    segmentId: null, customerTypeId: null, customerSizeId: null, customerNatureId: null, creditCode: null, website: null, employeeCount: null, tier: "standard" }));
  const makeContact = (accountId: string, name: string) => upsertContact(accountCtx, accountId, { name, title: "Engineer", department: "Technical",
    status: "active", email: null, mobile: null, wechat: null }).then(unwrap);
  const person = await makeContact(account.id, "Same person, different deal roles"), foreignPerson = await makeContact(other.id, "Other customer contact");
  const makeOpportunity = (name: string) => createOpportunity(pipelineCtx, { name, accountId: account.id, territoryId: null, ownerSub: sub,
    requirement: `${name} requirement`, amount: { amount: 100000, currency: "CNY" }, expectedCloseAt: null }).then(unwrap);
  const first = await makeOpportunity("AI03 opportunity A"), second = await makeOpportunity("AI03 opportunity B");
  unwrap(await setBuyingRole(accountCtx, first.id, person.id, "technical", 70, "champion"));
  unwrap(await setBuyingRole(accountCtx, second.id, person.id, "user", 20, "antagonist"));
  unwrap(await updateCommercialTerms(pipelineCtx, first.id, { customerBudget: 300000 }));
  unwrap(await updateCommercialTerms(pipelineCtx, second.id, { customerBudget: 900000 }));
  const noteA = unwrap(await recordInteraction(fieldCtx, { accountId: account.id, opportunityId: first.id, channel: "meeting",
    occurredAt: new Date("2026-12-01T08:00:00Z"), rawNote: "Only A: equipment trial and 300000 project budget.", participants: [{ contactId: person.id }] }));
  const noteB = unwrap(await recordInteraction(fieldCtx, { accountId: account.id, opportunityId: second.id, channel: "meeting",
    occurredAt: new Date("2026-12-02T08:00:00Z"), rawNote: "Only B: knowledge assistant and 900000 project budget.", participants: [{ contactId: person.id }] }));
  const source = async (object: TaskObject): Promise<TaskSource | null> => {
    if (object.kind === "access") { const access = accessSource(session); return object.id === access.id ? access : null; }
    const snapshot = await readBusinessDetailSnapshot(session, object);
    return snapshot ? { ...object, version: snapshot.version } : null;
  };
  const store = new PrismaTaskStore(), scope = { workspaceId, actorSub: sub };
  const task: TaskContext = { ...base, store, sessions: new PrismaCopilotStore(), source, refresh: async () => task, business: businessBindings(session, source) };
  const execution: ExecutionContext = { task, sessionHash: createHash("sha256").update(`ai03-${workspaceId}`).digest("hex"), write: (...args) => writeBusinessForm(session, ...args) };
  async function prepared(module: FormModule, targetId: string, fields: Record<string, unknown>, exact?: BusinessForm) {
    const form = await task.business!.prepare(exact ?? mergeForm(null, module, targetId, fields));
    const record = await store.create(scope, `Review ${module} exact update`, TASK_RULE_VERSION, [], randomUUID());
    assert.equal(await store.mutate(scope, record.id, record.revision, { ruleVersion: TASK_RULE_VERSION,
      draft: { key: "review", contractVersion: "business-form/1", text: JSON.stringify(form) } }), true);
    const draft = (await store.load(scope, record.id, true))!.drafts.find(row => row.key === "review")!;
    const step = await proposeExecution(execution, record.id, { key: "review", draftId: draft.id, operation: "save" });
    return { form, record, draft, step, grant: async (confirmed = true) => grantExecution(execution, record.id, {
      stepIds: [step.id], confirmedIds: confirmed ? [step.id] : [], mode: confirmed ? "ask_always" : "autonomous" }) };
  }
  return { admin, workspaceId, sub, session, base, accountCtx, pipelineCtx, fieldCtx, account, other, person, foreignPerson, first, second,
    noteA, noteB, source, store, scope, task, execution, prepared };
  } catch (error) { await cleanup(admin, workspaceId); throw error; }
}

test("AI03 service-role baseline and same-customer opportunity details preserve independent roles, budgets and raw notes", { skip }, () => fixture(async f => {
  assert.equal((await (await getPrismaClient()).$queryRaw<Array<{ current_user: string }>>`SELECT current_user`)[0]!.current_user, "yucer_svc");
  const [a, b] = await Promise.all([readBusinessDetailSnapshot(f.session, { kind: "opportunity", id: f.first.id }), readBusinessDetailSnapshot(f.session, { kind: "opportunity", id: f.second.id })]);
  assert.ok(a && b);
  const textA = JSON.stringify(a.sections), textB = JSON.stringify(b.sections);
  assert.match(textA, /Only A: equipment trial/); assert.doesNotMatch(textA, /Only B: knowledge assistant/);
  assert.match(textB, /Only B: knowledge assistant/); assert.doesNotMatch(textB, /Only A: equipment trial/);
  assert.match(textA, /technical/); assert.match(textB, /antagonist/);
  assert.notEqual(a.version, b.version);
}));

test("native customer facts persist and replay through service-role queries without a model or business write", { skip }, () => fixture(async f => {
  const task = unwrap(await createPrivateTask(f.task, { requestId: randomUUID(), goal: "查询客户基础资料", targets: [] }));
  const question = `请查询客户“${f.account.name}”（${f.account.accountNo}）当前的客户级别、主行业和细分行业，并给我客户资料入口。只读取系统现有资料，不联网、不修改。`;
  const input = { requestId: randomUUID(), revision: task.revision, question };
  const deps = { tenantId: "local-qa", atlasClient: { chat: async () => { assert.fail("no model for explicit current facts"); } } as unknown as AtlasClient,
    runosClient: { discover: async () => { assert.fail("no external research"); } } as unknown as RunosClient,
    meter: { admit: () => ({ ok: true as const }), record: async () => "local-turn" } };
  const answer = unwrap(await runPrivateTaskTurn(f.task, task.id, input, deps));
  assert.match(answer.answer, /客户级别：普通级/); assert.match(answer.answer, /主行业：未登记/);
  assert.match(answer.answer, /尚无独立细分行业字段/); assert.doesNotMatch(answer.answer, /segmentId|industryId|tierLevel/);
  const saved = unwrap(await readPrivateTask(f.task, task.id));
  assert.equal(saved.messages.length, 2); assert.equal(saved.turns.length, 1); assert.equal(saved.drafts.length, 0);
  assert.equal(saved.turns[0]!.artifacts!.usage.totalTokens, 0);
  assert.equal(saved.references.find(ref => ref.kind === "account")?.id, f.account.id);
  const replay = unwrap(await runPrivateTaskTurn(f.task, task.id, input, deps));
  assert.equal(replay.replayed, true); assert.equal(replay.answer, answer.answer);
  assert.equal((await getAccountStore().getAccount(f.workspaceId, f.account.id))!.employeeCount, 400);
  assert.equal((await getAccountStore().listAccounts(f.workspaceId)).length, 2);
}));

test("service-role composer saves exact user input without returning derived data or altering business records", {skip}, () => fixture(async f => {
  const task=unwrap(await createPrivateTask(f.task,{requestId:randomUUID(),goal:"Composer input",targets:[]}));
  const result=unwrap(await savePrivateTaskInput(f.task,task.id,{action:"input",revision:task.revision,text:"Query the current customer"}));
  assert.equal(result.revision,task.revision+1);assert.equal(result.draft.text,"Query the current customer");
  assert.equal(result.draft.key,"conversation-input");assert.deepEqual(Object.keys(result).sort(),["draft","revision","taskId","updatedAt"]);
  assert.equal((await readPrivateTask(f.task,task.id)).ok,true);
  const conflict=await savePrivateTaskInput(f.task,task.id,{action:"input",revision:task.revision,text:"Stale overwrite"});
  assert.equal(conflict.ok,false);
  assert.equal((await getAccountStore().getAccount(f.workspaceId,f.account.id))!.employeeCount,400);
}));

test("AI03 account edits expose actual baseline and preserve omitted native fields with real receipts", { skip }, () => fixture(async f => {
  const p = await f.prepared("account", f.account.id, { website: "https://reviewed.example" });
  assert.equal(p.form.baseline!.name, f.account.name); assert.equal(p.form.baseline!.employeeCount, 400);
  assert.equal(p.form.baseline!.website, "https://original.example");
  const grant = await p.grant(), receipt = await executeStep(f.execution, p.record.id, { stepId: p.step.id, grantId: grant.id });
  const saved = await getAccountStore().getAccount(f.workspaceId, f.account.id);
  assert.equal(saved!.name, f.account.name); assert.equal(saved!.employeeCount, 400); assert.equal(saved!.website, "https://reviewed.example");
  assert.equal(receipt.result.object.id, f.account.id); assert.equal(receipt.result.object.kind, "account");
  assert.equal((await readExecutions(f.execution, p.record.id)).receipts.length, 1);
}));

test("AI03 human draft edits survive later model preparation and cannot change the action identity", { skip }, () => fixture(async f => {
  const original = await f.task.business!.prepare(mergeForm(null, "opportunity", f.first.id, { action: "edit", name: "Model first", customerBudget: 330000 }));
  const human = mergeForm(original, "opportunity", f.first.id, { name: "Human approved title", customerBudget: 350000 }, true);
  const later = mergeForm(human, "opportunity", f.first.id, { name: "Model overwrite", customerBudget: 999999, requirement: "Additional reviewed need" });
  assert.equal(later.fields.name, "Human approved title"); assert.equal(later.fields.customerBudget, 350000);
  await assert.rejects(async () => mergeForm(later, "opportunity", f.first.id, { action: "advance", to: "discover" }), /form_action_changed/);
  const p = await f.prepared("opportunity", f.first.id, {}, later), grant = await p.grant();
  await executeStep(f.execution, p.record.id, { stepId: p.step.id, grantId: grant.id });
  const saved = unwrap(await getOpportunityDetail(f.pipelineCtx, f.first.id)), untouched = unwrap(await getOpportunityDetail(f.pipelineCtx, f.second.id));
  assert.equal(saved.name, "Human approved title"); assert.equal(saved.customerBudget, 350000); assert.equal(saved.customerBudgetBySub, f.sub);
  assert.equal(untouched.customerBudget, 900000); assert.equal(untouched.name, f.second.name);
}));

test("AI03 unregistered customer hierarchy/tier and opportunity attribution/forecast fields refuse before native writes", { skip }, () => fixture(async f => {
  for (const fields of [{ tier: "strategic" }, { parentId: f.other.id }, { plan: {} }, { childLinks: [] }])
    await assert.rejects(f.task.business!.prepare(mergeForm(null, "account", f.account.id, fields)), /account_edit_field_not_registered|invalid_form_fields/);
  for (const fields of [{ action: "edit", accountId: f.other.id }, { action: "edit", ownerSub: "other" }, { action: "edit", forecastCategory: "commit" },
    { action: "edit", probability: 100 }, { action: "commitment", statement: "Bad foreign contact", direction: "they_owe", dueAt: "2027-01-01", counterpartContactId: f.foreignPerson.id }])
    await assert.rejects(async () => f.task.business!.prepare(mergeForm(null, "opportunity", f.first.id, fields)), /invalid_form_fields|invalid_form_relation|form_action_fields_mixed/);
  assert.equal((await getPipelineStore().getOpportunity(f.workspaceId, f.first.id))!.accountId, f.account.id);
}));

test("AI03 source relation changes invalidate an exact reviewed proposal before any write", { skip }, () => fixture(async f => {
  for (const relation of ["contact", "role", "interaction", "commitment"] as const) {
    const p = await f.prepared("opportunity", f.first.id, { action: "edit", name: `Must stay unsaved ${relation}` }), grant = await p.grant();
    if (relation === "contact") unwrap(await upsertContact(f.accountCtx, f.account.id, { id: f.person.id, name: "Human changed contact name", title: "Lead Engineer",
      department: "Technical", status: "active", email: null, mobile: null, wechat: null }));
    if (relation === "role") unwrap(await setBuyingRole(f.accountCtx, f.first.id, f.person.id, "economic", 90, "neutral"));
    if (relation === "interaction") unwrap(await recordInteraction(f.fieldCtx, { accountId: f.account.id, opportunityId: f.first.id, channel: "meeting",
      occurredAt: new Date("2026-12-03T08:00:00Z"), rawNote: "A new original source changes the reviewed snapshot." }));
    if (relation === "commitment") unwrap(await createCommitment(f.fieldCtx, { accountId: f.account.id, opportunityId: f.first.id,
      statement: "New native commitment", direction: "we_owe", dueAt: new Date("2027-01-01") }));
    let writes = 0;
    await assert.rejects(executeStep({ ...f.execution, write: async (...args) => { writes++; return f.execution.write(...args); } }, p.record.id,
      { stepId: p.step.id, grantId: grant.id }), /source_changed|proposal_changed/);
    assert.equal(writes, 0); assert.equal((await readExecutions(f.execution, p.record.id)).receipts.length, 0);
  }
}));

test("AI03 native concurrent edits and revoked write permission cannot silently overwrite a reviewed version", { skip }, () => fixture(async f => {
  const p = await f.prepared("account", f.account.id, { name: "Old reviewed name" }), grant = await p.grant();
  unwrap(await updateAccountBasics(f.accountCtx, f.account.id, { name: "Later human native save" }));
  await assert.rejects(executeStep(f.execution, p.record.id, { stepId: p.step.id, grantId: grant.id }), /source_changed|proposal_changed/);
  assert.equal((await getAccountStore().getAccount(f.workspaceId, f.account.id))!.name, "Later human native save");
  const next = await f.prepared("opportunity", f.first.id, { action: "edit", amount: 120000 }), nextGrant = await next.grant();
  const deniedSession = { ...f.session, authz: { ...f.session.authz, permissions: new Set([...f.session.authz.permissions].filter(permission => permission !== "pipeline.write")) } };
  const deniedTask: TaskContext = { ...f.task, holder: deniedSession.authz, business: businessBindings(deniedSession, f.source) };
  deniedTask.refresh = async () => deniedTask;
  await assert.rejects(executeStep({ ...f.execution, task: deniedTask }, next.record.id, { stepId: next.step.id, grantId: nextGrant.id }), /permission_denied|source_changed|proposal_changed/);
  assert.equal((await getPipelineStore().getOpportunity(f.workspaceId, f.first.id))!.amount!.amount, 100000);
}));

test("AI03 a promise derives the correct customer and deal, retries once, and receipt failure rolls back effects", { skip }, () => fixture(async f => {
  const p = await f.prepared("opportunity", f.first.id, { action: "commitment", statement: "A only: deliver reviewed report", direction: "we_owe", dueAt: "2027-01-20", counterpartContactId: f.person.id }), grant = await p.grant();
  await assert.rejects(executeStep({ ...f.execution, write: async (...args) => { await f.execution.write(...args); throw Error("receipt_interrupted"); } }, p.record.id,
    { stepId: p.step.id, grantId: grant.id }), /receipt_interrupted/);
  assert.equal((await getFieldStore().listCommitments(f.workspaceId, { opportunityId: f.first.id })).length, 0);
  const receipt = await executeStep(f.execution, p.record.id, { stepId: p.step.id, grantId: grant.id });
  const replay = await executeStep(f.execution, p.record.id, { stepId: p.step.id, grantId: grant.id });
  assert.equal(receipt.id, replay.id);
  const promises = await getFieldStore().listCommitments(f.workspaceId, { accountId: f.account.id });
  assert.equal(promises.length, 1); assert.equal(promises[0]!.opportunityId, f.first.id); assert.equal(promises[0]!.accountId, f.account.id);
  assert.equal(promises[0]!.ownerSub, f.sub); assert.equal(promises[0]!.createdBySub, f.sub);
  assert.equal((await getFieldStore().listCommitments(f.workspaceId, { opportunityId: f.second.id })).length, 0);
}));

test("AI03 stage advance requires exact confirmation and records one native journal event", { skip }, () => fixture(async f => {
  for (const to of ["won", "lost", "qualify"]) await assert.rejects(f.task.business!.prepare(mergeForm(null, "opportunity", f.first.id, { action: "advance", to })), /stage_action_not_registered/);
  const p = await f.prepared("opportunity", f.first.id, { action: "advance", to: "discover", reason: "Reviewed qualification outcome" });
  const unconfirmed = await p.grant(false);
  await assert.rejects(executeStep(f.execution, p.record.id, { stepId: p.step.id, grantId: unconfirmed.id }), /confirmation|required|permission_denied/);
  const grant = await p.grant(), before = (await getPipelineStore().listStageEvents(f.workspaceId, f.first.id)).length;
  const receipt = await executeStep(f.execution, p.record.id, { stepId: p.step.id, grantId: grant.id });
  await executeStep(f.execution, p.record.id, { stepId: p.step.id, grantId: grant.id });
  assert.equal((await getPipelineStore().getOpportunity(f.workspaceId, f.first.id))!.stage, "discover");
  assert.equal((await getPipelineStore().listStageEvents(f.workspaceId, f.first.id)).length, before + 1);
  assert.equal(receipt.result.object.id, f.first.id);
}));

test("AI03 own-scope detail cannot reveal another deal's raw notes, promises, budget or role", { skip }, () => fixture(async f => {
  unwrap(await createCommitment(f.fieldCtx, { accountId: f.account.id, opportunityId: f.second.id,
    statement: "Only B: hidden promise", direction: "they_owe", dueAt: new Date("2027-01-22") }));
  await f.admin.query("UPDATE yucer_pipeline.opportunity SET owner_sub='another-owner' WHERE id=$1", [f.second.id]);
  // This member owns the customer itself. Do not add accountIds: that is an
  // explicit CRM parent-sharing grant to every deal under the customer.
  const scope = { kind: "own" as const, sub: f.sub, accountIds: [] };
  const limited = { ...f.session, scope, stores: { ...f.session.stores, account: () => scopeAccountStore(getAccountStore(), scope), pipeline: () => scopePipelineStore(getPipelineStore(), scope) } };
  const snapshot = await readBusinessDetailSnapshot(limited, { kind: "account", id: f.account.id });
  assert.ok(snapshot); assert.doesNotMatch(JSON.stringify(snapshot.sections), /Only B:|900000|antagonist/);
  assert.equal(await readBusinessDetailSnapshot(limited, { kind: "opportunity", id: f.second.id }), null);
  const visibleDeal = await readBusinessDetailSnapshot(limited, { kind: "opportunity", id: f.first.id });
  unwrap(await updateCommercialTerms(f.pipelineCtx, f.second.id, { customerBudget: 910000 }));
  assert.equal((await readBusinessDetailSnapshot(limited, { kind: "account", id: f.account.id }))!.version, snapshot.version);
  assert.equal((await readBusinessDetailSnapshot(limited, { kind: "opportunity", id: f.first.id }))!.version, visibleDeal!.version);
}));

test("AI03 relations cannot reveal contact identities at an inaccessible customer", { skip }, () => fixture(async f => {
  await f.admin.query("UPDATE yucer_core.account SET owner_sub='another-owner' WHERE id=$1", [f.other.id]);
  const scope = { kind: "own" as const, sub: f.sub, accountIds: [] };
  const limited = { ...f.session, scope, stores: { ...f.session.stores, account: () => scopeAccountStore(getAccountStore(), scope), pipeline: () => scopePipelineStore(getPipelineStore(), scope) } };
  const before = await readBusinessDetailSnapshot(limited, { kind: "account", id: f.account.id });
  unwrap(await linkContacts(f.accountCtx, { fromContactId: f.person.id, toContactId: f.foreignPerson.id, relationType: "reports_to" }));
  const snapshot = await readBusinessDetailSnapshot(limited, { kind: "account", id: f.account.id });
  assert.ok(snapshot); assert.doesNotMatch(JSON.stringify(snapshot.sections), new RegExp(f.foreignPerson.id));
  assert.deepEqual(snapshot.sections.buying_chain, before!.sections.buying_chain);
  assert.equal(snapshot.version, before!.version);
}));

test("AI03 a native update committed while execution is in flight survives serializable recovery", { skip }, () => fixture(async f => {
  const p = await f.prepared("opportunity", f.first.id, { action: "edit", name: "Stale assistant update" }), grant = await p.grant();
  let entered!: () => void, release!: () => void;
  const ready = new Promise<void>(resolve => { entered = resolve; }), hold = new Promise<void>(resolve => { release = resolve; });
  const pending = executeStep({ ...f.execution, write: async (...args) => { entered(); await hold; return f.execution.write(...args); } },
    p.record.id, { stepId: p.step.id, grantId: grant.id });
  const expected = assert.rejects(pending, /source_changed|proposal_changed/);
  await ready;
  try { unwrap(await updateCommercialTerms(f.pipelineCtx, f.first.id, { name: "Concurrent human edit" })); }
  finally { release(); }
  await expected;
  assert.equal((await getPipelineStore().getOpportunity(f.workspaceId, f.first.id))!.name, "Concurrent human edit");
  assert.equal((await f.admin.query("SELECT count(*)::int n FROM yucer_agent.agent_execution_receipt WHERE task_id=$1", [p.record.id])).rows[0].n, 0);
}));

test("AI03 unsupported and inaccessible sections differ from empty and raw text paging keeps its full source version", { skip }, () => fixture(async f => {
  const noGraph = { ...f.session, entitlement: { ...f.session.entitlement, tier: "starter" as const } };
  const denied = await queryBusinessDetail(noGraph, { kind: "account", id: f.account.id, section: "buying_chain" }, accessSource(noGraph));
  assert.equal(denied.status, "unavailable");
  const unsupported = await queryBusinessDetail(f.session, { kind: "opportunity", id: f.first.id, section: "not_registered" }, accessSource(f.session));
  assert.equal(unsupported.status, "unsupported");
  const text = `Long raw customer note ${"source content. ".repeat(650)}`;
  const note = unwrap(await recordInteraction(f.fieldCtx, { accountId: f.account.id, opportunityId: f.first.id, channel: "meeting", occurredAt: new Date("2026-12-04"), rawNote: text }));
  const original = await readBusinessDetailSnapshot(f.session, { kind: "opportunity", id: f.first.id });
  let restored = "", offset = 0;
  for (let pageNo = 0; pageNo < 20; pageNo++) {
    const page = await queryBusinessDetail(f.session, { kind: "opportunity", id: f.first.id, section: "interactions", recordId: note.id, fields: ["rawNote"], textOffset: offset }, accessSource(f.session));
    assert.equal(page.status, "available");
    assert.equal(page.sources.find(source => source.kind === "opportunity")!.version, original!.version);
    const row = (page as { records: Array<{ record: { rawNote: string }; textPage?: { nextOffset: number | null } }> }).records[0]!;
    restored += row.record.rawNote;
    if (row.textPage?.nextOffset == null) break;
    assert.ok(row.textPage.nextOffset > offset); offset = row.textPage.nextOffset;
  }
  assert.equal(restored, text);
}));

test("AI03 infrastructure read failures cannot become empty facts or authorize a native write", { skip }, () => fixture(async f => {
  const object = { kind: "opportunity" as const, id: f.first.id };
  const p = await f.prepared("opportunity", f.first.id, { action: "edit", name: "Must not save on read failure" }), grant = await p.grant();
  const broken = new Proxy(getFieldStore(), { get(target, property) {
    if (property === "listParticipantsBulk") return async () => { throw Error("simulated_database_outage"); };
    const value = Reflect.get(target, property); return typeof value === "function" ? value.bind(target) : value;
  } });
  await assert.rejects(readBusinessDetailSnapshot(f.session, object, { field: broken }), /business_detail_unavailable/);
  const page = await queryBusinessDetail(f.session, { ...object, section: "interactions" }, accessSource(f.session), { field: broken });
  assert.equal(page.status, "unavailable"); assert.equal(page.matchedCount, null); assert.equal(page.returnedCount, null);
  assert.deepEqual(page.sources, [accessSource(f.session)]);
  const task: TaskContext = { ...f.task, source: async requested => {
    if (requested.kind === object.kind && requested.id === object.id) {
      const detail = await readBusinessDetailSnapshot(f.session, requested, { field: broken });
      return detail ? { ...requested, version: detail.version } : null;
    }
    return f.source(requested);
  } };
  task.refresh = async () => task;
  let writes = 0;
  await assert.rejects(executeStep({ ...f.execution, task, write: async (...args) => { writes++; return f.execution.write(...args); } },
    p.record.id, { stepId: p.step.id, grantId: grant.id }), /business_detail_unavailable/);
  assert.equal(writes, 0); assert.equal((await readExecutions(f.execution, p.record.id)).receipts.length, 0);
}));

test("AI03 an identical record ID cannot cross the workspace boundary", { skip }, () => fixture(async f => {
  const stranger = { ...f.session, workspaceId: randomUUID() };
  for (const object of [{ kind: "account" as const, id: f.account.id }, { kind: "opportunity" as const, id: f.first.id }]) {
    assert.equal(await readBusinessDetailSnapshot(stranger, object), null);
    const page = await queryBusinessDetail(stranger, object, accessSource(stranger));
    assert.equal(page.status, "unavailable"); assert.equal(page.matchedCount, null);
    assert.deepEqual(page.sources, [accessSource(stranger)]);
    assert.doesNotMatch(JSON.stringify(page), /AI03 customer|AI03 opportunity|Only A:|Only B:/);
  }
}));
