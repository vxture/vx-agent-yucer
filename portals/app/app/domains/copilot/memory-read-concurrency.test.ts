import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { taskReadObservation, type TaskReadObservation } from "../../api/copilot/tasks/read-observability";
import { checkTaskMemory } from "./memory-service";
import { readPrivateTask, previewTaskInheritance, inheritPrivateTask, runPrivateTaskTurn, type TaskContext } from "./task-service";
import type { AtlasClient } from "../../agent/atlas/client";
import type { RunosClient } from "../../agent/runos/client";
import { TASK_RULE_VERSION, type TaskObject, type TaskSource } from "./lib/task-contract";
import { unwrap } from "../shared/result";
import { setTimeout as delay } from "node:timers/promises";
import { InMemoryAuditStore, setAuditStore } from "../../audit/lib/store";
import { PERM_CODES } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { InMemoryKnowledgeStore } from "./knowledge-store";
import { InMemoryMemoryStore, type PrivateMemory } from "./memory-store";
import { InMemoryCopilotStore } from "./store";
import { InMemoryTaskStore } from "./task-store";
import { TASK_CONTINUITY_KEY, TASK_CONTINUITY_VERSION, type ContinuationReceipt } from "./task-continuity";
import { EXECUTION_RULE_VERSION } from "./execution-policy";

const tick = () => new Promise<void>(resolve => setImmediate(resolve));
function deferred<T = void>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(done => { resolve = done; });
  return { promise, resolve };
}
const key = (object: TaskObject) => `${object.kind}:${object.id}`;

/** Synthetic topology with the actual task, memory, lineage and receipt services.
 * No provider, remote identity, production IDs or business mutation is used. */
