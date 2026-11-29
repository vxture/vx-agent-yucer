import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID as id } from "node:crypto";
import { readFile } from "node:fs/promises";
import { Client } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaAccountStore } from "./prisma-store";
import { emptyContent } from "../planning/plan-model";
const skip = !process.env.DATABASE_URL;

test("Postgres: global focus writes use service grants and roll back mixed-workspace or deleted batches", {skip}, async()=>{
  const pg=new Client({connectionString:process.env.DATABASE_URL});await pg.connect();
  const {PrismaClient}=await import("@prisma/client");
  const url=new URL(process.env.DATABASE_URL!);url.searchParams.set("options","-c role=yucer_svc");
  const prisma=new PrismaClient({adapter:new PrismaPg({connectionString:url.toString()})});
  const store=new PrismaAccountStore(async()=>prisma);
  const ws=id(), other=id(), a=id(), b=id(), gone=id();
  try {
    for (const [key,workspace,deleted] of [[a,ws,false],[b,other,false],[gone,ws,true]] as const)
      await pg.query("INSERT INTO yucer_core.account(id,workspace_id,account_no,name,deleted_at) VALUES($1,$2,$3,'Same name',CASE WHEN $4 THEN now() ELSE NULL END)",[key,workspace,key,deleted]);
    assert.deepEqual(await store.listFocusAccountIds(ws),[]);
    for(const unavailable of [b,gone,id()]) {
      await assert.rejects(store.setFocusAccounts(ws,[a,unavailable],true));
      assert.deepEqual(await store.listFocusAccountIds(ws),[]);
    }
    await store.setFocusAccounts(ws,[a,a],true);
    assert.deepEqual(await store.listFocusAccountIds(ws),[a]);
    assert.deepEqual(await store.listFocusAccountIds(other),[]);
    await store.setFocusAccounts(ws,[a],false);
    await store.setFocusAccounts(ws,[a],false);
    assert.deepEqual(await store.listFocusAccountIds(ws),[]);
    assert.equal((await pg.query("SELECT tier FROM yucer_core.account WHERE id=$1",[a])).rows[0].tier,"standard");
  } finally {
    await prisma.$disconnect();await pg.query("DELETE FROM yucer_core.account WHERE workspace_id=ANY($1::uuid[])",[[ws,other]]);await pg.end();
  }
});

test("Postgres: roster migration uses current effective releases across years, retaining immutable commitments", {skip},async()=>{
  const c=new Client({connectionString:process.env.DATABASE_URL});await c.connect();await c.query("BEGIN");
  try {
    const ws=id(), other=id();
    const accounts=Object.fromEntries(["current","old","draft","future","closed","cancelled","deleted","foreign"].map(key=>[key,id()]));
    for(const [name,key] of Object.entries(accounts)) await c.query("INSERT INTO yucer_core.account(id,workspace_id,account_no,name,deleted_at) VALUES($1,$2,$3,$4,CASE WHEN $5 THEN now() ELSE NULL END)",[key,name==="foreign"?other:ws,key,name,name==="deleted"]);
    const makePlan=async(year:number,states:{key:string;effective?:string;draft?:boolean;cancel?:boolean;close?:boolean}[])=>{
      const plan=id(),region=id();await c.query("INSERT INTO yucer_gtm.sales_plan(id,workspace_id,year) VALUES($1,$2,$3)",[plan,ws,year]);
      let no=0,version=0;
      for(const state of states){
        const revision=id(),content=emptyContent(year,[{id:region,divisionId:region,name:"Region",code:"R",included:true,reason:"",ownerSub:"ops",provinces:[]}],"CNY");
        content.targets.forEach(t=>t.target="1000");
        content.budgets=[{key:id(),accountId:accounts[state.key],name:state.key,tier:"standard",period:`Y${year}`,metric:"revenue",currency:"CNY",amount:"100",sourcePlanId:null,sourceReadAt:"",note:"Reviewed customer budget"}];
        await c.query("INSERT INTO yucer_gtm.sales_plan_revision(id,workspace_id,plan_id,content,created_by_sub) VALUES($1,$2,$3,$4,'ops')",[revision,ws,plan,JSON.stringify(content)]);
        if(state.draft)continue;
        await c.query("UPDATE yucer_gtm.sales_plan_revision SET state='sealed',version_no=$2,content_hash=$3,sealed_by_sub='ops',sealed_at=now() WHERE id=$1",[revision,++version,"a".repeat(64)]);
        const insert=async(kind:string,related:number|null,effective:string)=>c.query("INSERT INTO yucer_gtm.sales_plan_event(workspace_id,plan_id,event_no,kind,revision_id,related_event_no,recorded_at,effective_at,actor_sub,request_key,request_hash) VALUES($1,$2,$3,$4,$5,$6,now(),$7,'ops',$8,$9)",[ws,plan,++no,kind,revision,related,effective,id(),"b".repeat(64)]);
        await insert("release",null,state.effective??"2020-01-01");
        if(state.cancel)await insert("cancel",no,"2020-01-01");
        if(state.close)await insert("close",null,"2020-01-01");
      }
    };
    await makePlan(2026,[{key:"old",effective:"2019-01-01"},{key:"current"},{key:"future",effective:"2199-01-01"},{key:"draft",draft:true}]);
    await makePlan(2027,[{key:"current"}]);
    await makePlan(2028,[{key:"closed",close:true}]);
    await makePlan(2029,[{key:"cancelled",cancel:true}]);
    await makePlan(2030,[{key:"deleted"}]);
    await makePlan(2031,[{key:"foreign"}]);
    const before=(await c.query("SELECT content FROM yucer_gtm.sales_plan_revision WHERE workspace_id=$1 ORDER BY id",[ws])).rows;
    const ddl=await readFile(new URL("../../../../../deploy/database/ddl/incr/0143_global_focus_accounts.sql",import.meta.url),"utf8");
    await c.query(ddl.slice(ddl.indexOf("WITH current_release"),ddl.lastIndexOf("COMMIT;")));
    const selected=(await c.query("SELECT id FROM yucer_core.account WHERE workspace_id=$1 AND is_focus ORDER BY id",[ws])).rows.map(r=>r.id);
    assert.deepEqual(selected,[accounts.current]);
    assert.equal((await c.query("SELECT is_focus FROM yucer_core.account WHERE id=$1",[accounts.foreign])).rows[0].is_focus,false);
    assert.deepEqual((await c.query("SELECT content FROM yucer_gtm.sales_plan_revision WHERE workspace_id=$1 ORDER BY id",[ws])).rows,before);
  } finally {await c.query("ROLLBACK");await c.end();}
});
