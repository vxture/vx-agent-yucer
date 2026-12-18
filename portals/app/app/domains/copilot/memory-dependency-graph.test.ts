import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { PERM_CODES } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { checkTaskMemory, MemoryRefusal } from "./memory-service";
import { InMemoryKnowledgeStore } from "./knowledge-store";
import { InMemoryMemoryStore, type PrivateMemory } from "./memory-store";
import { InMemoryTaskStore } from "./task-store";
import { InMemoryCopilotStore } from "./store";
import { TASK_RULE_VERSION, type TaskSource } from "./lib/task-contract";
import type { TaskContext } from "./task-service";

async function fixture() {
  const scope = { workspaceId: randomUUID(), actorSub: "graph-owner" };
  const store = new InMemoryTaskStore(), memory = new InMemoryMemoryStore();
  const origin = await store.create(scope, "Origin", TASK_RULE_VERSION, [], randomUUID());
  const target = await store.create(scope, "Target", TASK_RULE_VERSION, [], randomUUID());
  const sources: TaskSource[] = [{ kind: "account", id: randomUUID(), version: "current" }];
  const ctx: TaskContext = { workspaceId: scope.workspaceId, sub: scope.actorSub, store, memory, sessions: new InMemoryCopilotStore(),
    holder: { permissions: new Set(PERM_CODES) }, entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: scope.workspaceId, product: "yucer", tier: "enterprise" },
    source: async object => sources.find(s => s.kind === object.kind && s.id === object.id) ?? null, refresh: async () => ctx };
  const create = (parents: PrivateMemory[] = []) => memory.create({ ...scope, taskId: origin.id, requestId: randomUUID(),
    text: "Private graph reference", kind: "inference", origin: "user", messageIds: [], sources: structuredClone(sources),
    parents: parents.map(row => ({ id: row.id, revision: row.revision })) });
  const bind = (rows: PrivateMemory[]) => memory.bind(scope, target.id, rows.map(row => ({ id: row.id, revision: row.revision })));
  return { scope, store, memory, origin, target, ctx, sources, create, bind };
}

test("a shared ancestor is read initially and freshly at delivery once per graph, rather than once per path", async () => {
  const f = await fixture(), leaf = await f.create(), left = await f.create([leaf]), right = await f.create([leaf]);
  const root = await f.create([left, right]); await f.bind([root, left, right]);
  const counts = new Map<string, number>(), get = f.memory.get.bind(f.memory);
  f.memory.get = async (...args) => { counts.set(args[1], (counts.get(args[1]) ?? 0) + 1); return get(...args); };
  await checkTaskMemory(f.ctx, f.target.id);
  assert.deepEqual([...counts.values()], [2, 2, 2, 2], "each distinct immutable memory retains an initial and final live read");
  await checkTaskMemory(f.ctx, f.target.id);
  assert.ok([...counts.values()].every(count => count === 4), "the next boundary re-reads everything; no cross-call cache");
});

test("delivery rechecks an earlier root after later roots finish loading", async () => {
  const f = await fixture(), earlier = await f.create(), later = await f.create(); await f.bind([earlier, later]);
  const get = f.memory.get.bind(f.memory); let changed = false;
  f.memory.get = async (...args) => {
    const row = await get(...args);
    if (args[1] === later.id && !changed) { changed = true; await f.memory.change(f.scope, earlier.id, earlier.revision, { state: "stopped" }); }
    return row;
  };
  await assert.rejects(checkTaskMemory(f.ctx, f.target.id), /memory_source_changed/);
  assert.equal(changed, true);
});

