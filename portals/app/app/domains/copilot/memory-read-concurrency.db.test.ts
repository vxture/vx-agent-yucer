import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { Client } from "pg";
import { PERM_CODES } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { getPrismaClient, withDomainTransaction } from "../../lib/db";
import { taskReadObservation } from "../../api/copilot/tasks/read-observability";
import { EXECUTION_RULE_VERSION } from "./execution-policy";
import { TASK_RULE_VERSION, type TaskScope, type TaskSource } from "./lib/task-contract";
import { TASK_INHERITANCE_KEY, TASK_INHERITANCE_VERSION, readTaskInheritance, taskDraftInheritanceIdentity } from "./lib/task-inheritance";
import { PrismaMemoryStore } from "./memory-prisma-store";
import { checkTaskMemory, recallPrivateMemories } from "./memory-service";
import { MemoryReadScope } from "./lib/memory-read-scope";
import type { PrivateMemory } from "./memory-store";
import { PrismaCopilotStore } from "./prisma-store";
import { TASK_CONTINUITY_KEY, TASK_CONTINUITY_VERSION } from "./task-continuity";
import { PrismaTaskStore } from "./task-prisma-store";
import { readPrivateTask, type TaskContext } from "./task-service";

const skip = process.env.DATABASE_URL ? false : "no DATABASE_URL";
const tables = ["agent_task_memory", "agent_task_knowledge", "agent_private_memory_revision", "agent_private_memory", "agent_task_turn", "agent_task_checkpoint", "agent_task_draft", "agent_task_session", "agent_task_reference", "agent_task", "agent_message", "agent_session"];
async function fixture(work: (store: PrismaTaskStore, memory: PrismaMemoryStore, scope: TaskScope) => Promise<void>) {
  const admin = new Client({ connectionString: process.env.TEST_ADMIN_DATABASE_URL ?? process.env.DATABASE_URL });
  await admin.connect();
  const scope = { workspaceId: randomUUID(), actorSub: "memory-concurrency-owner" };
  try { await work(new PrismaTaskStore(), new PrismaMemoryStore(), scope); }
  finally {
    try {
      await admin.query("DELETE FROM local_audit.event WHERE workspace_id=$1", [scope.workspaceId]);
      for (const table of tables) await admin.query(`DELETE FROM yucer_agent.${table} WHERE workspace_id=$1`, [scope.workspaceId]);
    } finally { await admin.end(); }
  }
}
function context(store: PrismaTaskStore, memory: PrismaMemoryStore, scope: TaskScope, sources: TaskSource[] = []): TaskContext {
  const ctx: TaskContext = { workspaceId: scope.workspaceId, sub: scope.actorSub, store, memory, sessions: new PrismaCopilotStore(),
    holder: { permissions: new Set(PERM_CODES) }, entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: scope.workspaceId, product: "yucer", tier: "enterprise" },
    source: async object => sources.find(source => source.kind === object.kind && source.id === object.id) ?? null, refresh: async () => ctx };
  return ctx;
}
const memoryInput = (scope: TaskScope, taskId: string | null, sources: TaskSource[] = [], parents: PrivateMemory["parents"] = []) => ({
  ...scope, requestId: randomUUID(), text: "Private derived reference", kind: "decision" as const, origin: "user" as const,
  taskId, messageIds: [], sources, parents,
});
async function selectedOrigin(store: PrismaTaskStore, scope: TaskScope) {
  const parent = await store.create(scope, "Selected source task", TASK_RULE_VERSION, [], randomUUID());
  assert.equal(await store.mutate(scope, parent.id, parent.revision, { ruleVersion: TASK_RULE_VERSION, draft: { key: "notes", text: "Selected original note", contractVersion: "private-notes/1" } }), true);
  const current = (await store.load(scope, parent.id, true))!;
  const note = current.drafts.find(draft => draft.key === "notes")!;
  return store.createSeeded(scope, "Derived reference origin", TASK_RULE_VERSION, [], randomUUID(), {
    drafts: [{ key: note.key, text: note.text, contractVersion: "private-notes/1" }],
    inheritance: { version: TASK_INHERITANCE_VERSION, mode: "selected", parentTaskId: parent.id, parentRevision: current.task.revision,
      selection: [taskDraftInheritanceIdentity(note)], sources: [], selectedTargets: [] },
  });
}
function firstFourBarrier() {
  let entered = 0, release!: () => void, reject!: (error: Error) => void;
  const barrier = new Promise<void>((resolve, fail) => { release = resolve; reject = fail; });
  const timer = setTimeout(() => reject(Error("four dependency branches did not overlap")), 5000);
  return { entered: () => entered, clear: () => clearTimeout(timer), wait: async () => { if (++entered === 4) release(); await barrier; } };
}

