import type { AppSession } from "../../../(app)/lib/session";
import type { RegistrationAssistInput, RegistrationAssistResult } from "../../../domains/account/registration-service";
import { privateRequest, readTaskBody } from "../../copilot/tasks/http";
import { errorResponse } from "../../../platform/envelope";

interface RegistrationHttpDeps {
  session: () => Promise<AppSession | null>;
  prepare: (session: AppSession, input: RegistrationAssistInput, control: { signal: AbortSignal; deadlineAt: number }) => Promise<RegistrationAssistResult>;
}

export async function customerRegistrationHttp(request: Request, deps: RegistrationHttpDeps): Promise<Response> {
  const deadlineAt = Date.now() + 9500;
  try {
    const rejected = privateRequest(request);
    if (rejected) return rejected;
    const parsed = await readTaskBody(request);
    if (!parsed.ok) return parsed.response;
    const session = await deps.session();
    if (!session) return errorResponse(401, "ACCOUNT_REGISTRATION_NOT_AUTHENTICATED", "authentication required");
    const value = parsed.value;
    if (!value || typeof value !== "object" || Array.isArray(value)) return errorResponse(400, "ACCOUNT_REGISTRATION_INVALID_INPUT", "invalid customer input");
    const result = await deps.prepare(session, value as RegistrationAssistInput, { signal: request.signal, deadlineAt });
    if (!result.ok) return errorResponse(result.error === "denied" || result.error === "not_found" ? 403 : 400,
      `ACCOUNT_REGISTRATION_${result.error.toUpperCase()}`, "customer draft refused");
    return Response.json(result, { headers: { "Cache-Control": "private, no-store" } });
  } catch { return errorResponse(503, "ACCOUNT_REGISTRATION_UNAVAILABLE", "customer draft unavailable"); }
}
