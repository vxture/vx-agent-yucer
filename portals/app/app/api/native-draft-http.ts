import type { AppSession } from "../(app)/lib/session";
import { errorResponse } from "../platform/envelope";
import { privateRequest, readTaskBody } from "./copilot/tasks/http";

/** Same private JSON boundary for short editable drafts. No save lives here. */
export async function nativeDraftHttp<I, O extends { ok: boolean; error?: string }>(request: Request, deps: {
  session: () => Promise<AppSession | null>;
  prepare: (session: AppSession, input: I, control: { signal: AbortSignal; deadlineAt: number }) => Promise<O>;
}, prefix: "CONTACT_DRAFT" | "LEAD_DRAFT" | "PRODUCT_DRAFT" | "OPPORTUNITY_DRAFT" | "VISIT_DRAFT" | "EXECUTION_DRAFT" | "CAMPAIGN_DRAFT" | "SEGMENT_DRAFT" | "SOLUTION_DRAFT" | "CONTRACT_DRAFT" | "PROJECT_DRAFT" | "MILESTONE_DRAFT" | "INSTALMENT_DRAFT"): Promise<Response> {
  const deadlineAt = Date.now() + 7500;
  const refuse = (status: number, suffix: string) => errorResponse(status, `${prefix}_${suffix}`, "editable draft unavailable");
  try {
    const rejected = privateRequest(request);
    if (rejected) return rejected;
    const body = await readTaskBody(request);
    if (!body.ok) return body.response;
    if (!body.value || typeof body.value !== "object" || Array.isArray(body.value)) return refuse(400, "INVALID_INPUT");
    const session = await deps.session();
    if (!session) return refuse(401, "NOT_AUTHENTICATED");
    const result = await deps.prepare(session, body.value as I, { signal: request.signal, deadlineAt });
    if (!result.ok) return refuse(result.error === "denied" ? 403 : 400, "REFUSED");
    return Response.json(result, { headers: { "Cache-Control": "private, no-store" } });
  } catch { return refuse(503, "UNAVAILABLE"); }
}
