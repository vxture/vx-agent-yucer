import { test } from "node:test";
import assert from "node:assert/strict";
import { visitViewResponse } from "./view";
import { fail,ok,violation } from "../../domains/shared/result";
import type { VisitContext } from "../../domains/account/visit-service";
import type { VisitBundle } from "../../domains/account/visit-store";
test("feedback projections bind each immutable interaction's participants and retain command receipts",async()=>{
 const seen:string[]=[];const ctx={workspaceId:"ws",fieldStore:{listParticipants:async(ws:string,id:string)=>{assert.equal(ws,"ws");seen.push(id);return [{interactionId:id,contactId:`person-${id}`}];}}} as unknown as VisitContext;
 const value={visit:{id:"visit"},plans:[],actions:[],feedback:[{id:"first",interactionId:"old",interaction:{rawNote:"Original"}},{id:"correction",interactionId:"new",interaction:{rawNote:"Corrected"}}],receipt:{requestId:"same-command"}} as unknown as VisitBundle&{receipt:{requestId:string}};
 const response=await visitViewResponse(ctx,ok(value));const body=await response.json();assert.deepEqual(seen,["old","new"]);assert.equal(body.feedback[0].participants[0].contactId,"person-old");assert.equal(body.feedback[1].participants[0].contactId,"person-new");assert.equal(body.receipt.requestId,"same-command");assert.equal(response.headers.get("Cache-Control"),"private, no-store");
});
test("a refused business read never looks up or exposes participant projections",async()=>{
 const ctx={fieldStore:{listParticipants:()=>{throw Error("must not read");}}} as unknown as VisitContext;
 const response=await visitViewResponse<VisitBundle>(ctx,fail(violation("not_found","log only")));assert.equal(response.status,404);assert.equal((await response.json()).code,"VISIT_NOT_FOUND");
});
