import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { InMemoryTaskStore } from "./task-store";
import { TASK_RULE_VERSION } from "./lib/task-contract";
import { TASK_INHERITANCE_VERSION } from "./lib/task-inheritance";
import { TASK_CONTINUITY_KEY, TASK_CONTINUITY_VERSION } from "./task-continuity";
import { collectTaskLineageDependencies, TaskLineageDependencyError } from "./task-lineage-dependencies";

function fixture() {
  const scope = { workspaceId: randomUUID(), actorSub: "alice" }, store = new InMemoryTaskStore();
  const memory = new Map<string, { id: string; revision: number }[]>(), knowledge = new Map<string, { id: string; revision: number }[]>();
  const ctx = { workspaceId: scope.workspaceId, sub: scope.actorSub, store,
    memory: { dependencies: async (_scope: unknown, id: string) => memory.get(id) ?? [] },
    knowledge: { dependencies: async (_scope: unknown, id: string) => knowledge.get(id) ?? [] } };
  const create = () => store.create(scope, "Task", TASK_RULE_VERSION, [], randomUUID());
  const child = (parentTaskId: string, mode: "selected" | "fresh_sources" = "selected") => store.createSeeded(scope, "Next", TASK_RULE_VERSION, [], randomUUID(), {
    drafts: [], inheritance: { version: TASK_INHERITANCE_VERSION, mode, parentTaskId, parentRevision: 1, selection: [], sources: [], selectedTargets: [] },
  });
  return { ctx, scope, store, memory, knowledge, create, child };
}

test("selected ancestry merges exact private and knowledge dependencies without loading transcripts", async () => {
  const f = fixture(), parent = await f.create(), child = await f.child(parent.id), grandchild = await f.child(child.id);
  const memory = { id: randomUUID(), revision: 3 }, knowledge = { id: randomUUID(), revision: 5 };
  f.memory.set(parent.id, [memory]); f.memory.set(child.id, [memory]); f.knowledge.set(parent.id, [knowledge]);
  f.store.load = async () => { throw Error("lineage must not load task projections or transcripts"); };
  const record = f.store.record.bind(f.store), reads = new Map<string, number>();
  f.store.record = async (scope, id) => { reads.set(id, (reads.get(id) ?? 0) + 1); return record(scope, id); };
  assert.deepEqual(await collectTaskLineageDependencies(f.ctx, grandchild.id), { parents: [memory], knowledgeSources: [knowledge] });
  assert.deepEqual(reads, new Map([[grandchild.id, 2], [child.id, 2], [parent.id, 2]]));
});

test("task record reads stay scoped and return detached task data", async () => {
  const f = fixture(), task = await f.create();
  await f.store.mutate(f.scope, task.id, task.revision, { ruleVersion: TASK_RULE_VERSION, page: { kind: "account", id: randomUUID() }, draft: { key: "notes", text: "Private body" } });
  const record = (await f.store.record(f.scope, task.id))!;
  assert.deepEqual(record, (await f.store.load(f.scope, task.id, true))!.task);
  record.goal = "Outside mutation";
  record.createdAt.setTime(0);
  record.page!.id = randomUUID();
  const fresh = (await f.store.record(f.scope, task.id))!;
  assert.equal(fresh.goal, task.goal);
  assert.notEqual(fresh.createdAt.getTime(), 0);
  assert.notEqual(fresh.page!.id, record.page!.id);
  assert.equal(await f.store.record({ ...f.scope, actorSub: "bob" }, task.id), null);
  assert.equal(await f.store.record({ ...f.scope, workspaceId: randomUUID() }, task.id), null);
  assert.equal(await f.store.record(f.scope, randomUUID()), null);
});

test("the final task record read rejects an ancestor revision changed during dependency traversal", async () => {
  const f = fixture(), parent = await f.create(), child = await f.child(parent.id);
  const read = f.ctx.knowledge.dependencies;
  let changed = false;
  f.ctx.knowledge.dependencies = async (scope, id) => {
    const result = await read(scope, id);
    if (id === parent.id && !changed) {
      changed = true;
      assert.equal(await f.store.mutate(f.scope, parent.id, parent.revision, { ruleVersion: TASK_RULE_VERSION, draft: { key: "notes", text: "Concurrent correction" } }), true);
    }
    return result;
  };
  await assert.rejects(collectTaskLineageDependencies(f.ctx, child.id), (error: unknown) => error instanceof TaskLineageDependencyError && error.code === "task_conflict");
  assert.equal(changed, true);
});

test("fresh source ancestry excludes historical parent dependencies", async () => {
  const f = fixture(), parent = await f.create(), child = await f.child(parent.id, "fresh_sources");
  f.memory.set(parent.id, [{ id: randomUUID(), revision: 1 }]); f.knowledge.set(parent.id, [{ id: randomUUID(), revision: 1 }]);
  assert.deepEqual(await collectTaskLineageDependencies(f.ctx, child.id), { parents: [], knowledgeSources: [] });
});

