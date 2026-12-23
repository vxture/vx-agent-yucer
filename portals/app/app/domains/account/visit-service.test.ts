import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { permissionsForRoles } from "../../authz/catalog";
import { scopeAccountStore, scopePipelineStore } from "../../authz/scoped-stores";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { unwrap } from "../shared/result";
import { InMemoryPipelineStore, type OpportunityRecord } from "../pipeline/store";
import { InMemoryAccountStore } from "./store";
import { InMemoryFieldStore } from "./field-store";
import { listInteractions } from "./field-service";
import { InMemoryVisitStore, type VisitReceipt, type VisitRecord } from "./visit-store";
import type { VisitPlanContent } from "./lib/visit";
import { createVisit, readVisit, listVisits, saveVisitPlan, confirmVisitPlan, recordVisitFeedback,
  scheduleVisitAction, recordVisitActionResult, type VisitContext } from "./visit-service";

const WS=randomUUID(),ACTOR="visit-owner";
const permissionHolder={permissions:new Set(permissionsForRoles(["sales_leader"]))};
const basic={name:"Factory",region:null,province:null,industryId:null,segmentId:null,customerTypeId:null,customerSizeId:null,customerNatureId:null,creditCode:null,website:null,employeeCount:null,ownerSub:ACTOR};
function deal(accountId:string,ownerSub=ACTOR):OpportunityRecord{return {id:randomUUID(),workspaceId:WS,accountId,name:"Equipment diagnosis",opportunityNo:"OPP-01",ownerSub,planId:null,campaignId:null,territoryId:null,requirement:"Trace failures",stage:"qualify",forecastCategory:"pipeline",amount:null,probability:null,expectedCloseAt:null,closedAt:null,status:"open",currency:"CNY",sourceProjectId:null,createdAt:new Date(),contractTypeId:null,businessFormId:null};}
async function fixture(store=new InMemoryVisitStore()){
  const accountStore=new InMemoryAccountStore(),pipelineStore=new InMemoryPipelineStore(),fieldStore=new InMemoryFieldStore();
  const customer=await accountStore.createAccount(WS,basic),other=await accountStore.createAccount(WS,{...basic,name:"Other customer"});
  const a=deal(customer.id),b=deal(customer.id),foreign=deal(other.id);pipelineStore.seed([a,b,foreign]);
  const ctx:VisitContext={workspaceId:WS,sub:ACTOR,holder:permissionHolder,entitlement:{...EMPTY_ENTITLEMENT,workspace_id:WS,product:"yucer",tier:"enterprise"},store,
    accountStore:scopeAccountStore(accountStore,{kind:"workspace"}),pipelineStore:scopePipelineStore(pipelineStore,{kind:"workspace"}),fieldStore,members:async()=>[{sub:ACTOR},{sub:"colleague"}]};
  const plan:VisitPlanContent={schemaVersion:1,opportunityIds:[a.id,b.id],goals:[{id:randomUUID(),text:"Confirm pilot scope",opportunityId:a.id,expectation:"mostly",expectedResult:"Named data contact"},{id:randomUUID(),text:"Explore the access boundary",opportunityId:b.id,expectation:"explore",expectedResult:"List the unknown access checks"}],
    attendees:[{contactId:null,externalName:"Customer participant",roleAtTime:"to verify"}],plannedAt:"2026-12-10T06:00:00.000Z",timeZone:"Asia/Shanghai",durationMinutes:60,mode:"solo",partners:[],location:null};
  return {ctx,plan,customer,other,a,b,foreign,accountStore,pipelineStore,fieldStore};
}
const code=(r:{ok:boolean;violations?:{code:string}[]})=>r.ok?null:r.violations![0]!.code;
const feedback=(revision:number,opportunityIds:string[])=>({requestId:randomUUID(),revision,occurredAt:"2026-01-02T06:00:00.000Z",channel:"visit",rawNote:"  Customer supplied scope; access remains unconfirmed.\n",attendees:[{contactId:null,externalName:"Customer participant",roleAtTime:null}],opportunityIds});

