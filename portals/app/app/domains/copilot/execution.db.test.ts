import assert from "node:assert/strict";
import { randomUUID, createHash } from "node:crypto";
import { mock, test } from "node:test";
import { Client } from "pg";
import { PrismaTaskStore } from "./task-prisma-store";
import { PrismaCopilotStore } from "./prisma-store";
import { PERM_CODES } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { TASK_RULE_VERSION } from "./lib/task-contract";
import { mergeForm } from "./lib/business-form";
import {
  continueExecution,
  proposeExecution,
  grantExecution,
  executeStep,
  executeConfirmedSaveBatch,
  readExecutions,
  revokeExecution,
  type ExecutionContext,
} from "./execution-service";
import { writeBusinessForm, type BusinessReceipt } from "./execution-domain";
import { formReviewCatalog } from "../../api/copilot/tasks/form-review";
import { businessBindings } from "../../api/copilot/tasks/business";
import { readTaskSource } from "../../api/copilot/tasks/context";
import { getAccountStore, getCatalogStore, getPipelineStore } from "../shared/registry";
import { listProductUnits, upsertProduct } from "../catalog/service";
import { adjudicate, execute, type CopilotContext } from "./service";
import { getPrismaClient, inDomainTransaction, withDomainTransaction } from "../../lib/db";
import type { AppSession } from "../../(app)/lib/session";
import { readPrivateTask, runPrivateTaskTurn, type TaskContext } from "./task-service";
import { readExecutionDiagnostic } from "./lib/execution-diagnostic";
const skip = process.env.DATABASE_URL ? false : "no DATABASE_URL";
async function fixture(
  fn: (f: Awaited<ReturnType<typeof setup>>) => Promise<void>,
) {
  const f = await setup();
  try {
    await fn(f);
  } finally {
    for (const table of [
      "agent_action",
      "agent_execution_receipt",
      "agent_execution_grant",
      "agent_execution_step",
      "agent_task_turn",
      "agent_task_checkpoint",
      "agent_task_draft",
      "agent_task_session",
      "agent_task_reference",
      "agent_task",
      "agent_message",
      "agent_session",
    ]) {
      await f.pg.query(
        `DELETE FROM yucer_agent.${table} WHERE workspace_id=$1`,
        [f.session.workspaceId],
      );
    }
    await f.pg.query("DELETE FROM yucer_core.account WHERE workspace_id=$1",[f.session.workspaceId]);
    await f.pg.query(
      "DELETE FROM yucer_gtm.market_segment WHERE workspace_id=$1",
      [f.session.workspaceId],
    );
    for (const table of ["solution_item", "solution", "product", "product_unit", "product_status"])
      await f.pg.query(`DELETE FROM yucer_catalog.${table} WHERE workspace_id=$1`, [f.session.workspaceId]);
    await f.pg.end();
  }
}
async function setup() {
  const pg = new Client({ connectionString: process.env.TEST_ADMIN_DATABASE_URL ?? process.env.DATABASE_URL });
  await pg.connect();
  try {
    const session = {
      workspaceId: randomUUID(),
      user: { sub: "execution-owner" },
      scope: { kind: "workspace" },
      authz: { permissions: new Set(PERM_CODES) },
      entitlement: {
        ...EMPTY_ENTITLEMENT,
        product: "yucer",
        tier: "enterprise",
      },
      stores: { account: () => getAccountStore(), pipeline: () => getPipelineStore() },
    } as unknown as AppSession;
    session.entitlement.workspace_id = session.workspaceId;
    const store = new PrismaTaskStore(),
      sessions = new PrismaCopilotStore();
    const scope = {
      workspaceId: session.workspaceId,
      actorSub: session.user.sub,
    };
    const source = (o: Parameters<typeof readTaskSource>[1]) =>
      readTaskSource(session, o);
    const task: TaskContext = {
      ...scope,
      sub: scope.actorSub,
      holder: session.authz,
      entitlement: session.entitlement,
      store,
      sessions,
      source,
      refresh: async () => task,
      business: businessBindings(session, source),
      continuity: { readReceipts: async ids => {
        const db = await getPrismaClient();
        const receipts = await db.agentExecutionReceipt.findMany({ where: { ...scope, id: { in: [...ids] } } });
        const grants = await db.agentExecutionGrant.findMany({ where: { ...scope, id: { in: receipts.map(receipt => receipt.grantId) } } });
        return receipts.map(receipt => ({ ...receipt, result: receipt.result as unknown as BusinessReceipt,
          confirmedByUser: grants.some(grant => grant.id === receipt.grantId && grant.taskId === receipt.taskId && grant.confirmedIds.includes(receipt.stepId)) }));
      } },
    };
    const record = await store.create(
      scope,
      "Create a market",
      TASK_RULE_VERSION,
      [],
      randomUUID(),
    );
    const form = await task.business!.prepare(
      mergeForm(null, "segment", null, {
        name: "Receipt market",
        priority: 1,
        status: "active",
        criteria: {
          industries: [],
          regions: [],
          sizes: [],
          needSummary: "Agent-assisted research",
        },
      }),
    );
    assert.equal(
      await store.mutate(scope, record.id, record.revision, {
        ruleVersion: TASK_RULE_VERSION,
        draft: {
          key: "market",
          contractVersion: "business-form/1",
          text: JSON.stringify(form),
        },
      }),
      true,
    );
    const draft = (await store.load(scope, record.id, true))!.drafts[0]!;
    const ctx: ExecutionContext = {
      task,
      sessionHash: createHash("sha256").update("login-one").digest("hex"),
      write: (...args) => writeBusinessForm(session, ...args),
    };
    const step = await proposeExecution(ctx, record.id, {
      key: "market",
      draftId: draft.id,
      operation: "save",
    });
    const grant = await grantExecution(ctx, record.id, {
      stepIds: [step.id],
      confirmedIds: [step.id],
      mode: "ask_always",
    });
    return { pg, session, ctx, record, scope, store, draft, step, grant };
  } catch (error) {
    await pg.end();
    throw error;
  }
}
test("confirmed grants refresh identity before the transaction and once after acquiring the task lock", { skip }, () => fixture(async f => {
  const phases: boolean[] = [];
  f.ctx.task.refresh = async () => {
    phases.push(inDomainTransaction());
    if (inDomainTransaction()) await assert.rejects(f.pg.query(
      "SELECT id FROM yucer_agent.agent_task WHERE id=$1 FOR UPDATE NOWAIT", [f.record.id],
    ), (error: unknown) => !!error && typeof error === "object" && "code" in error && error.code === "55P03");
    return f.ctx.task;
  };
  const grant = await grantExecution(f.ctx, f.record.id, {
    stepIds: [f.step.id], confirmedIds: [f.step.id], mode: "ask_always",
  });
  assert.deepEqual(phases, [false, true], "nested validation must reuse only this operation's locked current identity");
  assert.deepEqual(grant.stepIds, [f.step.id]);
  const stored = await (await getPrismaClient()).agentExecutionGrant.findUnique({ where: { id: grant.id } });
  assert.deepEqual(stored?.confirmedIds, [f.step.id]);
  assert.equal(stored?.sessionHash, f.ctx.sessionHash);
}));

test("confirmed grants refuse authorization or workspace changes discovered after waiting for the task lock", { skip }, () => fixture(async f => {
  const task = f.ctx.task;
  const before = await f.pg.query("SELECT count(*)::int n FROM yucer_agent.agent_execution_grant WHERE task_id=$1", [f.record.id]);
  for (const change of ["permission", "workspace", "identity"] as const) {
    const changed = change === "permission" ? { ...task, holder: { permissions: new Set([...task.holder.permissions].filter(code => code !== "copilot.decide")) } }
      : change === "workspace" ? { ...task, workspaceId: randomUUID() } : { ...task, sub: "another-member" };
    task.refresh = async () => inDomainTransaction() ? changed : task;
    await assert.rejects(grantExecution(f.ctx, f.record.id, {
      stepIds: [f.step.id], confirmedIds: [f.step.id], mode: "ask_always",
    }), change === "permission" ? /permission_denied/ : /access_changed/);
  }
  const after = await f.pg.query("SELECT count(*)::int n FROM yucer_agent.agent_execution_grant WHERE task_id=$1", [f.record.id]);
  assert.equal(after.rows[0].n, before.rows[0].n);
  assert.equal((await f.pg.query("SELECT count(*)::int n FROM yucer_agent.agent_execution_receipt WHERE task_id=$1", [f.record.id])).rows[0].n, 0);
}));

test("confirmed grant source and expiry refusals retain the immutable proposal and roll back its task touch", { skip }, () => fixture(async f => {
  const task = f.ctx.task;
  const sourceId = randomUUID(), ref = { kind: "segment" as const, id: sourceId, version: "reviewed-version", role: "context" as const };
  const current = (await f.store.load(f.scope, f.record.id, true))!;
  await f.store.mutate(f.scope, f.record.id, current.task.revision, { ruleVersion: TASK_RULE_VERSION, references: [ref] });
  const source = task.source;
  task.source = async object => object.id === sourceId ? { kind: "segment", id: sourceId, version: "current-different-version" } : source(object);
  const before = (await f.pg.query("SELECT updated_at FROM yucer_agent.agent_task WHERE id=$1", [f.record.id])).rows[0].updated_at;
  await assert.rejects(grantExecution(f.ctx, f.record.id, {
    stepIds: [f.step.id], confirmedIds: [f.step.id], mode: "ask_always",
  }), /source_changed/);
  const after = (await f.pg.query("SELECT updated_at FROM yucer_agent.agent_task WHERE id=$1", [f.record.id])).rows[0].updated_at;
  assert.equal(after.getTime(), before.getTime());
  task.source = async object => object.id === sourceId ? { kind: "segment", id: sourceId, version: ref.version } : source(object);
  const past = new Date(Date.now() - 60000);
  await f.pg.query("UPDATE yucer_agent.agent_execution_step SET created_at=$1::timestamptz - interval '1 minute',expires_at=$1 WHERE id=$2", [past, f.step.id]);
  await assert.rejects(grantExecution(f.ctx, f.record.id, {
    stepIds: [f.step.id], confirmedIds: [f.step.id], mode: "ask_always",
  }), /authorization_expired/);
  const proposal = await proposeExecution(f.ctx, f.record.id, { key: f.draft.key, draftId: f.draft.id, operation: "save" });
  assert.equal(proposal.id, f.step.id);
  assert.equal(proposal.expiresAt.getTime(), past.getTime(), "repreparing does not renew an expired immutable proposal");
  assert.equal((await f.pg.query("SELECT count(*)::int n FROM yucer_agent.agent_execution_grant WHERE task_id=$1", [f.record.id])).rows[0].n, 1);
}));

test("concurrent confirmed grants recheck each locked attempt and still recover one native receipt", { skip }, () => fixture(async f => {
  const traces: Array<{ before: number; lockedTransactions: string[] }> = [];
  const contexts = Array.from({ length: 2 }, () => {
    const trace = { before: 0, lockedTransactions: [] as string[] };
    traces.push(trace);
    const task = { ...f.ctx.task, refresh: async (): Promise<TaskContext> => {
      if (inDomainTransaction()) {
        const rows = await (await getPrismaClient()).$queryRaw<Array<{ id: string }>>`SELECT pg_current_xact_id()::text AS id`;
        trace.lockedTransactions.push(rows[0]!.id);
      } else trace.before++;
      return task;
    } };
    return { ...f.ctx, task };
  });
  const grants = await Promise.all(contexts.map(ctx => grantExecution(ctx, f.record.id, {
    stepIds: [f.step.id], confirmedIds: [f.step.id], mode: "ask_always",
  })));
  for (const trace of traces) {
    assert.equal(trace.before, 1);
    assert.ok(trace.lockedTransactions.length > 0);
    assert.equal(new Set(trace.lockedTransactions).size, trace.lockedTransactions.length, "one current authority refresh per locked transaction attempt");
  }
  const receipts = await Promise.all(grants.map((grant, index) => executeStep(contexts[index]!, f.record.id, { stepId: f.step.id, grantId: grant.id })));
  assert.equal(receipts[0]!.id, receipts[1]!.id);
  assert.equal(receipts[0]!.result.object.id, receipts[1]!.result.object.id);
  assert.equal((await f.pg.query("SELECT count(*)::int n FROM yucer_gtm.market_segment WHERE workspace_id=$1", [f.session.workspaceId])).rows[0].n, 1);
  assert.equal((await readExecutions(f.ctx, f.record.id)).receipts.length, 1);
}));

