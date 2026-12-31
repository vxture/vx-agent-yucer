import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { PERM_CODES } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { InMemoryStrategyStore, captureStrategyPublication, type PlanRecord } from "../strategy/store";
import { InMemoryPlanningStore, type TargetRecord } from "../planning/store";
import { InMemorySalesPlanStore } from "../planning/plan-store";
import { withSalesPlanTargets } from "../planning/effective-targets";
import { emptyContent, type PlanRevision, type SalesPlan, type PlanEvent } from "../planning/plan-model";
import { InMemoryAccountStore } from "../account/store";
import { InMemoryPipelineStore } from "../pipeline/store";
import { readBasicLookup } from "./basic-lookup-service";
import { readSalesTargetBasics } from "./planning-lookup-service";
const at = "2027-01-02T12:00:00.000Z";
function fixture() {
 const workspaceId=randomUUID(),strategy=new InMemoryStrategyStore(),raw=new InMemoryPlanningStore(),plans=new InMemorySalesPlanStore();
 const published:PlanRecord={id:randomUUID(),workspaceId,name:"Same strategy",planNo:"STR-QA",period:"2027",status:"active",ownerSub:null,objective:"Frozen objective",solutionIds:[],versionNo:1,approvedAt:new Date("2026-12-10")};
 Object.assign(published,{publishedSnapshot:captureStrategyPublication(published,[],new Date("2026-12-10"))});
 const draft={...published,id:randomUUID(),versionNo:null,status:"draft" as const,publishedSnapshot:null,objective:"New draft"};strategy.seed({plans:[published,draft]});
 const rev=(state:PlanRevision["state"],version:number|null,label:string):PlanRevision=>({id:randomUUID(),state,version,editToken:1,baseId:null,restoresId:null,content:{...emptyContent(2027,[],"EUR"),assumptions:label},contentHash:null,reason:"qa",createdBy:"qa",createdAt:"2026-12-01T00:00:00.000Z",sealedBy:state==="sealed"?"qa":null,sealedAt:state==="sealed"?"2026-12-10T00:00:00.000Z":null});
 const current=rev("sealed",1,"Current assumption"),scheduled=rev("sealed",2,"Future assumption"),edit=rev("draft",null,"Unpublished assumption"),old=rev("sealed",0,"Old assumption"),abandoned=rev("abandoned",null,"Discarded assumption");
 current.content.targets=[{key:"revenue",scope:"workspace",period:"Y2027",metric:"revenue",currency:"EUR",target:"0",floor:null,stretch:null,note:""},{key:"logos",scope:"workspace",period:"Y2027",metric:"new_logo",currency:null,target:"3",floor:null,stretch:null,note:""}];
 const release=(r:PlanRevision,no:number,effectiveAt:string):PlanEvent=>({id:randomUUID(),no,kind:"release",revisionId:r.id,relatedId:null,period:null,at:"2026-12-15T00:00:00.000Z",effectiveAt,actor:"qa",reason:"qa",requestKey:randomUUID(),requestHash:"qa"});
 const plan:SalesPlan={id:randomUUID(),workspaceId,year:2027,revisions:[old,current,scheduled,edit,abandoned],events:[release(old,1,"2026-12-20T00:00:00.000Z"),release(current,2,"2027-01-01T00:00:00.000Z"),release(scheduled,3,"2027-03-01T00:00:00.000Z")],legacy:[]};plans.seed([plan]);
 const target:TargetRecord={id:randomUUID(),workspaceId,period:"2027Q1",scopeType:"workspace",territoryId:null,ownerSub:null,metric:"revenue",targetValue:{unit:"money",amount:0,currency:"EUR"},status:"closed",planId:null};raw.seed({targets:[target]});
 const ctx={workspaceId,sub:"qa",scope:{kind:"workspace" as const},holder:{permissions:new Set(PERM_CODES)},entitlement:{...EMPTY_ENTITLEMENT,product:"yucer",workspace_id:workspaceId,tier:"enterprise" as const},strategyStore:()=>strategy,planningStore:()=>raw,salesPlanStore:()=>plans,accounts:new InMemoryAccountStore(),pipeline:new InMemoryPipelineStore(),lookupNow:()=>new Date(at)};
 strategy.listPlans=async()=>assert.fail("no initializing helper");strategy.listStrategyTypes=async()=>assert.fail("no type initialization");strategy.listStrategyOptions=async()=>assert.fail("no option initialization");strategy.listCampaigns=async()=>assert.fail("no attribution");
 plans.list=async()=>assert.fail("no all-year read for one annual plan");plans.actionResults=async()=>assert.fail("no action performance");raw.publishedTotalsFor=async()=>assert.fail("no achievement");ctx.accounts.listAccounts=async()=>assert.fail("no customers");ctx.pipeline.listOpportunities=async()=>assert.fail("no deals");
 return {ctx,strategy,plans,raw,published,draft,current,scheduled,edit,old,abandoned,plan,target};
}
test("strategy pure facts retain frozen objective and exact name AND selected id, without initializing configuration",async()=>{
 const f=fixture();f.strategy.seed({plans:[{...f.published,name:"Changed live name",objective:"Changed live objective"}]});
 const r=await readBasicLookup(f.ctx,{kind:"strategy",term:"Same strategy",id:f.published.id.toUpperCase()});assert.ok(r.ok&&r.result.state==="found");assert.equal(r.result.record.name,"Same strategy");assert.equal(r.result.record.href,`/strategy/${f.published.id}`);assert.equal(r.result.fields.find(x=>x.key==="objective")?.value,"Frozen objective");assert.equal(r.result.fields.find(x=>x.key==="versionNo")?.value,1);assert.doesNotMatch(JSON.stringify(r),/workspaceId|ownerSub|Changed live/);
 assert.deepEqual(await readBasicLookup(f.ctx,{kind:"strategy",term:"Different",id:f.published.id}),{ok:true,result:{state:"missing",kind:"strategy"}});
});
test("same strategy number yields original versions, never another workspace",async()=>{
 const f=fixture(),foreign={...f.published,id:randomUUID(),workspaceId:randomUUID()};f.strategy.seed({plans:[foreign]});const r=await readBasicLookup(f.ctx,{kind:"strategy",term:"str-qa"});assert.ok(r.ok&&r.result.state==="choose");assert.equal(r.result.candidates.length,2);assert.deepEqual(new Set(r.result.candidates.map(x=>x.strategyVersion)),new Set([1,null]));assert.deepEqual(await readBasicLookup(f.ctx,{kind:"strategy",term:"Same strategy",id:foreign.id}),{ok:true,result:{state:"missing",kind:"strategy"}});
});
test("annual plan defaults to current with separate permitted versions and exact monetary/count targets",async()=>{
 const f=fixture();let calls=0;const read=f.plans.read.bind(f.plans);f.plans.read=async(ws,y)=>{calls++;assert.equal(y,2027);return read(ws,y);};const r=await readBasicLookup(f.ctx,{kind:"sales_plan",term:"2027"});assert.ok(r.ok&&r.result.state==="found");assert.equal(calls,1);assert.equal(r.result.record.id,f.current.id);assert.equal(r.result.record.href,`/planning?year=2027&revision=${f.current.id}`);assert.equal(r.result.record.number,"");assert.deepEqual(r.result.planning?.versions.map(v=>v.state),["historical","current","scheduled","draft"]);assert.deepEqual(r.result.planning?.targets.map(x=>[x.target,x.currency]),[["0","EUR"],["3",null]]);assert.doesNotMatch(JSON.stringify(r),/Discarded|workspaceId|contentHash|requestKey|createdBy/);
});
test("annual explicit revision rechecks year, excludes abandoned and unknown ids, never confuses draft and scheduled",async()=>{
 const f=fixture();for(const [row,state] of [[f.edit,"draft"],[f.scheduled,"scheduled"],[f.old,"historical"]] as const){const r=await readBasicLookup(f.ctx,{kind:"sales_plan",term:"2027",id:row.id});assert.ok(r.ok&&r.result.state==="found");assert.equal(r.result.fields.find(x=>x.key==="planningState")?.value,state);assert.equal(r.result.fields.find(x=>x.key==="assumptions")?.value,row.content.assumptions);}
 for(const [term,id] of [["2026",f.current.id],["2027",f.abandoned.id],["2027",randomUUID()]])assert.deepEqual(await readBasicLookup(f.ctx,{kind:"sales_plan",term,id}),{ok:true,result:{state:"missing",kind:"sales_plan"}});
});
test("read-only annual planner cannot receive draft, original scope and source gates remain required",async()=>{
 const f=fixture(),ctx={...f.ctx,holder:{permissions:new Set(PERM_CODES.filter(x=>x!=="planning.write"))}};const r=await readBasicLookup(ctx,{kind:"sales_plan",term:"2027"});assert.ok(r.ok&&r.result.state==="found");assert.equal(r.result.planning?.versions.some(v=>v.id===f.edit.id),false);assert.deepEqual(await readBasicLookup(ctx,{kind:"sales_plan",term:"2027",id:f.edit.id}),{ok:true,result:{state:"missing",kind:"sales_plan"}});
 assert.deepEqual(await readBasicLookup({...f.ctx,scope:undefined},{kind:"sales_plan",term:"2027"}),{ok:false,error:"denied"});
 const plan=structuredClone(f.plan);plan.revisions[0]!.content.budgets=[{accountId:"a"} as never];f.plans.read=async()=>plan;assert.deepEqual(await readBasicLookup({...ctx,holder:{permissions:new Set(PERM_CODES.filter(x=>x!=="account.read"))}},{kind:"sales_plan",term:"2027"}),{ok:false,error:"denied"});
});
test("draft-only annual plan gives editor a result with no invented publication; long assumptions are honest excerpts",async()=>{
 const f=fixture(),plan={...f.plan,revisions:[{...f.edit,content:{...f.edit.content,assumptions:"a".repeat(1700)}}],events:[]};f.plans.read=async()=>plan;const r=await readBasicLookup(f.ctx,{kind:"sales_plan",term:"2027"});assert.ok(r.ok&&r.result.state==="found");assert.equal(r.result.fields.find(x=>x.key==="versionNo")?.value,null);assert.equal(r.result.fields.find(x=>x.key==="effectiveAt")?.value,null);assert.equal(r.result.fields.find(x=>x.key==="assumptions")?.truncated,true);
});
test("target period and id keep closed zero EUR versus zero count and original identity, without forecasts or member expansion",async()=>{
 const f=fixture(),count={...f.target,id:randomUUID(),metric:"new_logo" as const,scopeType:"owner" as const,ownerSub:"private-sub",targetValue:{unit:"count" as const,amount:0}};f.raw.seed({targets:[count]});const r=await readBasicLookup(f.ctx,{kind:"sales_target",term:"2027Q1"});assert.ok(r.ok&&r.result.state==="choose");assert.equal(r.result.candidates.length,2);assert.equal(r.result.candidates.find(x=>x.id===count.id)?.target?.currency,null);assert.doesNotMatch(JSON.stringify(r),/private-sub/);
 const m=await readBasicLookup(f.ctx,{kind:"sales_target",term:"2027Q1",id:f.target.id});assert.ok(m.ok&&m.result.state==="found");assert.deepEqual(m.result.fields.find(x=>x.key==="targetMoney"),{key:"targetMoney",value:0,currency:"EUR"});assert.equal(m.result.fields.find(x=>x.key==="targetStatus")?.value,"closed");const c=await readBasicLookup(f.ctx,{kind:"sales_target",term:count.id.toUpperCase()});assert.ok(c.ok&&c.result.state==="found");assert.equal(c.result.fields.find(x=>x.key==="targetCount")?.value,0);assert.equal(c.result.fields.find(x=>x.key==="targetScopeName")?.unavailable,true);
 assert.deepEqual(await readBasicLookup(f.ctx,{kind:"sales_target",term:"2026Q1",id:f.target.id}),{ok:true,result:{state:"missing",kind:"sales_target"}});
});
test("effective targets use original published projection rather than draft or invented target IDs",async()=>{
 const f=fixture(),plan=structuredClone(f.plan);plan.events=plan.events.map((e,i)=>({...e,at:"2020-01-01T00:00:00.000Z",effectiveAt:i<2?"2020-01-01T00:00:00.000Z":"2099-01-01T00:00:00.000Z"}));f.plans.list=async()=>[plan];const store=withSalesPlanTargets(f.raw,f.plans);const r=await readBasicLookup({...f.ctx,planningStore:()=>store},{kind:"sales_target",term:"Y2027"});assert.ok(r.ok&&r.result.state==="choose");const selected=r.result.candidates[0]!;const read=await readBasicLookup({...f.ctx,planningStore:()=>store},{kind:"sales_target",term:selected.id});assert.ok(read.ok&&read.result.state==="found");assert.equal(read.result.fields.find(x=>x.key==="targetSource")?.value,"published");assert.match(selected.href,/target=/);
});
test("optional territory failure preserves known target; native target original view does not require copilot",async()=>{
 const f=fixture();f.raw.seed({targets:[{...f.target,scopeType:"territory",territoryId:randomUUID()}]});f.raw.listTerritories=async()=>{throw Error("offline");};const r=await readBasicLookup(f.ctx,{kind:"sales_target",term:f.target.id});assert.ok(r.ok&&r.result.state==="found");assert.equal(r.result.fields.find(x=>x.key==="targetScopeName")?.unavailable,true);const native=await readSalesTargetBasics({...f.ctx,holder:{permissions:new Set(PERM_CODES.filter(x=>x!=="copilot.use"))}},f.target.id);assert.ok(native.ok&&native.result.state==="found");
});
for(const kind of ["strategy","sales_plan","sales_target"] as const)test(`${kind}: fresh gates and normalized source/input failures`,async()=>{
 const f=fixture(),input={kind,term:kind==="sales_plan"?"2027":"Known"};for(const ctx of [{...f.ctx,entitlement:{...f.ctx.entitlement,workspace_id:randomUUID()}},{...f.ctx,holder:{permissions:new Set(PERM_CODES.filter(x=>x!=="copilot.use"))}}])assert.deepEqual(await readBasicLookup(ctx,input),{ok:false,error:"denied"});for(const patch of [{id:"bad"},{mode:"list"},{workspaceId:"other"},{term:""},{term:"x".repeat(256)},{parentTerm:"other"}])assert.deepEqual(await readBasicLookup(f.ctx,{...input,...patch}),{ok:false,error:"invalid_input"});const broken=()=>{throw Error("private backend");};assert.deepEqual(await readBasicLookup({...f.ctx,strategyStore:broken,planningStore:broken,salesPlanStore:broken},input),{ok:false,error:"unavailable"});
});

