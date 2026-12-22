import { AtlasClient } from "../../../agent/atlas/client";
import { RunosClient } from "../../../agent/runos/client";
import { resolveFreshAppSession, tenantIdOf } from "../../../(app)/lib/session";
import { resolveLocale } from "../../../(app)/lib/i18n/locale";
import { prepareCustomerDraft } from "../../../domains/account/customer-draft-service";
import type { RegistrationAssistInput } from "../../../domains/account/registration-service";
import { getCopilotStore } from "../../../domains/shared/registry";
import { privateRequest, readTaskBody } from "../../copilot/tasks/http";
import { errorResponse } from "../../../platform/envelope";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Fetch-based enrichment must not occupy the Server Action queue needed by
 * the person's independent create/save action. It can be cancelled at any time. */
export async function POST(request: Request): Promise<Response> {
  try { return await registrationResponse(request, Date.now() + 9500); }
  catch { return errorResponse(503, "ACCOUNT_REGISTRATION_UNAVAILABLE", "customer draft unavailable"); }
}

async function registrationResponse(request: Request, deadlineAt: number): Promise<Response> {
  const rejected = privateRequest(request);
  if (rejected) return rejected;
  const parsed = await readTaskBody(request);
  if (!parsed.ok) return parsed.response;
  const session = await resolveFreshAppSession();
  if (!session) return errorResponse(401, "ACCOUNT_REGISTRATION_NOT_AUTHENTICATED", "authentication required");
  const value = parsed.value;
  if (!value || typeof value !== "object" || Array.isArray(value)) return errorResponse(400, "ACCOUNT_REGISTRATION_INVALID_INPUT", "invalid customer input");
  const result = await prepareCustomerDraft({ workspaceId: session.workspaceId, sub: session.user.sub,
    holder: session.authz, entitlement: session.entitlement, store: session.stores.account() }, value as RegistrationAssistInput, {
    tenantId: tenantIdOf(session), subjectToken: (await session.accessToken()) ?? undefined, locale: await resolveLocale(),
    signal: request.signal, deadlineAt, copilotStore: getCopilotStore(), atlasClient: new AtlasClient(), runosClient: new RunosClient(),
  });
  if (!result.ok) return errorResponse(result.error === "denied" || result.error === "not_found" ? 403 : 400,
    `ACCOUNT_REGISTRATION_${result.error.toUpperCase()}`, "customer draft refused");
  return Response.json(result, { headers: { "Cache-Control": "private, no-store" } });
}