for (const [failAt, stage, status, expectedGrantDelta] of [
  [1, "grant", 503, 0], [3, "batch", 503, 1], [4, "execute", 200, 1],
] as const) test(`execution HTTP identifies ${stage} failure at refresh ${failAt} without claiming a business write`, { skip }, t => fixture(async f => {
  const { executionHttp } = await import("../../api/copilot/tasks/[taskId]/execution/handler");
  const before = (await f.pg.query("SELECT count(*)::int n FROM yucer_agent.agent_execution_grant WHERE task_id=$1", [f.record.id])).rows[0].n;
  const secret = "PRIVATE-REFRESH-COOKIE-SQL";
  const trace: Array<{ refresh: number; inTransaction: boolean }> = [];
  const write = f.ctx.write;
  let writes = 0;
  f.ctx.write = async (...args) => { writes++; return write(...args); };
  f.ctx.task.refresh = async () => {
    trace.push({ refresh: trace.length + 1, inTransaction: inDomainTransaction() });
    if (trace.length === failAt) throw Object.assign(Error(secret), { code: "P2028", meta: { query: secret } });
    return f.ctx.task;
  };
  const request = new Request("http://localhost/api/copilot/tasks/task/execution", { method: "POST",
    headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "grant", stepIds: [f.step.id], confirmedIds: [f.step.id], mode: "ask_always" }) });
  const response = await executionHttp(request, f.record.id, async () => f.ctx);
  assert.equal(response.status, status);
  const safe = readExecutionDiagnostic(response.headers);
  assert.ok(safe);
  assert.equal(safe?.serverStage, stage); assert.equal(safe?.kind, "database"); assert.equal(safe?.databaseCode, "P2028");
  assert.match(response.headers.get("cache-control")!, /private, no-store/);
  const body = await response.json();
  if (status === 503) {
    assert.deepEqual(Object.keys(body).sort(), ["code", "message", "retryable"]);
    assert.equal(body.code, "COPILOT_EXECUTION_EXECUTION_UNAVAILABLE"); assert.equal(body.retryable, false);
  } else {
    assert.deepEqual(Object.keys(body).sort(), ["completed", "grant", "state"]);
    assert.equal(body.state, "partial_or_waiting"); assert.deepEqual(body.completed, []);
    const stored = await (await getPrismaClient()).agentExecutionGrant.findUnique({ where: { id: body.grant.id } });
    assert.deepEqual(stored?.stepIds, [f.step.id]); assert.deepEqual(stored?.confirmedIds, [f.step.id]);
  }
  assert.doesNotMatch(JSON.stringify({ body, headers: [...response.headers] }), new RegExp(secret));
  const after = (await f.pg.query("SELECT count(*)::int n FROM yucer_agent.agent_execution_grant WHERE task_id=$1", [f.record.id])).rows[0].n;
  assert.equal(after - before, expectedGrantDelta);
  assert.equal(writes, 0);
  assert.equal((await f.pg.query("SELECT count(*)::int n FROM yucer_agent.agent_execution_receipt WHERE task_id=$1", [f.record.id])).rows[0].n, 0);
  assert.equal((await f.pg.query("SELECT count(*)::int n FROM yucer_gtm.market_segment WHERE workspace_id=$1", [f.session.workspaceId])).rows[0].n, 0);
  assert.deepEqual(trace.map(item => item.inTransaction), [false, true, false, false].slice(0, failAt));
  t.diagnostic(JSON.stringify({ stage, status, trace, grantDelta: after - before, receipts: 0, writes }));
}));

test("execution HTTP response failure preserves a committed receipt and exact-step recovery never repeats the native write", { skip }, t => fixture(async f => {
  const { executionHttp } = await import("../../api/copilot/tasks/[taskId]/execution/handler");
  const before = (await f.pg.query("SELECT count(*)::int n FROM yucer_agent.agent_execution_grant WHERE task_id=$1", [f.record.id])).rows[0].n;
  const original = Response.json;
  const secret = "PRIVATE-RESPONSE-COOKIE-SQL";
  let serializations = 0;
  const serialize = mock.method(Response, "json", (...args: Parameters<typeof Response.json>) => {
    serializations++;
    if (serializations === 1) throw new TypeError(secret);
    return original(...args);
  });
  let response: Response;
  try {
    response = await executionHttp(new Request("http://localhost/api/copilot/tasks/task/execution", { method: "POST",
      headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "grant", stepIds: [f.step.id], confirmedIds: [f.step.id], mode: "ask_always" }) }), f.record.id, async () => f.ctx);
  } finally { serialize.mock.restore(); }
  assert.equal(response.status, 503);
  const safe = readExecutionDiagnostic(response.headers);
  assert.ok(safe);
  assert.equal(safe?.serverStage, "response"); assert.equal(safe?.kind, "type"); assert.equal(safe?.databaseCode, undefined);
  const body = await response.json();
  assert.deepEqual(Object.keys(body).sort(), ["code", "message", "retryable"]);
  assert.equal(body.code, "COPILOT_EXECUTION_EXECUTION_UNAVAILABLE"); assert.equal(body.retryable, false);
  assert.doesNotMatch(JSON.stringify({ body, headers: [...response.headers] }), new RegExp(secret));
  const db = await getPrismaClient();
  const receipt = await db.agentExecutionReceipt.findUnique({ where: { stepId: f.step.id } });
  assert.ok(receipt);
  const replay = await executeStep(f.ctx, f.record.id, { stepId: f.step.id, grantId: receipt.grantId });
  assert.equal(replay.id, receipt.id);
  assert.equal((await f.pg.query("SELECT count(*)::int n FROM yucer_gtm.market_segment WHERE workspace_id=$1", [f.session.workspaceId])).rows[0].n, 1);
  assert.equal((await f.pg.query("SELECT count(*)::int n FROM yucer_agent.agent_execution_receipt WHERE task_id=$1", [f.record.id])).rows[0].n, 1);
  const after = (await f.pg.query("SELECT count(*)::int n FROM yucer_agent.agent_execution_grant WHERE task_id=$1", [f.record.id])).rows[0].n;
  assert.equal(after - before, 1);
  assert.equal(serializations, 2);
  t.diagnostic(JSON.stringify({ stage: safe.serverStage, status: response.status, grantDelta: after - before,
    receipts: 1, nativeRecords: 1, replayReturnedOriginalReceipt: true }));
}));

test(
  "native service save and immutable receipt commit once; a lost response recovers the same UUID",
  { skip },
  () =>
    fixture(async (f) => {
      const receipt = await executeStep(f.ctx, f.record.id, {
        stepId: f.step.id,
        grantId: f.grant.id,
      });
      const second = await executeStep(f.ctx, f.record.id, {
        stepId: f.step.id,
        grantId: f.grant.id,
      });
      assert.equal(second.id, receipt.id);
      assert.equal(
        (
          await f.pg.query(
            "SELECT count(*) FROM yucer_gtm.market_segment WHERE workspace_id=$1",
            [f.session.workspaceId],
          )
        ).rows[0].count,
        "1",
      );
      assert.equal(
        (await readExecutions(f.ctx, f.record.id)).receipts.length,
        1,
      );
      const next = await continueExecution(f.ctx, f.record.id, receipt.id),
        replayed = await continueExecution(f.ctx, f.record.id, receipt.id),
        explicit = await continueExecution(f.ctx, f.record.id, receipt.id, [receipt.id]);
      assert.equal(next.taskId, replayed.taskId);
      assert.equal(next.taskId, explicit.taskId);
      assert.notEqual(next.taskId, f.record.id);
      const phase = await f.store.load(f.scope, next.taskId, true);
      assert.equal(phase!.messages.length, 0);
      assert.deepEqual(phase!.drafts.map(draft => draft.key).sort(), ["execution-receipt", "task-continuity"]);
      assert.match(phase!.drafts.find(draft => draft.key === "execution-receipt")!.text, /grantsCopied/);
      assert.equal((await readExecutions(f.ctx, next.taskId)).grants.length, 0);
      for (const ctx of [
        { ...f.ctx, sessionHash: "f".repeat(64) },
        { ...f.ctx, task: { ...f.ctx.task, sub: "other" } },
      ])
        await assert.rejects(
          executeStep(ctx, f.record.id, {
            stepId: f.step.id,
            grantId: f.grant.id,
          }),
        );
    }),
);
test(
  "receipt failure rolls back actual domain service changes; retry cannot duplicate a hidden partial write",
  { skip },
  () =>
    fixture(async (f) => {
      const ctx = {
        ...f.ctx,
        write: async (...args: Parameters<ExecutionContext["write"]>) => {
          await f.ctx.write(...args);
          throw Error("simulated_receipt_failure");
        },
      };
      await assert.rejects(
        executeStep(ctx, f.record.id, {
          stepId: f.step.id,
          grantId: f.grant.id,
        }),
        /simulated_receipt_failure/,
      );
      assert.equal(
        (
          await f.pg.query(
            "SELECT count(*) FROM yucer_gtm.market_segment WHERE workspace_id=$1",
            [f.session.workspaceId],
          )
        ).rows[0].count,
        "0",
      );
      assert.equal(
        (
          await f.pg.query(
            "SELECT count(*) FROM yucer_agent.agent_execution_receipt WHERE task_id=$1",
            [f.record.id],
          )
        ).rows[0].count,
        "0",
      );
      await executeStep(f.ctx, f.record.id, {
        stepId: f.step.id,
        grantId: f.grant.id,
      });
    }),
);
test(
  "stale immutable form, cancellation, revocation and real expiry block native writes",
  { skip },
  () =>
    fixture(async (f) => {
      await revokeExecution(f.ctx, f.record.id, f.grant.id);
      await assert.rejects(
        executeStep(f.ctx, f.record.id, {
          stepId: f.step.id,
          grantId: f.grant.id,
        }),
        /grant_revoked/,
      );
      const expired = await grantExecution(f.ctx, f.record.id, {
        stepIds: [f.step.id],
        confirmedIds: [f.step.id],
        mode: "ask_always",
        seconds: 1,
      });
      await new Promise((resolve) => setTimeout(resolve, 1100));
      await assert.rejects(
        executeStep(f.ctx, f.record.id, {
          stepId: f.step.id,
          grantId: expired.id,
        }),
        /authorization_expired/,
      );
      const grant = await grantExecution(f.ctx, f.record.id, {
        stepIds: [f.step.id],
        confirmedIds: [f.step.id],
        mode: "ask_always",
      });
      await f.pg.query(
        "UPDATE yucer_agent.agent_task SET status='cancelled' WHERE id=$1",
        [f.record.id],
      );
      await assert.rejects(
        executeStep(f.ctx, f.record.id, {
          stepId: f.step.id,
          grantId: grant.id,
        }),
        /task_not_active/,
      );
      const cancelled = await readExecutions(f.ctx, f.record.id);
      assert.equal(cancelled.canPrepare, false);
      assert.equal(cancelled.steps[0]?.status, "proposal_unavailable");
      await f.pg.query(
        "UPDATE yucer_agent.agent_task SET status='active' WHERE id=$1",
        [f.record.id],
      );
      const bundle = (await f.store.load(f.scope, f.record.id, true))!;
      await f.store.mutate(f.scope, f.record.id, bundle.task.revision, {
        ruleVersion: TASK_RULE_VERSION,
        draft: {
          key: "market",
          contractVersion: "business-form/1",
          text: JSON.stringify(
            mergeForm(null, "segment", null, { name: "Changed" }),
          ),
        },
      });
      await assert.rejects(
        executeStep(f.ctx, f.record.id, {
          stepId: f.step.id,
          grantId: grant.id,
        }),
        /form_changed/,
      );
      const replaced = await readExecutions(f.ctx, f.record.id);
      assert.equal(replaced.canPrepare, true);
      assert.equal(replaced.steps[0]?.status, "proposal_unavailable");
      assert.equal(replaced.steps[0]?.form, undefined);
      assert.equal(
        (
          await f.pg.query(
            "SELECT count(*) FROM yucer_gtm.market_segment WHERE workspace_id=$1",
            [f.session.workspaceId],
          )
        ).rows[0].count,
        "0",
      );
    }),
);

