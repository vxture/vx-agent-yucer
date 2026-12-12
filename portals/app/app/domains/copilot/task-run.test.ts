import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { InMemoryTaskStore } from "./task-store";
import { InMemoryCopilotStore } from "./store";
import { createPrivateTask, runPrivateTaskTurn, stopPrivateTaskRun, readPrivateTaskRun, type TaskContext } from "./task-service";
import { TaskStopRequested, watchTaskRun, safeRunEvent } from "./lib/task-run";
import { TASK_RULE_VERSION } from "./lib/task-contract";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { PERM_CODES } from "../../authz/catalog";
import type { AtlasClient } from "../../agent/atlas/client";
import type { RunosClient } from "../../agent/runos/client";
import { unwrap } from "../shared/result";
const deferred = <T>() => { let resolve!: (v:T) => void; const promise = new Promise<T>(r => {resolve=r;}); return {promise,resolve}; };
async function fixture() {
  const store=new InMemoryTaskStore(), scope={workspaceId:randomUUID(),actorSub:"owner"};
  const ctx:TaskContext={workspaceId:scope.workspaceId,sub:scope.actorSub,holder:{permissions:new Set(PERM_CODES)},entitlement:{...EMPTY_ENTITLEMENT,product:"yucer",workspace_id:scope.workspaceId,tier:"enterprise"},store,sessions:new InMemoryCopilotStore(),source:async()=>null,refresh:async()=>ctx};
  const task=unwrap(await createPrivateTask(ctx,{requestId:randomUUID(),goal:"Readonly control fixture",targets:[]}));
  return {ctx,store,scope,task};
}
test("same-key control is bound to the question and wrong owners cannot stop or read it",async()=>{
  const f=await fixture(),requestId=randomUUID(),hash="a".repeat(64);
  assert.equal((await f.store.runs.open(f.scope,f.task.id,requestId,hash)).acquired,true);
  assert.equal((await f.store.runs.open(f.scope,f.task.id,requestId,hash)).acquired,false);
  await assert.rejects(f.store.runs.open(f.scope,f.task.id,requestId,"b".repeat(64)),/request_conflict/);
  const foreign={...f.ctx,sub:"other",refresh:async()=>({...f.ctx,sub:"other"})};
  assert.equal((await stopPrivateTaskRun(foreign,f.task.id,{requestId,cancelRequestId:randomUUID()})).ok,false);
  assert.equal((await readPrivateTaskRun(foreign,f.task.id,requestId)).ok,false);
  const first=unwrap(await stopPrivateTaskRun(f.ctx,f.task.id,{requestId,cancelRequestId:randomUUID()}));
  const second=unwrap(await stopPrivateTaskRun(f.ctx,f.task.id,{requestId,cancelRequestId:randomUUID()}));
  assert.equal(first.cancelRequestId,second.cancelRequestId);assert.equal(second.status,"stop_requested");
});
test("stop wins before completion atomically, stores no answer or form, and leaves the next request independent",async()=>{
  const f=await fixture(),requestId=randomUUID();await f.store.runs.open(f.scope,f.task.id,requestId,"a".repeat(64));
  const turn=(await f.store.beginTurn(f.scope,f.task.id,1,requestId,"question","a".repeat(64),TASK_RULE_VERSION))!;
  await f.store.runs.stop(f.scope,f.task.id,requestId,randomUUID());
  await assert.rejects(f.store.finishTurn(f.scope,f.task.id,turn.id,{answer:"late private answer",tokens:10,forms:[{key:"late",text:"secret"}]}),TaskStopRequested);
  assert.equal(await f.store.finishTurn(f.scope,f.task.id,turn.id,{errorCode:"request_interrupted",interrupted:true}),true);
  const b=(await f.store.load(f.scope,f.task.id,true))!;assert.equal(b.turns[0]!.status,"interrupted");assert.equal(b.messages.length,1);assert.equal(b.drafts.length,0);
  const next=randomUUID();await f.store.runs.open(f.scope,f.task.id,next,"b".repeat(64));const nt=(await f.store.beginTurn(f.scope,f.task.id,b.task.revision,next,"new question","b".repeat(64),TASK_RULE_VERSION))!;
  assert.equal(await f.store.finishTurn(f.scope,f.task.id,nt.id,{answer:"fresh",tokens:2}),true);assert.equal((await f.store.runs.read(f.scope,f.task.id,next))!.status,"succeeded");
});
test("completion wins before stop and old stop keys cannot change a frozen answer",async()=>{
  const f=await fixture(),requestId=randomUUID();await f.store.runs.open(f.scope,f.task.id,requestId,"a".repeat(64));const turn=(await f.store.beginTurn(f.scope,f.task.id,1,requestId,"question","a".repeat(64),TASK_RULE_VERSION))!;
  await f.store.finishTurn(f.scope,f.task.id,turn.id,{answer:"completed",tokens:4});
  assert.equal((await f.store.runs.stop(f.scope,f.task.id,requestId,randomUUID()))!.status,"succeeded");assert.equal(await f.store.finishTurn(f.scope,f.task.id,turn.id,{errorCode:"request_interrupted",interrupted:true}),false);
});
test("bounded event projection drops caller extras and rejects private phase or malformed IDs",()=>{
  assert.deepEqual(safeRunEvent({phase:"model",...{prompt:"private",token:"credential"}}),{phase:"model"});
  assert.throws(()=>safeRunEvent({phase:"private" as "model"}),/invalid_run_event/);
  assert.throws(()=>safeRunEvent({phase:"model",logicalCallId:"secret"}),/invalid_run_event/);
});
test("a shared control watcher observes another replica's stop and a missing control aborts closed",async()=>{
  const f=await fixture(),requestId=randomUUID();await f.store.runs.open(f.scope,f.task.id,requestId,"a".repeat(64));
  const watcher=watchTaskRun(f.store.runs,f.scope,f.task.id,requestId,undefined,5);
  await f.store.runs.stop(f.scope,f.task.id,requestId,randomUUID());
  await assert.rejects(watcher.check(),TaskStopRequested);await watcher.dispose();
  const missing=watchTaskRun(f.store.runs,f.scope,f.task.id,randomUUID());await assert.rejects(missing.check(),/run_control_unavailable/);await missing.dispose();
});
test("a real service turn propagates stop to the model and does not publish a late answer",{timeout:10000},async()=>{
  const f=await fixture(),requestId=randomUUID(),entered=deferred<void>();let modelCalls=0;
  const deps={tenantId:"tenant",meter:{admit:()=>({ok:true as const}),record:async()=>"counted"},atlasClient:{chat:async(_p:unknown,_q:unknown,ctx:{signal:AbortSignal})=>{
    modelCalls++;entered.resolve();await new Promise<void>((_r,reject)=>ctx.signal.addEventListener("abort",()=>reject(ctx.signal.reason),{once:true}));throw Error("unreachable");
  }}as unknown as AtlasClient,runosClient:{tools:async()=>[],discover:async()=>[]}as unknown as RunosClient};
  const run=runPrivateTaskTurn(f.ctx,f.task.id,{requestId,revision:1,question:"Read only"},deps);
  await entered.promise;assert.equal(unwrap(await stopPrivateTaskRun(f.ctx,f.task.id,{requestId,cancelRequestId:randomUUID()})).status,"stop_requested");
  const result=await run;assert.equal(result.ok,false);assert.equal(modelCalls,1);
  const b=(await f.store.load(f.scope,f.task.id,true))!;assert.equal(b.turns[0]!.status,"interrupted");assert.equal(b.messages.length,1);assert.equal((await f.store.runs.read(f.scope,f.task.id,requestId))!.status,"interrupted");
});

