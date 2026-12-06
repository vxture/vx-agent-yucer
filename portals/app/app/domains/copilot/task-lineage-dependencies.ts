import { readTaskInheritance, TASK_INHERITANCE_KEY } from "./lib/task-inheritance";
import { TASK_RULE_VERSION, type TaskScope } from "./lib/task-contract";
import { readTaskContinuationLocator } from "./task-continuity";
import type { TaskStore } from "./task-store";
import type { MemoryDependency } from "./memory-store";

export class TaskLineageDependencyError extends Error {
  constructor(readonly code: string) { super(code); this.name = "TaskLineageDependencyError"; }
}
interface DependencyReader { dependencies(scope: TaskScope, taskId: string): Promise<MemoryDependency[]> }
interface LineageContext {
  workspaceId: string;
  sub: string;
  store: TaskStore;
  memory?: DependencyReader;
  knowledge?: DependencyReader;
}

/** Call only after the task's server provenance gate succeeds. This collects
 * immutable dependency identities, not permission or historical text. Receipt
 * continuations intentionally do not revalidate obsolete business versions. */
export async function collectTaskLineageDependencies(ctx: LineageContext, taskId: string): Promise<{
  parents: MemoryDependency[];
  knowledgeSources: MemoryDependency[];
}> {
  const scope = { workspaceId: ctx.workspaceId, actorSub: ctx.sub };
  const memories = new Map<string, number>(), knowledge = new Map<string, number>();
  const visited = new Set<string>();
  function merge(target: Map<string, number>, items: MemoryDependency[], code: string) {
    for (const item of items) {
      if (!Number.isSafeInteger(item.revision) || item.revision <= 0 ||
          target.has(item.id) && target.get(item.id) !== item.revision) throw new TaskLineageDependencyError(code);
      target.set(item.id, item.revision);
    }
  }
  async function visit(id: string, ancestry: Set<string>): Promise<void> {
    if (ancestry.has(id) || ancestry.size >= 8) throw new TaskLineageDependencyError("invalid_task_inheritance");
    if (visited.has(id)) return;
    const bundle = await ctx.store.load(scope, id);
    if (!bundle || bundle.task.workspaceId !== ctx.workspaceId || bundle.task.actorSub !== ctx.sub) throw new TaskLineageDependencyError("inheritance_unavailable");
    if (bundle.task.ruleVersion !== TASK_RULE_VERSION) throw new TaskLineageDependencyError("rule_changed");
    merge(memories, ctx.memory ? await ctx.memory.dependencies(scope, id) : [], "memory_source_changed");
    merge(knowledge, ctx.knowledge ? await ctx.knowledge.dependencies(scope, id) : [], "knowledge_source_changed");
    const drafts = await ctx.store.systemDrafts(scope, id), next = new Set(ancestry).add(id);
    const marker = drafts.find(draft => draft.key === TASK_INHERITANCE_KEY);
    if (marker) {
      const manifest = marker.contractVersion === "private-notes/1" ? readTaskInheritance(marker.text) : null;
      if (!manifest) throw new TaskLineageDependencyError("invalid_task_inheritance");
      if (manifest.mode === "selected") await visit(manifest.parentTaskId, next);
    }
    const continuation = readTaskContinuationLocator({ ...bundle, drafts });
    if (continuation) await visit(continuation.sourceTaskId, next);
    const live = await ctx.store.load(scope, id);
    if (!live || live.task.revision !== bundle.task.revision) throw new TaskLineageDependencyError("task_conflict");
    visited.add(id);
  }
  await visit(taskId, new Set());
  const entries = (items: Map<string, number>) => [...items].sort(([a], [b]) => a.localeCompare(b, "en")).map(([id, revision]) => ({ id, revision }));
  return { parents: entries(memories), knowledgeSources: entries(knowledge) };
}
