import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { test } from "node:test";
import { Client } from "pg";
import { getPrismaClient } from "../../lib/db";
import { PERM_CODES } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import type { AppSession } from "../../(app)/lib/session";
import { businessBindings } from "../../api/copilot/tasks/business";
import { readTaskSource } from "../../api/copilot/tasks/context";
import { getAccountStore, getPipelineStore } from "../shared/registry";
import { writeBusinessForm, type BusinessReceipt } from "./execution-domain";
import { continueExecution, executeStep, grantExecution, proposeExecution, type ExecutionContext } from "./execution-service";
import { mergeForm } from "./lib/business-form";
import { TASK_RULE_VERSION, type TaskObject } from "./lib/task-contract";
import { PrismaCopilotStore } from "./prisma-store";
import { PrismaTaskStore } from "./task-prisma-store";
import { taskCreationFingerprint } from "./task-store";
import type { TaskContext } from "./task-service";
import { checkTaskMemory } from "./memory-service";
import { checkTaskKnowledge } from "./knowledge-service";
import { buildTaskContinuationContext, TASK_CONTINUITY_KEY, TaskContinuityError, type ContinuationReceipt, type TaskContinuityContext } from "./task-continuity";
const skip = process.env.DATABASE_URL ? false : "no DATABASE_URL";