test("one root borrows four actual parent branches in the same service transaction and rolls back its closure", { skip, timeout: 30000 }, async () => fixture(async (store, memory, scope) => {
  const origin = await selectedOrigin(store, scope), target = await store.create(scope, "Dependent parent graph", TASK_RULE_VERSION, [], randomUUID());
  const ids: string[] = [], parentIds = new Set<string>(), barrier = firstFourBarrier(), readScope = new MemoryReadScope();
  let active = 0, peak = 0, checked = 0;
  try {
    await assert.rejects(withDomainTransaction(async () => {
      const transaction = await getPrismaClient();
      const roles = await transaction.$queryRaw<Array<{ role: string }>>`SELECT current_user::text AS role`;
      assert.equal(roles[0]?.role, "yucer_svc");
      for (let index = 0; index < 4; index++) {
        const row = await memory.create(memoryInput(scope, origin.id));
        ids.push(row.id); parentIds.add(row.id);
      }
      const root = await memory.create(memoryInput(scope, origin.id, [], ids.map(id => ({ id, revision: 1 }))));
      ids.push(root.id);
      assert.equal(await memory.bind(scope, target.id, [{ id: root.id, revision: 1 }]), true);
      const entered = new Set<string>();
      const observedMemory = new Proxy(memory, { get(original, key) {
        if (key === "get") return async (...args: Parameters<PrismaMemoryStore["get"]>) => {
          active++; peak = Math.max(peak, active);
          try {
            assert.equal(await getPrismaClient(), transaction, "all parent forks retain the transaction-local Prisma client"); checked++;
            const currentRoles = await transaction.$queryRaw<Array<{ role: string }>>`SELECT current_user::text AS role`;
            assert.equal(currentRoles[0]?.role, "yucer_svc");
            if (parentIds.has(args[1]) && !entered.has(args[1])) { entered.add(args[1]); await barrier.wait(); }
            return await original.get(...args);
          } finally { active--; }
        };
        const value = Reflect.get(original, key, original);
        return typeof value === "function" ? value.bind(original) : value;
      } });
      await checkTaskMemory(context(store, observedMemory, scope), target.id, readScope);
      assert.equal(barrier.entered(), 4, "only the single root's parent forks can satisfy this barrier");
      assert.equal(peak, 4); assert.equal(active, 0); assert.equal(checked, 10, "all root/parent initial and final reads remain");
      assert.equal(readScope.snapshot().branchPeak, 4); assert.equal(readScope.snapshot().branches, 0); assert.equal(readScope.snapshot().frames, 0);
      throw Error("rollback temporary forked parent closure");
    }), /rollback temporary forked parent closure/);
    assert.equal(active, 0);
    assert.deepEqual(await memory.dependencies(scope, target.id), []);
    for (const id of ids) assert.equal(await memory.get(scope, id), null, "root and parents must not survive the rollback");
  } finally { barrier.clear(); }
}));

