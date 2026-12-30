import type { TaskRun } from "./task-run";

const steps = {
  preflight: "preparing", turn_started: "preparing", model: "answering", tool: "reading",
  validate: "checking", verify: "checking", persist: "recording", complete: "completed",
  stop_requested: "stopping", stop_observed: "stopping",
} as const;
export type ProgressStep = (typeof steps)[keyof typeof steps];

/** Public execution facts only. IDs, transport diagnostics and model reasoning
 * remain in the original private record and never enter this projection. */
export function runProgress(run: TaskRun): { status: TaskRun["status"] | "checking"; steps: ProgressStep[] } {
  const history: ProgressStep[] = [];
  for (const event of run.events) {
    const step = steps[event.phase as keyof typeof steps];
    if (step && history.at(-1) !== step) history.push(step);
  }
  const status = run.finishedAt && run.upstream?.value?.state === "running" ? "checking" : run.status;
  return { status, steps: history.slice(-6) };
}