test(
  "concurrent instances submit one actual native record and recover one receipt",
  { skip },
  () =>
    fixture(async (f) => {
      const results = await Promise.all(
        Array.from({ length: 3 }, () =>
          executeStep({ ...f.ctx }, f.record.id, {
            stepId: f.step.id,
            grantId: f.grant.id,
          }),
        ),
      );
      assert.equal(new Set(results.map((r) => r.id)).size, 1);
      assert.equal(
        (
          await f.pg.query(
            "SELECT count(*) FROM yucer_gtm.market_segment WHERE workspace_id=$1",
            [f.session.workspaceId],
          )
        ).rows[0].count,
        "1",
      );
    }),
);

test("HTTP authorizes concrete steps, reports partial failure and recovers receipts without replay", {skip}, () => fixture(async f=>{
  const {executionHttp}=await import("../../api/copilot/tasks/[taskId]/execution/handler");
  const request=(value?:unknown)=>new Request("http://localhost/api/copilot/tasks/task/execution",value===undefined?undefined:{method:"POST",body:JSON.stringify(value)});
  const resolve=async()=>f.ctx;
  const denied=await executionHttp(request({action:"grant",stepIds:[f.step.id],confirmedIds:[],mode:"ask_always"}),f.record.id,resolve);
  assert.equal(denied.status,409);
  assert.equal((await denied.json()).code,"COPILOT_EXECUTION_TASK_AUTHORIZATION_REQUIRED");
  const result=await executionHttp(request({action:"grant",stepIds:[f.step.id],confirmedIds:[f.step.id],mode:"ask_always"}),f.record.id,resolve);
  const completed=await result.json();
  assert.equal(completed.state,"succeeded");
  assert.equal(completed.completed.length,1);
  const read=await executionHttp(request(),f.record.id,resolve);
  const state=await read.json();
  assert.equal(state.steps[0].status,"succeeded");
  const replay=await executionHttp(request({action:"execute",stepId:f.step.id,grantId:completed.grant.id}),f.record.id,resolve);
  assert.equal((await replay.json()).id,completed.completed[0].id);
  assert.equal((await executionHttp(request({action:"revoke",grantId:completed.grant.id}),f.record.id,resolve)).status,200);
  const next=await executionHttp(request({action:"continue",receiptId:completed.completed[0].id}),f.record.id,resolve);
  assert.notEqual((await next.json()).taskId,f.record.id);
  const proposal=await executionHttp(request({action:"propose",key:"market",draftId:f.draft.id,operation:"save"}),f.record.id,resolve);
  assert.equal((await proposal.json()).id,f.step.id);
}));

test("partial native saves recover the completed receipt and resume only the unfinished step", { skip }, () =>
  fixture(async (f) => {
    const { executionHttp } = await import("../../api/copilot/tasks/[taskId]/execution/handler");
    const current = (await f.store.load(f.scope, f.record.id, true))!;
    const form = await f.ctx.task.business!.prepare(
      mergeForm(null, "segment", null, {
        name: "Recovery market", priority: 2, status: "active",
        criteria: { needSummary: "Optional matching dimensions are not set" },
      }),
    );
    assert.equal(await f.store.mutate(f.scope, f.record.id, current.task.revision, {
      ruleVersion: TASK_RULE_VERSION,
      draft: { key: "second", contractVersion: "business-form/1", text: JSON.stringify(form) },
    }), true);
    const secondDraft = (await f.store.load(f.scope, f.record.id, true))!.drafts.find((d) => d.key === "second")!;
    const second = await proposeExecution(f.ctx, f.record.id, {
      key: secondDraft.key, draftId: secondDraft.id, operation: "save",
    });
    const nativeWrites: string[] = [];
    let interrupt = true;
    const ctx: ExecutionContext = {
      ...f.ctx,
      write: async (...args) => {
        nativeWrites.push(args[2]);
        const record = await f.ctx.write(...args);
        if (interrupt && args[2] === second.id) throw Error("simulated_receipt_failure");
        return record;
      },
    };
    const call = (body?: object) => executionHttp(
      new Request("http://localhost/api/copilot/tasks/test/execution", body
        ? { method: "POST", body: JSON.stringify(body) }
        : undefined),
      f.record.id,
      async () => ctx,
    );
    const ids = [f.step.id, second.id];
    const response = await call({ action: "grant", stepIds: ids, confirmedIds: ids, mode: "ask_always" });
    assert.equal(response.status, 200);
    const partial = await response.json();
    assert.equal(partial.state, "partial_or_waiting");
    assert.equal(partial.completed.length, 1);
    assert.deepEqual(nativeWrites, ids);

    const persisted = await (await call()).json();
    assert.equal(persisted.steps.find((s: { id: string }) => s.id === f.step.id).status, "succeeded");
    const failed = persisted.steps.find((s: { id: string }) => s.id === second.id);
    assert.equal(failed.status, "failed");
    assert.equal(failed.lastError, "simulated_receipt_failure");
    assert.deepEqual(persisted.receipts.map((r: { id: string }) => r.id), [partial.completed[0].id]);
    assert.equal(persisted.grants.find((g: { id: string }) => g.id === partial.grant.id).remainingActions, 1);
    assert.deepEqual(nativeWrites, ids);

    interrupt = false;
    const resumed = await call({ action: "execute", stepId: second.id, grantId: partial.grant.id });
    assert.equal(resumed.status, 200);
    const final = await readExecutions(ctx, f.record.id);
    assert.deepEqual(final.steps.map((s) => s.status), ["succeeded", "succeeded"]);
    assert.equal(final.receipts.length, 2);
    assert.equal(final.grants.find((g) => g.id === partial.grant.id)?.remainingActions, 0);
    assert.deepEqual(nativeWrites, [...ids, second.id]);
    const records = await f.pg.query(
      "SELECT name, criteria FROM yucer_gtm.market_segment WHERE workspace_id=$1 ORDER BY priority",
      [f.session.workspaceId],
    );
    assert.deepEqual(records.rows.map((r) => r.name), ["Receipt market", "Recovery market"]);
    assert.deepEqual(records.rows[1].criteria, {
      industries: [], regions: [], needSummary: "Optional matching dimensions are not set",
    });
  }),
);

test("editing an existing source hides obsolete content but preserves independently validated receipt recovery", {skip},()=>fixture(async f=>{
  const first=await executeStep(f.ctx,f.record.id,{stepId:f.step.id,grantId:f.grant.id});
  const result=first.result as unknown as {object:{kind:"segment";id:string};version:string};
  const task=await f.store.create(f.scope,"Refine saved market",TASK_RULE_VERSION,[{...result.object,version:result.version,role:"target"}],randomUUID());
  const form=await f.ctx.task.business!.prepare(mergeForm(null,"segment",result.object.id,{name:"Refined market"}));
  await f.store.mutate(f.scope,task.id,task.revision,{ruleVersion:TASK_RULE_VERSION,draft:{key:"refine",text:JSON.stringify(form),contractVersion:"business-form/1"}});
  const draft=(await f.store.load(f.scope,task.id,true))!.drafts[0]!;
  const step=await proposeExecution(f.ctx,task.id,{key:"refine",draftId:draft.id,operation:"save"});
  const grant=await grantExecution(f.ctx,task.id,{stepIds:[step.id],confirmedIds:[step.id],mode:"ask_always"});
  const receipt=await executeStep(f.ctx,task.id,{stepId:step.id,grantId:grant.id});
  const state=await readExecutions(f.ctx,task.id);
  assert.equal(state.receipts.length,1);
  assert.equal(state.steps[0]!.form,undefined);
  assert.equal(state.steps[0]!.status,"succeeded");
  const phase=await continueExecution(f.ctx,task.id,receipt.id);
  assert.notEqual(phase.taskId,task.id);
  const persisted=await f.pg.query("SELECT result FROM yucer_agent.agent_execution_receipt WHERE id=$1",[receipt.id]);
  await f.pg.query("UPDATE yucer_gtm.market_segment SET name='Later business revision' WHERE id=$1",[result.object.id]);
  const history=await readExecutions(f.ctx,task.id);
  assert.equal(history.receipts.length,1);
  assert.equal(history.steps[0]!.status,"succeeded");
  assert.equal(history.steps[0]!.form,undefined,"changed source text remains withheld");
  assert.equal(history.receipts[0]!.result.recordUpdated,true);
  assert.equal(history.receipts[0]!.result.version,(receipt.result as unknown as BusinessReceipt).version,"never relabel the saved version");
  assert.doesNotMatch(JSON.stringify(history),/Refined market|Later business revision/);
  await assert.rejects(continueExecution(f.ctx,task.id,receipt.id),/receipt_source_changed/);
  await assert.rejects(executeStep(f.ctx,task.id,{stepId:step.id,grantId:grant.id}),/receipt_source_changed/);
  assert.deepEqual((await f.pg.query("SELECT result FROM yucer_agent.agent_execution_receipt WHERE id=$1",[receipt.id])).rows,persisted.rows);
  assert.equal((await f.pg.query("SELECT count(*)::int n FROM yucer_agent.agent_execution_receipt WHERE task_id=$1",[task.id])).rows[0].n,1);
  const blocked={...f.ctx,task:{...f.ctx.task,refresh:async()=>({...f.ctx.task,source:async()=>null})}};
  assert.equal((await readExecutions(blocked,task.id)).receipts.length,0);
  assert.equal((await readExecutions(blocked,task.id)).steps[0]!.status,"result_unavailable");
  await assert.rejects(continueExecution(blocked,task.id,receipt.id),/receipt_source_changed/);
}));

test("grant boundaries refuse malformed scope, changed identity, missing permission and stale rules", {skip},()=>fixture(async f=>{
  for(const value of [null,[],{sql:"select 1"},{stepIds:[]},{stepIds:[f.step.id,f.step.id],mode:"ask_always"},{stepIds:[f.step.id],confirmedIds:[randomUUID()],mode:"ask_always"},{stepIds:[f.step.id],mode:"unknown"},{stepIds:[f.step.id],mode:"ask_always",seconds:3601},{stepIds:[f.step.id],mode:"ask_always",maxActions:2}])
    await assert.rejects(grantExecution(f.ctx,f.record.id,value),/invalid_execution_request/);
  for(const value of [{key:"market",draftId:"bad",operation:"save"},{key:"market",draftId:f.draft.id,operation:"publish"},{key:"missing",draftId:f.draft.id,operation:"save"}])
    await assert.rejects(proposeExecution(f.ctx,f.record.id,value));
  const noPermission={...f.ctx.task,holder:{permissions:new Set<never>()}};
  const changed={...f.ctx.task,sub:"other"};
  for(const live of [null,noPermission,changed])
    await assert.rejects(readExecutions({...f.ctx,task:{...f.ctx.task,refresh:async()=>live}},f.record.id));
  await assert.rejects(revokeExecution(f.ctx,f.record.id,randomUUID()),/grant_unavailable/);
  await assert.rejects(continueExecution(f.ctx,f.record.id,randomUUID()),/not_found/);
  await f.pg.query("UPDATE yucer_agent.agent_task SET rule_version='obsolete' WHERE id=$1",[f.record.id]);
  await assert.rejects(proposeExecution(f.ctx,f.record.id,{key:"market",draftId:f.draft.id,operation:"save"}),/rule_changed/);
  assert.equal((await readExecutions(f.ctx,f.record.id)).steps[0]!.form,undefined);
}));

