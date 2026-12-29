import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { getPrismaClient } from "../../lib/db";
import { PrismaAccountStore } from "../account/prisma-store";
import { PrismaPipelineStore } from "../pipeline/prisma-store";
import { PrismaFieldStore } from "../account/field-prisma-store";
import { PrismaDeliveryStore } from "../delivery/prisma-store";
import { scopeAccountStore, scopePipelineStore } from "../../authz/scoped-stores";
import { PERM_CODES } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { readBasicLookup } from "./basic-lookup-service";
import { readDeliveryRecord } from "./delivery-lookup-service";
import { basicLookupHttp } from "../../api/copilot/lookup/handler";
import type { LookupInput, LookupResult } from "./lib/basic-lookup";
const url = process.env.DATABASE_URL, skip = url ? false : "no DATABASE_URL";

test("real service-role read reliability across tenants, member scopes and fresh access changes", { skip }, async t => {
  const admin = new Client({ connectionString: process.env.TEST_ADMIN_DATABASE_URL ?? url }); await admin.connect();
  const service = new URL(url!); service.username = "yucer_svc"; service.password = ""; process.env.DATABASE_URL = service.href;
  const db = await getPrismaClient(), ws = randomUUID(), foreignWs = randomUUID();
  const a = randomUUID(), b = randomUUID(), foreign = randomUUID(), pool = randomUUID(), one = randomUUID(), two = randomUUID(), hidden = randomUUID(), foreignDeal = randomUUID(), project = randomUUID(), contract = randomUUID();
  const accounts = new PrismaAccountStore(), pipeline = new PrismaPipelineStore(), field = new PrismaFieldStore(), delivery = new PrismaDeliveryStore();
  const context = (workspaceId: string, sub: string, all = false) => {
    const scope = all ? { kind: "workspace" as const } : { kind: "own" as const, sub, accountIds: [] };
    return { workspaceId, sub, scope, holder: { permissions: new Set(PERM_CODES) }, entitlement: { ...EMPTY_ENTITLEMENT, product: "yucer", workspace_id: workspaceId, tier: "enterprise" as const }, accounts: scopeAccountStore(accounts, scope), pipeline: scopePipelineStore(pipeline, scope, sub), field: () => field, deliveryStore: () => delivery };
  };
  const alice = context(ws, "alice"), bob = context(ws, "bob"), manager = context(ws, "manager", true), outsider = context(foreignWs, "alice");
  const read = (ctx: typeof alice, input: LookupInput) => readBasicLookup(ctx, input);
  const found = (r: Awaited<ReturnType<typeof read>>) => { assert.ok(r.ok && r.result.state === "found", JSON.stringify(r)); return r.result; };
  const list = (r: Awaited<ReturnType<typeof read>>) => { assert.ok(r.ok && r.result.state === "list", JSON.stringify(r)); return r.result.page; };
  const compare = (r: Awaited<ReturnType<typeof read>>) => { assert.ok(r.ok && r.result.state === "comparison", JSON.stringify(r)); return r.result.comparison; };
  const tables = ["yucer_core.account", "yucer_core.person", "yucer_pipeline.opportunity", "yucer_pipeline.stage_definition", "yucer_field.commitment", "yucer_field.interaction", "yucer_delivery.project", "yucer_delivery.contract", "yucer_agent.agent_task"];
  const snapshot = async () => Object.fromEntries(await Promise.all(tables.map(async table => [table, (await admin.query(`SELECT COALESCE(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text),'[]'::jsonb) AS data FROM ${table} t WHERE workspace_id IN($1,$2)`, [ws, foreignWs])).rows[0].data])));
  try {
    const role = (await db.$queryRaw<Array<{ current_user: string; rolsuper: boolean; rolbypassrls: boolean }>>`SELECT current_user,rolsuper,rolbypassrls FROM pg_roles WHERE rolname=current_user`)[0]!;
    assert.equal(role.current_user, "yucer_svc"); assert.equal(role.rolsuper, false); assert.equal(role.rolbypassrls, false);
    await admin.query("INSERT INTO yucer_core.account(id,workspace_id,account_no,name,status,owner_sub) VALUES($1,$5,'ACC-0042','Same company','active','alice'),($2,$5,'ACC-0043','Same company','active','bob'),($3,$6,'ACC-0042','Foreign company','active','alice'),($4,$5,'ACC-0044','Unowned queue','prospect',NULL)", [a,b,foreign,pool,ws,foreignWs]);
    for(const workspaceId of [ws,foreignWs]) await admin.query("INSERT INTO yucer_pipeline.stage_definition(workspace_id,stage_code,name,sort_order,default_probability) VALUES($1,'qualify','Qualification',1,10)",[workspaceId]);
    await admin.query("INSERT INTO yucer_pipeline.opportunity(id,workspace_id,opportunity_no,name,account_id,stage,owner_sub,requirement,amount,currency) VALUES($1,$6,'OPP-00001','Alice pilot',$8,'qualify','alice','Alice need',0,'EUR'),($2,$6,'OPP-00002','Alice expansion',$8,'qualify','alice','Second need',NULL,'USD'),($3,$6,'OPP-00003','Bob pilot',$9,'qualify','bob','Bob need',1,'EUR'),($4,$7,'OPP-00001','Foreign pilot',$10,'qualify','alice','Foreign need',2,'CNY'),($5,$6,'OPP-00004','Bob on Alice account',$8,'qualify','bob','Shared-parent narrow test',3,'EUR')",[one,two,hidden,foreignDeal,randomUUID(),ws,foreignWs,a,b,foreign]);
    await admin.query("INSERT INTO yucer_delivery.project(id,workspace_id,project_no,name,account_id,opportunity_id,currency,status) VALUES($1,$3,'PRJ-ONE','Alice project',$4,$5,'EUR','active'),($2,$3,'PRJ-TWO','Bob project',$6,$7,'EUR','active')",[project,randomUUID(),ws,a,one,b,hidden]);
    await admin.query("INSERT INTO yucer_delivery.contract(id,workspace_id,contract_no,name,account_id,opportunity_id,currency,status) VALUES($1,$2,'CTR-ONE','Alice contract',$3,$4,'EUR','draft')",[contract,ws,a,one]);
    const person = await accounts.upsertContact(ws,a,{name:"Alice buyer",title:null,department:null,email:null,mobile:null,wechat:null,status:"active"}); assert.ok(person);
    const note = await field.recordInteraction(ws,{accountId:a,opportunityId:one,channel:"call",actorSub:"alice",occurredAt:new Date(),rawNote:"Alice original"});
    await field.createCommitment(ws,{accountId:a,opportunityId:one,direction:"we_owe",statement:"Alice promise",dueAt:new Date("2027-02-01")});
    const before = await snapshot();
    await t.test("interleaved and concurrent exact reads do not reuse another actor or workspace result", async () => {
      for(let round=0;round<3;round++) {
        const responses = await Promise.all([alice,bob,manager,outsider].map(ctx => read(ctx,{kind:"account",term:"ACC-0042"})));
        assert.equal(found(responses[0]!).record.id,a); assert.ok(responses[1]!.ok && responses[1]!.result.state==="missing"); assert.equal(found(responses[2]!).record.id,a); assert.equal(found(responses[3]!).record.id,foreign);
      }
      const results = await Promise.all([alice,bob,manager,outsider].map(ctx => read(ctx,{kind:"opportunity",term:"OPP-00001"})));
      assert.equal(found(results[0]!).record.id,one); assert.ok(results[1]!.ok && results[1]!.result.state==="missing"); assert.equal(found(results[2]!).record.id,one); assert.equal(found(results[3]!).record.id,foreignDeal);
    });
    await t.test("duplicate customer choices and scoped counts are limited to current original scope", async () => {
      const own=await read(alice,{kind:"account",term:"Same company"});assert.equal(found(own).record.id,a);
      const all=await read(manager,{kind:"account",term:"Same company"});assert.ok(all.ok&&all.result.state==="choose");assert.equal(all.result.candidates.length,2);
      assert.equal(list(await read(alice,{kind:"opportunity",mode:"list",term:""})).total,2);assert.equal(list(await read(bob,{kind:"opportunity",mode:"list",term:""})).total,2);assert.equal(list(await read(manager,{kind:"opportunity",mode:"list",term:""})).total,4);
      for(const ctx of [alice,bob])assert.equal(found(await read(ctx,{kind:"account",term:"ACC-0044"})).record.id,pool);
    });
    await t.test("same-customer comparison rechecks its parent and exact children for each identity",async()=>{
      const input:LookupInput={kind:"opportunity",mode:"compare",term:"ACC-0042",selections:[{term:"OPP-00001",id:one},{term:"OPP-00002",id:two}]};
      assert.ok(compare(await read(alice,input)).items.every(i=>i.state==="found"));assert.equal(compare(await read(bob,input)).state,"parent_missing");assert.ok(compare(await read(outsider,input)).items.every(i=>i.state==="missing"));
      const wrong=compare(await read(alice,{...input,selections:[{term:"OPP-00003",id:hidden},input.selections![1]!]}));assert.equal(wrong.items[0]!.state,"missing");assert.equal(wrong.items[1]!.state,"found");
    });
    await t.test("related and native delivery reads preserve current parent scope and original gates",async()=>{
      const contacts=found(await read(alice,{kind:"account",term:"ACC-0042",section:"contacts"}));assert.equal(contacts.related!.rows[0]!.id,person.id);
      assert.ok((await read(bob,{kind:"account",term:"ACC-0042",section:"contacts"})).ok);const hiddenResult=await read(bob,{kind:"account",term:"ACC-0042",section:"contacts"});assert.ok(hiddenResult.ok&&hiddenResult.result.state==="missing");
      const revenue=await read(alice,{kind:"project",term:"PRJ-ONE"});assert.equal(found(revenue).record.id,project);const denied=await read(bob,{kind:"project",term:"PRJ-ONE"});assert.ok(denied.ok&&denied.result.state==="missing");
      const noAssistant={...alice,holder:{permissions:new Set(PERM_CODES.filter(x=>x!=="copilot.use"))}};assert.deepEqual(await read(noAssistant,{kind:"contract",term:"CTR-ONE"}),{ok:false,error:"denied"});assert.equal(found(await readDeliveryRecord(noAssistant,{kind:"contract",term:"CTR-ONE"})).record.id,contract);
    });
    await t.test("fresh HTTP sessions preserve alternating identity, login expiry and access revocation",async()=>{
      let reads=0;const request=()=>new Request("http://localhost:4060/api/copilot/lookup",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({kind:"account",term:"ACC-0042"})});
      for(const ctx of [alice,bob,outsider,alice]){const response=await basicLookupHttp(request(),{session:async()=>({} as never),read:async(_session,input)=>{reads++;return readBasicLookup(ctx,input);}});assert.equal(response.status,200);assert.equal(response.headers.get("Cache-Control"),"private, no-store");const body=await response.json() as {result:LookupResult};if(ctx===bob)assert.equal(body.result.state,"missing");else{assert.equal(body.result.state,"found");if(body.result.state==="found")assert.equal(body.result.record.id,ctx===outsider?foreign:a);}}
      const expired=await basicLookupHttp(request(),{session:async()=>null,read:async()=>assert.fail("no expired read")});assert.equal(expired.status,401);
      const restricted={...alice,holder:{permissions:new Set(PERM_CODES.filter(x=>x!=="account.read"))}};const denied=await basicLookupHttp(request(),{session:async()=>({} as never),read:async(_session,input)=>readBasicLookup(restricted,input)});assert.equal(denied.status,403);assert.equal(reads,4);
    });
    assert.deepEqual(await snapshot(),before);
    await t.test("an ownership change is respected immediately on exact reads without stale candidates",async()=>{
      await admin.query("UPDATE yucer_core.account SET owner_sub='bob' WHERE id=$1",[a]);
      const old=await read(alice,{kind:"account",term:"ACC-0042",id:a});assert.ok(old.ok&&old.result.state==="missing");assert.equal(found(await read(bob,{kind:"account",term:"ACC-0042",id:a})).record.id,a);
      const oldChild=await read(alice,{kind:"contract",term:"CTR-ONE"});assert.ok(oldChild.ok&&oldChild.result.state==="missing");await admin.query("UPDATE yucer_core.account SET owner_sub='alice' WHERE id=$1",[a]);assert.equal(found(await read(alice,{kind:"account",term:"ACC-0042"})).record.id,a);
    });
    await t.test("a changed original source rejects continuation while other known facts remain readable",async()=>{
      const first=found(await read(alice,{kind:"opportunity",term:"OPP-00001",section:"interactions"})).related!;
      await field.recordInteraction(ws,{accountId:a,opportunityId:one,channel:"call",actorSub:"alice",occurredAt:new Date(),rawNote:"New correction",correctsInteractionId:note.id});
      const changed=found(await read(alice,{kind:"opportunity",term:"OPP-00001",section:"interactions",recordId:note.id,textOffset:0,version:first.version})).related!;assert.equal(changed.state,"changed");assert.deepEqual(changed.rows,[]);
      assert.equal(found(await read(alice,{kind:"opportunity",term:"OPP-00002"})).record.id,two);
    });
  } finally {
    for(const table of ["yucer_field.commitment","yucer_field.interaction","yucer_delivery.contract","yucer_delivery.project","yucer_pipeline.opportunity","yucer_pipeline.stage_definition","yucer_core.person","yucer_core.account"]) await admin.query(`DELETE FROM ${table} WHERE workspace_id IN($1,$2)`,[ws,foreignWs]);
    await db.$disconnect();await admin.end();
  }
});