test("annual closure and cancelled scheduled release remain distinct from current effective version",async()=>{
 const f=fixture(),plan=structuredClone(f.plan),future=plan.events.at(-1)!;plan.events.push({...future,id:randomUUID(),no:4,kind:"cancel",relatedId:future.id,effectiveAt:"2027-01-02T00:00:00.000Z",at:"2027-01-02T00:00:00.000Z"},{...future,id:randomUUID(),no:5,kind:"close",revisionId:null,effectiveAt:"2027-01-02T00:00:00.000Z",at:"2027-01-02T00:00:00.000Z"});f.plans.read=async()=>plan;
 const r=await readBasicLookup(f.ctx,{kind:"sales_plan",term:"2027"});assert.ok(r.ok&&r.result.state==="found");assert.equal(r.result.record.id,f.current.id);assert.equal(r.result.fields.find(x=>x.key==="planningClosed")?.value,"closed");assert.equal(r.result.planning?.versions.find(x=>x.id===f.scheduled.id)?.state,"historical");
});
test("strategy long objective and candidate limits preserve useful facts and declare incomplete candidates",async()=>{
 const f=fixture(),name="x".repeat(255);f.strategy.seed({plans:Array.from({length:23},()=>({...f.draft,id:randomUUID(),name,objective:"a".repeat(1700)}))});const r=await readBasicLookup(f.ctx,{kind:"strategy",term:name});assert.ok(r.ok&&r.result.state==="choose");assert.equal(r.result.more,true);assert.equal(r.result.candidates.length,20);const selected=await readBasicLookup(f.ctx,{kind:"strategy",term:name,id:r.result.candidates[0]!.id});assert.ok(selected.ok&&selected.result.state==="found");assert.equal(selected.result.fields.find(x=>x.key==="objective")?.truncated,true);
});
test("annual targets and version list caps report their original full counts",async()=>{
 const f=fixture(),plan=structuredClone(f.plan);plan.revisions.push(...Array.from({length:22},()=>({...f.old,id:randomUUID()})));plan.revisions.find(x=>x.id===f.current.id)!.content.targets=Array.from({length:14},(_,i)=>({...f.current.content.targets[0]!,key:String(i)}));f.plans.read=async()=>plan;
 const r=await readBasicLookup(f.ctx,{kind:"sales_plan",term:"2027"});assert.ok(r.ok&&r.result.state==="found");assert.equal(r.result.planning?.targetTotal,14);assert.equal(r.result.planning?.targets.length,10);assert.equal(r.result.planning?.versionTotal,26);assert.equal(r.result.planning?.versions.length,20);
});
test("annual source permissions remain mandatory for strategy and member snapshots",async()=>{
 const f=fixture(),plan=structuredClone(f.plan);plan.revisions[0]!.content.strategyAcceptances=[{} as never];f.plans.read=async()=>plan;assert.deepEqual(await readBasicLookup({...f.ctx,holder:{permissions:new Set(PERM_CODES.filter(x=>x!=="strategy.read"))}},{kind:"sales_plan",term:"2027"}),{ok:false,error:"denied"});plan.revisions[0]!.content.strategyAcceptances=[];plan.revisions[0]!.content.team=[{} as never];assert.deepEqual(await readBasicLookup({...f.ctx,holder:{permissions:new Set(PERM_CODES.filter(x=>x!=="admin.manage"))}},{kind:"sales_plan",term:"2027"}),{ok:false,error:"denied"});
});
test("original workspace-shared target facts stay available without pretending they are private achievement totals",async()=>{
 const f=fixture(),r=await readBasicLookup({...f.ctx,scope:undefined},{kind:"sales_target",term:f.target.id});assert.ok(r.ok&&r.result.state==="found");assert.doesNotMatch(JSON.stringify(r),/achieved|attainment|forecast/);
});


