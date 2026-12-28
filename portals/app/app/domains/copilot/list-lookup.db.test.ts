import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { getPrismaClient } from "../../lib/db";
import { PrismaAccountStore } from "../account/prisma-store";
import { PrismaPipelineStore } from "../pipeline/prisma-store";
import { scopeAccountStore, scopePipelineStore } from "../../authz/scoped-stores";
import { permissionsForRoles } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { readBasicLookup } from "./basic-lookup-service";
import type { LookupInput } from "./lib/basic-lookup";
const url = process.env.DATABASE_URL, skip = url ? false : "no DATABASE_URL";

test("real service-role list reads return complete authorized counts, mixed-currency totals and source-bound pages without writes", { skip }, async t => {
  const admin = new Client({ connectionString: process.env.TEST_ADMIN_DATABASE_URL ?? url }); await admin.connect();
  const service = new URL(url!); service.username = "yucer_svc"; service.password = ""; process.env.DATABASE_URL = service.href;
  const prisma = await getPrismaClient(), ws = randomUUID(), foreignWs = randomUUID(), account = randomUUID(), hidden = randomUUID(), foreign = randomUUID();
  const accounts = new PrismaAccountStore(), pipeline = new PrismaPipelineStore();
  const ctx = { workspaceId: ws, sub: "qa", holder: { permissions: new Set(permissionsForRoles(["sales_leader"])) }, entitlement: { ...EMPTY_ENTITLEMENT, product: "yucer", workspace_id: ws, tier: "enterprise" as const }, accounts, pipeline };
  const read = async (input: Partial<LookupInput> = {}, context: Parameters<typeof readBasicLookup>[0] = ctx) => {
    const reply = await readBasicLookup(context, { kind: "opportunity", mode: "list", term: "", ...input });
    assert.ok(reply.ok && reply.result.state === "list", JSON.stringify(reply)); return reply.result.page;
  };
  try {
    assert.equal((await prisma.$queryRaw<Array<{ current_user: string }>>`SELECT current_user`)[0]!.current_user, "yucer_svc");
    await admin.query("INSERT INTO yucer_core.account(id,workspace_id,account_no,name,status,owner_sub,tier) VALUES($1,$4,'ACC-0042','List QA','active','qa','key'),($2,$4,'ACC-0043','List QA','active','other','standard'),($3,$5,'ACC-0042','Foreign','active','qa','key')", [account, hidden, foreign, ws, foreignWs]);
    await admin.query("INSERT INTO yucer_pipeline.stage_definition(id,workspace_id,stage_code,name,sort_order,default_probability,is_won,is_terminal) VALUES($1,$3,'qualify','QA Qualified',1,10,false,false),($2,$3,'won','QA Won',2,100,true,true)", [randomUUID(), randomUUID(), ws]);
    for (let i = 0; i < 26; i++) await admin.query("INSERT INTO yucer_pipeline.opportunity(id,workspace_id,opportunity_no,name,account_id,stage,owner_sub,requirement,amount,currency,status) VALUES($1,$2,$3,$4,$5,'qualify','qa','Known',$6,$7,'open')", [randomUUID(), ws, `OPP-${String(100 + i).padStart(5, "0")}`, `List Pilot ${i}`, account, i === 25 ? null : i === 0 ? 0 : '0.10', i === 25 ? 'USD' : 'CNY']);
    await admin.query("INSERT INTO yucer_pipeline.opportunity(id,workspace_id,opportunity_no,name,account_id,stage,owner_sub,requirement,amount,currency,status) VALUES($1,$3,'OPP-00998','Hidden Pilot',$4,'qualify','other','Private',999,'EUR','open'),($2,$3,'OPP-00999','Won Pilot',$5,'won','qa','Known',1.25,'EUR','won')", [randomUUID(), randomUUID(), ws, hidden, account]);
    const own = { ...ctx, accounts: scopeAccountStore(accounts, { kind: "own", sub: "qa", accountIds: [] }), pipeline: scopePipelineStore(pipeline, { kind: "own", sub: "qa", accountIds: [] }, "qa") };
    const counts = async () => (await admin.query("SELECT (SELECT count(*) FROM yucer_core.account WHERE workspace_id=$1)::int AS accounts,(SELECT count(*) FROM yucer_pipeline.opportunity WHERE workspace_id=$1)::int AS deals,(SELECT count(*) FROM yucer_pipeline.stage_definition WHERE workspace_id=$1)::int AS stages,(SELECT count(*) FROM yucer_agent.agent_task WHERE workspace_id=$1)::int AS tasks", [ws])).rows[0];
    const before = await counts();
    await t.test("all three pages preserve original identity and full filtered totals in real PostgreSQL", async () => {
      const first = await read({}, own); assert.equal(first.total, 26); assert.equal(first.rows.length, 10);
      assert.deepEqual(first.amounts, [{ currency: "CNY", total: 2.4, knownCount: 25, missingCount: 0 }, { currency: "USD", total: null, knownCount: 0, missingCount: 1 }]);
      const rows = [...first.rows]; let offset = first.nextOffset;
      while (offset !== null) { const next = await read({ offset, version: first.version }, own); assert.deepEqual(next.amounts, first.amounts); rows.push(...next.rows); offset = next.nextOffset; }
      assert.equal(new Set(rows.map(r => r.id)).size, 26); assert.ok(rows.every(r => r.href === `/pipeline/${r.id}`)); assert.ok(rows.some(r => r.amount === 0));
      assert.doesNotMatch(JSON.stringify(rows), /Hidden|Won Pilot/);
    });
    await t.test("explicit all statuses includes the original won deal and aggregates its own currency separately", async () => {
      const result = await read({ filters: { status: "all", account: "ACC-0042" } }, own); assert.equal(result.total, 27); assert.equal(result.parent!.id, account); assert.ok(result.amounts!.some(a => a.currency === "EUR" && a.total === 1.25));
      const stage = await read({ filters: { status: "all", stage: "QA Won" } }, own); assert.equal(stage.total, 1); assert.equal(stage.rows[0]!.status, "won");
    });
    await t.test("customer filters and exact duplicate parent selection retain current member and tenant scope", async () => {
      const result = await read({ kind: "account", filters: { status: "active", tier: "key", owner: "me" }, term: "QA" }, own); assert.equal(result.total, 1); assert.equal(result.rows[0]!.id, account);
      const duplicate = await read({ filters: { account: "List QA" } }); assert.equal(duplicate.state, "choose_parent"); assert.equal(duplicate.candidates!.length, 2);
      assert.equal((await read({ filters: { account: "List QA", accountId: hidden } }, own)).state, "parent_missing");
      assert.equal((await read({ filters: { account: "List QA", accountId: foreign } })).state, "parent_missing");
    });
    assert.deepEqual(await counts(), before);
    await t.test("an actual amount change invalidates continuation without stale aggregate or count", async () => {
      const first = await read({}, own); await admin.query("UPDATE yucer_pipeline.opportunity SET amount=1 WHERE id=$1", [first.rows[0]!.id]);
      const changed = await read({ offset: 10, version: first.version }, own); assert.equal(changed.state, "changed"); assert.equal(changed.total, undefined); assert.equal(changed.amounts, undefined); assert.deepEqual(changed.rows, []);
    });
  } finally {
    await admin.query("DELETE FROM yucer_pipeline.opportunity WHERE workspace_id=$1", [ws]);
    await admin.query("DELETE FROM yucer_pipeline.stage_definition WHERE workspace_id=$1", [ws]);
    await admin.query("DELETE FROM yucer_core.account WHERE workspace_id IN($1,$2)", [ws, foreignWs]);
    await prisma.$disconnect(); await admin.end();
  }
});
