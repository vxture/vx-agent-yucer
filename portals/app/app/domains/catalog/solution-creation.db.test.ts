import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { getPrismaClient } from "../../lib/db";
import { PrismaCatalogStore } from "./prisma-store";
import { createNativeSolution, type NativeSolutionInput } from "./native-solution-service";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { permissionsForRoles } from "../../authz/catalog";
const url = process.env.DATABASE_URL, skip = url ? false : "no DATABASE_URL";
async function setup() {
  const admin = new Client({ connectionString: process.env.TEST_ADMIN_DATABASE_URL ?? url }); await admin.connect();
  const svc = new URL(url!); svc.username = "yucer_svc"; svc.password = ""; process.env.DATABASE_URL = svc.href;
  const prisma = await getPrismaClient();
  assert.equal((await prisma.$queryRaw<Array<{ current_user: string }>>`SELECT current_user`)[0]!.current_user, "yucer_svc");
  const ws = randomUUID(), foreign = randomUUID(), product = randomUUID(), foreignProduct = randomUUID(), store = new PrismaCatalogStore();
  for (const [workspace, id] of [[ws, product], [foreign, foreignProduct]]) {
    const unit = randomUUID(), status = randomUUID();
    await admin.query("INSERT INTO yucer_catalog.product_unit(id,workspace_id,unit_code,name) VALUES($1,$2,'set','套')", [unit, workspace]);
    await admin.query("INSERT INTO yucer_catalog.product_status(id,workspace_id,status_code,name) VALUES($1,$2,'active','在售')", [status, workspace]);
    await admin.query("INSERT INTO yucer_catalog.product(id,workspace_id,product_code,name,unit_id,status_id) VALUES($1,$2,'QA-PRODUCT','QA fictional product',$3,$4)", [id, workspace, unit, status]);
  }
  const ctx = { workspaceId: ws, sub: "qa", store, holder: { permissions: new Set(permissionsForRoles(["sales_leader"])) }, entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: ws, product: "yucer", tier: "enterprise" as const } };
  const input: NativeSolutionInput = { createId: randomUUID(), name: "QA fictional bundle", summary: null, scenario: null, novelty: null, items: [{ productId: product, quantity: 2, optional: false, note: null }] };
  return { admin, prisma, ws, foreign, product, foreignProduct, store, ctx, input };
}
async function fixture(work: (f: Awaited<ReturnType<typeof setup>>) => Promise<void>) {
  const f = await setup();
  try { await work(f); }
  finally {
    for (const table of ["solution", "product", "product_unit", "product_status"]) await f.admin.query(`DELETE FROM yucer_catalog.${table} WHERE workspace_id IN ($1,$2)`, [f.ws, f.foreign]);
    await f.prisma.$disconnect(); await f.admin.end();
  }
}
test("real native solution saves the explicit composition and optional-empty fields with independent readback", { skip }, () => fixture(async f => {
  const result = await createNativeSolution(f.ctx, f.input); assert.equal(result.ok, true); if (!result.ok) return;
  const rows = await new PrismaCatalogStore().listSolutions(f.ws), items = await f.store.listSolutionItems(f.ws, result.value.id);
  assert.equal(rows.length, 1); assert.equal(rows[0]!.id, f.input.createId); assert.match(rows[0]!.solutionCode, /^SOL-/);
  assert.equal(rows[0]!.summary, null); assert.equal(rows[0]!.scenario, null); assert.equal(rows[0]!.novelty, null); assert.equal(rows[0]!.status, "active");
  assert.deepEqual(items.map(i => [i.productId, i.quantity, i.optional, i.note]), [[f.product, 2, false, null]]);
  assert.deepEqual(await f.store.listSolutions(randomUUID()), []);
}));
test("concurrent same-ID native retries preserve one header and the original line IDs; changed/foreign retries cannot overwrite", { skip }, () => fixture(async f => {
  f.input.novelty = "new";
  const pair = await Promise.all([createNativeSolution(f.ctx, f.input), createNativeSolution(f.ctx, f.input)]); assert.ok(pair.every(r => r.ok));
  const lines = await f.store.listSolutionItems(f.ws, f.input.createId);
  assert.equal((await f.store.listSolutions(f.ws)).length, 1); assert.equal((await f.store.listSolutions(f.ws))[0]!.novelty, "new"); assert.equal(lines.length, 1);
  assert.equal((await createNativeSolution(f.ctx, f.input)).ok, true); assert.deepEqual(await f.store.listSolutionItems(f.ws, f.input.createId), lines);
  assert.equal((await createNativeSolution(f.ctx, { ...f.input, name: "changed" })).ok, false);
  const foreign = { ...f.ctx, workspaceId: f.foreign, entitlement: { ...f.ctx.entitlement, workspace_id: f.foreign } };
  assert.equal((await createNativeSolution(foreign, { ...f.input, items: [{ ...f.input.items[0]!, productId: f.foreignProduct }] })).ok, false);
  assert.equal((await f.store.listSolutions(f.foreign)).length, 0); assert.deepEqual(await f.store.listSolutionItems(f.ws, f.input.createId), lines);
}));
test("invalid/foreign composition, denial and actual relation insert failure leave no partial solution", { skip }, () => fixture(async f => {
  assert.equal((await createNativeSolution(f.ctx, { ...f.input, items: [{ ...f.input.items[0]!, productId: f.foreignProduct }] })).ok, false);
  assert.equal((await createNativeSolution(f.ctx, { ...f.input, items: [] })).ok, false);
  assert.equal((await createNativeSolution({ ...f.ctx, holder: { permissions: new Set() } }, f.input)).ok, false);
  await assert.rejects(f.store.upsertSolution(f.ws, { solutionCode: "QA-ATOMIC-FAIL", name: "invalid line rollback", summary: null, scenario: null, status: "active" }, [{ productId: f.product, quantity: 0, optional: false, note: null }], "create", randomUUID()));
  assert.equal((await f.store.listSolutions(f.ws)).length, 0);
}));
test("different concurrent native solutions receive different ordinary SOL numbers", { skip }, () => fixture(async f => {
  const pair = await Promise.all([createNativeSolution(f.ctx, { ...f.input, createId: randomUUID(), name: "QA first" }), createNativeSolution(f.ctx, { ...f.input, createId: randomUUID(), name: "QA second" })]);
  assert.ok(pair.every(r => r.ok)); const rows = await f.store.listSolutions(f.ws); assert.equal(rows.length, 2); assert.equal(new Set(rows.map(r => r.solutionCode)).size, 2);
}));
