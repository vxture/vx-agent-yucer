import type { AppSession } from "../../../(app)/lib/session";
import type { LeadDraftInput, LeadDraftResult } from "../../../domains/signal/lib/lead-draft";
import { privateRequest, readTaskBody } from "../../copilot/tasks/http";
import { errorResponse } from "../../../platform/envelope";

interface Deps {
  session: () => Promise<AppSession | null>;
  prepare: (session: AppSession, input: LeadDraftInput, control: { signal: AbortSignal; deadlineAt: number }) => Promise<LeadDraftResult>;
}
export async function leadDraftHttp(request: Request, deps: Deps): Promise<Response> {
  const deadlineAt = Date.now() + 7500;
  try {
    const rejected = privateRequest(request);
    if (rejected) return rejected;
    const parsed = await readTaskBody(request);
    if (!parsed.ok) return parsed.response;
    const input = parsed.value;
    if (!input || typeof input !== "object" || Array.isArray(input)) return errorResponse(400, "LEAD_DRAFT_INVALID_INPUT", "invalid lead input");
    const session = await deps.session();
    if (!session) return errorResponse(401, "LEAD_DRAFT_NOT_AUTHENTICATED", "authentication required");
    const result = await deps.prepare(session, input as LeadDraftInput, { signal: request.signal, deadlineAt });
    if (!result.ok) return errorResponse(result.error === "denied" ? 403 : 400, "LEAD_DRAFT_REFUSED", "lead draft refused");
    return Response.json(result, { headers: { "Cache-Control": "private, no-store" } });
  } catch { return errorResponse(503, "LEAD_DRAFT_UNAVAILABLE", "lead draft unavailable"); }
}
