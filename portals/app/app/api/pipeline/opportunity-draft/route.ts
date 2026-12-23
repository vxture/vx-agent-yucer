import { AtlasClient } from "../../../agent/atlas/client";
import { resolveFreshAppSession, tenantIdOf } from "../../../(app)/lib/session";
import { getCopilotStore } from "../../../domains/shared/registry";
import { prepareOpportunityDraft } from "../../../domains/pipeline/opportunity-draft-service";
import { opportunityDraftHttp } from "./handler";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export function POST(request: Request): Promise<Response> {
  return opportunityDraftHttp(request, { session: resolveFreshAppSession,
    prepare: async (session, input, control) => prepareOpportunityDraft({ workspaceId: session.workspaceId, sub: session.user.sub,
      holder: session.authz, entitlement: session.entitlement }, input, { ...control,
      tenantId: tenantIdOf(session), subjectToken: (await session.accessToken()) ?? undefined,
      copilotStore: getCopilotStore(), atlasClient: new AtlasClient(),
    }),
  });
}