async function memoryReadFixture(refreshDelayMs = 0, topology: "roots" | "chain" | "diamond" = "roots") {
  setAuditStore(new InMemoryAuditStore());
  const workspaceId = randomUUID(), sub = "bounded-memory-reader", scope = { workspaceId, actorSub: sub };
  const store = new InMemoryTaskStore(), memory = new InMemoryMemoryStore(), knowledge = new InMemoryKnowledgeStore();
  const access: TaskSource = { kind: "access", id: randomUUID(), version: "access-current" };
  const project: TaskSource = { kind: "project", id: randomUUID(), version: "project-current" };
  const account: TaskSource = { kind: "account", id: randomUUID(), version: "account-current" };
  const opportunity: TaskSource = { kind: "opportunity", id: randomUUID(), version: "opportunity-current" };
  const segment: TaskSource = { kind: "segment", id: randomUUID(), version: "segment-current" };
  const sources = new Map([access, project, account, opportunity, segment].map(source => [key(source), source]));
  const stats = { refreshes: 0, refreshActive: 0, refreshPeak: 0, sourceReads: 0, sourceActive: 0, sourcePeak: 0,
    memoryGets: 0, memoryGetActive: 0, memoryGetPeak: 0 };
  let refreshHook: ((call: number) => Promise<TaskContext | null | undefined>) | undefined;
  let sourceHook: ((object: TaskObject) => Promise<TaskSource | null | undefined>) | undefined;
  let memoryHook: ((id: string, row: PrivateMemory | null) => Promise<PrivateMemory | null | undefined>) | undefined;
  const rawGet = memory.get.bind(memory);
  memory.get = async (requested, id) => {
    stats.memoryGets++; stats.memoryGetActive++; stats.memoryGetPeak = Math.max(stats.memoryGetPeak, stats.memoryGetActive);
    try { await tick(); const row = await rawGet(requested, id); const override = await memoryHook?.(id, row); return override === undefined ? row : override; }
    finally { stats.memoryGetActive--; }
  };
  const ctx: TaskContext = { workspaceId, sub, holder: { permissions: new Set(PERM_CODES) },
    entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: workspaceId, product: "yucer", tier: "enterprise" },
    store, memory, knowledge, sessions: new InMemoryCopilotStore(),
    source: async object => {
      stats.sourceReads++; stats.sourceActive++; stats.sourcePeak = Math.max(stats.sourcePeak, stats.sourceActive);
      try { await tick(); const override = await sourceHook?.(object); return override === undefined ? sources.get(key(object)) ?? null : override; }
      finally { stats.sourceActive--; }
    },
    describe: async objects => Object.fromEntries(objects.map(object => [key(object), "Authorized fixture label"])),
    refresh: async () => {
      const call = ++stats.refreshes; stats.refreshActive++; stats.refreshPeak = Math.max(stats.refreshPeak, stats.refreshActive);
      try {
        if (refreshDelayMs) await delay(refreshDelayMs); else await tick();
        const override = await refreshHook?.(call); return override === undefined ? ctx : override;
      } finally { stats.refreshActive--; }
    },
  };
  const origins = [], memories: PrivateMemory[] = [];
  for (let i = 0; i < 7; i++) {
    const origin = await store.create(scope, `Memory provenance ${i}`, TASK_RULE_VERSION, [{ ...access, role: "context" }], randomUUID());
    origins.push(origin);
    const parents = topology === "chain" && i ? [{ id: memories[i - 1]!.id, revision: 1 }]
      : topology === "diamond" && i >= 4 ? [{ id: memories[0]!.id, revision: 1 }] : [];
    memories.push(await memory.create({ ...scope, requestId: randomUUID(), text: `Private derived reference ${i}`, kind: "inference", origin: "user",
      taskId: origin.id, messageIds: [], sources: i < 2 ? [access, segment] : [access], parents, knowledgeSources: [] }));
  }
  const dependencyRows = topology === "chain" ? [memories.at(-1)!] : memories;
  const dependencies = dependencyRows.map(row => ({ id: row.id, revision: row.revision }));
  const refs = [account, access, project, opportunity].map(source => ({ ...source, role: "context" as const }));
  const parent = await store.create(scope, "Completed internal fixture", TASK_RULE_VERSION,
    refs.map(ref => ref.kind === "project" ? { ...ref, version: "before-save" } : ref), randomUUID());
  await memory.bind(scope, parent.id, dependencies);
  const receipt: ContinuationReceipt = { id: randomUUID(), taskId: parent.id, ...scope, stepId: randomUUID(), ruleVersion: EXECUTION_RULE_VERSION,
    createdAt: new Date(), confirmedByUser: true, result: { object: { kind: "project", id: project.id }, version: project.version, operation: "save", href: "/ignored" } };
  const child = await store.createSeeded(scope, parent.goal, TASK_RULE_VERSION, refs, receipt.id, { drafts: [
    { key: "execution-receipt", text: JSON.stringify({ sourceTaskId: parent.id, receiptId: receipt.id }), contractVersion: "private-notes/1" },
    { key: TASK_CONTINUITY_KEY, text: JSON.stringify({ version: TASK_CONTINUITY_VERSION, sourceTaskId: parent.id, receiptIds: [receipt.id] }), contractVersion: "private-notes/1" },
  ] });
  const recovery = await store.createSeeded(scope, "Current source recovery", TASK_RULE_VERSION, [], randomUUID(), { drafts: [],
    inheritance: { version: "task-inheritance/1", mode: "fresh_sources", parentTaskId: parent.id, parentRevision: parent.revision,
      selection: [], sources: [], selectedTargets: [] } });
  await store.mutate(scope, recovery.id, recovery.revision, { ruleVersion: TASK_RULE_VERSION,
    references: [{ ...project, role: "target" }, { ...project, role: "context" }, { ...access, role: "context" }] });
  await memory.bind(scope, recovery.id, dependencies);
  ctx.continuity = { readReceipts: async ids => ids.length === 1 && ids[0] === receipt.id ? [receipt] : [] };
  const reset = () => { for (const name of Object.keys(stats) as Array<keyof typeof stats>) stats[name] = 0; };
  reset();
  return { ctx, scope, store, memory, knowledge, sources, access, project, segment, parent, child, recovery, origins, memories, dependencies, receipt, stats, rawGet, reset,
    onRefresh: (hook: typeof refreshHook) => { refreshHook = hook; }, onSource: (hook: typeof sourceHook) => { sourceHook = hook; },
    onMemory: (hook: typeof memoryHook) => { memoryHook = hook; } };
}