test("customer registration saves a selected active market and leaves unknown optional facts empty",{skip},()=>fixture(async f=>{
 const segmentId=randomUUID();
 await f.pg.query("INSERT INTO yucer_gtm.market_segment(id,workspace_id,segment_code,name,status) VALUES($1,$2,$3,'Registration market','active')",[segmentId,f.session.workspaceId,`REG-${segmentId}`]);
 const current=(await f.store.load(f.scope,f.record.id,true))!;
 const form=await f.ctx.task.business!.prepare(mergeForm(null,"account",null,{name:"Researched registration",segmentId}));
 assert.equal(await f.store.mutate(f.scope,f.record.id,current.task.revision,{ruleVersion:TASK_RULE_VERSION,draft:{key:"customer",contractVersion:"business-form/1",text:JSON.stringify(form)}}),true);
 const draft=(await f.store.load(f.scope,f.record.id,true))!.drafts.find(d=>d.key==="customer")!;
 const step=await proposeExecution(f.ctx,f.record.id,{key:draft.key,draftId:draft.id,operation:"save"});
 const grant=await grantExecution(f.ctx,f.record.id,{stepIds:[step.id],confirmedIds:[step.id],mode:"ask_always"});
 const input={stepId:step.id,grantId:grant.id};
 const receipt=await executeStep(f.ctx,f.record.id,input);
 const saved=await f.pg.query("SELECT id,name,segment_id,tier,owner_sub,website,credit_code,employee_count,industry_id,customer_type_id,customer_size_id,customer_nature_id FROM yucer_core.account WHERE workspace_id=$1",[f.session.workspaceId]);
 assert.equal(saved.rows.length,1);
 assert.equal(saved.rows[0].segment_id,segmentId);
 assert.equal(saved.rows[0].name,"Researched registration");
 assert.equal(saved.rows[0].tier,"standard");
 assert.equal(saved.rows[0].owner_sub,f.session.user.sub);
 for(const field of ["website","credit_code","employee_count","industry_id","customer_type_id","customer_size_id","customer_nature_id"])assert.equal(saved.rows[0][field],null,field);
 assert.equal((await executeStep(f.ctx,f.record.id,input)).id,receipt.id);
 assert.equal((await f.pg.query("SELECT count(*) FROM yucer_core.account WHERE workspace_id=$1",[f.session.workspaceId])).rows[0].count,"1");
 const result=await readExecutions(f.ctx,f.record.id);
 assert.equal(result.receipts.filter(row=>row.stepId===step.id).length,1);
}));

test("customer registration rejects an inactive or foreign market without writing a customer",{skip},()=>fixture(async f=>{
 for(const otherWorkspace of [false,true]){
  const segmentId=randomUUID(),workspaceId=otherWorkspace?randomUUID():f.session.workspaceId;
  try{
   await f.pg.query("INSERT INTO yucer_gtm.market_segment(id,workspace_id,segment_code,name,status) VALUES($1,$2,$3,'Unavailable market',$4)",[segmentId,workspaceId,`REG-${segmentId}`,otherWorkspace?"active":"retired"]);
   const form=mergeForm(null,"account",null,{name:"Must not register",segmentId});
   await assert.rejects(withDomainTransaction(()=>writeBusinessForm(f.session,form,"save",randomUUID())),/segment_unknown/);
   assert.equal((await f.pg.query("SELECT count(*) FROM yucer_core.account WHERE workspace_id=$1",[f.session.workspaceId])).rows[0].count,"0");
  }finally{await f.pg.query("DELETE FROM yucer_gtm.market_segment WHERE id=$1",[segmentId]);}
 }
}));

test("ten customers share one exact-snapshot grant; retries recover original UUIDs and partial failure does not repeat successful registrations",{skip},()=>fixture(async f=>{
 const steps=[];
 for(let i=0;i<10;i++){
  const current=(await f.store.load(f.scope,f.record.id,true))!;
  const key=`customer_${i}`,form=await f.ctx.task.business!.prepare(mergeForm(null,"account",null,{name:`XC acceptance ${i}`,tier:"standard"}));
  assert.equal(await f.store.mutate(f.scope,f.record.id,current.task.revision,{ruleVersion:TASK_RULE_VERSION,draft:{key,contractVersion:"business-form/1",text:JSON.stringify(form)}}),true);
  const draft=(await f.store.load(f.scope,f.record.id,true))!.drafts.find(d=>d.key===key)!;
  steps.push(await proposeExecution(f.ctx,f.record.id,{key,draftId:draft.id,operation:"save"}));
 }
 const ids=steps.map(s=>s.id),grant=await grantExecution(f.ctx,f.record.id,{stepIds:ids,confirmedIds:ids,mode:"ask_always"});
 const receipts=[];
 for(let i=0;i<steps.length;i++){
  const input={stepId:steps[i]!.id,grantId:grant.id};
  if(i===4){await assert.rejects(executeStep({...f.ctx,write:async()=>{throw Error("temporary_failure");}},f.record.id,input));continue;}
  receipts.push(await executeStep(f.ctx,f.record.id,input));
 }
 assert.equal((await f.pg.query("SELECT count(*) FROM yucer_core.account WHERE workspace_id=$1",[f.session.workspaceId])).rows[0].count,"9");
 const failed=await executeStep(f.ctx,f.record.id,{stepId:steps[4]!.id,grantId:grant.id});receipts.push(failed);
 const replayed=await executeStep(f.ctx,f.record.id,{stepId:steps[0]!.id,grantId:grant.id});assert.equal(replayed.id,receipts[0]!.id);
 assert.equal(new Set(receipts.map(r=>r.id)).size,10);
 assert.equal((await f.pg.query("SELECT count(*) FROM yucer_core.account WHERE workspace_id=$1",[f.session.workspaceId])).rows[0].count,"10");
 const results=await readExecutions(f.ctx,f.record.id);assert.equal(results.receipts.length,10);assert.ok(results.receipts.every(r=>(r.result as {object:{kind:string}}).object.kind==="account"));
}));

async function existingBatch(f: Awaited<ReturnType<typeof setup>>, authorize = true, executionContext = f.ctx) {
  const ids = [randomUUID(), randomUUID()];
  await f.pg.query("INSERT INTO yucer_gtm.market_segment(id,workspace_id,segment_code,name,criteria) VALUES($1,$3,$4,'Original A','{}'),($2,$3,$5,'Original B','{}')", [...ids, f.session.workspaceId, `BATCH-${ids[0]}`, `BATCH-${ids[1]}`]);
  const sources = await Promise.all(ids.map(async id => (await f.ctx.task.source({ kind: "segment", id }))!));
  const record = await f.store.create(f.scope, "Correct both existing markets", TASK_RULE_VERSION, sources.map(source => ({ ...source, role: "target" as const })), randomUUID());
  const steps = [];
  for (const [index, id] of ids.entries()) {
    const form = await f.ctx.task.business!.prepare(mergeForm(null, "segment", id, { name: `Reviewed ${index === 0 ? "A" : "B"}` }));
    // Real model turns preserve every source read in the turn on their drafts.
    form.sources = [...form.sources, ...sources].filter((source, index, rows) => rows.findIndex(row => row.kind === source.kind && row.id === source.id) === index);
    const b = (await f.store.load(f.scope, record.id, true))!, key = `edit_${index}`;
    await f.store.mutate(f.scope, record.id, b.task.revision, { ruleVersion: TASK_RULE_VERSION, draft: { key, text: JSON.stringify(form), contractVersion: "business-form/1" } });
    const draft = (await f.store.load(f.scope, record.id, true))!.drafts.find(draft => draft.key === key)!;
    steps.push(await proposeExecution(executionContext, record.id, { key, draftId: draft.id, operation: "save" }));
  }
  const stepIds = steps.map(step => step.id);
  const grant = authorize ? await grantExecution(f.ctx, record.id, { stepIds, confirmedIds: stepIds, mode: "ask_always", maxActions: 2 }) : null;
  return { ids, sources, record, steps, stepIds, grant };
}
async function batchNames(f: Awaited<ReturnType<typeof setup>>, ids: string[]) {
  return (await f.pg.query("SELECT name FROM yucer_gtm.market_segment WHERE id=ANY($1::uuid[]) ORDER BY array_position($1::uuid[],id)", [ids])).rows.map(row => row.name);
}

function legacyContext(f: Awaited<ReturnType<typeof setup>>): CopilotContext {
  return { workspaceId: f.session.workspaceId, sub: f.session.user.sub,
    holder: f.session.authz, entitlement: f.session.entitlement, store: f.ctx.task.sessions };
}
async function acceptedLegacy(f: Awaited<ReturnType<typeof setup>>) {
  const ctx = legacyContext(f);
  const [action] = await ctx.store.createProposals(ctx.workspaceId, [{ sessionId: null, actionType: "advance_stage",
    subjectType: "opportunity", subjectId: randomUUID(), payload: { to: "validate" }, rationale: null, confidence: 90 }]);
  assert.ok(action);
  assert.equal((await adjudicate(ctx, [action.id], "accept")).ok, true);
  return { ctx, action };
}

test("legacy native refusal persists failed independently of domain rollback and preserves approval", { skip }, () => fixture(async f => {
  const { ctx, action } = await acceptedLegacy(f);
  const before = (await ctx.store.getProposal(ctx.workspaceId, action.id))!;
  const result = await execute(ctx, action.id);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.violations[0]!.code, "not_found");
  const saved = (await ctx.store.getProposal(ctx.workspaceId, action.id))!;
  assert.equal(saved.status, "failed");
  assert.equal(saved.decidedBySub, before.decidedBySub);
  assert.deepEqual(saved.decidedAt, before.decidedAt);
  assert.equal(saved.executedAt, null);
  const repeat = await execute(ctx, action.id);
  assert.equal(repeat.ok, false);
  if (!repeat.ok) assert.equal(repeat.violations[0]!.code, "not_executable");
  assert.equal((await ctx.store.getProposal(ctx.workspaceId, action.id))!.status, "failed");
}));

test("legacy refused and thrown native attempts roll back domain writes before recording failed", { skip }, async t => {
  for (const outcome of ["refused", "thrown", "database"] as const) await t.test(outcome, () => fixture(async f => {
    const { ctx, action } = await acceptedLegacy(f);
    const pipeline = getPipelineStore();
    const probe = randomUUID();
    // Inject at the real native service's persistence boundary, after the
    // action lock but before it refuses/throws. The write uses the same tx.
    const mocked = t.mock.method(pipeline, "getOpportunity", async () => {
      await (await getPrismaClient()).$executeRaw`INSERT INTO yucer_gtm.market_segment(id,workspace_id,segment_code,name,criteria) VALUES(${probe}::uuid,${ctx.workspaceId}::uuid,${`ROLLBACK-${probe}`},'Native rollback probe','{}'::jsonb)`;
      if (outcome === "thrown") throw Error("native_interrupted");
      if (outcome === "database") await (await getPrismaClient()).$queryRaw`SELECT 1/0`;
      return null;
    });
    try {
      if (outcome === "thrown") await assert.rejects(execute(ctx, action.id), /native_interrupted/);
      else if (outcome === "database") await assert.rejects(execute(ctx, action.id), /division by zero/);
      else assert.equal((await execute(ctx, action.id)).ok, false);
      assert.equal((await f.pg.query("SELECT count(*)::int n FROM yucer_gtm.market_segment WHERE id=$1", [probe])).rows[0].n, 0);
      assert.equal((await ctx.store.getProposal(ctx.workspaceId, action.id))!.status, "failed");
    } finally { mocked.mock.restore(); }
  }));
});

test("concurrent refused legacy executions keep one terminal failure and cannot revive an attempt", { skip }, () => fixture(async f => {
  const { ctx, action } = await acceptedLegacy(f);
  const results = await Promise.all([execute(ctx, action.id), execute(ctx, action.id)]);
  assert.ok(results.every(result => !result.ok));
  assert.equal((await ctx.store.getProposal(ctx.workspaceId, action.id))!.status, "failed");
}));

test("legacy execution refuses caller-owned transactions before any native attempt", { skip }, () => fixture(async f => {
  const { ctx, action } = await acceptedLegacy(f);
  const result = await withDomainTransaction(() => execute(ctx, action.id));
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.violations[0]!.code, "execution_transaction_conflict");
  assert.equal((await ctx.store.getProposal(ctx.workspaceId, action.id))!.status, "accepted");
}));

