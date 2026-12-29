import type { AppSession } from "../../(app)/lib/session";
import type { PlanRecord } from "../strategy/store";
import { strategyDiagnosticSnapshots } from "../strategy/service";
import { getStrategyStore } from "../shared/registry";
import { readOperationLookup } from "./operation-lookup";
import type { CreationResult } from "./lib/direct-creation";

/** Current registered evidence only; no model, external search or target writes. */
export async function strategyOperationAnalysis(s: AppSession, plan: PlanRecord): Promise<NonNullable<CreationResult["details"]>> {
  const details:NonNullable<CreationResult["details"]>=[
    {key:"period",value:plan.period},{key:"status",value:plan.status},{key:"objective",value:plan.objective||null},
    {key:"targetMarkets",value:plan.targetMarkets?.length??0},{key:"analysisBasis",value:"registeredEvidence"},
  ];
  const markets=plan.targetMarkets??[],products=[...new Set([...(plan.productIds??[]),...markets.flatMap(m=>m.productIds??[])])],solutions=[...new Set([...plan.solutionIds,...markets.flatMap(m=>m.solutionIds)])];
  details.push({key:"selectedProducts",value:products.length},{key:"selectedSolutions",value:solutions.length});
  const inspect=async(kind:"product"|"solution",ids:string[])=>{
    const rows=await Promise.allSettled(ids.slice(0,20).map(id=>readOperationLookup(s,{kind,term:id,id})));
    for(let i=0;i<rows.length;i++){
      const row=rows[i]!,read=row.status==="fulfilled"&&row.value.ok&&row.value.result.state==="found"?row.value.result:null;
      if(!read){details.push({key:kind==="product"?"productInspection":"solutionInspection",value:"unavailable"});continue;}
      const status=read.fields.find(field=>field.key===(kind==="product"?"catalogStatus":"status"))?.value;
      details.push({key:kind==="product"?"productInspection":"solutionInspection",subject:read.record.name,value:status??"unavailable"});
      if(kind==="solution"){
        const scenario=read.fields.find(field=>field.key==="scenario");if(!scenario?.value)details.push({key:"portfolioGap",subject:read.record.name,value:"no_scenario"});
      }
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
