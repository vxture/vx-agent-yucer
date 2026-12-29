import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { getPrismaClient } from "../../lib/db";
import { PERM_CODES } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { PrismaCatalogStore } from "../catalog/prisma-store";
import { PrismaStrategyStore } from "../strategy/prisma-store";
import { InMemoryAccountStore } from "../account/store";
import { InMemoryPipelineStore } from "../pipeline/store";
import { readBasicLookup } from "./basic-lookup-service";
const url = process.env.DATABASE_URL, skip = url ? false : "no DATABASE_URL";

test("real service-role product, solution and market reads retain lifecycle, exact identity and workspace without seeding", { skip }, async t => {
  const admin = new Client({ connectionString: process.env.TEST_ADMIN_DATABASE_URL ?? url }); await admin.connect();
  const service = new URL(url!); service.username = "yucer_svc"; service.password = ""; process.env.DATABASE_URL = service.href;
  const prisma = await getPrismaClient(), ws = randomUUID(), other = randomUUID(), unit = randomUUID(), status = randomUUID();
  const product = randomUUID(), duplicate = randomUUID(), foreign = randomUUID(), solution = randomUUID(), segment = randomUUID();
  const tables = ["yucer_catalog.product", "yucer_catalog.solution", "yucer_catalog.solution_item", "yucer_catalog.product_type", "yucer_catalog.product_unit", "yucer_catalog.product_status", "yucer_gtm.market_segment"];
  try {
    assert.equal((await prisma.$queryRaw<Array<{ current_user: string }>>`SELECT current_user`)[0]!.current_user, "yucer_svc");
    await admin.query("INSERT INTO yucer_catalog.product_unit(id,workspace_id,unit_code,name) VALUES($1,$3,'qa','Store'),($2,$4,'qa','Foreign unit')", [unit, foreign, ws, other]);
    await admin.query("INSERT INTO yucer_catalog.product_status(id,workspace_id,status_code,name) VALUES($1,$3,'in_development','Custom draft'),($2,$4,'retired','Foreign status')", [status, randomUUID(), ws, other]);
    const foreignStatus = (await admin.query("SELECT id FROM yucer_catalog.product_status WHERE workspace_id=$1", [other])).rows[0].id;
    await admin.query("INSERT INTO yucer_catalog.product(id,workspace_id,product_code,name,unit_id,status_id,novelty) VALUES($1,$4,'CUSTOM-ONE','Exact product',$5,$6,'new'),($2,$4,'CUSTOM-TWO','Exact product',$5,$6,NULL),($3,$7,'CUSTOM-ONE','Foreign product',$3,$8,NULL)", [product, duplicate, foreign, ws, unit, status, other, foreignStatus]);
    await admin.query("INSERT INTO yucer_catalog.solution(id,workspace_id,solution_code,name,summary,scenario,status) VALUES($1,$2,'CUSTOM-SOLUTION','Exact solution','Known summary',NULL,'retired')", [solution, ws]);
    await admin.query("INSERT INTO yucer_catalog.solution_item(workspace_id,solution_id,product_id,quantity,optional,note) VALUES($1,$2,$3,2.5,false,'Known note')", [ws, solution, product]);
    await admin.query("INSERT INTO yucer_gtm.market_segment(id,workspace_id,segment_code,name,priority,status,criteria) VALUES($1,$2,'CUSTOM-MARKET','Exact market',1,'paused',$3::jsonb)", [segment, ws, JSON.stringify({ industries: ["Retail"], regions: [], expectedOutcome: "Hypothesis" })]);
    const ctx = { workspaceId: ws, sub: "qa", holder: { permissions: new Set(PERM_CODES) }, entitlement: { ...EMPTY_ENTITLEMENT, product: "yucer", workspace_id: ws, tier: "enterprise" as const }, accounts: new InMemoryAccountStore(), pipeline: new InMemoryPipelineStore(), catalogStore: () => new PrismaCatalogStore(), strategyStore: () => new PrismaStrategyStore() };
    const snapshot = async () => Promise.all(tables.map(async table => (await admin.query(`SELECT * FROM ${table} WHERE workspace_id IN($1,$2) ORDER BY id`, [ws, other])).rows));
    const before = await snapshot();
    await t.test("custom code and draft state with no product type remain usable without first-contact seeding", async () => {
      const r = await readBasicLookup(ctx, { kind: "product", term: "CUSTOM-ONE" }); assert.ok(r.ok && r.result.state === "found");
      assert.equal(r.result.record.id, product); assert.equal(r.result.record.href, `/catalog?product=${product}`);
      assert.equal(r.result.fields.find(x => x.key === "catalogStatus")?.value, "Custom draft"); assert.equal(r.result.fields.find(x => x.key === "productType")?.value, null);
      assert.equal(r.result.fields.find(x => x.key === "firstPublishedAt")?.value, null); assert.doesNotMatch(JSON.stringify(r), /Foreign/);
    });
    await t.test("duplicates select by original term AND id and never select a foreign row", async () => {
      const r = await readBasicLookup(ctx, { kind: "product", term: "Exact product" }); assert.ok(r.ok && r.result.state === "choose"); assert.equal(r.result.candidates.length, 2);
      const chosen = await readBasicLookup(ctx, { kind: "product", term: "Exact product", id: duplicate }); assert.ok(chosen.ok && chosen.result.state === "found"); assert.equal(chosen.result.record.id, duplicate);
      for (const [term, id] of [["Different", duplicate], ["CUSTOM-ONE", foreign]]) assert.deepEqual(await readBasicLookup(ctx, { kind: "product", term, id }), { ok: true, result: { state: "missing", kind: "product" } });
    });
    await t.test("retired solution retains known composition and uses the actual native dialog URL", async () => {
      const r = await readBasicLookup(ctx, { kind: "solution", term: "CUSTOM-SOLUTION" }); assert.ok(r.ok && r.result.state === "found");
      assert.equal(r.result.record.href, `/solution?solution=${solution}`); assert.equal(r.result.fields.find(x => x.key === "status")?.value, "retired");
      assert.deepEqual(r.result.composition?.items[0], { name: "Exact product", number: "CUSTOM-ONE", href: `/catalog?product=${product}`, quantity: 2.5, optional: false, note: "Known note" });
    });
    await t.test("paused market exposes stored qualitative criteria without coverage joins", async () => {
      const r = await readBasicLookup(ctx, { kind: "segment", term: "CUSTOM-MARKET" }); assert.ok(r.ok && r.result.state === "found");
      assert.equal(r.result.record.id, segment); assert.equal(r.result.fields.find(x => x.key === "status")?.value, "paused");
      assert.equal(r.result.fields.find(x => x.key === "expectedOutcome")?.value, "Hypothesis"); assert.equal(r.result.fields.find(x => x.key === "regions")?.value, null);
    });
    await t.test("fresh permission removal blocks original domain reads", async () => {
      for (const kind of ["product", "solution", "segment"]) assert.deepEqual(await readBasicLookup({ ...ctx, holder: { permissions: new Set(["copilot.use"]) } }, { kind, term: "CUSTOM-ONE" }), { ok: false, error: "denied" });
    });
    assert.deepEqual(await snapshot(), before);
  } finally {
    for (const table of ["yucer_catalog.solution_item", "yucer_gtm.market_segment", "yucer_catalog.solution", "yucer_catalog.product", "yucer_catalog.product_type", "yucer_catalog.product_unit", "yucer_catalog.product_status"]) await admin.query(`DELETE FROM ${table} WHERE workspace_id IN($1,$2)`, [ws, other]);
    await prisma.$disconnect(); await admin.end();
  }
});
