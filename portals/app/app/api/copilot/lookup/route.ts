import { resolveFreshAppSession } from "../../../(app)/lib/session";
import { readBasicLookup } from "../../../domains/copilot/basic-lookup-service";
import { basicLookupHttp } from "./handler";
import { getFieldStore, getCatalogStore, getStrategyStore } from "../../../domains/shared/registry";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const POST = (request: Request) => basicLookupHttp(request, { session: resolveFreshAppSession,
  read: (s, input) => readBasicLookup({ workspaceId: s.workspaceId, sub: s.user.sub, holder: s.authz, entitlement: s.entitlement,
    accounts: s.stores.account(), pipeline: s.stores.pipeline(), signalStore: s.stores.signal, catalogStore: getCatalogStore, strategyStore: getStrategyStore, field: getFieldStore }, input) });
