import type { AppSession } from "../../../(app)/lib/session";
import type { ContactAssistInput, ContactAssistResult } from "../../../domains/account/lib/contact-draft";
import { privateRequest, readTaskBody } from "../../copilot/tasks/http";
import { errorResponse } from "../../../platform/envelope";

interface Deps {
  session: () => Promise<AppSession | null>;
  prepare: (session: AppSession, input: ContactAssistInput, control: { signal: AbortSignal; deadlineAt: number }) => Promise<ContactAssistResult>;
}
export async function contactDraftHttp(request: Request, deps: Deps): Promise<Response> {
  const deadlineAt = Date.now() + 7500;
  try {
    const rejected = privateRequest(request);
    if (rejected) return rejected;
    const parsed = await readTaskBody(request);
    if (!parsed.ok) return parsed.response;
    const input = parsed.value;
    if (!input || typeof input !== "object" || Array.isArray(input)) return errorResponse(400, "CONTACT_DRAFT_INVALID_INPUT", "invalid contact input");
    const session = await deps.session();
    if (!session) return errorResponse(401, "CONTACT_DRAFT_NOT_AUTHENTICATED", "authentication required");
    const result = await deps.prepare(session, input as ContactAssistInput, { signal: request.signal, deadlineAt });
    if (!result.ok) return errorResponse(result.error === "denied" ? 403 : 400, "CONTACT_DRAFT_REFUSED", "contact draft refused");
    return Response.json(result, { headers: { "Cache-Control": "private, no-store" } });
  } catch { return errorResponse(503, "CONTACT_DRAFT_UNAVAILABLE", "contact draft unavailable"); }
}
