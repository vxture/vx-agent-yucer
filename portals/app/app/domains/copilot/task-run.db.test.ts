import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { PrismaTaskStore } from "./task-prisma-store";
import { PrismaTaskRunStore } from "./task-run-prisma-store";
import { getPrismaClient } from "../../lib/db";
import { TASK_RULE_VERSION } from "./lib/task-contract";
import { setTimeout as delay } from "node:timers/promises";
import { TaskStopRequested } from "./lib/task-run";
const skip = !process.env.DATABASE_URL;
const hash="a".repeat(64);
test("shared PG control serializes stop against answer commit and respects real service-role ownership", {skip,timeout:30000},async()=>{
  const p=await getPrismaClient();const roles=await p.$queryRaw<{role:string;super:boolean;bypass:boolean}[]>`SELECT current_user::text AS role,rolsuper AS super,rolbypassrls AS bypass FROM pg_roles WHERE rolname=current_user`;
  assert.equal(roles[0]!.role,"yucer_svc");assert.equal(roles[0]!.super,false);assert.equal(roles[0]!.bypass,false);
  const store=new PrismaTaskStore(),replica=new PrismaTaskRunStore(),scope={workspaceId:randomUUID(),actorSub:"cancel-fixture"};
  const admin=new Client({connectionString:process.env.TEST_ADMIN_DATABASE_URL});await admin.connect();
  try {
    const task=await store.create(scope,"Cancellation fixture",TASK_RULE_VERSION,[],randomUUID()),requestId=randomUUID();
    assert.equal((await store.runs.open(scope,task.id,requestId,hash)).acquired,true);
    assert.equal((await replica.open(scope,task.id,requestId,hash)).acquired,false);
    const turn=(await store.beginTurn(scope,task.id,1,requestId,"question",hash,TASK_RULE_VERSION))!;
    await store.runs.event(scope,task.id,requestId,{phase:"model"});
    const stopped=await replica.stop(scope,task.id,requestId,randomUUID());assert.equal(stopped!.status,"stop_requested");
    assert.equal((await replica.read({...scope,actorSub:"other"},task.id,requestId)),null);
    assert.equal((await replica.stop({...scope,workspaceId:randomUUID()},task.id,requestId,randomUUID())),null);
    await assert.rejects(store.finishTurn(scope,task.id,turn.id,{answer:"must not persist",tokens:4}),TaskStopRequested);
    let b=(await store.load(scope,task.id,true))!;assert.equal(b.turns[0]!.status,"running");assert.equal(b.task.revision,2);assert.equal(b.messages.length,1);
    await store.finishTurn(scope,task.id,turn.id,{errorCode:"request_interrupted",interrupted:true});
    assert.equal((await replica.read(scope,task.id,requestId))!.status,"interrupted");
    await assert.rejects(p.$executeRaw`UPDATE yucer_agent.agent_task_run SET status='running',finished_at=NULL WHERE task_id=${task.id}::uuid AND request_id=${requestId}::uuid`);
    await assert.rejects(p.$executeRaw`UPDATE yucer_agent.agent_task_turn SET artifacts='{}'::jsonb WHERE id=${turn.id}::uuid`);
    const next=randomUUID();await replica.open(scope,task.id,next,hash);b=(await store.load(scope,task.id,true))!;
    const nextTurn=(await store.beginTurn(scope,task.id,b.task.revision,next,"new",hash,TASK_RULE_VERSION))!;
    await store.finishTurn(scope,task.id,nextTurn.id,{answer:"fresh",tokens:4});assert.equal((await replica.stop(scope,task.id,next,randomUUID()))!.status,"succeeded");
    assert.equal(await store.finishTurn(scope,task.id,nextTurn.id,{errorCode:"request_interrupted",interrupted:true}),false);
    assert.equal((await store.load(scope,task.id,true))!.messages.filter(m=>m.role==="assistant").length,1);
    await assert.rejects(p.$executeRaw`INSERT INTO yucer_agent.agent_task_run(task_id,request_id,workspace_id,actor_sub,question_hash,turn_id) VALUES(${task.id}::uuid,${randomUUID()}::uuid,${scope.workspaceId}::uuid,${scope.actorSub},${hash},${nextTurn.id}::uuid)`);
    const failureId=randomUUID();await replica.open(scope,task.id,failureId,hash);const failureBase=(await store.load(scope,task.id,true))!;
    const failedTurn=(await store.beginTurn(scope,task.id,failureBase.task.revision,failureId,"failure race",hash,TASK_RULE_VERSION))!;
    await replica.stop(scope,task.id,failureId,randomUUID());await store.finishTurn(scope,task.id,failedTurn.id,{errorCode:"task_model_failed"});
    const failureFinal=(await store.load(scope,task.id,true))!;assert.equal(failureFinal.turns.at(-1)!.status,"interrupted");assert.equal(failureFinal.turns.at(-1)!.errorCode,"request_interrupted");
    const expired=randomUUID();
    await admin.query("INSERT INTO yucer_agent.agent_task_run(task_id,request_id,workspace_id,actor_sub,question_hash,status,events,sequence,finished_at) VALUES($1,$2,$3,$4,$5,'failed','[{\"phase\":\"model\",\"sequence\":1}]',1,now()-interval '31 days')",[task.id,expired,scope.workspaceId,scope.actorSub,hash]);
    await p.$executeRaw`SELECT yucer_agent.expire_agent_task_run_events()`;
    const retained=(await replica.read(scope,task.id,expired))!;assert.equal(retained.status,"failed");assert.equal(retained.sequence,1);assert.deepEqual(retained.events,[]);
    assert.equal((await replica.open(scope,task.id,expired,hash)).acquired,false);
    // Hold the exact sidecar row until both real service-role transactions are
    // queued. Test both lock orders, not timing-dependent Promise.race guesses.
    for (const first of ["stop", "answer"] as const) {
      const t=await store.create(scope,"Concurrent cancellation fixture",TASK_RULE_VERSION,[],randomUUID()),rid=randomUUID();
      await store.runs.open(scope,t.id,rid,hash);
      const turn=(await store.beginTurn(scope,t.id,1,rid,"race",hash,TASK_RULE_VERSION))!;
      await admin.query("BEGIN");
      await admin.query("SELECT 1 FROM yucer_agent.agent_task_run WHERE task_id=$1 AND request_id=$2 FOR UPDATE",[t.id,rid]);
      const queued=async(expected:number)=>{
        for(let n=0;n<200;n++) {
          await admin.query("SELECT pg_stat_clear_snapshot()");
          const rows=await admin.query("SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname=current_database() AND usename='yucer_svc' AND wait_event_type='Lock' AND query LIKE '%agent_task_run%'");
          if(rows.rows[0].n>=expected)return;
          await delay(5);
        }
        throw Error("race transactions did not queue");
      };
      const stop=()=>replica.stop(scope,t.id,rid,randomUUID());
      const answer=()=>store.finishTurn(scope,t.id,turn.id,{answer:"raced answer",tokens:4,forms:[{key:"raced",text:"private"}]});
      const one=(first==="stop"?stop():answer()).then(value=>({value}),error=>({error}));
      await queued(1);
      const two=(first==="stop"?answer():stop()).then(value=>({value}),error=>({error}));
      await queued(2);await admin.query("COMMIT");
      const [a,b]=await Promise.all([one,two]);
      if(first==="stop") {
        assert.ok("value" in a);assert.ok("error" in b && b.error instanceof TaskStopRequested);
        await store.finishTurn(scope,t.id,turn.id,{errorCode:"request_interrupted",interrupted:true});
      } else {assert.ok("value" in a && a.value===true);assert.ok("value" in b);}
      const final=(await store.load(scope,t.id,true))!;
      assert.equal(final.turns[0]!.status,first==="stop"?"interrupted":"succeeded");
      assert.equal(final.messages.filter(m=>m.role==="assistant").length,first==="stop"?0:1);
      assert.equal(final.drafts.length,first==="stop"?0:1);
      assert.equal((await replica.read(scope,t.id,rid))!.status,final.turns[0]!.status);
    }

  } finally {
    await admin.query("ROLLBACK");
    // Exact test workspace only; administrator-owned cleanup. Service has no delete grant.
    for(const table of ["agent_task_turn","agent_task_checkpoint","agent_task_draft","agent_task_reference","agent_task_session","agent_task","agent_message","agent_session"]) await admin.query(`DELETE FROM yucer_agent.${table} WHERE workspace_id=$1`,[scope.workspaceId]);
    await admin.end();
  }
});