test("native continuation loads immutable database receipts, recovers legacy children and carries no grant or parent body", { skip }, async () => {
  const pg = new Client({ connectionString: process.env.TEST_ADMIN_DATABASE_URL ?? process.env.DATABASE_URL });
  await pg.connect();
  const workspaceId = randomUUID(), sub = "ai02-continuity-owner", store = new PrismaTaskStore();
  const session = { workspaceId, user: { sub }, scope: { kind: "workspace" }, authz: { permissions: new Set(PERM_CODES) },
    entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: workspaceId, product: "yucer", tier: "enterprise" },
    stores: { account: () => getAccountStore(), pipeline: () => getPipelineStore() } } as unknown as AppSession;
  const scope = { workspaceId, actorSub: sub };
  const source = (object: TaskObject) => readTaskSource(session, object);
  const task: TaskContext = { workspaceId, sub, holder: session.authz, entitlement: session.entitlement, store,
    sessions: new PrismaCopilotStore(), source, refresh: async () => task, business: businessBindings(session, source) };
  const execution: ExecutionContext = { task, sessionHash: createHash("sha256").update("ai02-local-login").digest("hex"),
    write: (...args) => writeBusinessForm(session, ...args) };
  const continuity: TaskContinuityContext = { workspaceId, sub, store, source, continuity: {
    checkDependencies: async ids => { for (const id of ids) { await checkTaskMemory(task, id); await checkTaskKnowledge(task, id); } },
    readReceipts: async ids => {
      const db = await getPrismaClient();
      const rows = await db.agentExecutionReceipt.findMany({ where: { ...scope, id: { in: [...ids] } } });
      const grants = await db.agentExecutionGrant.findMany({ where: { ...scope, id: { in: rows.map(row => row.grantId) } } });
      return rows.map(row => ({ ...row, result: row.result as unknown as BusinessReceipt,
        confirmedByUser: grants.some(grant => grant.id === row.grantId && grant.taskId === row.taskId && grant.confirmedIds.includes(row.stepId)) })) satisfies ContinuationReceipt[];
    },
  } };
  try {
    const parent = await store.create(scope, "Research the market and save its reviewed record", TASK_RULE_VERSION, [], randomUUID());
    const form = await task.business!.prepare(mergeForm(null, "segment", null, { name: "AI02 verified market", priority: 1, status: "active", criteria: {} }));
    assert.equal(await store.mutate(scope, parent.id, parent.revision, { ruleVersion: TASK_RULE_VERSION,
      draft: { key: "market", contractVersion: "business-form/1", text: JSON.stringify(form) } }), true);
    const draft = (await store.load(scope, parent.id, true))!.drafts.find(row => row.key === "market")!;
    const step = await proposeExecution(execution, parent.id, { key: "market", draftId: draft.id, operation: "save" });
    const grant = await grantExecution(execution, parent.id, { stepIds: [step.id], confirmedIds: [step.id], mode: "ask_always" });
    const receipt = await executeStep(execution, parent.id, { stepId: step.id, grantId: grant.id });
    const lostStore = new Proxy(store, { get(target, key) {
      if (key === "createSeeded") return async (...args: Parameters<PrismaTaskStore["createSeeded"]>) => {
        await target.createSeeded(...args);
        throw Error("lost_continuation_response");
      };
      const value = Reflect.get(target, key);
      return typeof value === "function" ? value.bind(target) : value;
    } });
    const lostTask: TaskContext = { ...task, store: lostStore };
    lostTask.refresh = async () => lostTask;
    await assert.rejects(continueExecution({ ...execution, task: lostTask }, parent.id, receipt.id), /lost_continuation_response/);
    const storedChild = (await pg.query("SELECT id,revision FROM yucer_agent.agent_task WHERE workspace_id=$1 AND request_id=$2", [workspaceId, receipt.id])).rows[0];
    assert.ok(storedChild, "the committed response-loss child exists");
    const [next, concurrent] = await Promise.all([continueExecution(execution, parent.id, receipt.id), continueExecution(execution, parent.id, receipt.id, [receipt.id])]);
    assert.equal(next.taskId, storedChild.id);
    assert.equal(next.taskId, concurrent.taskId);
    let bundle = (await store.load(scope, next.taskId, true))!;
    assert.ok(bundle.drafts.some(row => row.key === TASK_CONTINUITY_KEY));
    assert.equal(bundle.task.revision, 1, "new task and markers have one atomic initial revision");
    assert.ok(bundle.drafts.every(row => row.revision === 1));
    const result = (await buildTaskContinuationContext(continuity, bundle))!;
    assert.equal(result.previousTask.id, parent.id);
    assert.equal(result.completedResults[0]!.receiptId, receipt.id);
    assert.equal(result.completedResults[0]!.object.id, receipt.result.object.id);
    assert.equal(result.completedResults[0]!.version, receipt.result.version);
    assert.equal(result.explicitDecisions.length, 1);
    assert.equal(result.grantsCopied, false);
    assert.deepEqual(result.remainingSteps, []);
    assert.equal((await pg.query("SELECT count(*)::int n FROM yucer_agent.agent_execution_grant WHERE task_id=$1", [next.taskId])).rows[0].n, 0);
    assert.equal(bundle.messages.length, 0);
    assert.ok(bundle.drafts.every(row => row.contractVersion === "private-notes/1"));

    // Test-admin only: emulate a child created by the old deployed server,
    // which had only the editable legacy marker and the old creation hash.
    await pg.query("DELETE FROM yucer_agent.agent_task_draft WHERE task_id=$1 AND draft_key=$2", [next.taskId, TASK_CONTINUITY_KEY]);
    await pg.query("UPDATE yucer_agent.agent_task SET request_hash=$2 WHERE id=$1", [next.taskId, taskCreationFingerprint(parent.goal, bundle.references)]);
    bundle = (await store.load(scope, next.taskId, true))!;
    assert.equal((await buildTaskContinuationContext(continuity, bundle))!.completedResults[0]!.receiptId, receipt.id);
    await pg.query("UPDATE yucer_agent.agent_task SET goal='Unrelated task goal' WHERE id=$1", [next.taskId]);
    await assert.rejects(continueExecution(execution, parent.id, receipt.id), /request_conflict/);
    assert.equal((await store.load(scope, next.taskId, true))!.drafts.some(row => row.key === TASK_CONTINUITY_KEY), false, "a mismatched old child is never attached to the new receipt context");
    await pg.query("UPDATE yucer_agent.agent_task SET goal=$2 WHERE id=$1", [next.taskId, parent.goal]);
    assert.equal((await continueExecution(execution, parent.id, receipt.id)).taskId, next.taskId);
    assert.ok((await store.load(scope, next.taskId, true))!.drafts.some(row => row.key === TASK_CONTINUITY_KEY));
    bundle = (await store.load(scope, next.taskId, true))!;

    // Same-tenant/other-owner and other-workspace calls cannot use the actual
    // receipt even though they know every opaque locator.
    await assert.rejects(buildTaskContinuationContext({ ...continuity, sub: "other-member" }, bundle), TaskContinuityError);
    await assert.rejects(buildTaskContinuationContext({ ...continuity, workspaceId: randomUUID() }, bundle), TaskContinuityError);
    await pg.query("UPDATE yucer_gtm.market_segment SET name='New human version' WHERE id=$1", [receipt.result.object.id]);
    await assert.rejects(buildTaskContinuationContext(continuity, bundle), error => error instanceof TaskContinuityError && error.code === "source_changed");
    await assert.rejects(buildTaskContinuationContext({ ...continuity, source: async () => null }, bundle), error => error instanceof TaskContinuityError && error.code === "source_changed");
  } finally {
    for (const table of ["agent_execution_receipt", "agent_execution_grant", "agent_execution_step", "agent_task_turn", "agent_task_checkpoint",
      "agent_task_draft", "agent_task_session", "agent_task_reference", "agent_task", "agent_message", "agent_session"])
      await pg.query(`DELETE FROM yucer_agent.${table} WHERE workspace_id=$1`, [workspaceId]);
    await pg.query("DELETE FROM yucer_gtm.market_segment WHERE workspace_id=$1", [workspaceId]);
    await pg.end();
  }
});
