import { tenantIdOf } from "../../../(app)/lib/session";
import { RunosClient } from "../../../agent/runos/client";
import { errorResponse } from "../../../platform/envelope";
import { requireCopilotMemberToken } from "../member-token";
import { taskRequestContext } from "../tasks/context";

export async function skillsHttp(request: Request, resolve = taskRequestContext, client: Pick<RunosClient, "discoverPage"> = new RunosClient()) {
  try {
    const access = await resolve();
    if (!access) return errorResponse(403, "COPILOT_TASK_ACCESS_DENIED", "access refused");
    const tenantId = tenantIdOf(access.session);
    if (!tenantId) throw Error();
    const ticket = await requireCopilotMemberToken(access.session);
    if (ticket instanceof Response) return ticket;
    const params = new URL(request.url).searchParams, query = params.get("q")?.slice(0, 200) || "*",
      cursor = query === "*" ? params.get("cursor")?.slice(0, 2000) : undefined;
    const result = await client.discoverPage({ query, limit: 50, filter: { primitive_type: "skill" }, ...(cursor ? { cursor } : {}) },
      { workspaceId: access.session.workspaceId, tenantId, subjectToken: ticket.subjectToken, taskId: "skill-catalog" });
    const live = await resolve();
    if (!live || live.session.workspaceId !== access.session.workspaceId || live.session.user.sub !== access.session.user.sub) throw Error();
    return Response.json(result, { headers: { "Cache-Control": "private, no-store" } });
  } catch { return errorResponse(503, "COPILOT_SKILLS_UNAVAILABLE", "skill catalog unavailable"); }
}
