import { inheritPrivateTask, previewTaskInheritance, type TaskContext } from "../../../../../domains/copilot/task-service";
import { errorResponse } from "../../../../../platform/envelope";
import { privateRequest, readTaskBody, taskResponse } from "../../http";
import { taskReadGet } from "../../read-handler";

export async function inheritanceGet(taskId: string, context: () => Promise<TaskContext | null>, request?: Request): Promise<Response> {
  return taskReadGet("inheritance", context, ctx => previewTaskInheritance(ctx, taskId), request);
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
