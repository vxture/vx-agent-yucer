import { AtlasClient } from "../../../agent/atlas/client";
import { resolveFreshAppSession, tenantIdOf } from "../../../(app)/lib/session";
import { getCopilotStore } from "../../../domains/shared/registry";
import { prepareContractCreationDraft } from "../../../domains/delivery/contract-creation-service";
import { contractDraftHttp } from "./handler";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export function POST(request: Request) { return contractDraftHttp(request, { session: resolveFreshAppSession, prepare: async (s, input, control) => prepareContractCreationDraft({ workspaceId: s.workspaceId, sub: s.user.sub, holder: s.authz, entitlement: s.entitlement }, input, { ...control, tenantId: tenantIdOf(s), subjectToken: (await s.accessToken()) ?? undefined, copilotStore: getCopilotStore(), atlasClient: new AtlasClient() }) }); }
