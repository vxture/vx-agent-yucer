import type { AppSession } from "../../../(app)/lib/session";
import type { DirectCreation } from "../../../domains/copilot/lib/direct-creation";
import { errorResponse } from "../../../platform/envelope";
import { privateRequest, readTaskBody } from "../tasks/http";

export async function directCreationHttp(request: Request, deps: {
  session: () => Promise<AppSession | null>;
  run: (session: AppSession, input: unknown) => Promise<DirectCreation>;
}): Promise<Response> {
  try {
    const rejected = privateRequest(request);
    if (rejected) return rejected;
    const parsed = await readTaskBody(request);
    if (!parsed.ok) return parsed.response;
    const session = await deps.session();
    if (!session) return errorResponse(401, "DIRECT_CREATION_NOT_AUTHENTICATED", "authentication required");
    if (request.signal.aborted) return errorResponse(408, "DIRECT_CREATION_STOPPED", "request stopped");
    const state = await deps.run(session, parsed.value);
    return Response.json({ ok: true, state }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    const code = error instanceof Error ? error.message : "creation_unavailable";
    const status = code === "creation_denied" ? 403 : code === "creation_not_found" ? 404 :
      ["creation_changed", "creation_request_changed", "creation_ambiguous_customer"].includes(code) ? 409 : code.startsWith("invalid_creation_") ? 400 : 503;
    // Only registered short business codes cross this boundary. Never expose
    // driver errors, JSON payloads, SQL, grants or raw exception messages.
    const publicCode = ["creation_denied", "creation_not_found", "creation_changed", "creation_request_changed", "creation_ambiguous_customer", "invalid_creation_input", "invalid_creation_fields", "invalid_creation_intent", "creation_result_unavailable"].includes(code) ? code : "creation_unavailable";
    return errorResponse(status, `DIRECT_${publicCode.toUpperCase()}`, "creation could not complete");
  }
}