test("parallel observed derived-memory reads retain one actual transaction and roll back their temporary closure", { skip, timeout: 30000 }, async () => fixture(async (store, memory, scope) => {
  const origin = await selectedOrigin(store, scope), target = await store.create(scope, "Dependent task", TASK_RULE_VERSION, [], randomUUID());
  const ids: string[] = [], barrier = firstFourBarrier();
  let peak = 0, active = 0, checked = 0;
  try {
    await assert.rejects(withDomainTransaction(async () => {
      const transaction = await getPrismaClient();
      const roles = await transaction.$queryRaw<Array<{ role: string }>>`SELECT current_user::text AS role`;
      assert.equal(roles[0]?.role, "yucer_svc");
      for (let index = 0; index < 4; index++) ids.push((await memory.create(memoryInput(scope, origin.id))).id);
      assert.equal(await memory.bind(scope, target.id, ids.map(id => ({ id, revision: 1 }))), true);
      const entered = new Set<string>();
      const observedMemory = new Proxy(memory, { get(original, key) {
        if (key === "get") return async (...args: Parameters<PrismaMemoryStore["get"]>) => {
          active++; peak = Math.max(peak, active);
          try {
            assert.equal(await getPrismaClient(), transaction, "all concurrent branches retain the transaction-local client"); checked++;
            if (!entered.has(args[1])) { entered.add(args[1]); await barrier.wait(); }
            return await original.get(...args);
          } finally { active--; }
        };
        const value = Reflect.get(original, key, original);
        return typeof value === "function" ? value.bind(original) : value;
      } });
      const observer = taskReadObservation("detail", { log: () => {} });
      await checkTaskMemory(observer.context(context(store, observedMemory, scope)), target.id);
      assert.equal(barrier.entered(), 4); assert.equal(peak, 4); assert.equal(active, 0); assert.equal(checked, 8);
      const response = await observer.finish(Response.json({ ok: true }), "success", true);
      const counts = new Map<string, number>((await response.json()).readDiagnostics.phases.map((phase: { phase: string; count: number }) => [phase.phase, phase.count]));
      assert.equal(counts.get("memory_get"), 8); assert.equal(counts.get("identity"), 2, "the shared origin is freshly checked initially and after all parent reads");
      throw Error("rollback temporary parallel closure");
    }), /rollback temporary parallel closure/);
    assert.equal(active, 0);
    assert.deepEqual(await memory.dependencies(scope, target.id), []);
    for (const id of ids) assert.equal(await memory.get(scope, id), null, "uncommitted memory must not escape the rollback");
  } finally { barrier.clear(); }
}));

test("a selected origin corrected after a shared initial check is refused by the final service-role check in the same transaction", { skip, timeout: 30000 }, async () => fixture(async (store, memory, scope) => {
  const origin = await selectedOrigin(store, scope), target = await store.create(scope, "Shared origin final fence", TASK_RULE_VERSION, [], randomUUID());
  let finalReads = 0;
  await assert.rejects(withDomainTransaction(async () => {
    const transaction = await getPrismaClient();
    const original = await store.load(scope, origin.id, true);
    // Read the actual seeded manifest instead of assuming a task revision certifies selected material.
    const inheritance = readTaskInheritance(original!.drafts.find(row => row.key === TASK_INHERITANCE_KEY)?.text ?? "");
    assert.ok(inheritance);
    const parentId = inheritance.parentTaskId;
    const rows = await Promise.all(Array.from({ length: 4 }, () => memory.create(memoryInput(scope, origin.id))));
    assert.equal(await memory.bind(scope, target.id, rows.map(row => ({ id: row.id, revision: row.revision }))), true);
    const reads = new Map<string, number>();
    const observed = new Proxy(memory, { get(original, key) {
      if (key === "get") return async (...args: Parameters<PrismaMemoryStore["get"]>) => {
        assert.equal(await getPrismaClient(), transaction);
        const n = (reads.get(args[1]) ?? 0) + 1; reads.set(args[1], n);
        if (n === 2 && ++finalReads === 1) {
          const parent = (await store.record(scope, parentId))!;
          assert.equal(await store.mutate(scope, parentId, parent.revision, { ruleVersion: TASK_RULE_VERSION, draft: { key: "notes", text: "Corrected selected material" } }), true);
        }
        return original.get(...args);
      };
      const value = Reflect.get(original, key, original); return typeof value === "function" ? value.bind(original) : value;
    } });
    await assert.rejects(checkTaskMemory(context(store, observed, scope), target.id), /memory_source_changed/);
    assert.ok(finalReads > 0);
    throw Error("rollback final origin fence fixture");
  }), /rollback final origin fence fixture/);
  assert.deepEqual(await memory.dependencies(scope, target.id), []);
}));