test("formal plans freeze confirmed versions and feedback references one original across two opportunities",async()=>{
  const f=await fixture();let current=unwrap(await createVisit(f.ctx,{requestId:randomUUID(),accountId:f.customer.id,subject:"Pilot preparation",plan:f.plan}));
  assert.equal(current.visit.status,"draft");assert.equal((await f.fieldStore.listInteractions(WS)).length,0);
  current=unwrap(await confirmVisitPlan(f.ctx,current.visit.id,{requestId:randomUUID(),revision:current.visit.revision,planRevisionId:current.visit.currentPlanId}));
  assert.equal(current.visit.status,"scheduled");assert.equal(current.plans.length,2);const confirmed=current.visit.confirmedPlanId;
  const input={...feedback(current.visit.revision,[f.a.id,f.b.id]),occurredAt:new Date().toISOString()};
  current=unwrap(await recordVisitFeedback(f.ctx,current.visit.id,input));
  assert.equal(current.visit.status,"occurred");assert.equal(current.feedback[0]!.planRevisionId,confirmed);
  assert.equal(current.feedback[0]!.interaction.rawNote,input.rawNote);assert.equal(current.feedback[0]!.interaction.opportunityId,null);
  assert.equal((await f.fieldStore.listInteractions(WS,{readableOpportunityIds:[f.a.id,f.b.id]})).length,1);assert.deepEqual(current.feedback[0]!.opportunityIds,[f.a.id,f.b.id]);
  assert.equal(code(await saveVisitPlan(f.ctx,current.visit.id,{requestId:randomUUID(),revision:current.visit.revision,plan:{...f.plan,goals:[]}})),"visit_plan_frozen");
  const replay=unwrap(await recordVisitFeedback(f.ctx,current.visit.id,input));assert.equal(replay.replayed,true);assert.equal(replay.receipt.id,current.receipt.id);
  assert.equal((await f.fieldStore.listInteractions(WS,{readableOpportunityIds:[f.a.id,f.b.id]})).length,1);
  assert.equal(code(await recordVisitFeedback(f.ctx,current.visit.id,{...input,rawNote:"Changed"})),"visit_request_conflict");
});
test("no preparation is allowed for actual capture; corrections append and never create retrospective goals",async()=>{
  const f=await fixture();let current=unwrap(await createVisit(f.ctx,{requestId:randomUUID(),accountId:f.customer.id,subject:"Customer follow-up"}));
  current=unwrap(await recordVisitFeedback(f.ctx,current.visit.id,feedback(current.visit.revision,[])));
  assert.equal(current.feedback[0]!.planRevisionId,null);assert.equal(current.plans.length,0);
  const original=current.feedback[0]!;
  current=unwrap(await recordVisitFeedback(f.ctx,current.visit.id,{...feedback(current.visit.revision,[]),rawNote:"Correction with explicit source",correctsFeedbackId:original.id}));
  assert.equal(current.feedback.length,2);assert.equal(current.feedback[1]!.interaction.correctsInteractionId,original.interactionId);
  assert.equal(current.feedback[0]!.interaction.rawNote,original.interaction.rawNote);
  assert.equal(code(await saveVisitPlan(f.ctx,current.visit.id,{requestId:randomUUID(),revision:current.visit.revision,plan:f.plan})),"visit_plan_frozen");
});
test("a preparation confirmed after the actual occurrence cannot become a retrospective review baseline",async()=>{
  const f=await fixture();let current=unwrap(await createVisit(f.ctx,{requestId:randomUUID(),accountId:f.customer.id,subject:"Historical capture",plan:f.plan}));
  current=unwrap(await confirmVisitPlan(f.ctx,current.visit.id,{requestId:randomUUID(),revision:1,planRevisionId:current.visit.currentPlanId}));
  current=unwrap(await recordVisitFeedback(f.ctx,current.visit.id,feedback(current.visit.revision,[])));
  assert.ok(current.visit.confirmedPlanId);assert.equal(current.feedback[0]!.planRevisionId,null);
});
test("even an occurrence immediately before confirmation cannot borrow that later baseline",async()=>{
  const f=await fixture();let current=unwrap(await createVisit(f.ctx,{requestId:randomUUID(),accountId:f.customer.id,subject:"Exact temporal boundary",plan:f.plan}));
  current=unwrap(await confirmVisitPlan(f.ctx,current.visit.id,{requestId:randomUUID(),revision:current.visit.revision,planRevisionId:current.visit.currentPlanId}));
  const confirmed=current.plans.find(row=>row.id===current.visit.confirmedPlanId)!;
  current=unwrap(await recordVisitFeedback(f.ctx,current.visit.id,{...feedback(current.visit.revision,[]),occurredAt:new Date(confirmed.createdAt.getTime()-1).toISOString()}));
  assert.equal(current.feedback[0]!.planRevisionId,null,"no minute-wide tolerance can turn a later confirmation into prior evidence");
});
test("same-customer validation, goal scope and current scoped adapters reject unavailable relations",async()=>{
  const f=await fixture();
  assert.equal(code(await createVisit(f.ctx,{requestId:randomUUID(),accountId:f.customer.id,subject:"Mixed",plan:{...f.plan,opportunityIds:[f.foreign.id],goals:[]}})),"visit_scope_unavailable");
  assert.equal(code(await createVisit(f.ctx,{requestId:randomUUID(),accountId:f.customer.id,subject:"Wrong goal",plan:{...f.plan,opportunityIds:[]}})),"visit_goal_outside_scope");
  const current=unwrap(await createVisit(f.ctx,{requestId:randomUUID(),accountId:f.customer.id,subject:"Scoped",plan:f.plan}));
  const restricted={...f.ctx,pipelineStore:scopePipelineStore(f.pipelineStore,{kind:"own",sub:"another-owner",accountIds:[]})};
  assert.equal(code(await readVisit(restricted,current.visit.id)),"visit_scope_unavailable");
  assert.deepEqual(unwrap(await listVisits(restricted)),[]);
  const otherWorkspace={...f.ctx,workspaceId:randomUUID()};assert.equal(code(await readVisit(otherWorkspace,current.visit.id)),"permission_denied");
  const noWrite={...f.ctx,holder:{permissions:new Set(["account.read"] as const)}};
  assert.equal(code(await saveVisitPlan(noWrite,current.visit.id,{requestId:randomUUID(),revision:1,plan:f.plan})),"permission_denied");
});
test("optimistic concurrent writes and exact request identities protect immutable histories",async()=>{
  const f=await fixture(),request={requestId:randomUUID(),accountId:f.customer.id,subject:"Identity",plan:f.plan};
  const pair=await Promise.all([createVisit(f.ctx,request),createVisit(f.ctx,request)]);const initial=unwrap(pair[0]!);
  assert.equal(unwrap(pair[1]!).visit.id,initial.visit.id);assert.equal(unwrap(pair[1]!).replayed,true);
  const writes=await Promise.all([saveVisitPlan(f.ctx,initial.visit.id,{requestId:randomUUID(),revision:1,plan:f.plan}),saveVisitPlan(f.ctx,initial.visit.id,{requestId:randomUUID(),revision:1,plan:f.plan})]);
  assert.equal(writes.filter(row=>row.ok).length,1);assert.equal(writes.filter(row=>!row.ok).map(code)[0],"visit_conflict");
  assert.equal(unwrap(await readVisit(f.ctx,initial.visit.id)).plans.length,2);
});
test("a failed receipt rolls back original Interaction, participant, visit and feedback together",async()=>{
  class FailingStore extends InMemoryVisitStore { fail=false; override async appendReceipt(receipt:VisitReceipt){if(this.fail)throw Error("injected_receipt_failure");return super.appendReceipt(receipt);} }
  const store=new FailingStore(),f=await fixture(store),current=unwrap(await createVisit(f.ctx,{requestId:randomUUID(),accountId:f.customer.id,subject:"Atomic feedback"}));
  store.fail=true;const input=feedback(1,[]);await assert.rejects(recordVisitFeedback(f.ctx,current.visit.id,input),/injected_receipt_failure/);
  assert.equal((await f.fieldStore.listInteractions(WS)).length,0);assert.equal(unwrap(await readVisit(f.ctx,current.visit.id)).visit.revision,1);
  store.fail=false;assert.equal(unwrap(await recordVisitFeedback(f.ctx,current.visit.id,input)).feedback.length,1);
});
test("internal actions have their own results and a new visit is an explicit unconfirmed draft",async()=>{
  const f=await fixture();let current=unwrap(await createVisit(f.ctx,{requestId:randomUUID(),accountId:f.customer.id,subject:"Action source"}));
  current=unwrap(await recordVisitFeedback(f.ctx,current.visit.id,feedback(1,[])));
  current=unwrap(await scheduleVisitAction(f.ctx,current.visit.id,{requestId:randomUUID(),revision:current.visit.revision,statement:"Obtain the template",dueAt:"2026-12-10T06:00:00.000Z",feedbackRevisionId:current.visit.latestFeedbackId}));
  assert.equal(current.actions[0]!.status,"pending");assert.equal((await f.fieldStore.listCommitments(WS)).length,0);
  const input={requestId:randomUUID(),revision:current.visit.revision,actionId:current.actions[0]!.id,result:"Received the template for further review",occurredAt:"2026-01-03T06:00:00.000Z"};
  current=unwrap(await recordVisitActionResult(f.ctx,current.visit.id,input));assert.equal(current.actions[0]!.status,"done");
  assert.equal(unwrap(await recordVisitActionResult(f.ctx,current.visit.id,input)).receipt.id,current.receipt.id);
  const next=unwrap(await createVisit(f.ctx,{requestId:randomUUID(),accountId:f.customer.id,subject:"Review the template",sourceVisitId:current.visit.id}));
  assert.equal(next.visit.sourceVisitId,current.visit.id);assert.equal(next.visit.status,"draft");assert.equal(next.visit.confirmedPlanId,null);assert.equal(next.feedback.length,0);
});
test("shared raw feedback is deduplicated and requires all scopes even in an unfiltered account timeline",async()=>{
  const f=await fixture();let current=unwrap(await createVisit(f.ctx,{requestId:randomUUID(),accountId:f.customer.id,subject:"Shared source"}));
  current=unwrap(await recordVisitFeedback(f.ctx,current.visit.id,feedback(1,[f.a.id,f.b.id])));
  const fieldCtx={...f.ctx,store:f.fieldStore};
  assert.equal(unwrap(await listInteractions(fieldCtx,{opportunityId:f.a.id})).length,1);
  assert.equal(unwrap(await listInteractions(fieldCtx,{opportunityId:f.b.id})).length,1);
  assert.equal(unwrap(await listInteractions(fieldCtx,{accountId:f.customer.id})).length,1);
  f.pipelineStore.seed([{...f.b,ownerSub:"other-owner"}]);
  const restricted={...fieldCtx,pipelineStore:scopePipelineStore(f.pipelineStore,{kind:"own",sub:ACTOR,accountIds:[]})};
  assert.deepEqual(unwrap(await listInteractions(restricted,{opportunityId:f.a.id})),[]);
  assert.deepEqual(unwrap(await listInteractions(restricted,{accountId:f.customer.id,readableOpportunityIds:[f.a.id,f.b.id]})),[]);
  assert.deepEqual(unwrap(await listInteractions(restricted)),[]);
  assert.equal(current.feedback[0]!.interaction.rawNote,feedback(1,[]).rawNote);
  current=unwrap(await recordVisitFeedback(f.ctx,current.visit.id,{...feedback(current.visit.revision,[f.a.id]),occurredAt:"2026-01-01T06:00:00.000Z",correctsFeedbackId:current.visit.latestFeedbackId,rawNote:"Correction only for equipment"}));
  assert.equal(unwrap(await listInteractions(fieldCtx,{accountId:f.customer.id})).length,1);
  assert.equal(unwrap(await listInteractions(fieldCtx,{opportunityId:f.a.id}))[0]!.rawNote,"Correction only for equipment");
  assert.deepEqual(unwrap(await listInteractions(fieldCtx,{opportunityId:f.b.id})),[]);
  assert.deepEqual(unwrap(await listInteractions(restricted,{opportunityId:f.a.id})),[]);
  assert.equal(current.feedback.length,2);
  assert.equal((await f.fieldStore.lastContactAt(WS,f.customer.id))?.toISOString(),"2026-01-01T06:00:00.000Z");
});

