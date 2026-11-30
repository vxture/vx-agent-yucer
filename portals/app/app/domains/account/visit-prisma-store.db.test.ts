import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { Client } from "pg";
import { permissionsForRoles } from "../../authz/catalog";
import { scopeAccountStore, scopePipelineStore } from "../../authz/scoped-stores";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { unwrap } from "../shared/result";
import { PrismaAccountStore } from "./prisma-store";
import { PrismaPipelineStore } from "../pipeline/prisma-store";
import { PrismaFieldStore } from "./field-prisma-store";
import { listInteractions } from "./field-service";
import { PrismaVisitStore } from "./visit-prisma-store";
import type { VisitReceipt } from "./visit-store";
import type { VisitPlanContent } from "./lib/visit";
import { createVisit, readVisit, confirmVisitPlan, saveVisitPlan, recordVisitFeedback,
  scheduleVisitAction, recordVisitActionResult, type VisitContext } from "./visit-service";

const skip=process.env.DATABASE_URL?false:"no DATABASE_URL";
async function fixture(work:(f:{ctx:VisitContext;pg:Client;plan:VisitPlanContent;accountId:string;otherAccountId:string;a:string;b:string;foreign:string;otherWorkspace:string})=>Promise<void>,store=new PrismaVisitStore()){
  const pg=new Client({connectionString:process.env.VISIT_TEST_ADMIN_URL??process.env.DATABASE_URL});await pg.connect();
  const workspaceId=randomUUID(),otherWorkspace=randomUUID(),accountId=randomUUID(),otherAccountId=randomUUID(),a=randomUUID(),b=randomUUID(),foreign=randomUUID(),sub="visit-db-owner";
  try{
    await pg.query("INSERT INTO local_authz.member(workspace_id,sub) VALUES($1,$2)",[workspaceId,sub]);
    await pg.query("INSERT INTO yucer_pipeline.stage_definition(workspace_id,stage_code,name,sort_order,default_probability) VALUES($1,'qualify','Qualification',1,10)",[workspaceId]);
    await pg.query("INSERT INTO yucer_core.account(id,workspace_id,account_no,name,status,owner_sub) VALUES($1,$2,'VIS-ACC-1','Visit customer','active',$3),($4,$2,'VIS-ACC-2','Other customer','active',$3)",[accountId,workspaceId,sub,otherAccountId]);
    await pg.query("INSERT INTO yucer_pipeline.opportunity(id,workspace_id,account_id,opportunity_no,name,owner_sub,requirement,stage,status,currency,forecast_category) VALUES($1,$2,$3,'VIS-OPP-A','Equipment',$4,'Pilot','qualify','open','CNY','pipeline'),($5,$2,$3,'VIS-OPP-B','Knowledge',$4,'Access','qualify','open','CNY','pipeline'),($6,$2,$7,'VIS-OPP-X','Other',$4,'Other','qualify','open','CNY','pipeline')",[a,workspaceId,accountId,sub,b,foreign,otherAccountId]);
    const ctx:VisitContext={workspaceId,sub,holder:{permissions:new Set(permissionsForRoles(["sales_leader"]))},entitlement:{...EMPTY_ENTITLEMENT,workspace_id:workspaceId,product:"yucer",tier:"enterprise"},store,
      accountStore:scopeAccountStore(new PrismaAccountStore(),{kind:"workspace"}),pipelineStore:scopePipelineStore(new PrismaPipelineStore(),{kind:"workspace"}),fieldStore:new PrismaFieldStore(),members:async()=>[{sub}]};
    const plan:VisitPlanContent={schemaVersion:1,opportunityIds:[a,b],goals:[{id:randomUUID(),text:"Confirm pilot",opportunityId:a,expectation:"mostly",expectedResult:"Named data contact"},{id:randomUUID(),text:"Explore access",opportunityId:b,expectation:"explore",expectedResult:"List access questions"}],attendees:[{contactId:null,externalName:"Named customer participant",roleAtTime:"to verify"}],plannedAt:"2026-12-10T06:00:00.000Z",timeZone:"Asia/Shanghai",durationMinutes:60,mode:"solo",partners:[],location:null};
    await work({ctx,pg,plan,accountId,otherAccountId,a,b,foreign,otherWorkspace});
  }finally{
    await pg.query("RESET ROLE");await pg.query("BEGIN");await pg.query("SET CONSTRAINTS ALL DEFERRED");
    for(const table of ["visit_command_receipt","visit_action_result","visit_action","visit_feedback_scope","visit_feedback_revision","visit_opportunity_scope","visit_plan_revision","visit","interaction_participant","interaction"])
      await pg.query(`DELETE FROM yucer_field.${table} WHERE workspace_id=$1`,[workspaceId]);
    await pg.query("DELETE FROM yucer_pipeline.opportunity WHERE workspace_id=$1",[workspaceId]);
    await pg.query("DELETE FROM yucer_pipeline.stage_definition WHERE workspace_id=$1",[workspaceId]);
    await pg.query("DELETE FROM yucer_core.account WHERE workspace_id=$1",[workspaceId]);
    await pg.query("DELETE FROM local_authz.member WHERE workspace_id=$1",[workspaceId]);
    await pg.query("COMMIT");await pg.end();
  }
}
const note=(revision:number,opportunityIds:string[])=>({requestId:randomUUID(),revision,occurredAt:"2026-01-02T06:00:00.000Z",channel:"visit",rawNote:"  Customer confirmed scope. Access remains unconfirmed.\n",attendees:[{contactId:null,externalName:"Named customer participant",roleAtTime:null}],opportunityIds});

