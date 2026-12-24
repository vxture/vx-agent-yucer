import {test} from "node:test";
import assert from "node:assert/strict";
import {stageProjectCreation,readProjectCreation,clearProjectCreation,isProjectCreationPage,projectCreationValidation,requestProjectDraft} from "./project-creation";
import {emptyProjectCreation} from "../../domains/delivery/lib/project-creation";
import {conversationRoute} from "./xiaoyu-conversation-route";
test("project handoff stays private, scoped and expiring; edit/task entry keeps its own contract",()=>{
 const url=stageProjectCreation("ws:alice","private",undefined,undefined,10),id=new URL(url,"https://app.test").searchParams.get("start");assert.ok(!url.includes("private"));assert.equal(readProjectCreation("ws:alice",id,11)?.text,"private");assert.equal(readProjectCreation("ws:bob",id,11),null);assert.equal(readProjectCreation("ws:alice",id,600011),null);clearProjectCreation("ws:alice",id);assert.equal(readProjectCreation("ws:alice",id,11),null);
 assert.equal(isProjectCreationPage("/delivery/project",new URLSearchParams()),true);for(const k of ["id","xyTask","xyForm"])assert.equal(isProjectCreationPage("/delivery/project",new URLSearchParams(`${k}=value`)),false);
 assert.equal(conversationRoute("/delivery/project").scope,"project:new:none");assert.equal(conversationRoute("/delivery/project","start=first").scope,conversationRoute("/delivery/project","start=second").scope);
});
test("form shows required delivery type but permits empty manager, amount, date and deal",()=>{
 assert.deepEqual(projectCreationValidation(emptyProjectCreation).missing,["accountId","projectNo","name","engagementType"]);
 const ready={...emptyProjectCreation,accountId:"a",projectNo:"P-1",name:"Project",engagementType:"one_off"};assert.equal(projectCreationValidation(ready).ready,true);
 for(const patch of [{contractAmount:"0.001"},{contractAmount:"-1"},{endsAt:"2027-02-30"},{currency:""},{currency:"12"},{projectNo:"x".repeat(65)},{engagementType:"invalid"}])assert.equal(projectCreationValidation({...ready,...patch}).ready,false);
});
test("slow extraction stops at8seconds and manual stop cancels independently of project save",async t=>{
 t.mock.timers.enable({apis:["setTimeout"]});let aborted=0;t.mock.method(globalThis,"fetch",(_u:string,init:RequestInit)=>new Promise((_resolve,reject)=>init.signal!.addEventListener("abort",()=>{aborted++;reject(new DOMException("stop","AbortError"));},{once:true})));
 const p=assert.rejects(requestProjectDraft({text:"free",values:emptyProjectCreation}),{name:"AbortError"});t.mock.timers.tick(8000);await p;const c=new AbortController(),s=assert.rejects(requestProjectDraft({text:"free",values:emptyProjectCreation},c.signal),{name:"AbortError"});c.abort();await s;assert.equal(aborted,2);
});
