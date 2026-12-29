import type { AppSession } from "../../(app)/lib/session";
import type { PlanRecord } from "../strategy/store";
import { strategyDiagnosticSnapshots } from "../strategy/service";
import { getStrategyStore, getCatalogStore } from "../shared/registry";
import { listProducts, listSolutionBasics, readProductLookupVocabulary } from "../catalog/service";
import type { CreationResult } from "./lib/direct-creation";

/** Current registered evidence only; no model, external search or target writes. */
export async function strategyOperationAnalysis(s: AppSession, plan: PlanRecord): Promise<NonNullable<CreationResult["details"]>> {
  const details:NonNullable<CreationResult["details"]>=[
    {key:"period",value:plan.period},{key:"status",value:plan.status},{key:"objective",value:plan.objective||null},
    {key:"targetMarkets",value:plan.targetMarkets?.length??0},{key:"analysisBasis",value:"registeredEvidence"},
  ];
  const markets=plan.targetMarkets??[],products=[...new Set([...(plan.productIds??[]),...markets.flatMap(m=>m.productIds??[])])],solutions=[...new Set([...plan.solutionIds,...markets.flatMap(m=>m.solutionIds)])];
  details.push({key:"selectedProducts",value:products.length},{key:"selectedSolutions",value:solutions.length});
  const catalog = { workspaceId: s.workspaceId, sub: s.user.sub, holder: s.authz, entitlement: s.entitlement, store: getCatalogStore() };
  const vocabulary = products.length ? await readProductLookupVocabulary(catalog).catch(() => null) : null;
  const readInspection = async (kind: "product" | "solution", id: string) => {
    if (kind === "product") {
      const rows = await listProducts(catalog, { id }), row = rows.ok ? rows.value[0] : null;
      if (!row) return null;
      const status = vocabulary?.ok ? vocabulary.value.statuses?.find(item => item.id === row.statusId)?.name : null;
      return { name: row.name, status: status ?? "unavailable" };
    }
    const rows = await listSolutionBasics(catalog, { id }), row = rows.ok ? rows.value[0] : null;
    return row ? { name: row.name, status: row.status, scenario: row.scenario } : null;
  };
  const inspect=async(kind:"product"|"solution",ids:string[])=>{
    const rows=await Promise.allSettled(ids.slice(0,20).map(id=>readInspection(kind,id)));
    for(const row of rows){
      const read=row.status==="fulfilled"?row.value:null;
      if(!read){details.push({key:kind==="product"?"productInspection":"solutionInspection",value:"unavailable"});continue;}
      details.push({key:kind==="product"?"productInspection":"solutionInspection",subject:read.name,value:read.status});
      if(kind==="solution" && !("scenario" in read && read.scenario))details.push({key:"portfolioGap",subject:read.name,value:"no_scenario"});
    }
    if(ids.length>20)details.push({key:"uninspectedCount",value:ids.length-20});
  };
  await inspect("product",products);await inspect("solution",solutions);
  if(!markets.length)details.push({key:"portfolioGap",value:"no_target_market"});
  const snapshots=await strategyDiagnosticSnapshots({workspaceId:s.workspaceId,sub:s.user.sub,holder:s.authz,entitlement:s.entitlement,store:getStrategyStore()});
  for(const market of markets){
    const snapshot=snapshots.ok?snapshots.value.segments.filter(row=>row.segmentId===market.segmentId).sort((a,b)=>b.snapshotedAt.getTime()-a.snapshotedAt.getTime())[0]:null;
    const subject=market.marketName??undefined;
    details.push({key:"marketSampleDate",subject,value:snapshot?.snapshotedAt.toISOString()??null});
    if(snapshot)details.push({key:"matchedAccountCount",subject,value:snapshot.matchedAccountCount},{key:"openPipelineAmount",subject,value:snapshot.openPipelineAmount,currency:snapshot.currency},{key:"wonAmount",subject,value:snapshot.wonAmount,currency:snapshot.currency});
  }
  return details;
}
