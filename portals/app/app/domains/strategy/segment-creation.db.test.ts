import {test} from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {Client} from "pg";
import {getPrismaClient} from "../../lib/db";
import {PrismaStrategyStore} from "./prisma-store";
import {PrismaCatalogStore} from "../catalog/prisma-store";
import {createNativeSegment} from "./native-segment-service";
import {EMPTY_ENTITLEMENT} from "../../entitlement/types";
import {permissionsForRoles} from "../../authz/catalog";
const url=process.env.DATABASE_URL,skip=url?false:"no DATABASE_URL";
async function setup(){
 const admin=new Client({connectionString:process.env.TEST_ADMIN_DATABASE_URL??url});await admin.connect();const svc=new URL(url!);svc.username="yucer_svc";svc.password="";process.env.DATABASE_URL=svc.href;
 const prisma=await getPrismaClient();assert.equal((await prisma.$queryRaw<Array<{current_user:string}>>`SELECT current_user`)[0]!.current_user,"yucer_svc");
 const ws=randomUUID(),foreign=randomUUID(),store=new PrismaStrategyStore(),solution=randomUUID(),foreignSolution=randomUUID();
 await admin.query("INSERT INTO yucer_catalog.solution(id,workspace_id,solution_code,name) VALUES($1,$2,'QA-LOCAL','QA local'),($3,$4,'QA-FOREIGN','QA foreign')",[solution,ws,foreignSolution,foreign]);
 return {admin,prisma,ws,foreign,store,solution,foreignSolution,ctx:{workspaceId:ws,sub:"qa",store,catalog:new PrismaCatalogStore(),holder:{permissions:new Set(permissionsForRoles(["sales_leader"]))},entitlement:{...EMPTY_ENTITLEMENT,workspace_id:ws,product:"yucer",tier:"enterprise" as const}},input:{createId:randomUUID(),name:"QA fictional segment",priority:0,status:"active",criteria:{industries:[],regions:[]},productIds:[],solutionIds:[] as string[]}};
}
async function fixture(work:(f:Awaited<ReturnType<typeof setup>>)=>Promise<void>){const f=await setup();try{await work(f);}finally{await f.admin.query("DELETE FROM yucer_gtm.market_segment WHERE workspace_id IN ($1,$2)",[f.ws,f.foreign]);await f.admin.query("DELETE FROM yucer_catalog.solution WHERE workspace_id IN ($1,$2)",[f.ws,f.foreign]);await f.prisma.$disconnect();await f.admin.end();}}
test("real native market saves name-only with empty optional facts and independent identity readback",{skip},()=>fixture(async f=>{
 const result=await createNativeSegment(f.ctx,f.input);assert.equal(result.ok,true);if(!result.ok)return;assert.equal(result.value.id,f.input.createId);assert.match(result.value.segmentCode,/^MKT-/);
 const rows=await new PrismaStrategyStore().listSegments(f.ws);assert.equal(rows.length,1);assert.equal(rows[0]!.name,f.input.name);assert.deepEqual(rows[0]!.criteria,{industries:[],regions:[],sizes:[]});assert.deepEqual(rows[0]!.solutionIds,[]);assert.deepEqual(await f.store.listSegments(randomUUID()),[]);
}));
test("concurrent retries create one real row and preserve selected links; changed or foreign retry cannot overwrite",{skip},()=>fixture(async f=>{
 const input={...f.input,solutionIds:[f.solution]};const pair=await Promise.all([createNativeSegment(f.ctx,input),createNativeSegment(f.ctx,input)]);assert.ok(pair.every(r=>r.ok));
 const rows=await f.store.listSegments(f.ws);assert.equal(rows.length,1);assert.deepEqual(rows[0]!.solutionIds,[f.solution]);
 assert.equal((await createNativeSegment(f.ctx,{...input,name:"Cannot change"})).ok,false);assert.equal((await createNativeSegment(f.ctx,{...input,solutionIds:[]})).ok,false);
 assert.equal((await createNativeSegment({...f.ctx,workspaceId:f.foreign,entitlement:{...f.ctx.entitlement,workspace_id:f.foreign}},input)).ok,false);
 assert.deepEqual((await f.store.listSegments(f.ws))[0]!.solutionIds,[f.solution]);assert.equal((await f.store.listSegments(f.foreign)).length,0);
}));
test("invalid selections, malformed criteria and denied permissions leave no partial native market",{skip},()=>fixture(async f=>{
 assert.equal((await createNativeSegment(f.ctx,{...f.input,solutionIds:[f.foreignSolution]})).ok,false);
 assert.equal((await createNativeSegment(f.ctx,{...f.input,criteria:{industries:"wrong",regions:[]}} as unknown as typeof f.input)).ok,false);
 assert.equal((await createNativeSegment({...f.ctx,holder:{permissions:new Set()}},f.input)).ok,false);assert.equal((await f.store.listSegments(f.ws)).length,0);
}));

test("concurrent different creations allocate distinct ordinary market numbers",{skip},()=>fixture(async f=>{
 const pair=await Promise.all([createNativeSegment(f.ctx,{...f.input,createId:randomUUID(),name:"QA first"}),createNativeSegment(f.ctx,{...f.input,createId:randomUUID(),name:"QA second"})]);assert.ok(pair.every(r=>r.ok));
 const rows=await f.store.listSegments(f.ws);assert.equal(rows.length,2);assert.equal(new Set(rows.map(r=>r.segmentCode)).size,2);
}));
