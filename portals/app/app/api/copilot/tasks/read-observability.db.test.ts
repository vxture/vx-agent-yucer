import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { Client } from "pg";
import { getPrismaClient, withDomainTransaction } from "../../../lib/db";
import { PrismaTaskStore } from "../../../domains/copilot/task-prisma-store";
import { TASK_RULE_VERSION } from "../../../domains/copilot/lib/task-contract";
import type { TaskContext } from "../../../domains/copilot/task-service";
import { taskReadObservation } from "./read-observability";

const skip = process.env.DATABASE_URL ? false : "no DATABASE_URL";
test("observed record reads retain the actual transaction client and leave rollback unchanged", { skip }, async () => {
  const admin = new Client({ connectionString: process.env.TEST_ADMIN_DATABASE_URL ?? process.env.DATABASE_URL });
  await admin.connect();
  const scope = { workspaceId: randomUUID(), actorSub: "read-observer-transaction" }, store = new PrismaTaskStore();
  try {
    const task = await store.create(scope, "Transaction observation", TASK_RULE_VERSION, [], randomUUID());
    const observer = taskReadObservation("detail", { log: () => {} }), ctx = observer.context({ store } as unknown as TaskContext);
    await assert.rejects(withDomainTransaction(async () => {
      const db = await getPrismaClient();
      assert.equal((await db.agentTask.updateMany({ where: { ...scope, id: task.id, revision: task.revision }, data: { revision: { increment: 1 } } })).count, 1);
      assert.equal((await ctx.store.record(scope, task.id))?.revision, task.revision + 1);
      throw Error("rollback observed record read");
    }), /rollback observed record read/);
    assert.equal((await store.record(scope, task.id))?.revision, task.revision);
    const result = await observer.finish(Response.json({ ok: true }), "success", true);
    assert.deepEqual((await result.json()).readDiagnostics.phases.map((row: { phase: string; count: number }) => [row.phase, row.count]), [["store_record", 1]]);
  } finally {
    try {
      for (const table of ["agent_task_checkpoint", "agent_task", "agent_session"]) await admin.query(`DELETE FROM yucer_agent.${table} WHERE workspace_id=$1`, [scope.workspaceId]);
    } finally { await admin.end(); }
  }
});