test("concurrent receipt-parent memory verification rejects a stopped transitive dependency without a task revision change", { skip, timeout: 30000 }, async () => fixture(async (store, memory, scope) => {
  const source = { kind: "segment" as const, id: randomUUID(), version: "current" }, receiptId = randomUUID();
  const refs = [{ ...source, role: "context" as const }];
  const parent = await store.create(scope, "Private receipt parent must be withheld", TASK_RULE_VERSION, refs, randomUUID());
  const child = await store.createSeeded(scope, "Continue current result", TASK_RULE_VERSION, refs, receiptId, { drafts: [
    { key: TASK_CONTINUITY_KEY, text: JSON.stringify({ version: TASK_CONTINUITY_VERSION, sourceTaskId: parent.id, receiptIds: [receiptId] }) },
  ] });
  const origin = await selectedOrigin(store, scope), ancestor = await memory.create(memoryInput(scope, null));
  const markers = Array.from({ length: 4 }, () => ({ kind: "access" as const, id: randomUUID(), version: "current" }));
  const rows: PrivateMemory[] = [];
  for (let index = 0; index < 4; index++) rows.push(await memory.create(memoryInput(scope, origin.id, [markers[index]!], index === 0 ? [{ id: ancestor.id, revision: ancestor.revision }] : [])));
  assert.equal(await memory.bind(scope, parent.id, rows.map(row => ({ id: row.id, revision: row.revision }))), true);
  const before = (await store.record(scope, parent.id))!.revision, barrier = firstFourBarrier();
  const ctx = context(store, memory, scope, [source, ...markers]);
  const originalSource = ctx.source;
  let active = 0, peak = 0;
  let revocation: Promise<void> | null = null;
  const seen = new Set<string>();
  ctx.source = async object => {
    if (object.kind !== "access" || seen.has(object.id)) return originalSource(object);
    seen.add(object.id); active++; peak = Math.max(peak, active);
    try {
      await barrier.wait();
      revocation ??= memory.change(scope, ancestor.id, ancestor.revision, { state: "stopped" }).then(row => {
        assert.equal(row?.state, "stopped");
      });
      await revocation;
      return originalSource(object);
    } finally { active--; }
  };
  ctx.continuity = { readReceipts: async () => [{ id: receiptId, workspaceId: scope.workspaceId, actorSub: scope.actorSub,
    taskId: parent.id, stepId: randomUUID(), ruleVersion: EXECUTION_RULE_VERSION, createdAt: new Date(), confirmedByUser: true,
    result: { object: { kind: source.kind, id: source.id }, version: source.version, operation: "save", href: "/strategy" } }] };
  try {
    const result = await readPrivateTask(ctx, child.id);
    assert.equal(result.ok, false);
    if (result.ok) throw Error("revoked transitive dependency must refuse all private history");
    assert.equal(result.violations[0]?.code, "memory_source_changed");
    assert.equal(JSON.stringify(result).includes("Private receipt parent must be withheld"), false);
    assert.equal(barrier.entered(), 4); assert.equal(peak, 4); assert.equal(active, 0); assert.notEqual(revocation, null);
    assert.equal((await store.record(scope, parent.id))!.revision, before);
    assert.deepEqual((await memory.dependencies(scope, parent.id)).sort((a, b) => a.id.localeCompare(b.id)),
      rows.map(row => ({ id: row.id, revision: row.revision })).sort((a, b) => a.id.localeCompare(b.id)));
    assert.equal((await memory.get(scope, ancestor.id))?.revision, ancestor.revision + 1);
  } finally { barrier.clear(); }
}));


