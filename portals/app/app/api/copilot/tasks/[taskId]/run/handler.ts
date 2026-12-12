import { readPrivateTaskRun, stopPrivateTaskRun } from "../../../../../domains/copilot/task-service";
import { privateRequest, readTaskBody, taskResponse } from "../../http";
import { errorResponse } from "../../../../../platform/envelope";
import type { AppSession } from "../../../../../(app)/lib/session";
import type { TaskContext } from "../../../../../domains/copilot/task-service";
import type { RunEvent, UpstreamRun } from "../../../../../domains/copilot/lib/task-run";
type Access = {context:TaskContext;session:AppSession};
type Resolve = () => Promise<Access | null>;
type Observe = (access:Access,taskId:string,attempt:RunEvent) => Promise<UpstreamRun | Response>;
export async function readTaskRunHttp(request: Request, taskId:string, resolve:Resolve, observe:Observe): Promise<Response> {
  try {
    const access = await resolve();
    if (!access) return errorResponse(403, "COPILOT_TASK_ACCESS_DENIED", "task access refused");
    const requestId = new URL(request.url).searchParams.get("requestId") ?? "";
    const result = await readPrivateTaskRun(access.context, taskId, requestId);
    if (!result.ok) return taskResponse(result);
    const attempt = result.value.events.findLast(event => event.phase === "transport_started");
    let upstream: UpstreamRun = { available: false };
    if (attempt?.logicalCallId && attempt.transportAttemptId) {
      const value = await observe(access,taskId,attempt);
      if (value instanceof Response) return value;
      upstream = value;
    }
    return taskResponse({ ok:true, value:{ ...result.value, upstream } });
  } catch { return errorResponse(503, "COPILOT_TASK_UNAVAILABLE", "task service unavailable"); }
}
export async function stopTaskRunHttp(request: Request, taskId:string, resolve:Resolve): Promise<Response> {
  const rejected = privateRequest(request); if (rejected) return rejected;
  const body = await readTaskBody(request); if (!body.ok) return body.response;
  try {
    const access = await resolve();
    if (!access) return errorResponse(403, "COPILOT_TASK_ACCESS_DENIED", "task access refused");
    return taskResponse(await stopPrivateTaskRun(access.context, taskId, body.value));
  } catch { return errorResponse(503, "COPILOT_TASK_UNAVAILABLE", "task service unavailable"); }
}
