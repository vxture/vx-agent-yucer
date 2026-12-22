import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { PERM_CODES } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { checkTaskMemory, memoryUsable } from "./memory-service";
import { InMemoryMemoryStore, type PrivateMemory } from "./memory-store";
import { InMemoryTaskStore } from "./task-store";
import { InMemoryCopilotStore } from "./store";
import { TASK_RULE_VERSION } from "./lib/task-contract";
import type { TaskContext } from "./task-service";
import { taskVerificationObservation } from "./lib/task-verification-observation";

const deferred = () => { let resolve!: () => void; const promise = new Promise<void>(done => { resolve = done; }); return { promise, resolve }; };
const tick = () => new Promise<void>(resolve => setImmediate(resolve));
async function fixture() {
  const scope = { workspaceId: randomUUID(), actorSub: "origin-check-owner" };
  const store = new InMemoryTaskStore(), memory = new InMemoryMemoryStore();
  const origin = await store.create(scope, "Origin", TASK_RULE_VERSION, [], randomUUID());
  const target = await store.create(scope, "Dependent", TASK_RULE_VERSION, [], randomUUID());
  let refreshes = 0, memoryReads = 0;
  const ctx: TaskContext = { workspaceId: scope.workspaceId, sub: scope.actorSub, store, memory, sessions: new InMemoryCopilotStore(),
    holder: { permissions: new Set(PERM_CODES) }, entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: scope.workspaceId, product: "yucer", tier: "enterprise" },
    source: async () => null, refresh: async () => { refreshes++; return ctx; } };
  const get = memory.get.bind(memory);
  memory.get = async (...args) => { memoryReads++; return get(...args); };
  const create = (parents: PrivateMemory[] = [], taskId = origin.id) => memory.create({ ...scope, taskId, requestId: randomUUID(),
    text: "Private fixture", kind: "inference", origin: "user", messageIds: [], sources: [], parents: parents.map(row => ({ id: row.id, revision: row.revision })) });
  const bind = (rows: PrivateMemory[]) => memory.bind(scope, target.id, rows.map(row => ({ id: row.id, revision: row.revision })));
  return { ctx, scope, store, memory, origin, target, create, bind, get, counts: () => ({ refreshes, memoryReads }) };
}

test("one verification checks each graph node and distinct origin initially and freshly at delivery", async () => {
  const f = await fixture(), leaf = await f.create(), left = await f.create([leaf]), right = await f.create([leaf]);
  const root = await f.create([left, right]); await f.bind([root]);
  const observation = taskVerificationObservation();
  await observation.run(() => checkTaskMemory(f.ctx, f.target.id));
  assert.deepEqual(f.counts(), { refreshes: 2, memoryReads: 8 }, "one origin checked in both phases; four unique memories read in both phases");
  assert.deepEqual(observation.snapshot().memoryOrigins, { passes: 1, occurrences: 4, unique: 1, shared: 3, finalChecks: 1 });
  await checkTaskMemory(f.ctx, f.target.id);
  assert.deepEqual(f.counts(), { refreshes: 4, memoryReads: 16 }, "a separate invocation repeats both phases without cached authority");
});

test("a later boundary rechecks the origin after its business provenance changes", async () => {
  const f = await fixture(), row = await f.create(); await f.bind([row]);
  await checkTaskMemory(f.ctx, f.target.id);
  assert.equal(await f.store.mutate(f.scope, f.origin.id, f.origin.revision, { ruleVersion: TASK_RULE_VERSION,
    references: [{ kind: "project", id: randomUUID(), version: "new dependency", role: "context" }] }), true);
  await assert.rejects(checkTaskMemory(f.ctx, f.target.id), /memory_source_changed/);
});

test("concurrent roots retain fresh initial and final origin phases without repeated identical origins", { timeout: 3000 }, async () => {
  const f = await fixture(), rows = await Promise.all(Array.from({ length: 4 }, () => f.create())); await f.bind(rows);
  const entered = deferred(), held = deferred(), original = f.ctx.refresh; let checks = 0;
  f.ctx.refresh = async () => { if (++checks === 1) { entered.resolve(); await held.promise; } return original(); };
  const operation = checkTaskMemory(f.ctx, f.target.id);
  await entered.promise; await tick(); const initialChecks = checks;
  held.resolve(); await operation;
  assert.equal(initialChecks, 1); assert.equal(checks, 2); assert.equal(f.counts().memoryReads, 8);
});

test("standalone owner reads and distinct origin tasks retain all initial and final checks", async () => {
  const f = await fixture(), first = await f.create();
  assert.equal(await memoryUsable(f.ctx, first), true);
  assert.equal(f.counts().refreshes, 2);
  const other = await f.store.create(f.scope, "Other origin", TASK_RULE_VERSION, [], randomUUID());
  const second = await f.create([], other.id); await f.bind([first, second]);
  await checkTaskMemory(f.ctx, f.target.id);
  assert.equal(f.counts().refreshes, 6, "distinct origins still need two current checks each");
});

