import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { getPrismaClient } from "../../lib/db";
import { PrismaAccountStore } from "../account/prisma-store";
import { PrismaPipelineStore } from "../pipeline/prisma-store";
import { PrismaFieldStore } from "../account/field-prisma-store";
import { scopeAccountStore, scopePipelineStore } from "../../authz/scoped-stores";
import { permissionsForRoles } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { readBasicLookup } from "./basic-lookup-service";
import type { LookupInput } from "./lib/basic-lookup";
const url = process.env.DATABASE_URL, skip = url ? false : "no DATABASE_URL";

test("real service-role same-customer opportunity comparison keeps exact scope and original facts without writes", { skip }, async t => {
  const admin = new Client({ connectionString: process.env.TEST_ADMIN_DATABASE_URL ?? url }); await admin.connect();
  const service = new URL(url!); service.username = "yucer_svc"; service.password = ""; process.env.DATABASE_URL = service.href;
  const db = await getPrismaClient(), ws = randomUUID(), foreignWs = randomUUID(), a = randomUUID(), b = randomUUID(), foreign = randomUUID(), one = randomUUID(), two = randomUUID(), hidden = randomUUID(), otherCustomer = randomUUID();
  const accounts = new PrismaAccountStore(), pipeline = new PrismaPipelineStore(), field = new PrismaFieldStore();
  const ctx = { workspaceId: ws, sub: "qa", holder: { permissions: new Set(permissionsForRoles(["sales_leader"])) }, entitlement: { ...EMPTY_ENTITLEMENT, product: "yucer", workspace_id: ws, tier: "enterprise" as const }, accounts, pipeline, field: () => field };
  const own = { ...ctx, accounts: scopeAccountStore(accounts, { kind: "own", sub: "qa", accountIds: [] }), pipeline: scopePipelineStore(pipeline, { kind: "own", sub: "qa", accountIds: [] }, "qa") };
  const selections = [{ term: "OPP-00034", id: one }, { term: "OPP-00035", id: two }];
  const read = async (extra: Partial<LookupInput> = {}, context: Parameters<typeof readBasicLookup>[0] = own) => { const r = await readBasicLookup(context, { mode: "compare", kind: "opportunity", term: "ACC-0042", ...extra }); assert.ok(r.ok && r.result.state === "comparison", JSON.stringify(r)); return r.result.comparison; };
  const tables = ["yucer_core.account", "yucer_core.person", "yucer_pipeline.opportunity", "yucer_pipeline.stage_definition", "yucer_pipeline.opportunity_contact", "yucer_pipeline.competitor", "yucer_pipeline.opportunity_competitor", "yucer_field.commitment", "yucer_field.interaction", "yucer_agent.agent_task"];
  const snapshot = async () => Object.fromEntries(await Promise.all(tables.map(async table => [table, (await admin.query(`SELECT COALESCE(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text),'[]'::jsonb) AS data FROM ${table} t WHERE workspace_id=$1`, [ws])).rows[0].data])));
  try {
    assert.equal((await db.$queryRaw<Array<{ current_user: string }>>`SELECT current_user`)[0]!.current_user, "yucer_svc");
    await admin.query("INSERT INTO yucer_core.account(id,workspace_id,account_no,name,status,owner_sub) VALUES($1,$4,'ACC-0042','Comparison QA','active','qa'),($2,$4,'ACC-0043','Comparison QA','active','other'),($3,$5,'ACC-0042','Foreign','active','qa')", [a,b,foreign,ws,foreignWs]);
    await admin.query("INSERT INTO yucer_pipeline.stage_definition(id,workspace_id,stage_code,name,sort_order,default_probability) VALUES($1,$2,'qualify','QA qualification',1,10)",[randomUUID(),ws]);
    await admin.query("INSERT INTO yucer_pipeline.opportunity(id,workspace_id,opportunity_no,name,account_id,stage,owner_sub,requirement,amount,currency,status,probability,expected_close_at) VALUES($1,$5,'OPP-00034','Same pilot',$6,'qualify','qa','Known one',0,'EUR','lost',0,NULL),($2,$5,'OPP-00035','Same pilot',$6,'qualify','qa','Known two',NULL,'USD','won',NULL,'2027-01-16'),($3,$5,'OPP-00036','Same pilot',$6,'qualify','other','Hidden',99,'EUR','open',50,NULL),($4,$5,'OPP-00037','Other customer',$7,'qualify','qa','Foreign parent',1,'EUR','open',NULL,NULL)",[one,two,hidden,otherCustomer,ws,a,b]);
    for (let i=0;i<10;i++) await admin.query("INSERT INTO yucer_pipeline.opportunity(id,workspace_id,opportunity_no,name,account_id,stage,owner_sub,requirement) VALUES($1,$2,$3,$4,$5,'qualify','qa','Known')",[randomUUID(),ws,`OPP-${String(100+i).padStart(5,"0")}`,`Additional ${i}`,a]);
    const person = await accounts.upsertContact(ws,a,{ name:"Shared buyer",title:null,department:null,email:null,mobile:null,wechat:null,status:"active" });
    assert.ok(person);
    await accounts.setOpportunityContact(ws,one,person.id,{ buyingRole:"economic",influence:0,isPrimary:true,stance:"supporter" });
    await accounts.setOpportunityContact(ws,two,person.id,{ buyingRole:"user",influence:null,isPrimary:false,stance:"antagonist" });
    for (const [id,statement] of [[one,"Only one promise"],[two,"Only two promise"],[hidden,"PRIVATE promise"],[null,"Customer-level promise"]] as const) await field.createCommitment(ws,{accountId:a,opportunityId:id,direction:"we_owe",statement,dueAt:new Date("2027-02-01")});
    const rival=await pipeline.createCompetitor(ws,{name:"QA rival",aliases:[]});
    for(const id of [one,two,hidden]) await pipeline.appendCompetitorEntry(ws,id,{competitorId:rival.id,isIncumbent:id===one,present:id===one,interactionId:null,authorSub:"qa",source:"manual",proposalId:null});
    const raw="Original one "+"ABC".repeat(900),note=await field.recordInteraction(ws,{accountId:a,opportunityId:one,channel:"call",actorSub:"qa",occurredAt:new Date(),rawNote:raw});
    const before=await snapshot();
    await t.test("same-name customer selection happens before children and remains conjunctive",async()=>{const p=await read({term:"Comparison QA"},ctx);assert.equal(p.state,"choose_parent");assert.equal(p.candidates!.length,2);assert.deepEqual(p.items,[]);assert.equal((await read({term:"Comparison QA",id:b})).state,"parent_missing");assert.equal((await read({id:foreign})).state,"parent_missing");});
    await t.test("selection pages include all original visible terminal states and no hidden deal",async()=>{const first=await read();assert.equal(first.total,12);assert.equal(first.rows.length,10);const next=await read({offset:10,version:first.version});assert.equal(next.rows.length,2);assert.equal(new Set([...first.rows,...next.rows].map(r=>r.id)).size,12);assert.doesNotMatch(JSON.stringify(first),/Hidden|PRIVATE/);});
    await t.test("recorded currencies zero NULL probability and expected date survive exact comparison",async()=>{const p=await read({selections});assert.equal(p.items[0]!.record!.amount,0);assert.equal(p.items[0]!.record!.probability,0);assert.equal(p.items[0]!.record!.status,"lost");assert.equal(p.items[1]!.record!.amount,null);assert.equal(p.items[1]!.record!.currency,"USD");assert.equal(p.items[1]!.record!.probability,null);assert.equal(p.items[1]!.record!.expectedCloseAt,"2027-01-16");assert.equal(p.items[0]!.record!.stage,"QA qualification");});
    await t.test("same-name deal choice and wrong customer or hidden id retain the other readable result",async()=>{const p=await read({selections:[{term:"Same pilot"},selections[1]!]});assert.equal(p.items[0]!.state,"choose");assert.equal(p.items[0]!.candidates!.length,2);for(const id of [hidden,otherCustomer,randomUUID()]){const q=await read({selections:[{term:id,id},selections[1]!]});assert.equal(q.items[0]!.state,"missing");assert.equal(q.items[1]!.state,"found");}});
    await t.test("commitments roles competition and source links remain per opportunity",async()=>{for(const section of ["commitments","buying_roles","competition"] as const){const p=await read({selections,section});for(const item of p.items){assert.equal(item.related!.total,1);assert.equal(item.related!.rows[0]!.source.opportunity!.id,item.record!.id);assert.equal(item.related!.rows[0]!.source.accountId,a);assert.equal(item.related!.rows[0]!.source.href,`/pipeline/${item.record!.id}`);}assert.doesNotMatch(JSON.stringify(p),/PRIVATE|Customer-level promise/);}});
    await t.test("customer roster stays labelled and original text continues with a version",async()=>{const contacts=await read({selections:[selections[0]!],section:"contacts"});assert.equal(contacts.items[0]!.related!.scope,"customer_roster");const first=(await read({selections:[selections[0]!],section:"interactions"})).items[0]!.related!;let output="",offset=0;while(true){const part=(await read({selections:[selections[0]!],section:"interactions",recordId:note.id,textOffset:offset,version:first.version})).items[0]!.related!.rows[0]!.text!;assert.equal(part.offset,output.length);output+=part.value;if(part.nextOffset===null)break;offset=part.nextOffset;}assert.equal(output,raw);});
    assert.deepEqual(await snapshot(),before);
    await t.test("an actual changed source invalidates selection pagination",async()=>{const first=await read();await admin.query("UPDATE yucer_pipeline.opportunity SET name='Changed' WHERE id=$1",[one]);const p=await read({offset:10,version:first.version});assert.equal(p.state,"changed");assert.deepEqual(p.rows,[]);});
  } finally {
    for(const table of ["yucer_pipeline.opportunity_competitor","yucer_field.commitment","yucer_field.interaction","yucer_pipeline.opportunity_contact","yucer_pipeline.opportunity","yucer_pipeline.competitor","yucer_pipeline.stage_definition","yucer_core.person","yucer_core.account"]) await admin.query(`DELETE FROM ${table} WHERE workspace_id IN($1,$2)`,[ws,foreignWs]);
    await db.$disconnect();await admin.end();
  }
});
