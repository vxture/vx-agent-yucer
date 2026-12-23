import { AtlasClient } from "../../../agent/atlas/client";
import { resolveFreshAppSession, tenantIdOf } from "../../../(app)/lib/session";
import { getCatalogStore, getCopilotStore } from "../../../domains/shared/registry";
import { prepareProductDraft } from "../../../domains/catalog/product-draft-service";
import { productDraftHttp } from "./handler";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export function POST(request: Request): Promise<Response> {
  return productDraftHttp(request, { session: resolveFreshAppSession,
    prepare: async (session, input, control) => prepareProductDraft({ workspaceId: session.workspaceId, sub: session.user.sub,
      holder: session.authz, entitlement: session.entitlement, store: getCatalogStore() }, input, {
      ...control, tenantId: tenantIdOf(session), subjectToken: (await session.accessToken()) ?? undefined,
      copilotStore: getCopilotStore(), atlasClient: new AtlasClient(),
    }),
  });
}