test("two native queries retain one fresh precheck each and finish a seeded memory graph within the unchanged synthetic deadline", async t => {
  t.mock.method(console, "warn", () => {});
  const f = await memoryReadFixture();
  const baseline = Date.now(); let clock = baseline, modelRequests = 0, queries = 0, turnRefreshes = 0;
  t.mock.method(Date, "now", () => clock);
  // Charge only refreshes after the first model reply. This is a deterministic
  // validation-cost fixture, not a claim about provider or production latency.
  f.onRefresh(async () => { if (modelRequests) { turnRefreshes++; clock += 2100; } return undefined; });
  const queryPrechecks: number[] = [];
  f.ctx.business = { access: f.access, query: async () => {
    queryPrechecks.push(turnRefreshes); queries++;
    return { records: [], sources: [f.access], limited: false, recordState: "current" };
  }, prepare: async () => { assert.fail("read-only fixture"); } };
  const result = await runPrivateTaskTurn(f.ctx, f.recovery.id, { revision: (await f.store.record(f.scope, f.recovery.id))!.revision,
    requestId: randomUUID(), question: "Analyze current source recovery" }, {
    tenantId: "fixture", atlasClient: { chat: async () => {
      modelRequests++;
      return { id: "fixture", message: { role: "assistant", ...(modelRequests === 1 ? {
        content: "", toolCalls: [0, 1].map(i => ({ id: String(i), name: "query_business", arguments: { kind: "segment" } })),
      } : { content: "Both authorized current queries were reviewed." }) },
      usage: { promptTokens: 2, completionTokens: 2, totalTokens: 4 }, latencyMs: 1 };
    } } as unknown as AtlasClient, runosClient: { discover: async () => { assert.fail("no remote catalog"); } } as unknown as RunosClient,
    meter: { admit: () => ({ ok: true }), record: async () => "charged" },
  });
  assert.equal(result.ok, true, JSON.stringify(result));
  assert.equal(queries, 2); assert.equal(modelRequests, 2);
  assert.deepEqual(queryPrechecks, [1, 3], "each native query begins with one current identity and a complete owned graph check");
  assert.equal(turnRefreshes, 6, "four native pre/post identities plus final verify and complete checks remain");
  assert.equal(clock - baseline, 12600);
  assert.ok(clock - baseline < 240000);
  const persisted = (await f.store.load(f.scope, f.recovery.id, true))!.turns.at(-1)!.artifacts!.verification!;
  const measured = new Map(persisted.phases.map(row => [row.phase, row.count]));
  assert.equal(measured.get("pre_begin"), 2); assert.equal(measured.get("tool_before"), 2);
  assert.equal(measured.get("tool_after"), 2); assert.equal(measured.get("tool_work"), 2);
  assert.equal(measured.get("final_check"), 1); assert.equal(persisted.inclusive, true);
  assert.ok(persisted.memoryOrigins.passes > 0); assert.ok(persisted.memoryOrigins.finalChecks > 0);
  assert.equal(JSON.stringify(persisted).includes(f.recovery.id), false);
  assert.deepEqual([f.stats.refreshActive, f.stats.memoryGetActive, f.stats.sourceActive], [0, 0, 0]);
});

test("failed native work persists only numeric verification phases and keeps private failure text out", async () => {
  const f = await memoryReadFixture(); let requests = 0;
  f.ctx.business = { access: f.access, query: async () => { throw Error("PRIVATE_TOOL_PAYLOAD"); }, prepare: async () => { assert.fail("read-only"); } };
  const result = await runPrivateTaskTurn(f.ctx, f.recovery.id, { revision: (await f.store.record(f.scope, f.recovery.id))!.revision,
    requestId: randomUUID(), question: "Analyze the current fixture" }, {
    tenantId: "fixture", atlasClient: { chat: async () => {
      if (++requests > 1) throw Error("PRIVATE_MODEL_PAYLOAD");
      return { id: "fixture", message: { role: "assistant", content: "", toolCalls: [{ id: "query", name: "query_business", arguments: { kind: "segment" } }] },
        usage: { promptTokens: 2, completionTokens: 2, totalTokens: 4 }, latencyMs: 1 };
    } } as unknown as AtlasClient, runosClient: { discover: async () => { assert.fail("no remote catalog"); } } as unknown as RunosClient,
    meter: { admit: () => ({ ok: true }), record: async () => "charged" },
  });
  assert.equal(result.ok, false);
  const turn = (await f.store.load(f.scope, f.recovery.id, true))!.turns.at(-1)!;
  assert.equal(turn.status, "failed"); assert.equal(turn.assistantMessageId, null);
  assert.deepEqual(turn.artifacts!.calls, []); assert.deepEqual(turn.artifacts!.research, []);
  assert.ok(turn.artifacts!.verification!.phases.some(row => row.phase === "tool_work" && row.count === 1));
  assert.ok(turn.artifacts!.verification!.phases.some(row => row.phase === "model_tools"));
  assert.doesNotMatch(JSON.stringify(turn.artifacts), /PRIVATE_|\bquery_business\b/);
});