test("opportunity visit lists filter real plan and feedback scope before the entry preview limit",async t=>{
  t.mock.timers.enable({apis:["Date"],now:new Date("2026-12-01T00:00:00.000Z")});
  class OrderedStore extends InMemoryVisitStore {
    sequence=0;
    override create(row:VisitRecord){const timestamp=new Date(Date.UTC(2026,11,1)+this.sequence++*1000);return super.create({...row,createdAt:timestamp,updatedAt:timestamp});}
  }
  const f=await fixture(new OrderedStore());
  const target=unwrap(await createVisit(f.ctx,{requestId:randomUUID(),accountId:f.customer.id,subject:"Earlier shared meeting",plan:f.plan}));
  for(let index=0;index<7;index++){
    unwrap(await createVisit(f.ctx,{requestId:randomUUID(),accountId:f.customer.id,subject:`Other topic ${index}`,plan:{...f.plan,opportunityIds:[f.b.id],goals:[]}}));
  }
  const all=unwrap(await listVisits(f.ctx,{accountId:f.customer.id}));
  assert.equal(all.slice(0,5).some(row=>row.id===target.visit.id),false);
  const matching=unwrap(await listVisits(f.ctx,{accountId:f.customer.id,opportunityId:f.a.id}));
  assert.deepEqual(matching.slice(0,5).map(row=>row.id),[target.visit.id]);
  const noPlan=unwrap(await createVisit(f.ctx,{requestId:randomUUID(),accountId:f.customer.id,subject:"Unplanned actual discussion"}));
  unwrap(await recordVisitFeedback(f.ctx,noPlan.visit.id,feedback(noPlan.visit.revision,[f.a.id])));
  assert.deepEqual(new Set(unwrap(await listVisits(f.ctx,{opportunityId:f.a.id})).map(row=>row.id)),new Set([target.visit.id,noPlan.visit.id]));
  assert.equal(unwrap(await listVisits(f.ctx,{accountId:f.customer.id,opportunityId:f.b.id})).some(row=>row.id===noPlan.visit.id),false);
});

