import { AtlasClient } from "../../../agent/atlas/client";
import { resolveFreshAppSession, tenantIdOf } from "../../../(app)/lib/session";
import { prepareContactDraft } from "../../../domains/account/contact-draft-service";
import { getCopilotStore } from "../../../domains/shared/registry";
import { contactDraftHttp } from "./handler";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function POST(request: Request): Promise<Response> {
  return contactDraftHttp(request, {
    session: resolveFreshAppSession,
    prepare: async (session, input, control) => prepareContactDraft({ workspaceId: session.workspaceId,
      sub: session.user.sub, holder: session.authz, entitlement: session.entitlement }, input, {
      tenantId: tenantIdOf(session), subjectToken: (await session.accessToken()) ?? undefined,
      ...control, copilotStore: getCopilotStore(), atlasClient: new AtlasClient(),
    }),
  });
}
