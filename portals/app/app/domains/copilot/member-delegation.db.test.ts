import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID, createHash } from "node:crypto";
import { Client } from "pg";
import { PERM_CODES } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { getPrismaClient } from "../../lib/db";
import type { AppSession } from "../../(app)/lib/session";
import { getAccountStore, getPipelineStore, getCopilotStore } from "../shared/registry";
import { createAccount } from "../account/service";
import { readTaskSource } from "../../api/copilot/tasks/context";
import { businessBindings } from "../../api/copilot/tasks/business";
import { PrismaTaskStore } from "./task-prisma-store";
import { TASK_RULE_VERSION } from "./lib/task-contract";
import { mergeForm } from "./lib/business-form";
import { changeMemberDelegation, memberDelegationView } from "./member-delegation";
import { proposeExecution, grantExecution, executeStep, readExecutions, dispatchDelegatedTaskForm, type ExecutionContext } from "./execution-service";
import { writeBusinessForm } from "./execution-domain";
import type { TaskContext } from "./task-service";

test("personal delegation and the original task executor preserve identity, live ceilings, exact grants and native business results", { skip: process.env.DATABASE_URL ? false : "no DATABASE_URL" }, async t => {
  const admin = new Client({ connectionString: process.env.TEST_ADMIN_DATABASE_URL ?? process.env.DATABASE_URL }); await admin.connect();
  const url = new URL(process.env.DATABASE_URL!); url.username = "yucer_svc"; url.password = ""; process.env.DATABASE_URL = url.href;
  const db = await getPrismaClient(), workspaceId = randomUUID(), foreign = randomUUID(), actor = "alice";
  const holder = { permissions: new Set(PERM_CODES) }, entitlement = { ...EMPTY_ENTITLEMENT, workspace_id: workspaceId, product: "yucer", tier: "enterprise" as const };
  const c = { workspaceId, sub: actor, holder, entitlement }, scope = { workspaceId, actorSub: actor };
  const session = { workspaceId, user: { sub: actor }, scope: { kind: "workspace" }, authz: holder, entitlement,
    stores: { account: getAccountStore, pipeline: getPipelineStore } } as unknown as AppSession;
  const store = new PrismaTaskStore(), source = (o: Parameters<typeof readTaskSource>[1]) => readTaskSource(session, o);
  const task: TaskContext = { ...c, store, sessions: getCopilotStore(), source, business: businessBindings(session, source), refresh: async () => task };
  let writes = 0;
  const execution: ExecutionContext = { task, sessionHash: "a".repeat(64), write: async (...args) => { writes++; return writeBusinessForm(session, ...args); } };
  const made = await createAccount({ ...c, store: getAccountStore() }, { name: "U07 original account", region: null, province: null, industryId: null, segmentId: null, customerTypeId: null, customerSizeId: null, customerNatureId: null, creditCode: null, website: null, employeeCount: null });
  assert.ok(made.ok); if (!made.ok) return;
  const accountId = made.value.id;
  async function prepared(value: string | Record<string, unknown>, question = "更新这个客户的官网", target = true, manual = false) {
    const ref = await source({ kind: "account", id: accountId }); assert.ok(ref);
    const record = await store.create(scope, question, TASK_RULE_VERSION, [{ ...ref, role: target ? "target" : "context" }], randomUUID());
    const requestId = randomUUID(), turn = await store.beginTurn(scope, record.id, record.revision, requestId, question, createHash("sha256").update(question).digest("hex"), TASK_RULE_VERSION); assert.ok(turn);
    const form = await task.business!.prepare(mergeForm(null, "account", accountId, typeof value === "string" ? { website: value } : value));
    if (manual) form.manualFields = ["website"];
    assert.equal(await store.finishTurn(scope, record.id, turn!.id, { answer: "Prepared", tokens: 0, forms: [{ key: "account", text: JSON.stringify(form) }] }), true);
    const bundle = await store.load(scope, record.id, true), draft = bundle!.drafts.find(row => row.key === "account")!;
    return { taskId: record.id, key: "account", draftId: draft.id, operation: "save" as const, requestId };
  }
  try {
    const identity = await db.$queryRaw<Array<{ current_user: string; rolsuper: boolean }>>`SELECT current_user,rolsuper FROM pg_roles WHERE rolname=current_user`;
    assert.equal(identity[0]?.current_user, "yucer_svc"); assert.equal(identity[0]?.rolsuper, false);
    await t.test("workspace selection never grants a different member; only the personal row changes", async () => {
      await getCopilotStore().setAutonomy(workspaceId, { mode: "autonomous", decidedBySub: "admin" });
      assert.equal((await memberDelegationView(c)).effective, "ask_always");
      const first = await changeMemberDelegation(c, { mode: "ask_high_risk", revision: 0 }); assert.equal(first.effective, "ask_high_risk");
      assert.equal((await memberDelegationView({ ...c, sub: "bob" })).effective, "ask_always");
      assert.equal((await memberDelegationView({ ...c, workspaceId: foreign, entitlement: { ...entitlement, workspace_id: foreign } })).effective, "ask_always");
      await assert.rejects(changeMemberDelegation(c, { mode: "autonomous", revision: 0 }), /delegation_changed/);
      assert.equal((await getCopilotStore().getAutonomy(workspaceId))?.mode, "autonomous");
      const boundary = await db.agentMemberDelegation.findMany({ where: { workspaceId } }); assert.equal(boundary.length, 1); assert.equal(boundary[0]?.actorSub, actor);
      await assert.rejects(db.$executeRaw`UPDATE yucer_agent.agent_member_delegation SET actor_sub='bob' WHERE workspace_id=${workspaceId}::uuid`, /permission denied/);
    });
    await t.test("routine delegated work executes a fresh bound request and returns one native receipt", async () => {
      const input = await prepared("https://u07.example.com");
      const result = await dispatchDelegatedTaskForm(execution, input.taskId, input); assert.equal(result.state, "succeeded");
      assert.equal((await getAccountStore().getAccount(workspaceId, accountId))?.website, "https://u07.example.com");
      const once = writes; assert.equal((await dispatchDelegatedTaskForm(execution, input.taskId, input)).state, "succeeded"); assert.equal(writes, once);
      const before = writes, read = await readExecutions(execution, input.taskId); assert.equal(read.receipts.length, 1); assert.equal(read.delegation.effective, "ask_high_risk"); assert.equal(writes, before);
      assert.equal(await store.load({ ...scope, actorSub: "bob" }, input.taskId, true), null);
      assert.equal(await store.load({ ...scope, workspaceId: foreign }, input.taskId, true), null);
    });
    await t.test("routine delegation waits on a material business decision; extended delegation executes a fresh one", async () => {
      const input = await prepared({ name: "U07 revised account" }, "更新这个客户的名称");
      assert.equal((await dispatchDelegatedTaskForm(execution, input.taskId, input)).state, "waiting_authorization");
      assert.equal((await getAccountStore().getAccount(workspaceId, accountId))?.name, "U07 original account");
      const v = await memberDelegationView(c); await changeMemberDelegation(c, { mode: "autonomous", revision: v.revision });
      const current = await prepared({ name: "U07 revised account" }, "更新这个客户的名称");
      assert.equal((await dispatchDelegatedTaskForm(execution, current.taskId, current)).state, "succeeded");
      assert.equal((await getAccountStore().getAccount(workspaceId, accountId))?.name, "U07 revised account");
    });
    await t.test("analysis, drafts and contextual references never dispatch writes despite full delegation", async () => {
      const v = await memberDelegationView(c); await changeMemberDelegation(c, { mode: "autonomous", revision: v.revision });
      const before = writes;
      for (const [question, target] of [["分析这个客户的官网", true], ["更新这个客户的官网，先不保存", true], ["更新这个客户的官网", false]] as const) {
        const input = await prepared("https://not-saved.example.com", question, target);
        assert.equal((await dispatchDelegatedTaskForm(execution, input.taskId, input)).state, "waiting_authorization");
      }
      assert.equal(writes, before); assert.equal((await getAccountStore().getAccount(workspaceId, accountId))?.website, "https://u07.example.com");
    });
    await t.test("a mode downgrade followed by an upgrade never resurrects an old unconfirmed grant", async () => {
      const input = await prepared("https://old-grant.example.com"), step = await proposeExecution(execution, input.taskId, { key: input.key, draftId: input.draftId, operation: input.operation });
      const grant = await grantExecution(execution, input.taskId, { stepIds: [step.id], mode: "autonomous" });
      let v = await memberDelegationView(c); await changeMemberDelegation(c, { mode: "ask_always", revision: v.revision });
      v = await memberDelegationView(c); await changeMemberDelegation(c, { mode: "autonomous", revision: v.revision });
      const state = await readExecutions(execution, input.taskId);
      assert.equal(state.grants.find(row => row.id === grant.id)?.delegationCurrent, false, "the UI must offer a fresh save instead of reusing this stale grant");
      const before = writes; await assert.rejects(executeStep(execution, input.taskId, { stepId: step.id, grantId: grant.id }), /delegation_changed/); assert.equal(writes, before);
      const explicit = await grantExecution(execution, input.taskId, { stepIds: [step.id], confirmedIds: [step.id] });
      assert.equal((await readExecutions(execution, input.taskId)).grants.find(row => row.id === explicit.id)?.delegationCurrent, true);
      await executeStep(execution, input.taskId, { stepId: step.id, grantId: explicit.id }); assert.equal(writes, before + 1);
    });
    await t.test("a live workspace ceiling change and a different login cannot execute an old grant", async () => {
      const input = await prepared("https://ceiling.example.com"), step = await proposeExecution(execution, input.taskId, {key: input.key, draftId: input.draftId, operation: input.operation});
      const grant = await grantExecution(execution, input.taskId, { stepIds: [step.id] });
      await getCopilotStore().setAutonomy(workspaceId, { mode: "ask_high_risk", decidedBySub: "admin" });
      const before = writes;
      assert.equal((await readExecutions(execution, input.taskId)).grants.find(row => row.id === grant.id)?.delegationCurrent, false);
      await assert.rejects(executeStep(execution, input.taskId, { stepId: step.id, grantId: grant.id }), /delegation_changed/);
      await assert.rejects(executeStep({ ...execution, sessionHash: "b".repeat(64) }, input.taskId, { stepId: step.id, grantId: grant.id }), /grant_unavailable/);
      assert.equal(writes, before);
      await getCopilotStore().setAutonomy(workspaceId, { mode: "autonomous", decidedBySub: "admin" });
    });
    await t.test("manual takeover and current permission loss retain the other already completed result", async () => {
      const input = await prepared("https://manual.example.com", "更新这个客户的官网", true, true), before = writes;
      assert.equal((await dispatchDelegatedTaskForm(execution, input.taskId, input)).state, "waiting_authorization");
      const restricted = { ...c, holder: { permissions: new Set<(typeof PERM_CODES)[number]>() } };
      await assert.rejects(changeMemberDelegation(restricted, { mode: "autonomous", revision: 0 }), /permission_denied/);
      assert.equal((await memberDelegationView({ ...c, sub: "bob" })).effective, "ask_always");
      assert.equal(writes, before);
    });
    await t.test("persisting an answer keeps stop control active until delegated business work ends", async () => {
      const record = await store.create(scope, "U07 stop boundary", TASK_RULE_VERSION, [], randomUUID()), requestId = randomUUID(), hash = "c".repeat(64);
      await store.runs.open(scope, record.id, requestId, hash);
      const turn = await store.beginTurn(scope, record.id, record.revision, requestId, "update account", hash, TASK_RULE_VERSION);
      assert.ok(turn); await store.finishTurn(scope, record.id, turn!.id, {answer: "Prepared", tokens: 0, deferRunCompletion: true});
      assert.equal((await store.runs.read(scope, record.id, requestId))?.status, "running");
      assert.equal((await store.runs.stop(scope, record.id, requestId, randomUUID()))?.status, "stop_requested");
      await assert.rejects(store.runs.close(scope, record.id, requestId, "succeeded"), /request_interrupted/);
      await store.runs.close(scope, record.id, requestId, "interrupted");
      assert.equal((await store.runs.read(scope, record.id, requestId))?.status, "interrupted");
      assert.equal((await store.load(scope, record.id, true))!.turns[0]!.status, "succeeded");
    });
    await t.test("caller mode cannot widen current personal or workspace authority; explicit save still works", async () => {
      let v = await memberDelegationView(c); await changeMemberDelegation(c, { mode: "ask_always", revision: v.revision });
      const input = await prepared("https://confirmed.example.com"), step = await proposeExecution(execution, input.taskId, { key: input.key, draftId: input.draftId, operation: input.operation });
      await assert.rejects(grantExecution(execution, input.taskId, { stepIds: [step.id], confirmedIds: [], mode: "autonomous" }), /human_decision_required/);
      const grant = await grantExecution(execution, input.taskId, { stepIds: [step.id], confirmedIds: [step.id], mode: "autonomous" });
      assert.equal(grant.mode, "ask_always"); await executeStep(execution, input.taskId, { stepId: step.id, grantId: grant.id });
      await getCopilotStore().setAutonomy(workspaceId, { mode: "ask_always", decidedBySub: "admin" });
      assert.equal((await memberDelegationView(c)).canDelegate, false);
      await assert.rejects(changeMemberDelegation(c, { mode: "autonomous", revision: (await memberDelegationView(c)).revision }), /permission_denied/);
      assert.equal((await getAccountStore().getAccount(workspaceId, accountId))?.website, "https://confirmed.example.com");
    });
  } finally {
    await admin.query("BEGIN");
    try {
      await admin.query("SET LOCAL session_replication_role=replica");
      const tables = await admin.query<{ table_schema: string; table_name: string }>("SELECT table_schema,table_name FROM information_schema.columns WHERE column_name='workspace_id' AND (table_schema LIKE 'yucer_%' OR table_schema IN ('local_authz','local_audit'))");
      for (const row of tables.rows) await admin.query(`DELETE FROM "${row.table_schema}"."${row.table_name}" WHERE workspace_id IN($1,$2)`, [workspaceId, foreign]);
      await admin.query("COMMIT");
    } catch (error) { await admin.query("ROLLBACK"); throw error; }
    await db.$disconnect(); await admin.end();
  }
});
