import type { MemoryDependency, MemoryStore, PrivateMemory } from "../memory-store";
import type { TaskScope } from "./task-contract";
import type { MemoryReadScope } from "./memory-read-scope";

/** Private to one verification boundary. Shared ancestors are metadata nodes,
 * not cached permission decisions. The caller must freshly verify every node
 * and its provenance again before delivering anything. */
export async function readMemoryDependencyGraph(
  memory: MemoryStore | undefined, scope: TaskScope, dependencies: readonly MemoryDependency[],
  reads: MemoryReadScope, refuse: () => never,
): Promise<PrivateMemory[]> {
  const expected = new Map<string, number>(), nodes = new Map<string, PrivateMemory>();
  const add = (items: readonly MemoryDependency[]) => {
    for (const item of items) {
      if (!Number.isSafeInteger(item.revision) || item.revision <= 0 ||
          expected.has(item.id) && expected.get(item.id) !== item.revision) refuse();
      expected.set(item.id, item.revision);
    }
  };
  add(dependencies);
  // Breadth-first loading bounds IO to four reads. No recursive branch waits
  // for another branch or retains a permission result from a previous call.
  for (let depth = 0; nodes.size < expected.size; depth++) {
    if (!memory || depth >= 32) refuse();
    const pending = [...expected].filter(([id]) => !nodes.has(id));
    await reads.roots(pending, async ([id, revision]) => {
      reads.enterFrame();
      try {
        const row = await memory.get(scope, id);
        if (!memoryRevisionMatches(scope, row, { id, revision })) refuse();
        nodes.set(id, row);
        add(row.parents);
      } finally { reads.leaveFrame(); }
    });
  }
  checkAncestry(nodes, refuse);
  return [...nodes.values()];
}

export function memoryRevisionMatches(scope: TaskScope, row: PrivateMemory | null, expected: MemoryDependency): row is PrivateMemory {
  return !!row && row.id === expected.id && row.revision === expected.revision && row.state === "active" &&
    row.workspaceId === scope.workspaceId && row.actorSub === scope.actorSub;
}

function checkAncestry(nodes: Map<string, PrivateMemory>, refuse: () => never) {
  const heights = new Map<string, number>();
  function height(id: string, path: Set<string>): number {
    if (path.has(id) || path.size >= 32) refuse();
    let result = heights.get(id);
    if (result === undefined) {
      const row = nodes.get(id);
      if (!row) refuse();
      const next = new Set(path).add(id);
      result = 1;
      for (const parent of row.parents) result = Math.max(result, 1 + height(parent.id, next));
      heights.set(id, result);
    }
    if (path.size + result > 32) refuse();
    return result;
  }
  for (const id of nodes.keys()) height(id, new Set());
}
