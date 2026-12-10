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

test("one verification shares only the first origin check while every expanded node keeps its final fresh check", async () => {
  const f = await fixture(), leaf = await f.create(), left = await f.create([leaf]), right = await f.create([leaf]);
  const root = await f.create([left, right]); await f.bind([root]);
  const observation = taskVerificationObservation();
  await observation.run(() => checkTaskMemory(f.ctx, f.target.id));
  assert.deepEqual(f.counts(), { refreshes: 6, memoryReads: 10 }, "one initial origin plus five unchanged final checks and ten memory reads");
  assert.deepEqual(observation.snapshot().memoryOrigins, { passes: 1, occurrences: 5, unique: 1, shared: 4, finalChecks: 5 });
  await checkTaskMemory(f.ctx, f.target.id);
  assert.deepEqual(f.counts(), { refreshes: 12, memoryReads: 20 }, "a separate invocation repeats its initial and every final check");
});

test("a later boundary rechecks the origin after its business provenance changes", async () => {
  const f = await fixture(), row = await f.create(); await f.bind([row]);
  await checkTaskMemory(f.ctx, f.target.id);
  assert.equal(await f.store.mutate(f.scope, f.origin.id, f.origin.revision, { ruleVersion: TASK_RULE_VERSION,
    references: [{ kind: "project", id: randomUUID(), version: "new dependency", role: "context" }] }), true);
  await assert.rejects(checkTaskMemory(f.ctx, f.target.id), /memory_source_changed/);
});

test("concurrent roots share an in-flight non-recursive initial origin check and still perform independent final checks", { timeout: 3000 }, async () => {
  const f = await fixture(), rows = await Promise.all(Array.from({ length: 4 }, () => f.create())); await f.bind(rows);
  const entered = deferred(), held = deferred(), original = f.ctx.refresh; let checks = 0;
  f.ctx.refresh = async () => { if (++checks === 1) { entered.resolve(); await held.promise; } return original(); };
  const operation = checkTaskMemory(f.ctx, f.target.id);
  await entered.promise; await tick(); const initialChecks = checks;
  held.resolve(); await operation;
  assert.equal(initialChecks, 1); assert.equal(checks, 5); assert.equal(f.counts().memoryReads, 8);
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
