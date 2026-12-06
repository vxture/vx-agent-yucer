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
  const load = f.store.load.bind(f.store);
  f.store.load = async (scope, id, content) => { assert.equal(content, undefined, "only metadata may be read"); return load(scope, id, content); };
  assert.deepEqual(await collectTaskLineageDependencies(f.ctx, grandchild.id), { parents: [memory], knowledgeSources: [knowledge] });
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