test("new and historical solution receipts open the registered selector without rewriting history", { skip }, () => fixture(async f => {
  const catalog = getCatalogStore();
  const base = { workspaceId: f.session.workspaceId, sub: f.session.user.sub, holder: f.session.authz, entitlement: f.session.entitlement, store: catalog };
  const units = await listProductUnits(base);
  assert.ok(units.ok);
  const product = await upsertProduct(base, { productCode: "RECEIPT-ROUTE", name: "Receipt route product", unitId: units.value[0]!.id, novelty: "existing" }, "create");
  assert.ok(product.ok);
  const form = await f.ctx.task.business!.prepare(mergeForm(null, "solution", null, {
    name: "Solution result route", summary: "Verified navigation", scenario: "Receipt recovery", novelty: "existing",
    items: [{ productId: product.value.id, quantity: 1, optional: false, note: null }],
  }));
  const current = (await f.store.load(f.scope, f.record.id, true))!;
  assert.equal(await f.store.mutate(f.scope, f.record.id, current.task.revision, { ruleVersion: TASK_RULE_VERSION,
    draft: { key: "solution", text: JSON.stringify(form), contractVersion: "business-form/1" } }), true);
  const draft = (await f.store.load(f.scope, f.record.id, true))!.drafts.find(row => row.key === "solution")!;
  const step = await proposeExecution(f.ctx, f.record.id, { key: "solution", draftId: draft.id, operation: "save" });
  const grant = await grantExecution(f.ctx, f.record.id, { stepIds: [step.id], confirmedIds: [step.id], mode: "ask_always" });
  const receipt = await executeStep(f.ctx, f.record.id, { stepId: step.id, grantId: grant.id });
  const expected = `/solution?solution=${receipt.result.object.id}`;
  assert.equal(receipt.result.href, expected);
  const historical = `/solution/${receipt.result.object.id}`;
  // Test-admin only: emulate the immutable bytes written by the old server.
  await f.pg.query("UPDATE yucer_agent.agent_execution_receipt SET result=jsonb_set(result,'{href}',to_jsonb($2::text)) WHERE id=$1", [receipt.id, historical]);
  const read = await readExecutions(f.ctx, f.record.id);
  assert.equal(read.receipts.find(row => row.id === receipt.id)!.result.href, expected);
  const replay = await executeStep(f.ctx, f.record.id, { stepId: step.id, grantId: grant.id });
  assert.equal(replay.id, receipt.id);
  assert.equal(replay.result.href, expected);
  assert.equal((await f.pg.query("SELECT result->>'href' href FROM yucer_agent.agent_execution_receipt WHERE id=$1", [receipt.id])).rows[0].href, historical);
}));

test("one HTTP confirmed grant atomically saves two existing targets despite the old task source versions", { skip }, () => fixture(async f => {
  const { executionHttp } = await import("../../api/copilot/tasks/[taskId]/execution/handler");
  const batch = await existingBatch(f, false);
  const response = await executionHttp(new Request("http://localhost/api/copilot/tasks/test/execution", { method: "POST", body: JSON.stringify({ action: "grant", stepIds: batch.stepIds, confirmedIds: batch.stepIds, mode: "ask_always", maxActions: 2 }) }), batch.record.id, async () => f.ctx);
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.state, "succeeded");
  assert.equal(result.completed.length, 2);
  assert.deepEqual(await batchNames(f, batch.ids), ["Reviewed A", "Reviewed B"]);
  const read = await readExecutions(f.ctx, batch.record.id);
  assert.equal(read.receipts.length, 2);
  assert.deepEqual(read.steps.map(step => step.status), ["succeeded", "succeeded"]);
  assert.equal(read.grants[0]!.remainingActions, 0);
  assert.equal((await readPrivateTask(f.ctx.task, batch.record.id)).ok, false, "old provenance stays historical");
  // References created in the same transaction share a timestamp; their order
  // is unspecified. Verify every historical identity/version, including count.
  const byIdentity = (a: { kind: string; id: string }, b: { kind: string; id: string }) => a.kind.localeCompare(b.kind) || a.id.localeCompare(b.id);
  assert.deepEqual((await f.store.load(f.scope, batch.record.id))!.references.map(({ kind, id, version }) => ({ kind, id, version })).sort(byIdentity), [...batch.sources].sort(byIdentity));
}));

test("a later target write failure rolls back all earlier batch writes and receipts", { skip }, () => fixture(async f => {
  const batch = await existingBatch(f), written: string[] = [];
  const ctx = { ...f.ctx, write: async (...args: Parameters<ExecutionContext["write"]>) => {
    written.push(args[2]);
    const object = await f.ctx.write(...args);
    if (args[2] === batch.steps[1]!.id) throw Error("batch_second_write_failed");
    return object;
  } };
  await assert.rejects(executeConfirmedSaveBatch(ctx, batch.record.id, batch.grant!.id), /batch_second_write_failed/);
  assert.deepEqual(written, batch.stepIds);
  assert.deepEqual(await batchNames(f, batch.ids), ["Original A", "Original B"]);
  assert.equal((await f.pg.query("SELECT count(*)::int n FROM yucer_agent.agent_execution_receipt WHERE task_id=$1", [batch.record.id])).rows[0].n, 0);
  assert.equal((await readExecutions(f.ctx, batch.record.id)).grants[0]!.remainingActions, 2);
  const state = await readExecutions(f.ctx, batch.record.id);
  assert.ok(state.steps.every(step => step.status === "failed" && step.lastError === "batch_second_write_failed"));
}));

test("single-step recovery keeps the original confirmed existing-target grant atomic", { skip }, () => fixture(async f => {
  const { executionHttp } = await import("../../api/copilot/tasks/[taskId]/execution/handler");
  const batch = await existingBatch(f);
  let writes = 0;
  const failed = { ...f.ctx, write: async (...args: Parameters<ExecutionContext["write"]>) => {
    writes++;
    const result = await f.ctx.write(...args);
    if (args[2] === batch.steps[1]!.id) throw Error("second_target_still_unavailable");
    return result;
  } };
  await assert.rejects(executeConfirmedSaveBatch(failed, batch.record.id, batch.grant!.id), /second_target_still_unavailable/);
  // This is the old board's ordinary retry request, including a partial
  // selection. It must not commit target A while the whole grant still fails.
  await assert.rejects(executeStep(failed, batch.record.id, { stepId: batch.stepIds[0], grantId: batch.grant!.id }), /second_target_still_unavailable/);
  assert.equal(writes, 4);
  assert.deepEqual(await batchNames(f, batch.ids), ["Original A", "Original B"]);
  assert.equal((await readExecutions(f.ctx, batch.record.id)).receipts.length, 0);

  const input = { action: "execute", stepId: batch.stepIds[0], grantId: batch.grant!.id };
  const retry = await executionHttp(new Request("http://localhost/api/copilot/tasks/test/execution", { method: "POST", body: JSON.stringify(input) }), batch.record.id, async () => f.ctx);
  assert.equal(retry.status, 200);
  const first = await retry.json();
  assert.equal(first.stepId, batch.stepIds[0]);
  assert.deepEqual(await batchNames(f, batch.ids), ["Reviewed A", "Reviewed B"]);
  const state = await readExecutions(f.ctx, batch.record.id);
  assert.equal(state.receipts.length, 2);
  assert.ok(state.steps.every(step => step.status === "succeeded"));
  const replay = await executeStep({ ...f.ctx, write: async () => { throw Error("must_not_repeat"); } }, batch.record.id, { stepId: batch.stepIds[0], grantId: batch.grant!.id });
  assert.equal(replay.id, first.id);
}));

test("concurrent individual retries of different members share one atomic batch outcome", { skip }, () => fixture(async f => {
  const batch = await existingBatch(f);
  let writes = 0;
  const ctx = { ...f.ctx, write: async (...args: Parameters<ExecutionContext["write"]>) => { writes++; return f.ctx.write(...args); } };
  const receipts = await Promise.all(batch.stepIds.map(stepId => executeStep(ctx, batch.record.id, { stepId, grantId: batch.grant!.id })));
  assert.deepEqual(receipts.map(row => row.stepId), batch.stepIds);
  assert.equal(writes, 2);
  assert.deepEqual(await batchNames(f, batch.ids), ["Reviewed A", "Reviewed B"]);
  assert.equal((await readExecutions(f.ctx, batch.record.id)).receipts.length, 2);
}));

test("a request outside the immutable atomic grant cannot trigger any member write", { skip }, () => fixture(async f => {
  const batch = await existingBatch(f);
  let writes = 0;
  await assert.rejects(executeStep({ ...f.ctx, write: async (...args) => { writes++; return f.ctx.write(...args); } }, batch.record.id, { stepId: f.step.id, grantId: batch.grant!.id }), /grant_unavailable/);
  assert.equal(writes, 0);
  assert.deepEqual(await batchNames(f, batch.ids), ["Original A", "Original B"]);
}));

test("either externally changed existing target blocks every batch write before execution", { skip }, () => fixture(async f => {
  for (const changedIndex of [0, 1]) {
    const batch = await existingBatch(f);
    await f.pg.query("UPDATE yucer_gtm.market_segment SET name='Later human change' WHERE id=$1", [batch.ids[changedIndex]]);
    let writes = 0;
    await assert.rejects(executeConfirmedSaveBatch({ ...f.ctx, write: async (...args) => { writes++; return f.ctx.write(...args); } }, batch.record.id, batch.grant!.id), /source_changed/);
    assert.equal(writes, 0);
    assert.deepEqual(await batchNames(f, batch.ids), changedIndex === 0 ? ["Later human change", "Original B"] : ["Original A", "Later human change"]);
    assert.equal((await f.pg.query("SELECT count(*)::int n FROM yucer_agent.agent_execution_receipt WHERE task_id=$1", [batch.record.id])).rows[0].n, 0);
  }
}));

test("lost batch responses and concurrent retries return the same grant receipts without duplicate writes", { skip }, () => fixture(async f => {
  const batch = await existingBatch(f);
  let writes = 0;
  const ctx = { ...f.ctx, write: async (...args: Parameters<ExecutionContext["write"]>) => { writes++; return f.ctx.write(...args); } };
  const [first, concurrent] = await Promise.all([executeConfirmedSaveBatch(ctx, batch.record.id, batch.grant!.id), executeConfirmedSaveBatch(ctx, batch.record.id, batch.grant!.id)]);
  assert.ok(first && concurrent);
  assert.deepEqual(concurrent.map(receipt => receipt.id), first.map(receipt => receipt.id));
  const recovered = await readExecutions(f.ctx, batch.record.id);
  assert.deepEqual(recovered.receipts.map(receipt => receipt.id), first.map(receipt => receipt.id));
  const replay = await executeConfirmedSaveBatch(ctx, batch.record.id, batch.grant!.id);
  assert.deepEqual(replay!.map(receipt => receipt.id), first.map(receipt => receipt.id));
  assert.equal(writes, 2);
  assert.equal((await f.pg.query("SELECT count(*)::int n FROM yucer_agent.agent_execution_receipt WHERE task_id=$1", [batch.record.id])).rows[0].n, 2);
}));

test("prepared cross-target dependencies reject the whole batch without changing either target", { skip }, () => fixture(async f => {
  const business = f.ctx.task.business!;
  const task: TaskContext = { ...f.ctx.task, business: { ...business, prepare: async form => {
    const prepared = await business.prepare(form);
    // A real relationship adapter would retain this dependency in its payload.
    const sources = form.sources.filter(source => source.kind === "segment" && source.id !== form.targetId);
    return { ...prepared, sources: [...prepared.sources, ...sources] };
  } } };
  task.refresh = async () => task;
  const ctx = { ...f.ctx, task };
  const batch = await existingBatch(f, true, ctx);
  let writes = 0;
  await assert.rejects(executeConfirmedSaveBatch({ ...ctx, write: async (...args) => { writes++; return f.ctx.write(...args); } }, batch.record.id, batch.grant!.id), /unsupported_batch_dependency/);
  assert.equal(writes, 0);
  assert.deepEqual(await batchNames(f, batch.ids), ["Original A", "Original B"]);
  const state = await readExecutions(ctx, batch.record.id);
  assert.equal(state.receipts.length, 0);
  assert.ok(state.steps.every(step => step.status === "failed" && step.lastError === "unsupported_batch_dependency"));
}));

test("batch budget and permissions are checked for every step before the first native write", { skip }, () => fixture(async f => {
  for (const boundary of ["budget", "permission", "revoked"] as const) {
    const batch = await existingBatch(f, false);
    const grant = await grantExecution(f.ctx, batch.record.id, { stepIds: batch.stepIds, confirmedIds: batch.stepIds, mode: "ask_always", maxActions: boundary === "budget" ? 1 : 2 });
    if (boundary === "revoked") await revokeExecution(f.ctx, batch.record.id, grant.id);
    const task = boundary === "permission" ? { ...f.ctx.task, holder: { permissions: new Set([...f.ctx.task.holder.permissions].filter(permission => permission !== "copilot.decide")) } } : f.ctx.task;
    const ctx = { ...f.ctx, task: { ...task, refresh: async () => task } };
    let writes = 0;
    await assert.rejects(executeConfirmedSaveBatch({ ...ctx, write: async (...args) => { writes++; return f.ctx.write(...args); } }, batch.record.id, grant.id), new RegExp(boundary === "budget" ? "execution_budget_exhausted" : boundary === "permission" ? "permission_denied" : "grant_revoked"));
    assert.equal(writes, 0);
    assert.deepEqual(await batchNames(f, batch.ids), ["Original A", "Original B"]);
    assert.equal((await f.pg.query("SELECT count(*)::int n FROM yucer_agent.agent_execution_receipt WHERE task_id=$1", [batch.record.id])).rows[0].n, 0);
  }
}));

