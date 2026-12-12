import type { TaskScope } from "./task-contract";

export type RunStatus = "running" | "stop_requested" | "succeeded" | "failed" | "interrupted";
export const RUN_PHASES = ["preflight", "turn_started", "model", "tool", "validate", "verify", "persist", "complete", "stop_requested", "stop_observed", "transport_started", "transport_finished"] as const;
export interface RunEvent {
  sequence: number;
  phase: (typeof RUN_PHASES)[number];
  at: string;
  logicalCallId?: string;
  callTaskId?: string;
  purpose?: "foreground" | "visit_advice";
  transportAttemptId?: string;
  outcome?: "succeeded" | "failed" | "aborted";
}
export type RunEventInput = Omit<RunEvent, "sequence" | "at">;
export interface UpstreamRun {
  available: boolean;
  value?: {
    transportAttemptId: string; requestId: string; taskId: string;
    state: string; sequence: number;
    events: {sequence:number;phase:string;at:string;providerAttempt?:number;modelCode?:string;providerCode?:string}[];
    remoteStopAcknowledged: "unknown";
  };
}
export interface TaskRun {
  requestId: string;
  turnId: string | null;
  status: RunStatus;
  cancelRequestId: string | null;
  createdAt: string;
  finishedAt: string | null;
  sequence: number;
  events: RunEvent[];
  upstream?: UpstreamRun;
}
export interface TaskRunStore {
  open(scope: TaskScope, taskId: string, requestId: string, questionHash: string): Promise<{ acquired: boolean; run: TaskRun }>;
  read(scope: TaskScope, taskId: string, requestId: string): Promise<TaskRun | null>;
  stop(scope: TaskScope, taskId: string, requestId: string, cancelRequestId: string): Promise<TaskRun | null>;
  event(scope: TaskScope, taskId: string, requestId: string, event: RunEventInput): Promise<void>;
  close(scope: TaskScope, taskId: string, requestId: string, status: "failed" | "interrupted" | "succeeded"): Promise<void>;
}
export class TaskStopRequested extends Error {
  constructor() { super("request_interrupted"); this.name = "TaskStopRequested"; }
}
const SHA = /^[a-f0-9]{64}$/;
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export function safeRunEvent(input: RunEventInput): RunEventInput {
  if (input.callTaskId !== undefined && !/^[a-zA-Z0-9:_-]{1,128}$/.test(input.callTaskId) || input.purpose !== undefined && !["foreground","visit_advice"].includes(input.purpose) || !RUN_PHASES.includes(input.phase) || input.logicalCallId !== undefined && !SHA.test(input.logicalCallId) ||
    input.transportAttemptId !== undefined && !UUID.test(input.transportAttemptId) ||
    input.outcome !== undefined && !["succeeded", "failed", "aborted"].includes(input.outcome)) throw Error("invalid_run_event");
  return { phase: input.phase, ...(input.logicalCallId ? { logicalCallId: input.logicalCallId } : {}), ...(input.callTaskId ? {callTaskId:input.callTaskId} : {}), ...(input.purpose ? {purpose:input.purpose} : {}),
    ...(input.transportAttemptId ? { transportAttemptId: input.transportAttemptId } : {}), ...(input.outcome ? { outcome: input.outcome } : {}) };
}
export function addRunEvent(run: TaskRun, event: RunEventInput): void {
  run.sequence++;
  run.events = [...run.events, { ...safeRunEvent(event), sequence: run.sequence, at: new Date().toISOString() }].slice(-256);
}
/** Sequential reads, no overlapping timers; a missing/unreadable control fails closed.
 * Disposal drains the last read so a late stop cannot affect a later request. */
export function watchTaskRun(store: TaskRunStore, scope: TaskScope, taskId: string, requestId: string, parent?: AbortSignal, intervalMs = 1000) {
  const controller = new AbortController();
  const signal = parent ? AbortSignal.any([parent, controller.signal]) : controller.signal;
  let timer: ReturnType<typeof setTimeout> | undefined, disposed = false;
  let pending: Promise<void> = Promise.resolve();
  const inspect = async () => {
    try {
      const run = await store.read(scope, taskId, requestId);
      if (!run) throw Error("run_control_unavailable");
      if (!controller.signal.aborted && (run.status === "stop_requested" || run.status === "interrupted")) {
        // Preserve the actual stop even if recording its observation fails.
        try { await store.event(scope, taskId, requestId, { phase: "stop_observed" }); }
        finally { controller.abort(new TaskStopRequested()); }
      }
    } catch { controller.abort(Error("run_control_unavailable")); }
  };
  const check = () => { pending = pending.then(inspect); return pending; };
  const schedule = () => { if (!disposed && !signal.aborted) { timer = setTimeout(() => { void check().finally(schedule); }, intervalMs); timer.unref?.(); } };
  schedule();
  return { signal, abort(error: Error) { controller.abort(error); }, async check() { await check(); signal.throwIfAborted(); }, async dispose() { disposed = true; clearTimeout(timer); await pending; } };
}
