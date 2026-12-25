import { AtlasClient } from "../../../agent/atlas/client";
import { resolveFreshAppSession, tenantIdOf } from "../../../(app)/lib/session";
import { getCopilotStore } from "../../../domains/shared/registry";
import { prepareInstalmentCreationDraft } from "../../../domains/delivery/instalment-creation-service";
import { instalmentDraftHttp } from "./handler";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export function POST(request: Request) { return instalmentDraftHttp(request, { session: resolveFreshAppSession, prepare: async (s, input, control) => prepareInstalmentCreationDraft({ workspaceId: s.workspaceId, sub: s.user.sub, holder: s.authz, entitlement: s.entitlement }, input, { ...control, tenantId: tenantIdOf(s), subjectToken: (await s.accessToken()) ?? undefined, copilotStore: getCopilotStore(), atlasClient: new AtlasClient() }) }); }
