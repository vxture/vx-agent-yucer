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
const url = process.env.DATABASE_URL, skip = url ? false : "no DATABASE_URL";
test("real PG exact lookups retain scope, duplicate identity and nulls without writing records or catalogs", { skip }, async t => {
  const admin = new Client({ connectionString: process.env.TEST_ADMIN_DATABASE_URL ?? url }); await admin.connect();
  const service = new URL(url!); service.username = "yucer_svc"; service.password = ""; process.env.DATABASE_URL = service.href;
  const prisma = await getPrismaClient(), ws = randomUUID(), otherWs = randomUUID(), account = randomUUID(), hidden = randomUUID(), foreign = randomUUID(), deal = randomUUID();
  try {
    assert.equal((await prisma.$queryRaw<Array<{ current_user: string }>>`SELECT current_user`)[0]!.current_user, "yucer_svc");
    await admin.query("INSERT INTO yucer_core.account(id,workspace_id,account_no,name,status,owner_sub,employee_count) VALUES($1,$4,'ACC-0037','Lookup QA','active','qa',0),($2,$4,'ACC-0038','Lookup QA','active','other',NULL),($3,$5,'ACC-0037','Foreign QA','active','qa',NULL)", [account, hidden, foreign, ws, otherWs]);
    await admin.query("INSERT INTO yucer_pipeline.stage_definition(id,workspace_id,stage_code,name,sort_order,default_probability,is_won,is_terminal) VALUES($1,$2,'qualify','Custom QA stage',1,10,false,false)", [randomUUID(), ws]);
    await admin.query("INSERT INTO yucer_pipeline.opportunity(id,workspace_id,opportunity_no,name,account_id,stage,owner_sub,requirement,amount,currency,probability) VALUES($1,$2,'OPP-2026-0001','Lookup deal',$3,'qualify','qa','Known need',125.50,'EUR',0)", [deal, ws, account]);
    const ctx = { workspaceId: ws, sub: "qa", holder: { permissions: new Set(permissionsForRoles(["sales_leader"])) }, entitlement: { ...EMPTY_ENTITLEMENT, product: "yucer", workspace_id: ws, tier: "enterprise" as const }, accounts: new PrismaAccountStore(), pipeline: new PrismaPipelineStore() };
    const before = async () => (await admin.query("SELECT (SELECT count(*) FROM yucer_core.account WHERE workspace_id=$1)::int AS accounts,(SELECT count(*) FROM yucer_pipeline.opportunity WHERE workspace_id=$1)::int AS deals,(SELECT count(*) FROM yucer_pipeline.stage_definition WHERE workspace_id=$1)::int AS stages", [ws])).rows[0];
    const baseline = await before();
    await t.test("exact number queries preserve zero and null without any unrelated record", async () => {
      const r = await readBasicLookup(ctx, { kind: "account", term: "ACC-0037" }); assert.ok(r.ok && r.result.state === "found"); assert.equal(r.result.record.id, account);
      assert.equal(r.result.fields.find(x => x.key === "employeeCount")?.value, 0); assert.equal(r.result.fields.find(x => x.key === "website")?.value, null);
      assert.doesNotMatch(JSON.stringify(r), /Foreign QA/);
    });
    await t.test("exact duplicate name returns choices; original identity and scope are rechecked on selection", async () => {
      const r = await readBasicLookup(ctx, { kind: "account", term: "Lookup QA" }); assert.ok(r.ok && r.result.state === "choose"); assert.equal(r.result.candidates.length, 2);
      const chosen = await readBasicLookup(ctx, { kind: "account", term: "Lookup QA", id: hidden }); assert.ok(chosen.ok && chosen.result.state === "found"); assert.equal(chosen.result.record.id, hidden);
      const own = { ...ctx, accounts: scopeAccountStore(ctx.accounts, { kind: "own", sub: "qa", accountIds: [] }) };
      assert.deepEqual(await readBasicLookup(own, { kind: "account", term: "Lookup QA", id: hidden }), { ok: true, result: { state: "missing", kind: "account" } });
      assert.deepEqual(await readBasicLookup(ctx, { kind: "account", term: "Lookup QA", id: foreign }), { ok: true, result: { state: "missing", kind: "account" } });
    });
    await t.test("deal facts return currency, zero probability and current stage without configuration seeding", async () => {
      const r = await readBasicLookup(ctx, { kind: "opportunity", term: "OPP-2026-0001" }); assert.ok(r.ok && r.result.state === "found"); assert.equal(r.result.record.id, deal);
      assert.deepEqual(r.result.fields.find(x => x.key === "amount"), { key: "amount", value: 125.5, currency: "EUR" });
      assert.equal(r.result.fields.find(x => x.key === "probability")?.value, 0); assert.equal(r.result.fields.find(x => x.key === "stage")?.value, "Custom QA stage");
      const own = { ...ctx, pipeline: scopePipelineStore(ctx.pipeline, { kind: "own", sub: "other", accountIds: [] }, "other") };
      assert.deepEqual(await readBasicLookup(own, { kind: "opportunity", term: "OPP-2026-0001" }), { ok: true, result: { state: "missing", kind: "opportunity" } });
    });
    assert.deepEqual(await before(), baseline);
  } finally {
    await admin.query("DELETE FROM yucer_pipeline.opportunity WHERE workspace_id=$1", [ws]);
    await admin.query("DELETE FROM yucer_pipeline.stage_definition WHERE workspace_id=$1", [ws]);
    await admin.query("DELETE FROM yucer_core.account WHERE workspace_id IN($1,$2)", [ws, otherWs]);
    await prisma.$disconnect(); await admin.end();
  }
});