test("a second boundary rejects changes to a shared ancestor and its original sources", async () => {
  for (const change of ["memory", "source", "origin", "identity"] as const) {
    const f = await fixture(), leaf = await f.create(), left = await f.create([leaf]), right = await f.create([leaf]);
    await f.bind([left, right]); await checkTaskMemory(f.ctx, f.target.id);
    if (change === "memory") await f.memory.change(f.scope, leaf.id, leaf.revision, { state: "stopped" });
    if (change === "source") f.sources[0]!.version = "changed";
    if (change === "origin") await f.store.mutate(f.scope, f.origin.id, f.origin.revision, { ruleVersion: TASK_RULE_VERSION,
      references: [{ kind: "account", id: randomUUID(), version: "unavailable", role: "context" }] });
    if (change === "identity") f.ctx.refresh = async () => ({ ...f.ctx, holder: { permissions: new Set() } });
    await assert.rejects(checkTaskMemory(f.ctx, f.target.id), /memory_source_changed/, change);
  }
});

test("source authority is freshly checked after the final memory reads, even without a new invocation", async () => {
  const f = await fixture(), row = await f.create(); await f.bind([row]);
  const get = f.memory.get.bind(f.memory); let reads = 0;
  f.memory.get = async (...args) => {
    const current = await get(...args);
    if (++reads === 2) f.sources[0]!.version = "corrected during final memory read";
    return current;
  };
  await assert.rejects(checkTaskMemory(f.ctx, f.target.id), /memory_source_changed/);
  assert.equal(reads, 2);
});

test("a shared graph cannot conceal a cycle or two required revisions of the same parent", async () => {
  for (const failure of ["cycle", "revision"] as const) {
    const f = await fixture(), leaf = await f.create(), left = await f.create([leaf]), right = await f.create([leaf]);
    await f.bind([left, right]); const get = f.memory.get.bind(f.memory);
    f.memory.get = async (...args) => {
      const row = await get(...args);
      if (failure === "cycle" && row?.id === leaf.id) return { ...row, parents: [{ id: right.id, revision: right.revision }] };
      if (failure === "revision" && row?.id === right.id) return { ...row, parents: [{ id: leaf.id, revision: leaf.revision + 1 }] };
      return row;
    };
    await assert.rejects(checkTaskMemory(f.ctx, f.target.id), /memory_source_changed/, failure);
  }
});

test("longest ancestry is checked even when a deep node also appears as a shallow root", async () => {
  const f = await fixture(), leaf = await f.create(); let root = leaf;
  for (let n = 1; n <= 32; n++) root = await f.create([root]);
  await f.bind([leaf, root]);
  await assert.rejects(checkTaskMemory(f.ctx, f.target.id), /memory_source_changed/);
});

test("graph scope rejects a foreign member or workspace parent without returning any text", async () => {
  for (const key of ["actorSub", "workspaceId"] as const) {
    const f = await fixture(), row = await f.create(); await f.bind([row]); const get = f.memory.get.bind(f.memory);
    f.memory.get = async (...args) => { const current = await get(...args); return current ? { ...current, [key]: randomUUID() } : null; };
    await assert.rejects(checkTaskMemory(f.ctx, f.target.id), /memory_source_changed/);
  }
});

test("a revoked knowledge dependency retains the memory refusal contract at either graph boundary", async () => {
  for (const boundary of ["initial", "final"] as const) {
    const f = await fixture(), row = await f.create(); await f.bind([row]);
    const knowledge = new InMemoryKnowledgeStore(); f.ctx.knowledge = knowledge;
    const item = await knowledge.create({ ...f.scope, requestId: randomUUID(), title: "Reviewed reference", text: "Private source",
      kind: "decision", audience: "members", memberSubs: [], sources: [], reviewedDigest: "a".repeat(64) });
    if (boundary === "initial") await knowledge.change(f.scope.workspaceId, item.id, item.revision, { state: "stopped" });
    const get = f.memory.get.bind(f.memory); let reads = 0;
    f.memory.get = async (...args) => {
      const current = await get(...args);
      if (++reads === 2 && boundary === "final") await knowledge.change(f.scope.workspaceId, item.id, item.revision, { state: "stopped" });
      return current ? { ...current, knowledgeSources: [{ id: item.id, revision: item.revision }] } : null;
    };
    await assert.rejects(checkTaskMemory(f.ctx, f.target.id), error => error instanceof MemoryRefusal && error.code === "memory_source_changed", boundary);
  }
});