test("a verified receipt locator carries transitive parent dependencies without checking obsolete business versions", async () => {
  const f = fixture(), ancestor = await f.create(), parent = await f.child(ancestor.id);
  const memory = { id: randomUUID(), revision: 2 }; f.memory.set(ancestor.id, [memory]);
  const child = await f.store.createSeeded(f.scope, "After save", TASK_RULE_VERSION, [], randomUUID(), { drafts: [
    { key: TASK_CONTINUITY_KEY, text: JSON.stringify({ version: TASK_CONTINUITY_VERSION, sourceTaskId: parent.id, receiptIds: [randomUUID()] }) },
  ] });
  assert.deepEqual((await collectTaskLineageDependencies(f.ctx, child.id)).parents, [memory]);
});

test("conflicting dependency revisions refuse the derivation instead of relabelling stale text", async () => {
  for (const kind of ["memory", "knowledge"] as const) {
    const f = fixture(), parent = await f.create(), child = await f.child(parent.id), id = randomUUID();
    f[kind].set(parent.id, [{ id, revision: 1 }]); f[kind].set(child.id, [{ id, revision: 2 }]);
    await assert.rejects(collectTaskLineageDependencies(f.ctx, child.id), (error: unknown) =>
      error instanceof TaskLineageDependencyError && error.code === (kind === "memory" ? "memory_source_changed" : "knowledge_source_changed"));
  }
});

test("foreign owner/workspace, cycles and excessive ancestry fail closed", async () => {
  const f = fixture(), parent = await f.create();
  for (const ctx of [{ ...f.ctx, sub: "bob" }, { ...f.ctx, workspaceId: randomUUID() }])
    await assert.rejects(collectTaskLineageDependencies(ctx, parent.id), (error: unknown) => error instanceof TaskLineageDependencyError && error.code === "inheritance_unavailable");
  let task = parent;
  for (let i = 0; i < 8; i++) task = await f.child(task.id);
  await assert.rejects(collectTaskLineageDependencies(f.ctx, task.id), (error: unknown) => error instanceof TaskLineageDependencyError && error.code === "invalid_task_inheritance");
  await f.store.mutate(f.scope, parent.id, parent.revision, { ruleVersion: TASK_RULE_VERSION, draft: { key: "task-inheritance", text: JSON.stringify({
    version: TASK_INHERITANCE_VERSION, mode: "selected", parentTaskId: parent.id, parentRevision: 1, selection: [], sources: [], selectedTargets: [],
  }) } });
  await assert.rejects(collectTaskLineageDependencies(f.ctx, parent.id), (error: unknown) => error instanceof TaskLineageDependencyError && error.code === "invalid_task_inheritance");
});

test("receipt child and parent share one dependency traversal per boundary, with a fresh final traversal", async () => {
  const f = fixture(), ancestor = await f.create(), parent = await f.child(ancestor.id);
  const dependency = { id: randomUUID(), revision: 2 };
  f.memory.set(ancestor.id, [dependency]);
  const child = await f.store.createSeeded(f.scope, "After save", TASK_RULE_VERSION, [], randomUUID(), { drafts: [
    { key: TASK_CONTINUITY_KEY, text: JSON.stringify({ version: TASK_CONTINUITY_VERSION, sourceTaskId: parent.id, receiptIds: [randomUUID()] }) },
  ] });
  const record = f.store.record.bind(f.store), reads = new Map<string, number>();
  f.store.record = async (scope, id) => { reads.set(id, (reads.get(id) ?? 0) + 1); return record(scope, id); };
  const roots = [child.id, parent.id];
  assert.deepEqual((await collectTaskLineageDependencies(f.ctx, roots)).parents, [dependency]);
  assert.deepEqual(reads, new Map([[child.id, 3], [parent.id, 3], [ancestor.id, 3]]));
  // A later boundary rereads all nodes and sees newly changed dependencies.
  f.memory.set(ancestor.id, [{ ...dependency, revision: 3 }]);
  assert.deepEqual((await collectTaskLineageDependencies(f.ctx, roots)).parents, [{ ...dependency, revision: 3 }]);
  assert.deepEqual(reads, new Map([[child.id, 6], [parent.id, 6], [ancestor.id, 6]]));
});

test("independent continuation roots retain conflicting dependency and foreign owner checks", async () => {
  const f = fixture(), first = await f.create(), second = await f.create(), id = randomUUID();
  f.memory.set(first.id, [{ id, revision: 1 }]); f.memory.set(second.id, [{ id, revision: 2 }]);
  await assert.rejects(collectTaskLineageDependencies(f.ctx, [first.id, second.id]), (error: unknown) =>
    error instanceof TaskLineageDependencyError && error.code === "memory_source_changed");
  await assert.rejects(collectTaskLineageDependencies({ ...f.ctx, sub: "bob" }, [first.id, second.id]), (error: unknown) =>
    error instanceof TaskLineageDependencyError && error.code === "inheritance_unavailable");
});

test("a later dependency root cannot hide an earlier root revision change", async () => {
  const f = fixture(), first = await f.create(), second = await f.create();
  const read = f.ctx.knowledge.dependencies;
  f.ctx.knowledge.dependencies = async (scope, id) => {
    if (id === second.id) await f.store.mutate(f.scope, first.id, first.revision,
      { ruleVersion: TASK_RULE_VERSION, draft: { key: "notes", text: "Concurrent correction" } });
    return read(scope, id);
  };
  await assert.rejects(collectTaskLineageDependencies(f.ctx, [first.id, second.id]), (error: unknown) =>
    error instanceof TaskLineageDependencyError && error.code === "task_conflict");
});
