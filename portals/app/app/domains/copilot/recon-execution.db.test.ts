import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { PERM_CODES } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import type { AppSession } from "../../(app)/lib/session";
import { getAccountStore, getSignalStore, getPipelineStore } from "../shared/registry";
import { PrismaTaskStore } from "./task-prisma-store";
import { PrismaCopilotStore } from "./prisma-store";
import { TASK_RULE_VERSION } from "./lib/task-contract";
import { mergeForm, type FormModule } from "./lib/business-form";
import { businessBindings } from "../../api/copilot/tasks/business";
import { readTaskSource } from "../../api/copilot/tasks/context";
import { writeBusinessForm } from "./execution-domain";
import { proposeExecution, grantExecution, executeStep, type ExecutionContext } from "./execution-service";
import type { TaskContext } from "./task-service";
import { runArdaSync } from "../../platform/arda/sync";
import type { ArdaFactSource } from "../../platform/arda/port";
const skip=process.env.DATABASE_URL?false:"no DATABASE_URL";
async function fixture(work:(f:Awaited<ReturnType<typeof setup>>)=>Promise<void>){
  const f=await setup();
  try{await work(f);}finally{
    for(const table of ["agent_execution_receipt","agent_execution_grant","agent_execution_step","agent_task_turn","agent_task_checkpoint","agent_task_draft","agent_task_session","agent_task_reference","agent_task","agent_message","agent_session"])await f.pg.query(`DELETE FROM yucer_agent.${table} WHERE workspace_id=$1`,[f.session.workspaceId]);
    for(const table of ["lead","signal"])await f.pg.query(`DELETE FROM yucer_pipeline.${table} WHERE workspace_id=$1`,[f.session.workspaceId]);
    await f.pg.query("DELETE FROM yucer_gtm.campaign_execution WHERE workspace_id=$1",[f.session.workspaceId]);
    await f.pg.query("DELETE FROM yucer_gtm.campaign WHERE workspace_id=$1",[f.session.workspaceId]);
    await f.pg.end();
  }
}
async function setup(){
  const pg=new Client({connectionString:process.env.TEST_ADMIN_DATABASE_URL??process.env.DATABASE_URL});await pg.connect();
  const session={workspaceId:randomUUID(),user:{sub:"recon-owner"},scope:{kind:"workspace"},authz:{permissions:new Set(PERM_CODES)},entitlement:{...EMPTY_ENTITLEMENT,product:"yucer",tier:"enterprise"},stores:{account:()=>getAccountStore(),pipeline:()=>getPipelineStore(),signal:()=>getSignalStore()}} as unknown as AppSession;
  session.entitlement.workspace_id=session.workspaceId;
  const scope={workspaceId:session.workspaceId,actorSub:session.user.sub},store=new PrismaTaskStore(),source=(o:Parameters<typeof readTaskSource>[1])=>readTaskSource(session,o);
  const task:TaskContext={...scope,sub:scope.actorSub,holder:session.authz,entitlement:session.entitlement,store,sessions:new PrismaCopilotStore(),source,refresh:async()=>task,business:businessBindings(session,source)};
  const record=await store.create(scope,"Recon native work",TASK_RULE_VERSION,[],randomUUID());
  const ctx:ExecutionContext={task,sessionHash:"a".repeat(64),write:(...args)=>writeBusinessForm(session,...args)};
  async function step(module:FormModule,fields:Record<string,unknown>,targetId:string|null=null){
    const form=await task.business!.prepare(mergeForm(null,module,targetId,fields)),latest=(await store.load(scope,record.id,true))!;
    const key=randomUUID();await store.mutate(scope,record.id,latest.task.revision,{ruleVersion:TASK_RULE_VERSION,draft:{key,contractVersion:"business-form/1",text:JSON.stringify(form)}});
    const draft=(await store.load(scope,record.id,true))!.drafts.find(d=>d.key===key)!;
    const proposal=await proposeExecution(ctx,record.id,{key,draftId:draft.id,operation:"save"});
    const grant=await grantExecution(ctx,record.id,{stepIds:[proposal.id],confirmedIds:[proposal.id],mode:"ask_always"});
    return {stepId:proposal.id,grantId:grant.id};
  }
  return {pg,session,scope,store,record,ctx,step};
}
test("recon campaign, execution and lead saves each commit a receipt and replay the same business object",{skip},()=>fixture(async f=>{
  const campaignStep=await f.step("campaign",{campaignNo:"CAM-RCE",name:"Sector exchange",currency:"CNY",budgetAmount:12000});
  const campaign=await executeStep(f.ctx,f.record.id,campaignStep);
  assert.deepEqual(await executeStep(f.ctx,f.record.id,campaignStep),campaign);
  const object=(campaign.result as {object:{id:string}}).object;
  const action=await f.step("execution",{campaignId:object.id,title:"Confirm participants",actionType:"event",status:"pending",dueAt:"2026-12-01"});
  const receipt=await executeStep(f.ctx,f.record.id,action);
  assert.deepEqual(await executeStep(f.ctx,f.record.id,action),receipt);
  await f.pg.query("UPDATE yucer_gtm.campaign SET status='running' WHERE id=$1",[object.id]);
  const lead=await f.step("lead",{companyName:"North Systems",subject:"Site expansion",campaignId:object.id,summary:"Validated requirement"});
  const saved=await executeStep(f.ctx,f.record.id,lead);
  assert.deepEqual(await executeStep(f.ctx,f.record.id,lead),saved);
  const rows=await f.pg.query("SELECT campaign_id,subject FROM yucer_pipeline.lead WHERE workspace_id=$1",[f.session.workspaceId]);
  assert.equal(rows.rowCount,1);assert.equal(rows.rows[0].campaign_id,object.id);assert.equal(rows.rows[0].subject,"Site expansion");
  assert.equal((await f.pg.query("SELECT count(*)::int AS n FROM yucer_agent.agent_execution_receipt WHERE workspace_id=$1",[f.session.workspaceId])).rows[0].n,3);
}));
test("receipt failure rolls native lead back; source changes stop a previously approved edit",{skip},()=>fixture(async f=>{
  const lead=await f.step("lead",{companyName:"North Systems",subject:"Separate project"});
  const fail={...f.ctx,write:async(...args:Parameters<NonNullable<ExecutionContext["write"]>>)=>{await f.ctx.write!(...args);throw Error("receipt_path_failed");}};
  await assert.rejects(executeStep(fail,f.record.id,lead),/receipt_path_failed/);
  assert.equal((await f.pg.query("SELECT count(*)::int n FROM yucer_pipeline.lead WHERE workspace_id=$1",[f.session.workspaceId])).rows[0].n,0);
  assert.equal((await f.pg.query("SELECT count(*)::int n FROM yucer_agent.agent_execution_receipt WHERE workspace_id=$1",[f.session.workspaceId])).rows[0].n,0);
  const id=randomUUID();await f.pg.query("INSERT INTO yucer_gtm.campaign(id,workspace_id,campaign_no,name,currency) VALUES($1,$2,'CAM-BASE','Original','CNY')",[id,f.session.workspaceId]);
  const change=await f.step("campaign",{name:"Reviewed change"},id);
  await f.pg.query("UPDATE yucer_gtm.campaign SET name='Newer human change' WHERE id=$1",[id]);
  await assert.rejects(executeStep(f.ctx,f.record.id,change),/source_changed/);
  assert.equal((await f.pg.query("SELECT name FROM yucer_gtm.campaign WHERE id=$1",[id])).rows[0].name,"Newer human change");
}));
test("real sync commits a replay and new fact atomically, rolls an invalid page back, then recovers",{skip},()=>fixture(async f=>{
  const oldTier=process.env.MOCK_TIER;process.env.MOCK_TIER="business";
  const fact=(sourceRef:string,signalType="funding")=>({source:"arda",sourceRef,signalType,subject:"Fact",detectedAt:new Date("2026-11-29T00:00:00Z")});
  const source=(signals:unknown[]):ArdaFactSource=>({configured:true,fetchSignals:async()=>({signals:signals as never[],unmapped:0,asOf:null,fetchedAt:new Date()})});
  const run=(signals:unknown[])=>runArdaSync({workspaces:[{workspaceId:f.session.workspaceId,tenantId:"local-test"}],source:source(signals),recordRun:async()=>{}});
  try{
    assert.equal((await run([fact("first")])).recorded,1);
    const mixed=await run([fact("first"),fact("second")]);assert.equal(mixed.recorded,1);assert.equal(mixed.duplicates,1);
    assert.equal((await run([fact("third"),fact("bad","invalid")])).status,"failed");
    assert.equal((await f.pg.query("SELECT count(*)::int n FROM yucer_pipeline.signal WHERE workspace_id=$1",[f.session.workspaceId])).rows[0].n,2);
    assert.equal((await run([fact("third"),fact("fourth")])).recorded,2);
  }finally{if(oldTier===undefined)delete process.env.MOCK_TIER;else process.env.MOCK_TIER=oldTier;}
}));
