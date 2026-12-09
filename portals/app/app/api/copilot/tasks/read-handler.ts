import { listPrivateTasks, readPrivateTask, type TaskContext } from "../../../domains/copilot/task-service";
import type { RuleResult } from "../../../domains/shared/result";
import { errorResponse } from "../../../platform/envelope";
import { taskResponse } from "./http";
import { readDiagnosticsRequested, taskReadObservation, type TaskReadObserverOptions, type TaskReadOperation, type TaskReadOutcome } from "./read-observability";

export function taskDetailGet(request: Request, params: Promise<{ taskId: string }>, resolve: () => Promise<TaskContext | null>, options?: TaskReadObserverOptions) {
  return taskReadGet("detail", resolve, async context => readPrivateTask(context, (await params).taskId), request, options);
}
export function taskListGet(request: Request, resolve: () => Promise<TaskContext | null>, options?: TaskReadObserverOptions) {
  return taskReadGet("list", resolve, listPrivateTasks, request, options);
}

/** The original GET gates and responses, with request-local numeric observation. */
export async function taskReadGet<T>(
  operation: TaskReadOperation,
  resolve: () => Promise<TaskContext | null>,
  read: (context: TaskContext) => Promise<RuleResult<T>>,
  request?: Request,
  options?: TaskReadObserverOptions,
): Promise<Response> {
  const observation = taskReadObservation(operation, options), diagnostics = readDiagnosticsRequested(request);
  let response: Response, outcome: TaskReadOutcome;
  try {
    const context = await observation.measure("context", resolve);
    if (!context) {
      response = errorResponse(403, "COPILOT_TASK_ACCESS_DENIED", "task access refused");
      outcome = "denied";
    } else {
      const result = await read(observation.context(context));
      response = taskResponse(result);
      if (result.ok) outcome = "success";
      else if (response.status === 403) outcome = "denied";
      else if (response.status >= 500) outcome = "unavailable";
      else outcome = "refused";
    }
  } catch (error) {
    observation.failed(error);
    response = errorResponse(503, "COPILOT_TASK_UNAVAILABLE", "task service unavailable");
    outcome = "unavailable";
  }
  return observation.finish(response, outcome, diagnostics);
}
