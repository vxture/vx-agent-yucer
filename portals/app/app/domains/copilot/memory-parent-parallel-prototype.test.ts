import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { writeFileSync } from "node:fs";
import { performance } from "node:perf_hooks";
import { test } from "node:test";
import { PERM_CODES } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { checkTaskMemory, memoryUsable } from "./memory-service";
import { InMemoryMemoryStore, type PrivateMemory } from "./memory-store";
import { InMemoryKnowledgeStore } from "./knowledge-store";
import { InMemoryCopilotStore } from "./store";
import { InMemoryTaskStore } from "./task-store";
import { TASK_RULE_VERSION, type TaskSource } from "./lib/task-contract";
import type { TaskContext } from "./task-service";
import { MemoryReadScope } from "./lib/memory-read-scope";

const tick = () => new Promise<void>(resolve => setImmediate(resolve));
const deferred = () => { let resolve!: () => void; const promise = new Promise<void>(done => { resolve = done; }); return { promise, resolve }; };
type Lane = "identity" | "memory" | "source" | "store" | "knowledge";

// Discrete event clock: simultaneous operations finish at their due time.
// Ticks measure critical path, never a sum charged to overlapping calls.
function waveIO(slowSource = false) {
  const realTickMs = Number(process.env.MEMORY_PROTOTYPE_TICK_MS ?? 0);
  let time = 0, waves = 0, flushing = false, active = 0, peak = 0;
  const counts: Record<string, number> = {}, laneActive: Record<string, number> = {}, lanePeak: Record<string, number> = {};
  const waiting: Array<{ due: number; done: () => void }> = [];
  const flush = () => {
    flushing = false; if (!waiting.length) return;
    const due = Math.min(...waiting.map(item => item.due)); time = due; waves++;
    const ready = waiting.filter(item => item.due === due);
    for (const item of ready) waiting.splice(waiting.indexOf(item), 1);
    for (const item of ready) item.done();
    if (waiting.length) schedule();
  };
  const schedule = () => {
    if (flushing) return;
    flushing = true;
    setImmediate(() => {
      if (realTickMs && waiting.length) setTimeout(flush, (Math.min(...waiting.map(item => item.due)) - time) * realTickMs);
      else flush();
    });
  };
  return {
    run: async <T>(lane: Lane, name: string, operation: () => Promise<T>): Promise<T> => {
      counts[name] = (counts[name] ?? 0) + 1; active++; peak = Math.max(peak, active);
      laneActive[lane] = (laneActive[lane] ?? 0) + 1; lanePeak[lane] = Math.max(lanePeak[lane] ?? 0, laneActive[lane]);
      try {
        await new Promise<void>(done => { waiting.push({ due: time + (lane === "source" && slowSource ? 20 : 1), done }); schedule(); });
        return await operation();
      } finally { active--; laneActive[lane]--; }
    },
    result: () => ({ ticks: time, waves, counts, peak, lanePeak, active, queued: waiting.length }),
  };
}

async function fixture(shape: "wide-tail" | "diamond" | "chain" | "four-roots" | "deep-wide", slowSource = false) {
  const workspaceId = randomUUID(), actorSub = "prototype-owner", scope = { workspaceId, actorSub };
  const memory = new InMemoryMemoryStore(), store = new InMemoryTaskStore(), knowledge = new InMemoryKnowledgeStore();
  const sources: TaskSource[] = Array.from({ length: 4 }, () => ({ kind: "project", id: randomUUID(), version: "current" }));
  const ctx: TaskContext = { workspaceId, sub: actorSub, store, memory, knowledge, sessions: new InMemoryCopilotStore(),
    holder: { permissions: new Set(PERM_CODES) }, entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: workspaceId, product: "yucer", tier: "enterprise" },
    source: async object => sources.find(source => source.id === object.id) ?? null, refresh: async () => ctx };
  const node = async (parents: PrivateMemory[] = []) => {
    const origin = await store.create(scope, "Origin", TASK_RULE_VERSION, sources.map(source => ({ ...source, role: "context" })), randomUUID());
    return memory.create({ ...scope, taskId: origin.id, requestId: randomUUID(), text: "Fixture reference", kind: "inference", origin: "user", messageIds: [],
      sources, parents: parents.map(parent => ({ id: parent.id, revision: parent.revision })), knowledgeSources: [] });
  };
  const leaves = await Promise.all(Array.from({ length: 4 }, () => node()));
  let roots: PrivateMemory[];
  if (shape === "chain") {
    let tail = leaves[0]!; for (let i = 0; i < 6; i++) tail = await node([tail]); roots = [tail];
  } else if (shape === "deep-wide") {
    let level = leaves; for (let i = 0; i < 3; i++) level = await Promise.all(leaves.map(() => node(level)));
    roots = [await node(level)];
  } else if (shape === "diamond") roots = [await node(await Promise.all(leaves.map(() => node([leaves[0]!]))))];
  else if (shape === "four-roots") roots = await Promise.all(leaves.map(() => node(leaves)));
  else roots = [await node(leaves)];
  const task = await store.create(scope, "Dependent", TASK_RULE_VERSION, [], randomUUID());
  await memory.bind(scope, task.id, roots.map(root => ({ id: root.id, revision: root.revision })));
  const io = waveIO(slowSource);
  for (const [object, lane, methods] of [
    [memory, "memory", ["get", "dependencies"]], [store, "store", ["load", "record", "systemDrafts"]],
    [knowledge, "knowledge", ["get", "dependencies"]],
  ] as const) for (const name of methods) {
    const port = object as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>, original = port[name]!.bind(object);
    port[name] = (...args) => io.run(lane, `${lane}.${name}`, () => original(...args));
  }
  ctx.refresh = () => io.run("identity", "identity", async () => ctx);
  ctx.source = object => io.run("source", "source", async () => sources.find(source => source.id === object.id) ?? null);
  return { ctx, task, roots, leaves, memory, store, sources, scope, io };
}

