import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { Client } from "pg";
import { PERM_CODES } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { EXECUTION_RULE_VERSION } from "./execution-policy";
import { TASK_RULE_VERSION } from "./lib/task-contract";
import { PrismaKnowledgeStore } from "./knowledge-prisma-store";
import { PrismaMemoryStore } from "./memory-prisma-store";
import { PrismaCopilotStore } from "./prisma-store";
import { TASK_CONTINUITY_KEY, TASK_CONTINUITY_VERSION } from "./task-continuity";
import { PrismaTaskStore } from "./task-prisma-store";
import { readPrivateTask, type TaskContext } from "./task-service";

const skip = process.env.DATABASE_URL ? false : "no DATABASE_URL";

for (const kind of ["memory", "knowledge"] as const) {
  test(`receipt history refuses a newly bound and revoked ${kind} dependency even when the parent task revision is unchanged`, { skip }, async () => {
    const admin = new Client({ connectionString: process.env.TEST_ADMIN_DATABASE_URL ?? process.env.DATABASE_URL });
    await admin.connect();
    const workspaceId = randomUUID(), sub = "lineage-record-owner", scope = { workspaceId, actorSub: sub };
    const store = new PrismaTaskStore(), memory = new PrismaMemoryStore(), knowledge = new PrismaKnowledgeStore();
    try {
      const source = { kind: "segment" as const, id: randomUUID(), version: "current-source" };
      const refs = [{ ...source, role: "context" as const }], receiptId = randomUUID();
      const canary = "Private parent goal must stay unavailable after revocation";
      const parent = await store.create(scope, canary, TASK_RULE_VERSION, refs, randomUUID());
      const child = await store.createSeeded(scope, "Next private phase", TASK_RULE_VERSION, refs, receiptId, { drafts: [
        { key: TASK_CONTINUITY_KEY, text: JSON.stringify({ version: TASK_CONTINUITY_VERSION, sourceTaskId: parent.id, receiptIds: [receiptId] }) },
      ] });
      assert.equal(await store.mutate(scope, child.id, child.revision, { ruleVersion: TASK_RULE_VERSION, draft: { key: "notes", text: canary } }), true);
      // The receipt port is a fixed unit boundary here; dependency binding,
      // revocation and subsequent task/history reads use the real database.
      const ctx: TaskContext = {
        workspaceId, sub, store, memory, knowledge, sessions: new PrismaCopilotStore(),
        holder: { permissions: new Set(PERM_CODES) },
        entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: workspaceId, product: "yucer", tier: "enterprise" },
        source: async object => object.kind === source.kind && object.id === source.id ? source : null,
        refresh: async () => ctx,
        continuity: { readReceipts: async () => [{
          id: receiptId, workspaceId, actorSub: sub, taskId: parent.id, stepId: randomUUID(),
          ruleVersion: EXECUTION_RULE_VERSION, createdAt: new Date(), confirmedByUser: true,
          result: { object: { kind: source.kind, id: source.id }, version: source.version, operation: "save", href: "/strategy" },
        }] },
      };
      const baseline = await readPrivateTask(ctx, child.id);
      assert.equal(baseline.ok, true);
      if (!baseline.ok) throw Error("initial private draft must be readable");
      assert.equal(baseline.value.drafts.find(draft => draft.key === "notes")?.text, canary);
      let injected = false;
      ctx.describe = async () => {
        injected = true;
        const before = (await store.record(scope, parent.id))!.revision;
        if (kind === "memory") {
          const row = await memory.create({ ...scope, requestId: randomUUID(), text: "New private dependency", kind: "decision", origin: "user", taskId: null, messageIds: [], sources: [], parents: [] });
          assert.equal(await memory.bind(scope, parent.id, [{ id: row.id, revision: row.revision }]), true);
          assert.equal((await memory.change(scope, row.id, row.revision, { state: "stopped" }))?.state, "stopped");
        } else {
          const row = await knowledge.create({ ...scope, requestId: randomUUID(), title: "New dependency", text: "New shared dependency", kind: "decision", audience: "workspace", memberSubs: [], sources: [], reviewedDigest: "a".repeat(64) });
          assert.equal(await knowledge.bind(scope, parent.id, [{ id: row.id, revision: row.revision }]), true);
          assert.equal((await knowledge.change(workspaceId, row.id, row.revision, { state: "stopped" }))?.state, "stopped");
        }
        assert.equal((await store.record(scope, parent.id))!.revision, before, "dependency binding does not advance the task revision");
        return {};
      };
      const result = await readPrivateTask(ctx, child.id);
      assert.equal(injected, true);
      assert.equal(result.ok, false);
      if (result.ok) throw Error("revoked dependency must refuse private history");
      assert.equal(result.violations[0]?.code, `${kind}_source_changed`);
      assert.equal(JSON.stringify(result).includes(canary), false);
    } finally {
      try {
        await admin.query("DELETE FROM local_audit.event WHERE workspace_id=$1", [workspaceId]);
        for (const table of ["agent_task_memory", "agent_task_knowledge", "agent_private_memory_revision", "agent_private_memory", "agent_business_knowledge_revision", "agent_business_knowledge", "agent_task_turn", "agent_task_checkpoint", "agent_task_draft", "agent_task_session", "agent_task_reference", "agent_task", "agent_message", "agent_session"])
          await admin.query(`DELETE FROM yucer_agent.${table} WHERE workspace_id=$1`, [workspaceId]);
      } finally { await admin.end(); }
    }
  });
}
