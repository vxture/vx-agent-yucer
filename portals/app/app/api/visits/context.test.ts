import { test } from "node:test";
import assert from "node:assert/strict";
import type { AppSession } from "../../(app)/lib/session";
import { InMemoryAuthzStore } from "../../authz/store";
import { visitMembers,type VisitMemberDirectory } from "./context";
const session={workspaceId:"workspace",user:{activeOrg:"organization"}} as AppSession;
const noLocal=()=>{throw Error("must not read the local display cache");};

test("the assigned-seat directory preserves subjects while missing and blank display names stay usable",async()=>{
 const directory:VisitMemberDirectory={readRoster:async(workspace,org)=>{
   assert.equal(workspace,session.workspaceId);assert.equal(org,session.user.activeOrg);
   return [{subject:"named",displayName:"  Sales engineer  "},{subject:"null-name",displayName:null},
     {subject:"empty-name",displayName:""},{subject:"blank-name",displayName:"  "}];
 },isDeployed:()=>true,localStore:noLocal};
 assert.deepEqual(await visitMembers(session,directory),[
   {sub:"named",name:"Sales engineer",status:"active"},{sub:"null-name",name:"null-name",status:"active"},
   {sub:"empty-name",name:"empty-name",status:"active"},{sub:"blank-name",name:"blank-name",status:"active"},
 ]);
});

test("an authoritative empty roster remains empty instead of reviving locally cached members",async()=>{
 assert.deepEqual(await visitMembers(session,{readRoster:async()=>[],isDeployed:()=>true,localStore:noLocal}),[]);
});

test("development fallback filters the current workspace and active members, with the same name policy",async()=>{
 const store=new InMemoryAuthzStore();
 for(const [sub,displayName] of [["named","  Partner  "],["unnamed",null],["blank","  "],["inactive","Cached inactive"]] as const){
   await store.seeMember({workspaceId:session.workspaceId,sub,displayName});
 }
 await store.setMemberStatus(session.workspaceId,"inactive","inactive");
 await store.seeMember({workspaceId:"other-workspace",sub:"foreign",displayName:"Other workspace"});
 const result=await visitMembers(session,{readRoster:async()=>null,isDeployed:()=>false,localStore:()=>store});
 assert.deepEqual(result,[{sub:"named",name:"Partner",status:"active"},{sub:"unnamed",name:"unnamed",status:"active"},{sub:"blank",name:"blank",status:"active"}]);
});

test("deployed directory absence and transport failures never grant eligibility from a stale local cache",async()=>{
 await assert.rejects(visitMembers(session,{readRoster:async()=>null,isDeployed:()=>true,localStore:noLocal}),/visit_member_directory_unavailable/);
 for(const deployed of [false,true]){
   await assert.rejects(visitMembers(session,{readRoster:async()=>{throw Error("roster transport failed");},isDeployed:()=>deployed,localStore:noLocal}),/roster transport failed/);
 }
});