test("planning lookup decodes complete categorized prerequisites before excerpting and keeps stored text unchanged", async () => {
  const f = fixture(), original = "@yucer/plan-prerequisites:v1\n" + JSON.stringify({ general: ["Known precondition"], customers: ["a".repeat(1700)], products: ["Demo ready"], people: ["Named owner"], services: ["Delivery available"] });
  f.current.content.assumptions = original; f.plans.read = async () => f.plan;
  const reply = await readBasicLookup(f.ctx, {kind: "sales_plan", term: "2027"});
  assert.ok(reply.ok && reply.result.state === "found");
  const fields = reply.result.fields;
  assert.equal(fields.find(row => row.key === "assumptions")?.value, "Known precondition");
  assert.deepEqual(fields.find(row => row.key === "customerPrerequisites"), { key: "customerPrerequisites", value: "a".repeat(1600), truncated: true });
  assert.equal(fields.find(row => row.key === "productPrerequisites")?.value, "Demo ready");
  assert.equal(fields.find(row => row.key === "peoplePrerequisites")?.value, "Named owner");
  assert.equal(fields.find(row => row.key === "servicePrerequisites")?.value, "Delivery available");
  assert.doesNotMatch(JSON.stringify(fields), /@yucer/);
  assert.equal(f.current.content.assumptions, original);
});

test("malformed or unknown internal prerequisite formats preserve plan facts without showing a storage envelope", async () => {
  for (const content of ["@yucer/plan-prerequisites:v1\n{invalid}", "@yucer/plan-prerequisites:v2\n{}", "@yucer/plan-prerequisites:v1\n" + JSON.stringify({ general: "wrong", customers: [], products: [], people: [], services: [] })]) {
    const f = fixture(); f.current.content.assumptions = content; f.plans.read = async () => f.plan;
    const reply = await readBasicLookup(f.ctx, {kind: "sales_plan", term: "2027"});
    assert.ok(reply.ok && reply.result.state === "found");
    assert.deepEqual(reply.result.fields.find(row => row.key === "assumptions"), {key: "assumptions", value: null, unavailable: true});
    assert.ok(reply.result.planning?.targets.length);
    assert.doesNotMatch(JSON.stringify(reply.result.fields), /@yucer/);
    assert.equal(f.current.content.assumptions, content);
  }
});
