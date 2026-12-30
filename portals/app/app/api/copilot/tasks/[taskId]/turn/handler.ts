import { tenantIdOf, type AppSession } from "../../../../../(app)/lib/session";
import { runPrivateTaskTurn, type TaskContext } from "../../../../../domains/copilot/task-service";
import type { TurnDeps } from "../../../../../domains/copilot/turn-service";
import { errorResponse } from "../../../../../platform/envelope";
import { privateRequest, readTaskBody, taskResponse } from "../../http";
import { requireCopilotMemberToken } from "../../../member-token";
import { directTaskTurn } from "../../direct-turn";
import type { DirectCreation } from "../../../../../domains/copilot/lib/direct-creation";

export async function taskTurnHttp(request: Request, taskId: string,
  resolve: () => Promise<{ context: TaskContext; session: AppSession } | null>,
  clients: TurnDeps,
  completed: (context: TaskContext, taskId: string, deps: TurnDeps & { tenantId: string; subjectToken?: string }) => void,
  runShort?: (session: AppSession, input: unknown, signal: AbortSignal) => Promise<DirectCreation>) {
  const rejected = privateRequest(request);
  if (rejected) return rejected;
  const parsed = await readTaskBody(request);
  if (!parsed.ok) return parsed.response;
  try {
    const access = await resolve();
    if (!access) return errorResponse(403, "COPILOT_TASK_ACCESS_DENIED", "task access refused");
    if (runShort) {
      const direct = await directTaskTurn(request, taskId, parsed.value, access, runShort);
      if (direct) return direct;
    }
    const tenantId = tenantIdOf(access.session);
    if (!tenantId) return errorResponse(400, "COPILOT_TASK_TENANT_REQUIRED", "no active tenant");
    const ticket = await requireCopilotMemberToken(access.session);
    if (ticket instanceof Response) return ticket;
    const deps = { ...clients, tenantId, subjectToken: ticket.subjectToken };
    const result = await runPrivateTaskTurn(access.context, taskId, parsed.value, { ...deps, signal: request.signal });
    // Committed completion is the boundary. A normal response close or a later
    // disconnect must not cancel independent best-effort memory extraction.
    if (result.ok && !result.value.replayed) completed(access.context, taskId, deps);
    return taskResponse(result);
  } catch { return errorResponse(503, "COPILOT_TASK_UNAVAILABLE", "task service unavailable"); }
}
