import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { finishVisitPreparation,VisitRevisionOrder } from "./client";
import { permissionsForRoles } from "../../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../../entitlement/types";
import { unwrap } from "../../../domains/shared/result";
import { InMemoryAccountStore } from "../../../domains/account/store";
import { InMemoryPipelineStore } from "../../../domains/pipeline/store";
import { InMemoryFieldStore } from "../../../domains/account/field-store";
import { InMemoryVisitStore,type VisitBundle } from "../../../domains/account/visit-store";
import { createVisit,confirmVisitPlan,recordVisitFeedback,readVisit,type VisitContext } from "../../../domains/account/visit-service";
import type { VisitPlanContent } from "../../../domains/account/lib/visit";
async function fixture(){
 const workspaceId=randomUUID(),sub="owner",accountStore=new InMemoryAccountStore();
 const account=await accountStore.createAccount(workspaceId,{name:"Customer",region:null,province:null,industryId:null,segmentId:null,customerTypeId:null,customerSizeId:null,customerNatureId:null,creditCode:null,website:null,employeeCount:null,ownerSub:sub});
 const ctx:VisitContext={workspaceId,sub,holder:{permissions:new Set(permissionsForRoles(["sales_leader"]))},entitlement:{...EMPTY_ENTITLEMENT,workspace_id:workspaceId,product:"yucer",tier:"enterprise"},accountStore,pipelineStore:new InMemoryPipelineStore(),fieldStore:new InMemoryFieldStore(),store:new InMemoryVisitStore()};
 const plan:VisitPlanContent={schemaVersion:1,opportunityIds:[],goals:[{id:randomUUID(),text:"Explore scope",expectedResult:"Open questions",opportunityId:null,expectation:"explore"}],attendees:[{contactId:null,externalName:"Customer engineer",roleAtTime:null}],plannedAt:"2026-12-10T06:00:00Z",timeZone:"Asia/Shanghai",durationMinutes:60,mode:"solo",partners:[],location:null};
 return {ctx,plan,account};
}
test("first create-confirm publishes the completed version; a late draft cannot make feedback conflict",async()=>{
 const f=await fixture(),order=new VisitRevisionOrder();const events:string[]=[];
 let displayed:VisitBundle|null=null,lateDraft:VisitBundle|null=null;
 const install=(value:VisitBundle)=>{if(order.accept(value))displayed=value;};
 const completed=await finishVisitPreparation({
  save:async()=>{const draft=unwrap(await createVisit(f.ctx,{requestId:randomUUID(),accountId:f.account.id,subject:"First preparation",plan:f.plan}));lateDraft=draft;install(draft);events.push("created");return draft;},
  confirm:async draft=>{events.push("confirming");await Promise.resolve();assert.deepEqual(events,["created","confirming"],"route cannot publish rev1 mid-confirmation");return unwrap(await confirmVisitPlan(f.ctx,draft.visit.id,{requestId:randomUUID(),revision:draft.visit.revision,planRevisionId:draft.visit.currentPlanId}));},
  install,navigate:value=>{events.push(`navigate:${value.visit.revision}`);assert.equal(value.visit.currentPlanId,value.visit.confirmedPlanId);},
 });
 assert.deepEqual(events,["created","confirming","navigate:2"]);install(lateDraft!);
 assert.equal(displayed!.visit.revision,2,"a response started before confirmation cannot downgrade the view");
 const feedback=unwrap(await recordVisitFeedback(f.ctx,displayed!.visit.id,{requestId:randomUUID(),revision:displayed!.visit.revision,occurredAt:new Date().toISOString(),channel:"visit",rawNote:"Confirmed the scope; technical details remain open.",attendees:f.plan.attendees,memberSubs:[],opportunityIds:[],correctsFeedbackId:null}));
 assert.equal(feedback.visit.revision,3);assert.equal(feedback.feedback[0].planRevisionId,completed.visit.confirmedPlanId);
});
test("retrying a confirmed snapshot sends no draft-only confirmation command",async()=>{
 const f=await fixture();let value=unwrap(await createVisit(f.ctx,{requestId:randomUUID(),accountId:f.account.id,subject:"Preparation",plan:f.plan}));
 value=unwrap(await confirmVisitPlan(f.ctx,value.visit.id,{requestId:randomUUID(),revision:1,planRevisionId:value.visit.currentPlanId}));
 let confirmations=0;
 await finishVisitPreparation({save:async()=>value,confirm:async()=>{confirmations++;throw Error("must not confirm a confirmed revision");},install:()=>{},navigate:()=>{}});
 assert.equal(confirmations,0);assert.equal(unwrap(await readVisit(f.ctx,value.visit.id)).plans.length,2);
});
test("a refused confirmation leaves the saved draft addressable without claiming confirmation",async()=>{
 const f=await fixture();const navigated:VisitBundle[]=[];
 await assert.rejects(finishVisitPreparation({
  save:async()=>unwrap(await createVisit(f.ctx,{requestId:randomUUID(),accountId:f.account.id,subject:"Incomplete",plan:{...f.plan,attendees:[]}})),
  confirm:async draft=>unwrap(await confirmVisitPlan(f.ctx,draft.visit.id,{requestId:randomUUID(),revision:1,planRevisionId:draft.visit.currentPlanId})),
  install:()=>{throw Error("must not claim confirmation success");},navigate:value=>{navigated.push(value);},
 }));
 assert.equal(navigated.length,1);const current=unwrap(await readVisit(f.ctx,navigated[0].visit.id));assert.equal(current.visit.status,"draft");assert.equal(current.visit.confirmedPlanId,null);
});