test("revocation after an initial shared success still refuses before returning any memory closure", async () => {
  const f = await fixture(), rows = await Promise.all(Array.from({ length: 4 }, () => f.create())); await f.bind(rows);
  const reads = new Map<string, number>(), original = f.memory.get.bind(f.memory); let revoked = false;
  f.memory.get = async (...args) => { const n = (reads.get(args[1]) ?? 0) + 1; reads.set(args[1], n); if (n === 2) revoked = true; return original(...args); };
  const refresh = f.ctx.refresh;
  f.ctx.refresh = async () => { const live = await refresh(); return revoked ? { ...live!, holder: { permissions: new Set() } } : live; };
  await assert.rejects(checkTaskMemory(f.ctx, f.target.id), /memory_source_changed/);
  assert.equal(revoked, true);
});

test("a shared initial failure retains the same infrastructure error and drains all started reads", async () => {
  const f = await fixture(), rows = await Promise.all(Array.from({ length: 4 }, () => f.create())); await f.bind(rows);
  const original = Error("private infrastructure failure"); let checks = 0, active = 0;
  f.ctx.refresh = async () => { checks++; active++; try { await tick(); throw original; } finally { active--; } };
  await assert.rejects(checkTaskMemory(f.ctx, f.target.id), error => error === original);
  assert.equal(checks, 1); assert.equal(active, 0);
});

test("sharing a non-recursive origin check cannot legalize cyclic memory parents", { timeout: 3000 }, async () => {
  const f = await fixture(), a = await f.create(), b = await f.create([a]); await f.bind([a, b]);
  const original = f.memory.get.bind(f.memory);
  f.memory.get = async (...args) => { const row = await original(...args); return row?.id === a.id ? { ...row, parents: [{ id: b.id, revision: b.revision }] } : row; };
  await assert.rejects(checkTaskMemory(f.ctx, f.target.id), /memory_source_changed/);
});


test("shared business provenance across distinct origins is read once then freshly at each memory boundary", async () => {
  const f = await fixture(), source = { kind: "account" as const, id: randomUUID(), version: "current" };
  const origins = [f.origin, ...await Promise.all(Array.from({ length: 6 }, () =>
    f.store.create(f.scope, "Another origin", TASK_RULE_VERSION, [], randomUUID())))];
  for (const origin of origins) await f.store.mutate(f.scope, origin.id, origin.revision,
    { ruleVersion: TASK_RULE_VERSION, references: [{ ...source, role: "context" }] });
  let reads = 0;
  f.ctx.source = async () => { reads++; return { ...source }; };
  await f.bind(await Promise.all(origins.map(origin => f.create([], origin.id))));
  await checkTaskMemory(f.ctx, f.target.id);
  assert.equal(reads, 4, "seven origins share each initial read and each post-assembly recheck; both phases run");
  await checkTaskMemory(f.ctx, f.target.id);
  assert.equal(reads, 8, "a new verification never reuses the previous pass");
});

test("source revocation while the last origin assembles still refuses after an earlier shared success", async () => {
  const f = await fixture(), source = { kind: "project" as const, id: randomUUID(), version: "current" };
  const last = await f.store.create(f.scope, "Last origin", TASK_RULE_VERSION, [{ ...source, role: "context" }], randomUUID());
  await f.store.mutate(f.scope, f.origin.id, f.origin.revision,
    { ruleVersion: TASK_RULE_VERSION, references: [{ ...source, role: "context" }] });
  await f.bind([await f.create(), await f.create([], last.id)]);
  let available = true, assemblies = 0;
  f.ctx.source = async () => available ? { ...source } : null;
  const system = f.store.systemDrafts.bind(f.store);
  f.store.systemDrafts = async (scope, id) => {
    const result = await system(scope, id);
    if (id === last.id && ++assemblies === 2) available = false;
    return result;
  };
  await assert.rejects(checkTaskMemory(f.ctx, f.target.id), /memory_source_changed/);
  assert.equal(assemblies, 2, "the revocation happens during the final origin phase, not the first check");
});


test("one simple origin retains its original two source reads without extra assembly work", async () => {
  const f = await fixture(), source = { kind: "account" as const, id: randomUUID(), version: "current" };
  await f.store.mutate(f.scope, f.origin.id, f.origin.revision,
    { ruleVersion: TASK_RULE_VERSION, references: [{ ...source, role: "context" }] });
  await f.bind([await f.create()]);
  let reads = 0; f.ctx.source = async () => { reads++; return { ...source }; };
  await checkTaskMemory(f.ctx, f.target.id);
  assert.equal(reads, 2);
});