test("prototype controlled topology comparison records unchanged work and actual overlap", async () => {
  const results = [];
  for (const [shape, slow] of [["wide-tail", false], ["diamond", false], ["chain", false], ["four-roots", false], ["four-roots", true], ["deep-wide", false]] as const) {
    const f = await fixture(shape, slow), start = performance.now(), readScope = new MemoryReadScope();
    await checkTaskMemory(f.ctx, f.task.id, readScope);
    const result = { shape, slowSource: slow, wallMs: performance.now() - start, ...f.io.result(), scope: readScope.snapshot() };
    assert.equal(result.active, 0); assert.equal(result.queued, 0); results.push(result);
    assert.ok((result.lanePeak.identity ?? 0) <= 4); assert.ok((result.lanePeak.memory ?? 0) <= 4); assert.ok((result.lanePeak.source ?? 0) <= 16);
    assert.ok(result.scope.branchPeak <= 4); assert.ok(result.scope.framePeak <= 4 * 32);
    assert.equal(result.scope.branches, 0); assert.equal(result.scope.frames, 0);
  }
  if (process.env.MEMORY_PROTOTYPE_EVIDENCE) writeFileSync(process.env.MEMORY_PROTOTYPE_EVIDENCE, JSON.stringify(results, null, 2) + "\n");
});

test("prototype parent siblings enter before the held first read finishes", async () => {
  const f = await fixture("wide-tail"), held = deferred(), entered = deferred(), reads: string[] = [];
  const original = f.memory.get.bind(f.memory);
  f.memory.get = async (scope, id) => {
    if (f.leaves.some(leaf => leaf.id === id)) { reads.push(id); if (id === f.leaves[0]!.id) { entered.resolve(); await held.promise; } }
    return original(scope, id);
  };
  const operation = checkTaskMemory(f.ctx, f.task.id);
  await entered.promise; await tick(); await tick();
  const siblingEntered = reads.includes(f.leaves[1]!.id);
  held.resolve(); await operation;
  assert.equal(siblingEntered, true, "old serial parent loop cannot enter the sibling before release");
});

test("standalone memory editor validation remains serial without an explicit verification scope", async () => {
  const f = await fixture("wide-tail"), held = deferred(), entered = deferred(), reads: string[] = [];
  const original = f.memory.get.bind(f.memory);
  f.memory.get = async (scope, id) => {
    reads.push(id); if (id === f.leaves[0]!.id) { entered.resolve(); await held.promise; }
    return original(scope, id);
  };
  const operation = memoryUsable(f.ctx, f.roots[0]!);
  await entered.promise; await tick(); const early = reads.includes(f.leaves[1]!.id);
  held.resolve(); assert.equal(await operation, true); assert.equal(early, false);
});

test("active parent forks fail closed after source, parent memory or permission revocation and drain all work", async t => {
  for (const boundary of ["source", "parent", "identity"] as const) await t.test(boundary, async () => {
    const f = await fixture("wide-tail"), held = deferred(), entered = deferred(), readScope = new MemoryReadScope();
    const original = f.memory.get.bind(f.memory); let siblingEntered = false;
    f.memory.get = async (scope, id) => {
      if (id === f.leaves[0]!.id) { entered.resolve(); await held.promise; }
      if (id === f.leaves[1]!.id) siblingEntered = true;
      return original(scope, id);
    };
    const operation = checkTaskMemory(f.ctx, f.task.id, readScope);
    // Install rejection handling before releasing the adversarial barrier.
    const refusal = assert.rejects(operation, /memory_source_changed/);
    await entered.promise; await tick(); await tick();
    const observedSibling = siblingEntered;
    if (boundary === "source") f.sources[0]!.version = "changed during parent reads";
    if (boundary === "parent") assert.ok(await f.memory.change(f.scope, f.leaves[0]!.id, 1, { state: "stopped" }));
    if (boundary === "identity") f.ctx.holder = { permissions: new Set() };
    held.resolve(); await refusal;
    assert.equal(observedSibling, true, "the failure scenario actually exercised a borrowed parent fork");
    assert.equal(readScope.snapshot().branches, 0); assert.equal(readScope.snapshot().frames, 0);
    assert.equal(f.io.result().active, 0); assert.equal(f.io.result().queued, 0);
    assert.deepEqual((await f.store.load(f.scope, f.task.id, true))!.messages, []);
  });
});