test("real formal visit plans, one multi-deal source, correction, action and next draft persist across store instances",{skip},async()=>fixture(async f=>{
  let current=unwrap(await createVisit(f.ctx,{requestId:randomUUID(),accountId:f.accountId,subject:"Formal preparation",plan:f.plan}));
  current=unwrap(await confirmVisitPlan(f.ctx,current.visit.id,{requestId:randomUUID(),revision:current.visit.revision,planRevisionId:current.visit.currentPlanId}));
  assert.equal(current.plans.length,2);const confirmed=current.visit.confirmedPlanId;
  const input={...note(current.visit.revision,[f.a,f.b]),occurredAt:new Date().toISOString()};
  current=unwrap(await recordVisitFeedback(f.ctx,current.visit.id,input));
  assert.equal(current.feedback[0]!.planRevisionId,confirmed);assert.equal(current.feedback[0]!.interaction.rawNote,input.rawNote);
  assert.equal(current.feedback[0]!.interaction.opportunityId,null);
  const fieldCtx={...f.ctx,store:f.ctx.fieldStore!};
  assert.equal(unwrap(await listInteractions(fieldCtx,{opportunityId:f.a})).length,1);
  assert.equal(unwrap(await listInteractions(fieldCtx,{opportunityId:f.b})).length,1);
  assert.equal(unwrap(await listInteractions(fieldCtx,{accountId:f.accountId})).length,1);
  assert.deepEqual(await f.ctx.fieldStore!.listInteractions(f.ctx.workspaceId,{accountId:f.accountId,readableOpportunityIds:[f.a]}),[]);
  assert.deepEqual(await f.ctx.fieldStore!.listInteractions(f.ctx.workspaceId),[]);
  const again=unwrap(await recordVisitFeedback({...f.ctx,store:new PrismaVisitStore()},current.visit.id,input));
  assert.equal(again.replayed,true);assert.equal(again.receipt.id,current.receipt.id);
  assert.equal((await f.pg.query("SELECT count(*)::int AS n FROM yucer_field.interaction WHERE workspace_id=$1",[f.ctx.workspaceId])).rows[0].n,1);
  current=unwrap(await recordVisitFeedback(f.ctx,current.visit.id,{...note(current.visit.revision,[f.a]),correctsFeedbackId:current.visit.latestFeedbackId,rawNote:"Correction: only equipment scope confirmed"}));
  assert.equal(current.feedback.length,2);assert.equal(current.feedback[1]!.interaction.correctsInteractionId,current.feedback[0]!.interactionId);
  assert.equal(unwrap(await listInteractions(fieldCtx,{accountId:f.accountId})).length,1);
  assert.equal(unwrap(await listInteractions(fieldCtx,{opportunityId:f.a}))[0]!.id,current.feedback[1]!.interactionId);
  assert.deepEqual(unwrap(await listInteractions(fieldCtx,{opportunityId:f.b})),[]);
  assert.deepEqual(await f.ctx.fieldStore!.listInteractions(f.ctx.workspaceId,{readableOpportunityIds:[f.a]}),[]);
  assert.equal((await f.ctx.fieldStore!.lastContactAt(f.ctx.workspaceId,f.accountId))?.toISOString(),"2026-01-02T06:00:00.000Z");
  assert.equal((await f.ctx.fieldStore!.interactionCitations(f.ctx.workspaceId,current.feedback[0]!.interactionId))>=1,true);
  assert.equal((await saveVisitPlan(f.ctx,current.visit.id,{requestId:randomUUID(),revision:current.visit.revision,plan:f.plan})).ok,false);
  current=unwrap(await scheduleVisitAction(f.ctx,current.visit.id,{requestId:randomUUID(),revision:current.visit.revision,statement:"Obtain data sample",dueAt:"2026-12-10T06:00:00.000Z",opportunityId:f.a,feedbackRevisionId:current.visit.latestFeedbackId}));
  const result={requestId:randomUUID(),revision:current.visit.revision,actionId:current.actions[0]!.id,result:"Sample received for review",occurredAt:"2026-01-03T06:00:00.000Z"};
  current=unwrap(await recordVisitActionResult(f.ctx,current.visit.id,result));assert.equal(current.actions[0]!.status,"done");
  assert.equal(unwrap(await recordVisitActionResult(f.ctx,current.visit.id,result)).receipt.id,current.receipt.id);
  assert.equal((await f.pg.query("SELECT count(*)::int AS n FROM yucer_field.commitment WHERE workspace_id=$1",[f.ctx.workspaceId])).rows[0].n,0);
  const next=unwrap(await createVisit(f.ctx,{requestId:randomUUID(),accountId:f.accountId,subject:"Review sample",sourceVisitId:current.visit.id}));
  assert.equal(next.visit.status,"draft");assert.equal(next.visit.confirmedPlanId,null);assert.equal(next.visit.sourceVisitId,current.visit.id);
}));
test("database prevents cross-customer/workspace scope, frozen plan edits and unrelated feedback sources",{skip},async()=>fixture(async f=>{
  const current=unwrap(await createVisit(f.ctx,{requestId:randomUUID(),accountId:f.accountId,subject:"Database constraints",plan:f.plan}));
  await f.pg.query("SET ROLE yucer_svc");
  try{
    await assert.rejects(f.pg.query("INSERT INTO yucer_field.visit_opportunity_scope(workspace_id,visit_id,plan_revision_id,opportunity_id) VALUES($1,$2,$3,$4)",[f.ctx.workspaceId,current.visit.id,current.visit.currentPlanId,f.foreign]),/visit_opportunity_scope/);
    await assert.rejects(f.pg.query("INSERT INTO yucer_field.visit_opportunity_scope(workspace_id,visit_id,plan_revision_id,opportunity_id) VALUES($1,$2,$3,$4)",[f.otherWorkspace,current.visit.id,current.visit.currentPlanId,f.a]),/visit_opportunity_scope/);
    await assert.rejects(f.pg.query("UPDATE yucer_field.visit_plan_revision SET content='{}' WHERE id=$1",[current.visit.currentPlanId]),/permission denied/);
    await assert.rejects(f.pg.query("UPDATE yucer_field.visit SET account_id=$1 WHERE id=$2",[f.otherAccountId,current.visit.id]),/permission denied/);
    const original=await f.ctx.fieldStore!.recordInteraction(f.ctx.workspaceId,{accountId:f.otherAccountId,actorSub:f.ctx.sub,channel:"visit",occurredAt:new Date("2026-01-02T00:00:00Z"),rawNote:"Other customer",participants:[{externalName:"Other person"}]});
    await assert.rejects(f.pg.query("INSERT INTO yucer_field.visit_feedback_revision(workspace_id,visit_id,revision,interaction_id,created_by_sub) VALUES($1,$2,2,$3,$4)",[f.ctx.workspaceId,current.visit.id,original.id,f.ctx.sub]),/visit_feedback_source_scope/);
  }finally{await f.pg.query("RESET ROLE");}
  await f.pg.query("BEGIN");await f.pg.query("SET ROLE yucer_svc");
  try{
    const planId=randomUUID(),malformed={...f.plan,opportunityIds:[f.a,f.a],goals:[f.plan.goals[0]]};
    await f.pg.query("INSERT INTO yucer_field.visit_plan_revision(id,workspace_id,visit_id,revision,kind,content,created_by_sub) VALUES($1,$2,$3,2,'draft',$4,$5)",[planId,f.ctx.workspaceId,current.visit.id,JSON.stringify(malformed),f.ctx.sub]);
    await f.pg.query("INSERT INTO yucer_field.visit_opportunity_scope(workspace_id,visit_id,plan_revision_id,opportunity_id) VALUES($1,$2,$3,$4)",[f.ctx.workspaceId,current.visit.id,planId,f.a]);
    await assert.rejects(f.pg.query("COMMIT"),/visit_plan_scope_mismatch/);
  }finally{await f.pg.query("ROLLBACK");await f.pg.query("RESET ROLE");}
}));
test("real transaction receipt failure rolls back source and every derivative; retry creates exactly one",{skip},async()=>{
  class FailingStore extends PrismaVisitStore { fail=false;override async appendReceipt(receipt:VisitReceipt){if(this.fail)throw Error("injected_visit_receipt_failure");return super.appendReceipt(receipt);} }
  const store=new FailingStore();await fixture(async f=>{
    const creation={requestId:randomUUID(),accountId:f.accountId,subject:"Atomic source"};
    const created=await Promise.all([createVisit(f.ctx,creation),createVisit({...f.ctx,store:new PrismaVisitStore()},creation)]);
    const current=unwrap(created[0]!);assert.equal(current.visit.id,unwrap(created[1]!).visit.id);assert.equal(current.receipt.id,unwrap(created[1]!).receipt.id);
    store.fail=true;const input=note(1,[]);await assert.rejects(recordVisitFeedback(f.ctx,current.visit.id,input),/injected_visit_receipt_failure/);
    assert.equal((await f.pg.query("SELECT count(*)::int AS n FROM yucer_field.interaction WHERE workspace_id=$1",[f.ctx.workspaceId])).rows[0].n,0);
    assert.equal(unwrap(await readVisit(f.ctx,current.visit.id)).visit.revision,1);
    store.fail=false;const saved=unwrap(await recordVisitFeedback(f.ctx,current.visit.id,input));assert.equal(saved.feedback.length,1);
    const concurrent={requestId:randomUUID(),revision:saved.visit.revision,statement:"Prepare questions",dueAt:"2026-12-10T06:00:00.000Z",feedbackRevisionId:saved.visit.latestFeedbackId};
    const pair=await Promise.all([scheduleVisitAction(f.ctx,current.visit.id,concurrent),scheduleVisitAction({...f.ctx,store:new PrismaVisitStore()},current.visit.id,concurrent)]);
    assert.equal(unwrap(pair[0]!).actions.length,1);assert.equal(unwrap(pair[1]!).actions.length,1);
    assert.equal(unwrap(pair[0]!).receipt.id,unwrap(pair[1]!).receipt.id);
  },store);
});