test("multi-receipt continuation links every created result and is idempotent for reordered IDs and anchors", { skip }, () => fixture(async f => {
  const first = await executeStep(f.ctx, f.record.id, { stepId: f.step.id, grantId: f.grant.id });
  const current = (await f.store.load(f.scope, f.record.id, true))!;
  const form = await f.ctx.task.business!.prepare(mergeForm(null, "segment", null, { name: "Second created market", priority: 2, status: "active", criteria: {} }));
  await f.store.mutate(f.scope, f.record.id, current.task.revision, { ruleVersion: TASK_RULE_VERSION, draft: { key: "other", text: JSON.stringify(form), contractVersion: "business-form/1" } });
  const draft = (await f.store.load(f.scope, f.record.id, true))!.drafts.find(draft => draft.key === "other")!;
  const step = await proposeExecution(f.ctx, f.record.id, { key: draft.key, draftId: draft.id, operation: "save" });
  const grant = await grantExecution(f.ctx, f.record.id, { stepIds: [step.id], confirmedIds: [step.id], mode: "ask_always" });
  const second = await executeStep(f.ctx, f.record.id, { stepId: step.id, grantId: grant.id });
  const explicitSingle = await continueExecution(f.ctx, f.record.id, second.id, [second.id]);
  assert.equal((await continueExecution(f.ctx, f.record.id, second.id)).taskId, explicitSingle.taskId);
  const receiptIds = [first.id, second.id];
  const { executionHttp } = await import("../../api/copilot/tasks/[taskId]/execution/handler");
  const response = await executionHttp(new Request("http://localhost/api/copilot/tasks/test/execution", { method: "POST", body: JSON.stringify({ action: "continue", receiptId: second.id, receiptIds }) }), f.record.id, async () => f.ctx);
  assert.equal(response.status, 200);
  const next = await response.json();
  const replay = await continueExecution(f.ctx, f.record.id, first.id, [...receiptIds].reverse());
  assert.equal(replay.taskId, next.taskId);
  assert.equal((await continueExecution(f.ctx, f.record.id.toUpperCase(), first.id.toUpperCase(), receiptIds.map(id => id.toUpperCase()))).taskId, next.taskId);
  const b = (await f.store.load(f.scope, next.taskId, true))!;
  const results = [first, second].map(receipt => receipt.result as unknown as { object: { kind: string; id: string }; version: string });
  assert.ok(results.every(result => b.references.some(reference => reference.id === result.object.id && reference.kind === result.object.kind && reference.version === result.version && reference.role === "target")));
  const handoff = JSON.parse(b.drafts.find(draft => draft.key === "execution-receipt")!.text);
  assert.deepEqual(handoff.receiptIds, [...receiptIds].sort((a, b) => a.localeCompare(b, "en")));
  assert.equal(handoff.completed.object.id, results[1]!.object.id);
  assert.equal(handoff.completedResults.length, 2);
  assert.equal(handoff.grantsCopied, false);
  assert.equal((await readExecutions(f.ctx, next.taskId)).grants.length, 0);
  for (const invalid of [[], [first.id, first.id], [first.id, first.id.toUpperCase()], [second.id], ["bad"], Array.from({ length: 21 }, () => randomUUID())])
    await assert.rejects(continueExecution(f.ctx, f.record.id, first.id, invalid), /invalid_execution_request/);
  const count = (await f.pg.query("SELECT count(*)::int n FROM yucer_agent.agent_task WHERE workspace_id=$1", [f.session.workspaceId])).rows[0].n;
  await assert.rejects(continueExecution(f.ctx, f.record.id, first.id, [first.id, randomUUID()]), /not_found/);
  const other = await f.store.create(f.scope, "Another private task", TASK_RULE_VERSION, [], randomUUID());
  await assert.rejects(continueExecution(f.ctx, other.id, first.id, receiptIds), /not_found/);
  await f.pg.query("UPDATE yucer_gtm.market_segment SET name='Later change' WHERE id=$1", [results[1]!.object.id]);
  await assert.rejects(continueExecution(f.ctx, f.record.id, first.id, receiptIds), /receipt_source_changed/);
  const hiddenTask: TaskContext = { ...f.ctx.task, source: async object => object.id === results[1]!.object.id ? null : f.ctx.task.source(object) };
  hiddenTask.refresh = async () => hiddenTask;
  await assert.rejects(continueExecution({ ...f.ctx, task: hiddenTask }, f.record.id, first.id, receiptIds), /receipt_source_changed/);
  assert.equal((await f.pg.query("SELECT count(*)::int n FROM yucer_agent.agent_task WHERE workspace_id=$1", [f.session.workspaceId])).rows[0].n, count + 1, "invalid sets did not create a continuation task");
}));

test("continuation cannot exceed the task's hundred-source closure with newly saved results", { skip }, () => fixture(async f => {
  const receipt = await executeStep(f.ctx, f.record.id, { stepId: f.step.id, grantId: f.grant.id });
  const ids = Array.from({ length: 100 }, () => randomUUID());
  await f.pg.query("INSERT INTO yucer_gtm.market_segment(id,workspace_id,segment_code,name) SELECT id,$1,'CAP-'||id::text,'Scoped source '||id::text FROM unnest($2::uuid[]) AS id", [f.session.workspaceId, ids]);
  const references = [];
  for (const id of ids) references.push({ ...(await f.ctx.task.source({ kind: "segment", id }))!, role: "context" as const });
  const current = (await f.store.load(f.scope, f.record.id, true))!;
  await f.store.mutate(f.scope, f.record.id, current.task.revision, { ruleVersion: TASK_RULE_VERSION, references });
  assert.equal((await f.store.load(f.scope, f.record.id))!.references.length, 100);
  const count = (await f.pg.query("SELECT count(*)::int n FROM yucer_agent.agent_task WHERE workspace_id=$1", [f.session.workspaceId])).rows[0].n;
  await assert.rejects(continueExecution(f.ctx, f.record.id, receipt.id, [receipt.id]), /task_source_limit/);
  assert.equal((await f.pg.query("SELECT count(*)::int n FROM yucer_agent.agent_task WHERE workspace_id=$1", [f.session.workspaceId])).rows[0].n, count);
}));


test("form review resolves configured size names within the current workspace without changing form IDs",{skip},()=>fixture(async f=>{
  const sizeId=randomUUID(),otherSizeId=randomUUID(),otherWorkspace=randomUUID();
  await f.pg.query("INSERT INTO yucer_core.customer_size(id,workspace_id,customer_size_code,name,sort_order) VALUES ($1,$2,'M','Medium business',1),($3,$4,'SECRET','Other workspace only',1)",[sizeId,f.session.workspaceId,otherSizeId,otherWorkspace]);
  try{
    const current=(await f.store.load(f.scope,f.record.id,true))!;
    const form=await f.ctx.task.business!.prepare(mergeForm(null,"account",null,{name:"Review customer",customerSizeId:sizeId}));
    assert.equal(await f.store.mutate(f.scope,f.record.id,current.task.revision,{ruleVersion:TASK_RULE_VERSION,draft:{key:"customer",text:JSON.stringify(form),contractVersion:"business-form/1"}}),true);
    const bundle=(await f.store.load(f.scope,f.record.id,true))!;
    const catalog=await formReviewCatalog(f.session,bundle);
    assert.equal(catalog.customer!.labels[sizeId],"Medium business");
    assert.equal(catalog.customer!.labels[otherSizeId],undefined);
    assert.ok(!JSON.stringify(catalog).includes("Other workspace only"));
    assert.equal(JSON.parse(bundle.drafts.find(d=>d.key==="customer")!.text).fields.customerSizeId,sizeId);
    const restricted={...f.session,authz:{...f.session.authz,permissions:new Set<never>()}};
    const denied=await formReviewCatalog(restricted,{...bundle,drafts:bundle.drafts.filter(d=>d.key==="customer")});
    assert.equal(denied.customer!.labels[sizeId],undefined);
  }finally{await f.pg.query("DELETE FROM yucer_core.customer_size WHERE id=ANY($1::uuid[])",[[sizeId,otherSizeId]]);}
}));


test("a partially prepared turn can register its valid name-only customer exactly once",{skip},()=>fixture(async f=>{
 const current=(await f.store.load(f.scope,f.record.id,true))!;
 let requests=0;
 const result=await runPrivateTaskTurn(f.ctx.task,f.record.id,{requestId:randomUUID(),revision:current.task.revision,question:"Register Requested company and prepare another customer"},{
  tenantId:"local-test-tenant",
  meter:{admit:()=>({ok:true as const}),record:async()=>"local-meter"},
  atlasClient:{chat:async()=>({id:randomUUID(),message:requests++===0?{role:"assistant",toolCalls:[
   {id:"good",name:"prepare_business_form",arguments:JSON.stringify({module:"account",key:"valid_customer",fields:{name:"Requested company"}})},
   {id:"bad",name:"prepare_business_form",arguments:JSON.stringify({module:"account",key:"other_customer",targetId:"invalid-uuid",fields:{name:"Other company"}})},
  ]}:{role:"assistant",content:"Prepared the known information; the other item needs correction."},usage:{promptTokens:1,completionTokens:1,totalTokens:2},latencyMs:1})} as unknown as import("../../agent/atlas/client").AtlasClient,
  runosClient:{discover:async()=>[]} as unknown as import("../../agent/runos/client").RunosClient,
 });
 assert.equal(result.ok,true);if(!result.ok)return;
 assert.match(result.value.answer,/Requested company/);assert.match(result.value.answer,/尚需补充或核对/);assert.equal(requests,2);
 let bundle=(await f.store.load(f.scope,f.record.id,true))!;
 const draft=bundle.drafts.find(d=>d.key==="valid_customer")!;
 assert.ok(draft);assert.ok(!bundle.drafts.some(d=>d.key==="other_customer"));
 assert.equal((await f.pg.query("SELECT count(*) FROM yucer_core.account WHERE workspace_id=$1",[f.session.workspaceId])).rows[0].count,"0");
 const step=await proposeExecution(f.ctx,f.record.id,{key:draft.key,draftId:draft.id,operation:"save"});
 const grant=await grantExecution(f.ctx,f.record.id,{stepIds:[step.id],confirmedIds:[step.id],mode:"ask_always"});
 const input={stepId:step.id,grantId:grant.id},receipt=await executeStep(f.ctx,f.record.id,input);
 assert.equal((await executeStep(f.ctx,f.record.id,input)).id,receipt.id);
 const rows=await f.pg.query("SELECT id,name,industry_id,website,credit_code,tier,owner_sub FROM yucer_core.account WHERE workspace_id=$1",[f.session.workspaceId]);
 assert.equal(rows.rows.length,1);assert.equal(rows.rows[0].name,"Requested company");
 for(const key of ["industry_id","website","credit_code"])assert.equal(rows.rows[0][key],null);
 assert.equal(rows.rows[0].tier,"standard");assert.equal(rows.rows[0].owner_sub,f.session.user.sub);
 const read=await readExecutions(f.ctx,f.record.id);assert.equal(read.receipts.filter(row=>row.stepId===step.id).length,1);
 assert.equal((receipt.result as BusinessReceipt).object.id,rows.rows[0].id);
}));