test("derived memory dependency reads overlap with every detail and preview freshness check retained", async () => {
  const f = await memoryReadFixture();
  for (const [operation, id, expected] of [
    ["detail", f.child.id, { identity: 2, memory_get: 56, store_load: 63, store_system: 66, deps_knowledge: 66, source_project: 6 }],
    ["inheritance", f.recovery.id, { identity: 30, memory_get: 42, store_load: 49, store_system: 45, deps_knowledge: 45, source_project: 8 }],
  ] as const) {
    f.reset(); let observed: TaskReadObservation | undefined;
    const wave = deferred(); let arrivals = 0;
    const guard = setTimeout(() => { wave.resolve(); }, 1000);
    f.onMemory(async (_id, row) => {
      if (arrivals < 4) { if (++arrivals === 4) wave.resolve(); await wave.promise; }
      return row;
    });
    const observation = taskReadObservation(operation, { log: value => { observed = value; } }), ctx = observation.context(f.ctx);
    const result = await (operation === "detail" ? readPrivateTask(ctx, id) : previewTaskInheritance(ctx, id)).finally(() => { clearTimeout(guard); });
    assert.equal(result.ok, true); await observation.finish(Response.json(result), "success");
    assert.ok(observed);
    const counts = Object.fromEntries(observed.phases.map(row => [row.phase, row.count]));
    for (const [phase, count] of Object.entries(expected)) assert.equal(counts[phase], count, JSON.stringify(counts));
    assert.equal(f.stats.memoryGetPeak, 4, "four derived memories still overlap independently of identity refreshes");
    assert.ok(f.stats.refreshPeak <= 4, "nested origins do not increase identity fanout");
    assert.ok(f.stats.sourcePeak <= 16, "source IO is independently bounded inside each memory branch");
    assert.deepEqual([f.stats.refreshActive, f.stats.memoryGetActive, f.stats.sourceActive], [0, 0, 0]);
  }
});

test("memory batches settle later failures before returning the first dependency refusal without starting the next batch", async () => {
  const f = await memoryReadFixture(), release = deferred(), entered = deferred();
  const reads: string[] = [], first = f.memories[0]!, later = f.memories[2]!;
  const running = new Set<string>();
  f.onMemory(async (id, row) => {
    reads.push(id); running.add(id);
    try {
      if (id === first.id) { entered.resolve(); await release.promise; return row ? { ...row, revision: row.revision + 1 } : row; }
      if (id === later.id) throw Error("later infrastructure failure");
      await tick(); return row;
    } finally { running.delete(id); }
  });
  let finished = false;
  const operation = checkTaskMemory(f.ctx, f.recovery.id).finally(() => { finished = true; });
  await entered.promise; await tick(); await tick();
  const siblingRan = reads.includes(later.id), returnedBeforeRelease = finished;
  release.resolve(); await assert.rejects(operation, /memory_source_changed/);
  assert.equal(returnedBeforeRelease, false);
  assert.ok(siblingRan, "the sibling failure actually ran before the held first dependency");
  assert.ok(f.memories.slice(4).every(row => !reads.includes(row.id)));
  assert.equal(running.size, 0);
  assert.deepEqual([f.stats.refreshActive, f.stats.memoryGetActive, f.stats.sourceActive], [0, 0, 0]);
});

test("receipt lineage memory batches retain ordered refusal and drain siblings before exposing any parent content", async () => {
  const f = await memoryReadFixture(), release = deferred(), entered = deferred();
  const dependencies = [...f.memories].sort((a, b) => a.id.localeCompare(b.id, "en"));
  const first = dependencies[0]!, later = dependencies[2]!, seen = new Set<string>();
  f.onMemory(async (id, row) => {
    seen.add(id);
    if (id === first.id) { entered.resolve(); await release.promise; return row ? { ...row, state: "stopped" } : row; }
    if (id === later.id) throw Error("later lineage infrastructure failure");
    return row;
  });
  const operation = readPrivateTask(f.ctx, f.child.id);
  await entered.promise; await tick(); await tick();
  const siblingRan = seen.has(later.id); release.resolve();
  const result = await operation; assert.equal(result.ok, false);
  assert.ok(siblingRan);
  if (!result.ok) assert.equal(result.violations[0]?.code, "memory_source_changed");
  assert.ok(dependencies.slice(4).every(row => !seen.has(row.id)));
  assert.deepEqual([f.stats.refreshActive, f.stats.memoryGetActive, f.stats.sourceActive], [0, 0, 0]);
});

