import { AtlasClient } from "../../../agent/atlas/client";
import { resolveFreshAppSession, tenantIdOf } from "../../../(app)/lib/session";
import { getCopilotStore } from "../../../domains/shared/registry";
import { prepareVisitDraft } from "../../../domains/account/visit-draft-service";
import { visitDraftHttp } from "./handler";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export function POST(request: Request) {
  return visitDraftHttp(request, { session: resolveFreshAppSession,
    prepare: async (session, input, control) => prepareVisitDraft({ workspaceId: session.workspaceId, sub: session.user.sub, holder: session.authz, entitlement: session.entitlement }, input, {
      ...control, tenantId: tenantIdOf(session), subjectToken: (await session.accessToken()) ?? undefined, copilotStore: getCopilotStore(), atlasClient: new AtlasClient(),
    }),
  });
}
