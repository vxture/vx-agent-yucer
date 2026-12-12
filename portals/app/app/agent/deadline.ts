/** Local execution controls. Never serialize these into a platform request. */
export interface ExecutionControl {
  deadlineAt?: number;
  signal?: AbortSignal;
  /** Local shared control fence, awaited immediately before dispatch; never serialized. */
  beforeDispatch?: () => Promise<void>;
}

export class ExecutionDeadlineError extends Error {
  constructor() { super("task_budget_exhausted"); this.name = "ExecutionDeadlineError"; }
}

export function checkExecution(control: ExecutionControl): void {
  control.signal?.throwIfAborted();
  if (control.deadlineAt !== undefined && Date.now() >= control.deadlineAt) throw new ExecutionDeadlineError();
}

/** Abort the actual transport, including token exchange and body consumption.
 * Owners dispose the timer/listener only after their operation has ended. */
export function executionScope(control: ExecutionControl) {
  const controller = new AbortController();
  const abort = () => controller.abort(control.signal?.reason);
  let timer: ReturnType<typeof setTimeout> | undefined;
  if (control.signal?.aborted) abort();
  else control.signal?.addEventListener("abort", abort, { once: true });
  if (control.deadlineAt !== undefined && !controller.signal.aborted) {
    const remaining = control.deadlineAt - Date.now();
    if (remaining <= 0) controller.abort(new ExecutionDeadlineError());
    else timer = setTimeout(() => controller.abort(new ExecutionDeadlineError()), remaining);
  }
  return {
    controller,
    signal: controller.signal,
    dispose() { clearTimeout(timer); control.signal?.removeEventListener("abort", abort); },
  };
}

/** Retry waits release their timer promptly when the task ends. */
export function executionSleep(ms: number, signal?: AbortSignal): Promise<void> {
  signal?.throwIfAborted();
  return new Promise((resolve, reject) => {
    const abort = () => { clearTimeout(timer); signal?.removeEventListener("abort", abort); reject(signal?.reason); };
    const timer = setTimeout(() => { signal?.removeEventListener("abort", abort); resolve(); }, ms);
    signal?.addEventListener("abort", abort, { once: true });
  });
}
