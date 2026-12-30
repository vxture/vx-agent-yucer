import { can } from "../../../authz/decide";
import type { AppSession } from "../../../(app)/lib/session";
import type { TaskContext } from "../../../domains/copilot/task-service";
import type { DirectCreation } from "../../../domains/copilot/lib/direct-creation";
import { directStartRequest } from "../../../domains/copilot/lib/direct-request";
import { isTaskFocus, isTaskPageContext } from "../../../domains/copilot/lib/page-context";
import { TASK_RULE_VERSION, UUID, type TaskObject } from "../../../domains/copilot/lib/task-contract";
import { errorResponse } from "../../../platform/envelope";

type Run = (session: AppSession, input: unknown, signal: AbortSignal) => Promise<DirectCreation>;

function validDirectTurn(v: Record<string, unknown>, taskId: string, requestId: string) {
  return !Object.keys(v).some(key => !["requestId", "question", "revision", "pageContext", "focus"].includes(key)) && UUID.test(taskId) && UUID.test(requestId) && Number.isSafeInteger(v.revision) &&
    (v.pageContext === undefined || isTaskPageContext(v.pageContext)) && (v.focus === undefined || isTaskFocus(v.focus));
}
function directTurnPage(v: Record<string, unknown>): TaskObject | undefined {
  const focus = isTaskFocus(v.focus) ? v.focus : undefined;
  if (focus?.mode === "none") return undefined;
  if (focus?.mode === "manual") return focus.object;
  if (isTaskPageContext(v.pageContext)) return v.pageContext.object ?? undefined;
  return undefined;
}

/** Explicit supported human instructions use the same short service even if a
 * caller enters through a general task turn. Model text never selects a write. */
export async function directTaskTurn(request: Request, taskId: string, input: unknown,
  access: { context: TaskContext; session: AppSession }, run: Run): Promise<Response | null> {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const v = input as Record<string, unknown>;
  if (typeof v.question !== "string" || typeof v.requestId !== "string") return null;
  const start = directStartRequest(v.question.trim(), v.requestId);
  if (!start) return null;
  if (!validDirectTurn(v, taskId, v.requestId)) return errorResponse(400, "COPILOT_TASK_INVALID_REQUEST", "invalid request");
  const { context: ctx } = access;
  if (ctx.workspaceId !== ctx.entitlement.workspace_id || !can(ctx.holder, ctx.entitlement, "copilot.ask", "data").allowed) return errorResponse(403, "COPILOT_TASK_ACCESS_DENIED", "access refused");
  const scope = { workspaceId: ctx.workspaceId, actorSub: ctx.sub }, task = await ctx.store.record(scope, taskId);
  if (!task) return errorResponse(404, "COPILOT_TASK_NOT_FOUND", "task unavailable");
  // A started legacy/model request keeps its own recovery path.
  if (await ctx.store.runs.read(scope, taskId, v.requestId)) return null;
  if (task.status !== "active" || task.revision !== v.revision || task.ruleVersion !== TASK_RULE_VERSION) return errorResponse(409, "COPILOT_TASK_CONFLICT", "task changed");
  const value = directStartRequest(v.question.trim(), v.requestId, directTurnPage(v));
  request.signal.throwIfAborted();
  const state = await run(access.session, value, request.signal);
  return Response.json({ short: state, requestId: v.requestId }, { headers: { "Cache-Control": "private, no-store" } });
}
