import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createNativeSegment } from "./native-segment-service";
import { InMemoryStrategyStore } from "./store";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { permissionsForRoles } from "../../authz/catalog";
function fixture(){const store=new InMemoryStrategyStore();return {store,ctx:{workspaceId:"ws",sub:"alice",store,holder:{permissions:new Set(permissionsForRoles(["sales_leader"]))},entitlement:{...EMPTY_ENTITLEMENT,workspace_id:"ws",product:"yucer",tier:"enterprise" as const}},input:{createId:randomUUID(),name:"Retail chains",priority:0,status:"active",criteria:{industries:[],regions:[]},solutionIds:[],productIds:[]}};}
test("name-only market saves optional blanks and retries the same identity without overwriting",async()=>{
 const f=fixture(),saved=await createNativeSegment(f.ctx,f.input);assert.equal(saved.ok,true);if(!saved.ok)return;assert.equal(saved.value.id,f.input.createId);assert.match(saved.value.segmentCode,/^MKT-/);assert.deepEqual(saved.value.criteria,{industries:[],regions:[]});
 const pair=await Promise.all([createNativeSegment(f.ctx,f.input),createNativeSegment(f.ctx,f.input)]);assert.ok(pair.every(v=>v.ok));assert.equal((await f.store.listSegments("ws")).length,1);assert.equal((await createNativeSegment(f.ctx,{...f.input,name:"Cannot replace"})).ok,false);
});
test("denied scope, malformed facts and invalid links leave no partial market",async()=>{
 const f=fixture();for(const patch of [{name:""},{name:"x".repeat(51)},{priority:-1},{status:"unknown"},{createId:"bad"},{criteria:{industries:"bad",regions:[]}},{productIds:["foreign"]}])assert.equal((await createNativeSegment(f.ctx,{...f.input,...patch} as typeof f.input)).ok,false,JSON.stringify(patch));
 assert.equal((await createNativeSegment({...f.ctx,workspaceId:"foreign"},f.input)).ok,false);assert.equal((await createNativeSegment({...f.ctx,holder:{permissions:new Set()}},f.input)).ok,false);assert.deepEqual(await f.store.listSegments("ws"),[]);
});