for(const unavailable of [false,true])test(`AI07 one registration command prepares a draft, saves once and reuses the customer${unavailable?" after an unavailable preliminary lookup":""}`,{skip},()=>fixture(async f=>{
  const name="AI07 single command customer";let requests=0;
  if(unavailable){
    const lookup=f.ctx.task.business!.registration!;let failed=false;
    f.ctx.task.business!.registration=async input=>{if(!failed){failed=true;throw new Error("local_lookup_unavailable");}return lookup(input);};
  }
  const run=async(key:string)=>{
    const current=(await f.store.load(f.scope,f.record.id,true))!;
    let model=0;
    return runPrivateTaskTurn(f.ctx.task,f.record.id,{requestId:randomUUID(),revision:current.task.revision,question:`Register ${name}`},{
      tenantId:"local-test-tenant",meter:{admit:()=>({ok:true as const}),record:async()=>"local-meter"},
      atlasClient:{chat:async()=>{requests++;return {id:randomUUID(),message:model++===0?{role:"assistant",toolCalls:[{id:"register",name:"prepare_customer_registration",arguments:{key,name}}]}:{role:"assistant",content:"Use the current customer result."},usage:{promptTokens:1,completionTokens:1,totalTokens:2},latencyMs:1};}} as unknown as import("../../agent/atlas/client").AtlasClient,
      runosClient:{discover:async()=>[]} as unknown as import("../../agent/runos/client").RunosClient,
    });
  };
  const first=await run("basic-customer");assert.equal(first.ok,true);if(!first.ok)return;
  assert.equal(first.value.answer.includes("查重暂不可用"),unavailable);
  assert.equal(requests,2);let bundle=(await f.store.load(f.scope,f.record.id,true))!;
  const draft=bundle.drafts.find(row=>row.key==="basic-customer")!,form=JSON.parse(draft.text);
  assert.deepEqual(form.fields,{name});assert.equal(bundle.turns.at(-1)!.artifacts!.usage.toolRounds,1);
  assert.equal((await f.pg.query("SELECT count(*)::int n FROM yucer_core.account WHERE workspace_id=$1",[f.session.workspaceId])).rows[0].n,0);
  const {saveNativeTaskForm}=await import("./execution-service");
  const input={key:draft.key,draftId:draft.id,module:"account",targetId:null,fields:form.fields,reviewedForm:form};
  const receipt=await saveNativeTaskForm(f.ctx,f.record.id,input);
  assert.equal((await saveNativeTaskForm(f.ctx,f.record.id,input)).id,receipt.id);
  assert.equal((await getAccountStore().getAccount(f.session.workspaceId,receipt.result.object.id))?.name,name);
  assert.equal((await run("repeat-customer")).ok,true);bundle=(await f.store.load(f.scope,f.record.id,true))!;
  assert.equal(bundle.drafts.some(row=>row.key==="repeat-customer"),false);
  assert.equal((await f.pg.query("SELECT count(*)::int n FROM yucer_core.account WHERE workspace_id=$1",[f.session.workspaceId])).rows[0].n,1);
  assert.equal((await readExecutions(f.ctx,f.record.id)).receipts.filter(row=>row.result.object.kind==="account").length,1);
}));

for(const stopped of [false,true])test(`AI07 customer edit with source-bound memory ${stopped?"refuses a stopped dependency before saving":"commits and recovers only the current business receipt"}`,{skip},()=>fixture(async f=>{
  const {createAccount}=await import("../account/service"),{saveNativeTaskForm}=await import("./execution-service"),{InMemoryMemoryStore}=await import("./memory-store");
  const result=await createAccount({workspaceId:f.session.workspaceId,sub:f.session.user.sub,holder:f.session.authz,entitlement:f.session.entitlement,store:getAccountStore()},
    {name:"Private source-bound customer",region:null,province:null,industryId:null,segmentId:null,customerTypeId:null,customerSizeId:null,customerNatureId:null,creditCode:null,website:"https://human.example/",employeeCount:10});
  assert.equal(result.ok,true);if(!result.ok)return;const customer=result.value;
  const source=await f.ctx.task.source({kind:"account",id:customer.id});assert.ok(source);
  const memory=new InMemoryMemoryStore(),item=await memory.create({...f.scope,taskId:f.record.id,requestId:randomUUID(),text:"Private original customer facts",kind:"fact",origin:"user",messageIds:[],sources:[source],parents:[]});
  f.ctx.task.memory=memory;assert.equal(await memory.bind(f.scope,f.record.id,[{id:item.id,revision:item.revision}]),true);
  const form=await f.ctx.task.business!.prepare(mergeForm(null,"account",customer.id,{employeeCount:25}));
  const current=(await f.store.load(f.scope,f.record.id,true))!;
  assert.equal(await f.store.mutate(f.scope,f.record.id,current.task.revision,{ruleVersion:TASK_RULE_VERSION,draft:{key:"memory-customer-edit",contractVersion:"business-form/1",text:JSON.stringify(form)}}),true);
  const draft=(await f.store.load(f.scope,f.record.id,true))!.drafts.find(row=>row.key==="memory-customer-edit")!;
  const input={key:draft.key,draftId:draft.id,module:"account",targetId:customer.id,fields:form.fields,reviewedForm:form};
  if(stopped){
    assert.ok(await memory.change(f.scope,item.id,item.revision,{state:"stopped"}));
    await assert.rejects(saveNativeTaskForm(f.ctx,f.record.id,input),/memory_source_changed/);
    assert.equal((await getAccountStore().getAccount(f.session.workspaceId,customer.id))?.employeeCount,10);
    assert.equal((await f.pg.query("SELECT count(*)::int n FROM yucer_agent.agent_execution_receipt WHERE workspace_id=$1",[f.session.workspaceId])).rows[0].n,0);
    return;
  }
  const beforeSave=f.ctx.task.refresh;let identityReads=0;
  f.ctx.task.refresh=async()=>{identityReads++;return beforeSave();};
  assert.equal((await readPrivateTask(f.ctx.task,f.record.id)).ok,true);
  assert.equal(identityReads,2,"source-bound task reads refresh at both outer boundaries, not for each nested origin");
  identityReads=0;
  const receipt=await saveNativeTaskForm(f.ctx,f.record.id,input);f.ctx.task.refresh=beforeSave;
  assert.equal(identityReads,2,"native save refreshes once initially and once before the writer; nested origin checks keep full provenance within that current identity");
  const saved=await getAccountStore().getAccount(f.session.workspaceId,customer.id);
  assert.equal(saved?.employeeCount,25);assert.equal(saved?.website,"https://human.example/");assert.equal(saved?.name,customer.name);
  const old=await readPrivateTask(f.ctx.task,f.record.id);assert.equal(old.ok,false,"old private task facts are not relabelled as current");
  assert.deepEqual((await memory.get(f.scope,item.id))?.sources,[source]);
  assert.equal((await saveNativeTaskForm(f.ctx,f.record.id,input)).id,receipt.id,"exact snapshot replay returns its original receipt");
  const state=await readExecutions(f.ctx,f.record.id);
  assert.equal(state.receipts.length,1);assert.equal(state.receipts[0]!.id,receipt.id);assert.equal(state.canPrepare,false);
  assert.ok(state.steps.every(step=>!step.form));assert.doesNotMatch(JSON.stringify(state),/Private original customer facts|Private source-bound customer/);
  const originalSource=f.ctx.task.source;f.ctx.task.source=async object=>object.kind==="account"&&object.id===customer.id?null:originalSource(object);
  assert.equal((await readExecutions(f.ctx,f.record.id)).receipts.length,0,"lost business access still hides the receipt");
  f.ctx.task.source=originalSource;const originalRefresh=f.ctx.task.refresh;
  for(const identity of [{sub:"another-member"},{workspaceId:randomUUID()}]){
    f.ctx.task.refresh=async()=>({...f.ctx.task,...identity});
    await assert.rejects(readExecutions(f.ctx,f.record.id),/access_changed/);
  }
  f.ctx.task.refresh=async()=>({...f.ctx.task,holder:{permissions:new Set()}});
  await assert.rejects(readExecutions(f.ctx,f.record.id),/permission_denied/);f.ctx.task.refresh=originalRefresh;
}));

for(const corrected of [false,true])test(`AI07 customer basic edit through the normal task dispatcher preserves other facts and has one durable receipt${corrected?" after correcting contract input":""}`,{skip},()=>fixture(async f=>{
  const {createAccount}=await import("../account/service"),{saveNativeTaskForm}=await import("./execution-service");
  const result=await createAccount({workspaceId:f.session.workspaceId,sub:f.session.user.sub,holder:f.session.authz,entitlement:f.session.entitlement,store:getAccountStore()},
    {name:"AI07 existing customer",region:null,province:null,industryId:null,segmentId:null,customerTypeId:null,customerSizeId:null,customerNatureId:null,creditCode:null,website:"https://human.example/",employeeCount:10});
  assert.equal(result.ok,true);if(!result.ok)return;const customer=result.value;
  const current=(await f.store.load(f.scope,f.record.id,true))!;let requests=0;
  if(!corrected){
    f.ctx.task.business!.query=async()=>assert.fail("an explicit customer patch must not require preliminary general queries");
    f.ctx.task.business!.contract=async()=>assert.fail("the current native baseline is sufficient for an explicit basic patch");
  }
  const calls=[...(corrected?[
    {id:"mistaken-contract",name:"business_form_contract",arguments:{module:"account",targetId:customer.id}},
    {id:"contract",name:"business_form_contract",arguments:{module:"account"}},
  ]:[]),{id:"edit",name:"prepare_business_form",arguments:{module:"account",key:"customer-edit",targetId:customer.id,fields:{employeeCount:25}}}];
  const turn=await runPrivateTaskTurn(f.ctx.task,f.record.id,{requestId:randomUUID(),revision:current.task.revision,question:"Set this customer's employee count to 25; keep other facts"},{
    tenantId:"local-test-tenant",meter:{admit:()=>({ok:true as const}),record:async()=>"local-meter"},
    atlasClient:{chat:async()=>{const call=calls[requests++];return {id:randomUUID(),message:call?{role:"assistant",toolCalls:[call]}:{role:"assistant",content:"Review the employee-count change."},usage:{promptTokens:1,completionTokens:1,totalTokens:2},latencyMs:1};}} as unknown as import("../../agent/atlas/client").AtlasClient,
    runosClient:{discover:async()=>[]} as unknown as import("../../agent/runos/client").RunosClient,
  });
  assert.equal(turn.ok,true);assert.equal(requests,corrected?4:2);
  const bundle=(await f.store.load(f.scope,f.record.id,true))!,draft=bundle.drafts.find(row=>row.key==="customer-edit")!,form=JSON.parse(draft.text);
  assert.deepEqual(form.fields,{employeeCount:25});assert.equal(form.baseline.employeeCount,10);
  const input={key:draft.key,draftId:draft.id,module:"account",targetId:customer.id,fields:form.fields,reviewedForm:form};
  const receipt=await saveNativeTaskForm(f.ctx,f.record.id,input);
  const saved=await getAccountStore().getAccount(f.session.workspaceId,customer.id);
  assert.equal(saved?.employeeCount,25);assert.equal(saved?.website,"https://human.example/");assert.equal(saved?.name,customer.name);
  assert.equal((await saveNativeTaskForm(f.ctx,f.record.id,input)).id,receipt.id);
  assert.equal((await f.pg.query("SELECT count(*)::int n FROM yucer_core.account WHERE workspace_id=$1",[f.session.workspaceId])).rows[0].n,1);
  assert.equal((await readExecutions(f.ctx,f.record.id)).receipts.length,1);
}));

