import { AtlasClient } from "../../../agent/atlas/client";
import { RunosClient } from "../../../agent/runos/client";
import { resolveFreshAppSession, tenantIdOf } from "../../../(app)/lib/session";
import { resolveLocale } from "../../../(app)/lib/i18n/locale";
import { prepareCustomerDraft } from "../../../domains/account/customer-draft-service";
import { getCopilotStore } from "../../../domains/shared/registry";
import { customerRegistrationHttp } from "./handler";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Fetch-based enrichment must not occupy the Server Action queue needed by
 * the person's independent create/save action. It can be cancelled at any time. */
export async function POST(request: Request): Promise<Response> {
  return customerRegistrationHttp(request, {
    session: resolveFreshAppSession,
    prepare: async (session, input, control) => prepareCustomerDraft({
      workspaceId: session.workspaceId, sub: session.user.sub,
      holder: session.authz, entitlement: session.entitlement, store: session.stores.account(),
    }, input, {
      tenantId: tenantIdOf(session), subjectToken: (await session.accessToken()) ?? undefined, locale: await resolveLocale(),
      ...control, copilotStore: getCopilotStore(), atlasClient: new AtlasClient(), runosClient: new RunosClient(),
    }),
  });
}