test("service-role recall reuses each boundary identity across a derived graph without caching later reads", {skip}, async()=>fixture(async(store,memory,scope)=>{
  const origin=await selectedOrigin(store,scope),target=await store.create(scope,"Private derived reference",TASK_RULE_VERSION,[],randomUUID());
  const parents=await Promise.all(Array.from({length:3},()=>memory.create(memoryInput(scope,origin.id))));
  const root=await memory.create(memoryInput(scope,origin.id,[],parents.map(row=>({id:row.id,revision:row.revision}))));
  const bundle=(await store.load(scope,target.id,true))!,ctx=context(store,memory,scope);let identities=0;
  ctx.refresh=async()=>{identities++;return ctx;};
  const roles=await(await getPrismaClient()).$queryRaw<Array<{role:string}>>`SELECT current_user::text AS role`;
  assert.equal(roles[0]!.role,"yucer_svc");
  assert.equal((await recallPrivateMemories(ctx,bundle,"Private derived reference")).length,4);assert.equal(identities,2);
  assert.equal((await memory.dependencies(scope,target.id)).length,4);
  await memory.change(scope,parents[0]!.id,parents[0]!.revision,{state:"stopped"});
  await assert.rejects(recallPrivateMemories(ctx,bundle,"Private derived reference"),/memory_source_changed/);
  assert.equal(identities,4,"a new recall independently refreshes and detects the stopped ancestor");
  assert.equal((await memory.get(scope,root.id))!.revision,1,"verification never rewrites a derivative");
}));

test("service-role recall refuses selected material changed at the final identity boundary", {skip}, async()=>fixture(async(store,memory,scope)=>{
  const origin=await selectedOrigin(store,scope),target=await store.create(scope,"Private derived reference",TASK_RULE_VERSION,[],randomUUID());
  await memory.create(memoryInput(scope,origin.id));
  const original=(await store.load(scope,origin.id,true))!;
  const inheritance=readTaskInheritance(original.drafts.find(row=>row.key===TASK_INHERITANCE_KEY)!.text)!;
  const bundle=(await store.load(scope,target.id,true))!,ctx=context(store,memory,scope);let identities=0;
  ctx.refresh=async()=>{
    if(++identities===2){
      const parent=(await store.load(scope,inheritance.parentTaskId))!;
      assert.equal(await store.mutate(scope,parent.task.id,parent.task.revision,{ruleVersion:TASK_RULE_VERSION,
        draft:{key:"notes",text:"Changed selected source",contractVersion:"private-notes/1"}}),true);
    }
    return ctx;
  };
  await assert.rejects(recallPrivateMemories(ctx,bundle,"Private derived reference"),/memory_source_changed/);
  assert.equal(identities,2);
}));

test("service-role shared dependency DAG has two live reads per unique node and rechecks later calls", { skip, timeout: 30000 }, async () => fixture(async (store, memory, scope) => {
  const origin = await selectedOrigin(store, scope), target = await store.create(scope, "Shared graph", TASK_RULE_VERSION, [], randomUUID());
  const leaf = await memory.create(memoryInput(scope, origin.id));
  const rows: PrivateMemory[] = [leaf]; let level = [leaf];
  for (let depth = 0; depth < 2; depth++) {
    const parents = level.map(row => ({ id: row.id, revision: row.revision }));
    level = [];
    for (let width = 0; width < 4; width++) level.push(await memory.create(memoryInput(scope, origin.id, [], parents)));
    rows.push(...level);
  }
  const root = await memory.create(memoryInput(scope, origin.id, [], level.map(row => ({ id: row.id, revision: row.revision }))));
  rows.push(root); await memory.bind(scope, target.id, [{ id: root.id, revision: root.revision }]);
  const counts = new Map<string, number>();
  const observed = new Proxy(memory, { get(original, key) {
    if (key === "get") return async (...args: Parameters<PrismaMemoryStore["get"]>) => {
      counts.set(args[1], (counts.get(args[1]) ?? 0) + 1); return original.get(...args);
    };
    const value = Reflect.get(original, key, original); return typeof value === "function" ? value.bind(original) : value;
  } });
  const ctx = context(store, observed, scope);
  await checkTaskMemory(ctx, target.id);
  assert.equal(counts.size, rows.length);
  assert.ok([...counts.values()].every(count => count === 2), "sharing preserves initial and final current rows, without expanding every path");
  const roles = await (await getPrismaClient()).$queryRaw<Array<{ role: string }>>`SELECT current_user::text AS role`;
  assert.equal(roles[0]?.role, "yucer_svc");
  await memory.change(scope, leaf.id, leaf.revision, { state: "stopped" });
  await assert.rejects(checkTaskMemory(ctx, target.id), /memory_source_changed/);
  assert.equal((await memory.get(scope, root.id))!.revision, 1, "a refusal never rewrites derivative provenance");
}));