test("an accepted stop also wins a coincident ordinary model failure before the watcher ticks",async()=>{
 const f=await fixture(),requestId=randomUUID();await f.store.runs.open(f.scope,f.task.id,requestId,"a".repeat(64));const turn=(await f.store.beginTurn(f.scope,f.task.id,1,requestId,"question","a".repeat(64),TASK_RULE_VERSION))!;
 await f.store.runs.stop(f.scope,f.task.id,requestId,randomUUID());await f.store.finishTurn(f.scope,f.task.id,turn.id,{errorCode:"task_model_failed"});const final=(await f.store.load(f.scope,f.task.id,true))!;
 assert.equal(final.turns[0]!.status,"interrupted");assert.equal(final.turns[0]!.errorCode,"request_interrupted");assert.equal((await f.store.runs.read(f.scope,f.task.id,requestId))!.status,"interrupted");
});
test("a durable stop is fenced before the next tool and metered model even before the watcher ticks",async()=>{
 const f=await fixture(),requestId=randomUUID();let modelCalls=0,queries=0;
 const access={kind:"segment" as const,id:randomUUID(),version:"access"};
 f.ctx.source=async object=>object.id===access.id?access:null;
 f.ctx.business={access,query:async()=>{queries++;return {records:[],sources:[],limited:false,recordState:"empty"};},prepare:async()=>{throw Error("unused");}} as TaskContext["business"];
 const result=await runPrivateTaskTurn(f.ctx,f.task.id,{requestId,revision:1,question:"Read only"},{tenantId:"tenant",meter:{admit:()=>({ok:true as const}),record:async()=>"counted"},atlasClient:{chat:async()=>{
  modelCalls++;const stopped=unwrap(await stopPrivateTaskRun(f.ctx,f.task.id,{requestId,cancelRequestId:randomUUID()}));assert.equal(stopped.status,"stop_requested");
  return {id:randomUUID(),message:{role:"assistant",content:"",toolCalls:[{id:"query",name:"query_business",arguments:{module:"account"}}]},usage:{promptTokens:1,completionTokens:1,totalTokens:2}};
 }}as unknown as AtlasClient,runosClient:{findCapabilities:async()=>[]}as unknown as RunosClient});
 assert.equal(result.ok,false);assert.equal(queries,0);assert.equal(modelCalls,1);assert.equal((await f.store.load(f.scope,f.task.id,true))!.turns[0]!.status,"interrupted");
});