test("opportunity visit filter requires visible same-customer targets and preserves customer-only visits",async()=>{
  const f=await fixture();
  const customerOnly=unwrap(await createVisit(f.ctx,{requestId:randomUUID(),accountId:f.customer.id,subject:"Customer relationship"}));
  assert.deepEqual(unwrap(await listVisits(f.ctx,{accountId:f.customer.id})).map(row=>row.id),[customerOnly.visit.id]);
  assert.deepEqual(unwrap(await listVisits(f.ctx,{accountId:f.customer.id,opportunityId:f.a.id})),[]);
  assert.equal(code(await listVisits(f.ctx,{accountId:f.customer.id,opportunityId:f.foreign.id})),"visit_scope_unavailable");
  assert.equal(code(await listVisits(f.ctx,{opportunityId:randomUUID()})),"visit_scope_unavailable");
  assert.equal(code(await listVisits(f.ctx,{accountId:f.customer.id,opportunityId:""})),"invalid_visit_input");
  const noPipeline={...f.ctx,holder:{permissions:new Set(["account.read"] as const)}};
  assert.equal(code(await listVisits(noPipeline,{accountId:f.customer.id,opportunityId:f.a.id})),"permission_denied");
  assert.equal(unwrap(await listVisits(noPipeline,{accountId:f.customer.id})).length,1);
  const deniedCustomer={...f.ctx,accountStore:scopeAccountStore(f.accountStore,{kind:"own",sub:"someone-else",accountIds:[]})};
  assert.equal(code(await listVisits(deniedCustomer,{opportunityId:f.a.id})),"not_found");
});

