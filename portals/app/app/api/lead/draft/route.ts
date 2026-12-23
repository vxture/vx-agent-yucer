import { AtlasClient } from "../../../agent/atlas/client";
import { resolveFreshAppSession, tenantIdOf } from "../../../(app)/lib/session";
import { prepareLeadDraft } from "../../../domains/signal/lead-draft-service";
import { getCopilotStore } from "../../../domains/shared/registry";
import { leadDraftHttp } from "./handler";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function POST(request: Request): Promise<Response> {
  return leadDraftHttp(request, {
    session: resolveFreshAppSession,
    prepare: async (session, input, control) => prepareLeadDraft({ workspaceId: session.workspaceId,
      sub: session.user.sub, holder: session.authz, entitlement: session.entitlement }, input, {
      tenantId: tenantIdOf(session), subjectToken: (await session.accessToken()) ?? undefined,
      ...control, copilotStore: getCopilotStore(), atlasClient: new AtlasClient(),
    }),
  });
}
