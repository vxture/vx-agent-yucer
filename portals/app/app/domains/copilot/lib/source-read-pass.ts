import type { TaskContext } from "../task-service";
import type { TaskObject, TaskSource } from "./task-contract";
import { readSourceBatches } from "./source-read-batches";

/** Share a source read only while assembling one memory provenance phase.
 * Each exact identity context owns its reads. Reused sources are freshly
 * read after assembly; no result survives this pass or supplies authority. */
export function sourceReadPass(initial: TaskContext, refuse: () => never) {
  const contexts = new WeakMap<TaskContext, TaskContext>();
  type SourceRead = { context: TaskContext; object: TaskObject; value: Promise<TaskSource | null>; shared: boolean };
  const reads: SourceRead[] = [];
  function wrap(context: TaskContext): TaskContext {
    const existing = contexts.get(context);
    if (existing) return existing;
    const sources = new Map<string, SourceRead>();
    const wrapped: TaskContext = { ...context,
      source: object => {
        const key = `${object.kind}:${object.id.toLowerCase()}`;
        const found = sources.get(key);
        if (found) { found.shared = true; return found.value; }
        const copy = { ...object };
        const value = Promise.resolve().then(() => context.source(copy)).then(row => row ? { ...row } : null);
        const read = { context, object: copy, value, shared: false };
        sources.set(key, read); reads.push(read);
        return value;
      },
      refresh: async () => { const fresh = await context.refresh(); return fresh ? wrap(fresh) : null; },
    };
    contexts.set(context, wrapped); contexts.set(wrapped, wrapped);
    return wrapped;
  }
  return { context: wrap(initial), verify: async () => {
    await readSourceBatches(reads.filter(read => read.shared), async read => {
      const expected = await read.value, current = await read.context.source(read.object);
      if (!expected || !current || expected.kind !== current.kind || expected.id !== current.id || expected.version !== current.version) refuse();
    });
  } };
}
