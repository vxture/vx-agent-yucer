import {
  createPrivateTask,
} from "../../../domains/copilot/task-service";
import { errorResponse } from "../../../platform/envelope";
import { taskRequestContext } from "./context";
import { privateRequest, readTaskBody, taskResponse } from "./http";
import { taskListGet } from "./read-handler";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function GET(request: Request): Promise<Response> {
  return taskListGet(request, async () => (await taskRequestContext())?.context ?? null);
}
export async function POST(request: Request): Promise<Response> {
  const rejected = privateRequest(request);
  if (rejected) return rejected;
  const parsed = await readTaskBody(request);
  if (!parsed.ok) return parsed.response;
  const body = parsed.value;
  try {
    const access = await taskRequestContext();
    if (!access)
      return errorResponse(
        403,
        "COPILOT_TASK_ACCESS_DENIED",
        "task access refused",
      );
    return taskResponse(await createPrivateTask(access.context, body));
  } catch {
    return errorResponse(
      503,
      "COPILOT_TASK_UNAVAILABLE",
      "task service unavailable",
    );
  }
}
