export const VERIFICATION_PHASES = ["pre_begin", "knowledge_recall", "memory_recall", "continuation", "before_model", "model_tools", "tool_before", "tool_after", "tool_work", "final_check"] as const;
export type VerificationPhase = (typeof VERIFICATION_PHASES)[number];
interface Numbers { count: number; sumMs: number; maxMs: number }
export interface MemoryOriginNumbers { passes: number; occurrences: number; unique: number; shared: number; finalChecks: number }
export interface TaskVerificationObservation {
  version: "task-verification/1";
  inclusive: true;
  wallMs: number;
  phases: Array<{ phase: VerificationPhase } & Numbers>;
  memoryOrigins: MemoryOriginNumbers;
}
export const MAX_VERIFICATION_VALUE = 1000000;

export function validTaskVerification(value: unknown): value is TaskVerificationObservation {
  if (!value || typeof value !== "object") return false;
  const v = value as TaskVerificationObservation, numeric = (n: unknown) => Number.isSafeInteger(n) && (n as number) >= 0 && (n as number) <= MAX_VERIFICATION_VALUE;
  return Object.keys(v).length === 5 && v.version === "task-verification/1" && v.inclusive === true && numeric(v.wallMs) &&
    Array.isArray(v.phases) && v.phases.length <= VERIFICATION_PHASES.length && new Set(v.phases.map(row => row?.phase)).size === v.phases.length &&
    v.phases.every(row => row && Object.keys(row).length === 4 && VERIFICATION_PHASES.includes(row.phase) && numeric(row.count) && numeric(row.sumMs) && numeric(row.maxMs)) &&
    !!v.memoryOrigins && Object.keys(v.memoryOrigins).length === 5 && ["passes", "occurrences", "unique", "shared", "finalChecks"].every(key => numeric(v.memoryOrigins[key as keyof MemoryOriginNumbers]));
}
