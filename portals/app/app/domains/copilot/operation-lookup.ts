import type { AppSession } from "../../(app)/lib/session";
import { getFieldStore, getCatalogStore, getStrategyStore, getPlanningStore, getSalesPlanStore, getDeliveryStore, getVisitStore } from "../shared/registry";
import { readBasicLookup } from "./basic-lookup-service";
import type { LookupInput } from "./lib/basic-lookup";

/** The same scoped minimal reads as the assistant's existing lookup endpoint. */
export function readOperationLookup(s: AppSession, input: LookupInput) {
  return readBasicLookup({ workspaceId: s.workspaceId, sub: s.user.sub, holder: s.authz, entitlement: s.entitlement, scope: s.scope,
    accounts: s.stores.account(), pipeline: s.stores.pipeline(), signalStore: s.stores.signal, catalogStore: getCatalogStore, strategyStore: getStrategyStore,
    planningStore: getPlanningStore, salesPlanStore: getSalesPlanStore, field: getFieldStore, deliveryStore: getDeliveryStore, visitStore: getVisitStore }, input);
}