test("shared parents retain fresh final reads while independent final row checks stay bounded", async t => {
  for (const topology of ["chain", "diamond"] as const) await t.test(topology, async () => {
    const f = await memoryReadFixture(0, topology);
    const result = await readPrivateTask(f.ctx, f.child.id);
    assert.equal(result.ok, true);
    assert.equal(f.stats.refreshes, 2, "both outer identities refresh; each graph has fresh initial and final origin phases");
    assert.equal(f.stats.memoryGets, 56, "a shared parent is not repeatedly expanded, and every graph node is re-read at delivery");
    assert.ok(f.stats.memoryGetPeak > 1 && f.stats.memoryGetPeak <= 4, "metadata discovery follows dependencies; final row reads can overlap");
    assert.deepEqual([f.stats.refreshActive, f.stats.memoryGetActive, f.stats.sourceActive], [0, 0, 0]);
  });
});

test("concurrent derived memory checks still refuse final selected-material corrections and parent memory changes", async t => {
  for (const boundary of ["selected", "parent", "source", "identity", "workspace", "entitlement"] as const) await t.test(boundary, async () => {
    const f = await memoryReadFixture();
    if (boundary === "selected") {
      const parent = await f.store.create(f.scope, "Selected source", TASK_RULE_VERSION, [{ ...f.access, role: "context" }], randomUUID());
      await f.store.mutate(f.scope, parent.id, parent.revision, { ruleVersion: TASK_RULE_VERSION, draft: { key: "notes", text: "Original selected reference" } });
      const bundle = (await f.store.load(f.scope, parent.id, true))!, note = bundle.drafts[0]!;
      const inherited = unwrap(await inheritPrivateTask(f.ctx, parent.id, { requestId: randomUUID(), parentRevision: bundle.task.revision,
        goal: "Derived selected reference", mode: "selected", draftIds: [note.id], targetRefs: [] }));
      // Test-store metadata mutation simulates an already persisted derived
      // memory of that selected task; application mutation still uses services.
      const selected = await f.memory.create({ ...f.scope, requestId: randomUUID(), text: "Derived material", kind: "inference", origin: "user",
        taskId: inherited.id, messageIds: [], sources: [f.access], parents: [], knowledgeSources: [] });
      const dep = await f.store.create(f.scope, "Selected closure", TASK_RULE_VERSION, [], randomUUID());
      await f.memory.bind(f.scope, dep.id, [{ id: selected.id, revision: 1 }, ...f.dependencies.slice(1)]);
      let reads = 0;
      f.onMemory(async (id, row) => {
        if (id === selected.id && ++reads === 2) {
          const current = (await f.store.record(f.scope, parent.id))!;
          await f.store.mutate(f.scope, parent.id, current.revision, { ruleVersion: TASK_RULE_VERSION, draft: { key: "notes", text: "Corrected while reading" } });
        }
        return row;
      });
      f.reset(); await assert.rejects(checkTaskMemory(f.ctx, dep.id), /memory_source_changed/);
      assert.equal(reads, 2);
    } else if (boundary === "parent") {
      const f2 = await memoryReadFixture(0, "diamond"); let changed = false;
      f2.onMemory(async (id, row) => {
        if (!changed && id === f2.memories[4]!.id) { changed = true; await f2.memory.change(f2.scope, f2.memories[0]!.id, 1, { state: "stopped" }); }
        return row;
      });
      await assert.rejects(checkTaskMemory(f2.ctx, f2.recovery.id), /memory_source_changed/);
      assert.ok(f2.stats.refreshPeak <= 4); assert.equal(f2.stats.refreshActive, 0);
    } else if (boundary === "source") {
      f.onSource(async object => object.kind === "segment" ? { ...f.segment, version: "changed" } : undefined);
      await assert.rejects(checkTaskMemory(f.ctx, f.recovery.id), /memory_source_changed/);
    } else {
      let revoked = false;
      f.onMemory(async (id, row) => { if (id === f.memories[2]!.id) revoked = true; return row; });
      f.onRefresh(async () => {
        if (!revoked) return undefined;
        if (boundary === "identity") return { ...f.ctx, holder: { permissions: new Set() } };
        if (boundary === "workspace") return { ...f.ctx, workspaceId: randomUUID() };
        return { ...f.ctx, entitlement: { ...f.ctx.entitlement, workspace_id: randomUUID() } };
      });
      await assert.rejects(checkTaskMemory(f.ctx, f.recovery.id), /memory_source_changed/);
    }
    assert.deepEqual([f.stats.refreshActive, f.stats.memoryGetActive, f.stats.sourceActive], [0, 0, 0]);
  });
});