test("historical visit association stays relevant but cannot bypass whole-meeting revocation",async()=>{
  const f=await fixture();
  const initial=unwrap(await createVisit(f.ctx,{requestId:randomUUID(),accountId:f.customer.id,subject:"Scope changes",plan:f.plan}));
  unwrap(await saveVisitPlan(f.ctx,initial.visit.id,{requestId:randomUUID(),revision:initial.visit.revision,plan:{...f.plan,opportunityIds:[f.b.id],goals:[]}}));
  assert.deepEqual(unwrap(await listVisits(f.ctx,{opportunityId:f.a.id})).map(row=>row.id),[initial.visit.id]);
  f.pipelineStore.seed([{...f.b,ownerSub:"unreadable-owner"}]);
  const restricted={...f.ctx,pipelineStore:scopePipelineStore(f.pipelineStore,{kind:"own",sub:ACTOR,accountIds:[]})};
  assert.deepEqual(unwrap(await listVisits(restricted,{accountId:f.customer.id,opportunityId:f.a.id})),[]);
  assert.equal(code(await listVisits(restricted,{accountId:f.customer.id,opportunityId:f.b.id})),"visit_scope_unavailable");
});


test("quick draft requires customer and subject only and skips unrelated contact, member and opportunity lists", async () => {
  const f = await fixture();
  f.ctx.accountStore.listContacts = async () => assert.fail("no contact IDs means no contact roster lookup");
  f.ctx.members = async () => assert.fail("no partners means no remote member lookup");
  f.ctx.pipelineStore.listOpportunities = async () => assert.fail("a customer-only draft needs no pipeline list");
  const plan: VisitPlanContent = { schemaVersion: 1, opportunityIds: [], goals: [], attendees: [], plannedAt: null, timeZone: "Asia/Shanghai", durationMinutes: 60, mode: "solo", partners: [], location: null };
  const input = { requestId: randomUUID(), accountId: f.customer.id, subject: "Minimal draft", plan };
  const result = unwrap(await createVisit(f.ctx, input));
  assert.equal(result.visit.status, "draft"); assert.equal(result.visit.confirmedPlanId, null); assert.equal(result.visit.latestFeedbackId, null); assert.equal(result.visit.ownerSub, ACTOR); assert.deepEqual(result.plans[0]!.content, plan);
  assert.equal(unwrap(await createVisit(f.ctx, input)).visit.id, result.visit.id); assert.equal((await f.fieldStore.listInteractions(WS)).length, 0);
  assert.equal((await createVisit(f.ctx, { ...input, requestId: randomUUID(), accountId: randomUUID() })).ok, false);
});