test("completed customer recovery reads only authorized receipts; a revised unsaved draft retains full provenance checks",{skip},()=>fixture(async f=>{
  const {createAccount}=await import("../account/service"),{saveNativeTaskForm}=await import("./execution-service");
  const made=await createAccount({workspaceId:f.session.workspaceId,sub:f.session.user.sub,holder:f.session.authz,entitlement:f.session.entitlement,store:getAccountStore()},
    {name:"Recovery customer",region:null,province:null,industryId:null,segmentId:null,customerTypeId:null,customerSizeId:null,customerNatureId:null,creditCode:null,website:null,employeeCount:13});
  assert.equal(made.ok,true);if(!made.ok)return;
  const task=await f.store.create(f.scope,"Edit employee count",TASK_RULE_VERSION,[],randomUUID());
  const prepared=await f.ctx.task.business!.prepare(mergeForm(null,"account",made.value.id,{employeeCount:14}));
  assert.equal(await f.store.mutate(f.scope,task.id,task.revision,{ruleVersion:TASK_RULE_VERSION,draft:{key:"customer",contractVersion:"business-form/1",text:JSON.stringify(prepared)}}),true);
  const draft=(await f.store.load(f.scope,task.id,true))!.drafts[0]!;
  const receipt=await saveNativeTaskForm(f.ctx,task.id,{key:draft.key,draftId:draft.id,module:"account",targetId:made.value.id,fields:prepared.fields,reviewedForm:prepared});
  let identityReads=0,privateReads=0,metadataReads=0;
  const refresh=f.ctx.task.refresh,load=f.store.load.bind(f.store);
  f.ctx.task.refresh=async()=>{identityReads++;return refresh();};
  f.store.load=async(scope,id,content)=>{if(content)privateReads++;else metadataReads++;return load(scope,id,content);};
  const completed=await readExecutions(f.ctx,task.id);
  assert.equal(completed.receipts[0]!.id,receipt.id);assert.equal(completed.steps[0]!.status,"succeeded");
  assert.equal(completed.canPrepare,false);assert.equal(completed.steps[0]!.form,undefined);
  assert.deepEqual(completed.completedCustomerDraftIds,[draft.id]);
  assert.equal(privateReads,0,"a completed customer result does not need old private conversation or forms");
  assert.equal(metadataReads,0,"ownership reads need no task aggregate, references, historical turns or checkpoints");
  assert.equal(identityReads,2,"task access and current receipt access still refresh independently");
  const next=await f.ctx.task.business!.prepare(mergeForm(null,"account",made.value.id,{employeeCount:15}));
  const latest=(await load(f.scope,task.id))!;
  assert.equal(await f.store.mutate(f.scope,task.id,latest.task.revision,{ruleVersion:TASK_RULE_VERSION,draft:{key:"customer",contractVersion:"business-form/1",text:JSON.stringify(next)}}),true);
  privateReads=0;identityReads=0;
  const pending=await readExecutions(f.ctx,task.id);
  assert.deepEqual(pending.completedCustomerDraftIds,[],"a newer unsaved customer revision cannot inherit completed status");
  assert.equal(pending.canPrepare,true);assert.ok(privateReads>0,"a new revision must reload the private proposal context");
  assert.ok(identityReads>2);assert.equal(pending.receipts.length,1);
  assert.equal((await getAccountStore().getAccount(f.session.workspaceId,made.value.id))?.employeeCount,14,"recovery never executes the new draft");
  assert.equal((await f.pg.query("SELECT count(*)::int n FROM yucer_agent.agent_execution_receipt WHERE task_id=$1",[task.id])).rows[0].n,1);
  f.ctx.task.refresh=refresh;f.store.load=load;
}));

test("narrow execution ownership reads reject another member or workspace before proposal or receipt access",{skip},()=>fixture(async f=>{
  const first=await executeStep(f.ctx,f.record.id,{stepId:f.step.id,grantId:f.grant.id});
  const before=await f.pg.query("SELECT count(*)::int n FROM yucer_agent.agent_execution_receipt WHERE task_id=$1",[f.record.id]);
  for(const identity of [{sub:"another-member"},{workspaceId:randomUUID()}]){
    const task:TaskContext={...f.ctx.task,...identity,entitlement:{...f.ctx.task.entitlement,workspace_id:identity.workspaceId??f.ctx.task.workspaceId}};
    task.refresh=async()=>task;
    const foreign={...f.ctx,task,write:async()=>assert.fail("an owner mismatch must not invoke a writer")};
    await assert.rejects(readExecutions(foreign,f.record.id),/not_found/);
    await assert.rejects(proposeExecution(foreign,f.record.id,{key:"market",draftId:f.draft.id,operation:"save"}),/not_found/);
  }
  assert.deepEqual((await f.pg.query("SELECT count(*)::int n FROM yucer_agent.agent_execution_receipt WHERE task_id=$1",[f.record.id])).rows,before.rows);
  assert.equal((await readExecutions(f.ctx,f.record.id)).receipts[0]!.id,first.id);
}));

test("research token exhaustion leaves a real customer draft that can be confirmed and saved exactly once", { skip }, () => fixture(async f => {
  const current = (await f.store.load(f.scope, f.record.id, true))!;
  let requests = 0;
  const result = await runPrivateTaskTurn(f.ctx.task, f.record.id, {
    requestId: randomUUID(), revision: current.task.revision, question: "增加 西安中策测绘，这个客户，具体信息你来查询",
  }, {
    tenantId: "local-test-tenant", meter: { admit: () => ({ ok: true as const }), record: async () => "local-meter" },
    atlasClient: { chat: async () => {
      requests++;
      return { id: randomUUID(), latencyMs: 1,
        message: requests === 1 ? { role: "assistant", toolCalls: [{ id: "basic", name: "prepare_customer_registration", arguments: { key: "researched_customer", name: "西安中策测绘" } }] }
          : { role: "assistant", content: "UNFINISHED_MODEL_RESPONSE" },
        usage: { promptTokens: requests === 1 ? 1 : 40000, completionTokens: 1, totalTokens: requests === 1 ? 2 : 40001 } };
    } } as unknown as import("../../agent/atlas/client").AtlasClient,
    runosClient: {} as import("../../agent/runos/client").RunosClient,
  });
  assert.equal(result.ok, true); if (!result.ok) return;
  assert.equal(result.value.incomplete, true); assert.match(result.value.answer, /资料查询尚未全部完成/);
  assert.doesNotMatch(result.value.answer, /UNFINISHED_MODEL_RESPONSE/); assert.equal(requests, 2);
  const prepared = (await f.store.load(f.scope, f.record.id, true))!;
  assert.equal(prepared.turns.at(-1)!.status, "succeeded");
  const draft = prepared.drafts.find(row => row.key === "researched_customer")!; assert.ok(draft);
  assert.equal(result.value.view.drafts.find(row => row.key === draft.key)?.id, draft.id);
  assert.equal(result.value.view.turns.at(-1)?.status, "succeeded");
  assert.equal(result.value.view.task.workspaceId, f.session.workspaceId);
  assert.equal((await f.pg.query("SELECT count(*) FROM yucer_core.account WHERE workspace_id=$1", [f.session.workspaceId])).rows[0].count, "0");
  const step = await proposeExecution(f.ctx, f.record.id, { key: draft.key, draftId: draft.id, operation: "save" });
  const grant = await grantExecution(f.ctx, f.record.id, { stepIds: [step.id], confirmedIds: [step.id], mode: "ask_always" });
  const input = { stepId: step.id, grantId: grant.id }, receipt = await executeStep(f.ctx, f.record.id, input);
  assert.equal((await executeStep(f.ctx, f.record.id, input)).id, receipt.id);
  const rows = await f.pg.query("SELECT id,name,industry_id,website,credit_code,owner_sub FROM yucer_core.account WHERE workspace_id=$1", [f.session.workspaceId]);
  assert.equal(rows.rows.length, 1); assert.equal(rows.rows[0].name, "西安中策测绘");
  for (const key of ["industry_id", "website", "credit_code"]) assert.equal(rows.rows[0][key], null);
  assert.equal(rows.rows[0].owner_sub, f.session.user.sub);
  assert.equal((receipt.result as BusinessReceipt).object.id, rows.rows[0].id);
  assert.equal((await readExecutions(f.ctx, f.record.id)).receipts.filter(row => row.stepId === step.id).length, 1);
}));

test("continuing public research preserves the existing customer draft and can still confirm-save it once", { skip }, () => fixture(async f => {
  const { FIND_CAPABILITIES, LOAD_CAPABILITY, toolNameFor } = await import("../../agent/orchestrator/tools");
  let current = (await f.store.load(f.scope, f.record.id, true))!;
  const form = await f.ctx.task.business!.prepare(mergeForm(null, "account", null, { name: "西安中策测绘" }));
  assert.equal(await f.store.mutate(f.scope, f.record.id, current.task.revision, { ruleVersion: TASK_RULE_VERSION, draft: { key: "continued_customer", contractVersion: "business-form/1", text: JSON.stringify(form) } }), true);
  current = (await f.store.load(f.scope, f.record.id, true))!;
  const original = current.drafts.find(row => row.key === "continued_customer")!;
  const capabilityId = "fixture.company-research";
  const replies = [
    { role: "assistant", content: "", toolCalls: [{ id: "find", name: FIND_CAPABILITIES, arguments: { query: "company research", primitive_type: "connector" } }] },
    { role: "assistant", content: "", toolCalls: [{ id: "load", name: LOAD_CAPABILITY, arguments: { capability_id: capabilityId } }] },
    { role: "assistant", content: "", toolCalls: [{ id: "read", name: toolNameFor(capabilityId, "search"), arguments: { query: "西安中策测绘" } }] },
    { role: "assistant", content: "候选为中策资讯科技集团有限公司 [read-3-1]。请确认是否为登记主体，原名称草稿保留。" },
  ];
  let models = 0, searches = 0;
  const result = await runPrivateTaskTurn(f.ctx.task, f.record.id, { requestId: randomUUID(), revision: current.task.revision, question: "继续现有客户资料研究，列出候选主体让我确认，保留原草稿，不要保存" }, {
    tenantId: "local-test-tenant", meter: { admit: () => ({ ok: true as const }), record: async () => "local-meter" },
    atlasClient: { chat: async (_profile: unknown, request: { tools?: unknown }) => {
      const message = replies[models]!, tokens = [5000, 5000, 18000, 2000][models]!; models++;
      if (models === 4) assert.equal(request.tools, undefined);
      return { id: randomUUID(), modelCode: "fixture", message, latencyMs: 1, usage: { promptTokens: tokens - 100, completionTokens: 100, totalTokens: tokens } };
    } } as unknown as import("../../agent/atlas/client").AtlasClient,
    runosClient: {
      discoverPage: async () => ({ capabilities: [{ capability_id: capabilityId, title: "Company search", summary: "Public references", use_when: "Company", avoid_when: "Writes", primitive_type: "connector", provider: "fixture", admission_tier: "official", operations: [{ operation: "search", description: "Search", risk_level: "read", interaction_mode: "sync" }] }], total: 1 }),
      resolve: async () => ({ capability_id: capabilityId, title: "Company search", primitive_type: "connector", version: "1.0.0", state: "stable", contract: { summary: "Company", useWhen: "Research", avoidWhen: "Writes", operations: [{ operation: "search", description: "Search", riskLevel: "read", interactionMode: "sync", inputSchema: { type: "object", properties: { query: { type: "string" } } }, outputSchema: {}, idempotent: true }] } }),
      invoke: async () => { searches++; return { content: [{ type: "text", text: "Title: 中策资讯科技集团有限公司\nURL: https://example.org/company\n" + "公开测试资料。".repeat(900) }], meta: { call_id: "continued-realpg-source", version_resolved: "1.0.0" } }; },
    } as unknown as import("../../agent/runos/client").RunosClient,
  });
  assert.equal(result.ok, true); if (!result.ok) return;
  assert.equal(models, 4); assert.equal(searches, 1); assert.equal(result.value.incomplete, true);
  assert.match(result.value.answer, /请确认是否为登记主体/);
  const draft = result.value.view.drafts.find(row => row.key === original.key)!;
  assert.equal(draft.id, original.id); assert.equal(draft.text, original.text);
  assert.equal(result.value.view.turns.at(-1)?.artifacts?.research[0]?.callId, "continued-realpg-source");
  assert.equal((await f.pg.query("SELECT count(*) FROM yucer_core.account WHERE workspace_id=$1", [f.session.workspaceId])).rows[0].count, "0");
  const step = await proposeExecution(f.ctx, f.record.id, { key: draft.key, draftId: draft.id, operation: "save" });
  const grant = await grantExecution(f.ctx, f.record.id, { stepIds: [step.id], confirmedIds: [step.id], mode: "ask_always" });
  const input = { stepId: step.id, grantId: grant.id }, receipt = await executeStep(f.ctx, f.record.id, input);
  assert.equal((await executeStep(f.ctx, f.record.id, input)).id, receipt.id);
  const rows = await f.pg.query("SELECT id,name FROM yucer_core.account WHERE workspace_id=$1", [f.session.workspaceId]);
  assert.equal(rows.rows.length, 1); assert.equal(rows.rows[0].name, "西安中策测绘");
  assert.equal((receipt.result as BusinessReceipt).object.id, rows.rows[0].id);
}));
