import { inheritPrivateTask, previewTaskInheritance, type TaskContext } from "../../../../../domains/copilot/task-service";
import { errorResponse } from "../../../../../platform/envelope";
import { privateRequest, readTaskBody, taskResponse } from "../../http";

export async function inheritanceGet(taskId: string, context: () => Promise<TaskContext | null>): Promise<Response> {
  try {
    const ctx = await context();
    if (!ctx) return errorResponse(403, "COPILOT_TASK_ACCESS_DENIED", "task access refused");
    return taskResponse(await previewTaskInheritance(ctx, taskId));
  } catch { return errorResponse(503, "COPILOT_TASK_UNAVAILABLE", "task service unavailable"); }
}
export async function inheritancePost(request: Request, taskId: string, context: () => Promise<TaskContext | null>): Promise<Response> {
  const denied = privateRequest(request);
  if (denied) return denied;
  const parsed = await readTaskBody(request);
  if (!parsed.ok) return parsed.response;
  try {
    const ctx = await context();
    if (!ctx) return errorResponse(403, "COPILOT_TASK_ACCESS_DENIED", "task access refused");
    return taskResponse(await inheritPrivateTask(ctx, taskId, parsed.value));
  } catch { return errorResponse(503, "COPILOT_TASK_UNAVAILABLE", "task service unavailable"); }
}
