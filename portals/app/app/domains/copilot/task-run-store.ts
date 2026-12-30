import type { TaskScope } from "./lib/task-contract";
import { addRunEvent, TaskStopRequested, type RunEventInput, type TaskRun, type TaskRunStore } from "./lib/task-run";

/** Test/demo adapter; production uses the database sidecar shared by replicas. */
export class InMemoryTaskRunStore implements TaskRunStore {
  private readonly rows = new Map<string, { hash: string; run: TaskRun }>();
  private key(s: TaskScope, taskId: string, requestId: string) { return JSON.stringify([s.workspaceId, s.actorSub, taskId, requestId]); }
  async open(s: TaskScope, taskId: string, requestId: string, hash: string) {
    const key = this.key(s, taskId, requestId), old = this.rows.get(key);
    if (old) { if (old.hash !== hash) throw Error("request_conflict"); return { acquired: false, run: structuredClone(old.run) }; }
    const run: TaskRun = { requestId, turnId: null, status: "running", cancelRequestId: null, createdAt: new Date().toISOString(), finishedAt: null, sequence: 0, events: [] };
    addRunEvent(run, { phase: "preflight" }); this.rows.set(key, { hash, run });
    return { acquired: true, run: structuredClone(run) };
  }
  async read(s: TaskScope, taskId: string, requestId: string) { return structuredClone(this.rows.get(this.key(s, taskId, requestId))?.run ?? null); }
  async stop(s: TaskScope, taskId: string, requestId: string, cancelRequestId: string) {
    const run = this.rows.get(this.key(s, taskId, requestId))?.run;
    if (!run) return null;
    if (run.status === "running") { run.status = "stop_requested"; run.cancelRequestId = cancelRequestId; addRunEvent(run, { phase: "stop_requested" }); }
    return structuredClone(run);
  }
  async event(s: TaskScope, taskId: string, requestId: string, event: RunEventInput) {
    const run = this.rows.get(this.key(s, taskId, requestId))?.run;
    if (run && ["running", "stop_requested"].includes(run.status)) addRunEvent(run, event);
  }
  complete(s: TaskScope, taskId: string, requestId: string, status: "failed" | "interrupted" | "succeeded", defer = false) {
    const run = this.rows.get(this.key(s, taskId, requestId))?.run;
    if (run && ["running", "stop_requested"].includes(run.status)) {
      if (status === "succeeded" && run.status === "stop_requested") throw new TaskStopRequested();
      if (defer && status === "succeeded") return run.status;
      run.status = run.status === "stop_requested" ? "interrupted" : status;
      run.finishedAt = new Date().toISOString();
    }
    return run?.status;
  }
  async close(s: TaskScope, taskId: string, requestId: string, status: "failed" | "interrupted" | "succeeded") { this.complete(s, taskId, requestId, status); }
  bind(s: TaskScope, taskId: string, requestId: string, turnId: string) {
    const run = this.rows.get(this.key(s, taskId, requestId))?.run;
    if (run) { run.turnId = turnId; addRunEvent(run, { phase: "turn_started" }); }
  }
}
