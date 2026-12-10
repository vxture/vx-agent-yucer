import { AsyncLocalStorage } from "node:async_hooks";
import { VERIFICATION_PHASES, MAX_VERIFICATION_VALUE, type VerificationPhase, type TaskVerificationObservation, type MemoryOriginNumbers } from "./task-verification-contract";

interface Numbers { count: number; sumMs: number; maxMs: number }
const bounded = (value: number) => Number.isFinite(value) ? Math.min(MAX_VERIFICATION_VALUE, Math.max(0, Math.round(value))) : 0;
const storage = new AsyncLocalStorage<(value: Omit<MemoryOriginNumbers, "passes">) => void>();

/** Numeric observation only. IDs and private data never enter this interface. */
export function recordMemoryOriginChecks(value: Omit<MemoryOriginNumbers, "passes">) {
  try { storage.getStore()?.(value); } catch { /* Observation cannot change authorization or the original error. */ }
}
export function taskVerificationObservation(clock: () => number = () => performance.now()) {
  const now = () => { try { const n = clock(); return Number.isFinite(n) ? n : 0; } catch { return 0; } };
  const started = now(), phases = new Map<VerificationPhase, Numbers>();
  const memoryOrigins: MemoryOriginNumbers = { passes: 0, occurrences: 0, unique: 0, shared: 0, finalChecks: 0 };
  const record = (value: Omit<MemoryOriginNumbers, "passes">) => {
    memoryOrigins.passes = bounded(memoryOrigins.passes + 1);
    for (const key of ["occurrences", "unique", "shared", "finalChecks"] as const) memoryOrigins[key] = bounded(memoryOrigins[key] + bounded(value[key]));
  };
  async function measure<T>(phase: VerificationPhase, work: () => Promise<T>): Promise<T> {
    const begin = now();
    try { return await work(); }
    finally {
      try {
        const elapsed = bounded(now() - begin), row = phases.get(phase) ?? { count: 0, sumMs: 0, maxMs: 0 };
        phases.set(phase, { count: bounded(row.count + 1), sumMs: bounded(row.sumMs + elapsed), maxMs: Math.max(row.maxMs, elapsed) });
      } catch { /* Preserve the measured operation. */ }
    }
  }
  function snapshot(): TaskVerificationObservation {
    return { version: "task-verification/1", inclusive: true, wallMs: bounded(now() - started),
      phases: VERIFICATION_PHASES.flatMap(phase => { const row = phases.get(phase); return row ? [{ phase, ...row }] : []; }), memoryOrigins: { ...memoryOrigins } };
  }
  return { measure, snapshot, run: <T>(work: () => Promise<T>) => storage.run(record, work) };
}
