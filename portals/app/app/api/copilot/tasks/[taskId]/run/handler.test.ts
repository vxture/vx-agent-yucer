import assert from "node:assert/strict";
import {test} from "node:test";
import {randomUUID} from "node:crypto";
import {readTaskRunHttp,stopTaskRunHttp} from "./handler";
import {InMemoryTaskStore} from "../../../../../domains/copilot/task-store";
import {InMemoryCopilotStore} from "../../../../../domains/copilot/store";
import {EMPTY_ENTITLEMENT} from "../../../../../entitlement/types";
import {PERM_CODES} from "../../../../../authz/catalog";
import {TASK_RULE_VERSION} from "../../../../../domains/copilot/lib/task-contract";
import type {TaskContext} from "../../../../../domains/copilot/task-service";
import type {AppSession} from "../../../../../(app)/lib/session";
async function fixture(){
 const store=new InMemoryTaskStore(),scope={workspaceId:randomUUID(),actorSub:"alice"};
 const context:TaskContext={workspaceId:scope.workspaceId,sub:scope.actorSub,holder:{permissions:new Set(PERM_CODES)},entitlement:{...EMPTY_ENTITLEMENT,product:"yucer",workspace_id:scope.workspaceId,tier:"enterprise"},store,sessions:new InMemoryCopilotStore(),source:async()=>null,refresh:async()=>context};
 const task=await store.create(scope,"fixture",TASK_RULE_VERSION,[],randomUUID()),requestId=randomUUID();await store.runs.open(scope,task.id,requestId,"a".repeat(64));
 return {store,scope,context,task,requestId,resolve:async()=>({context,session:{} as AppSession})};
}
const post=(body:unknown,origin="http://localhost:4060")=>new Request("http://localhost:4060/api/copilot/tasks/run",{method:"POST",headers:{origin,"content-type":"application/json"},body:JSON.stringify(body)});
test("the real HTTP handlers share owner-scoped control, return no-store and never reveal foreign attempts",async()=>{
 const f=await fixture();let upstream=0;
 const observe=async()=>{upstream++;return {available:false};};
 const request=()=>new Request(`http://localhost:4060/run?requestId=${f.requestId}`);
 let response=await readTaskRunHttp(request(),f.task.id,f.resolve,observe);assert.equal(response.status,200);assert.equal(response.headers.get("cache-control"),"private, no-store");assert.equal(upstream,0);
 await f.store.runs.event(f.scope,f.task.id,f.requestId,{phase:"transport_started",logicalCallId:"a".repeat(64),transportAttemptId:randomUUID()});
 response=await readTaskRunHttp(request(),f.task.id,f.resolve,observe);assert.equal(response.status,200);assert.equal(upstream,1);
 const foreign={...f.context,sub:"bob",refresh:async()=>foreign};
 response=await readTaskRunHttp(request(),f.task.id,async()=>({context:foreign,session:{} as AppSession}),observe);assert.notEqual(response.status,200);assert.equal(upstream,1);
 const key=randomUUID();response=await stopTaskRunHttp(post({requestId:f.requestId,cancelRequestId:key}),f.task.id,f.resolve);assert.equal(response.status,200);assert.equal((await response.json()).status,"stop_requested");
 response=await stopTaskRunHttp(post({requestId:f.requestId,cancelRequestId:randomUUID()}),f.task.id,f.resolve);assert.equal((await response.json()).cancelRequestId,key);
});
test("stop rejects cross-origin, oversized, malformed and unauthenticated requests before a control write",async()=>{
 const f=await fixture();const body={requestId:f.requestId,cancelRequestId:randomUUID()};
 assert.equal((await stopTaskRunHttp(post(body,"https://evil.invalid"),f.task.id,f.resolve)).status,403);
 assert.equal((await stopTaskRunHttp(post({...body,padding:"x".repeat(33000)}),f.task.id,f.resolve)).status,413);
 assert.equal((await stopTaskRunHttp(post({...body,cancelRequestId:"bad"}),f.task.id,f.resolve)).status,400);
 assert.equal((await stopTaskRunHttp(post(body),f.task.id,async()=>null)).status,403);
 assert.equal((await f.store.runs.read(f.scope,f.task.id,f.requestId))!.status,"running");
});
