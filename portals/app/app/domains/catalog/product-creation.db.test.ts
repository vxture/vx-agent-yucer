import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { PrismaCatalogStore } from "./prisma-store";
import { upsertProduct } from "./service";
import { getPrismaClient } from "../../lib/db";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { permissionsForRoles } from "../../authz/catalog";
import { productDraftFromInput } from "./lib/product-draft";
const database = process.env.DATABASE_URL, skip = database ? false : "no DATABASE_URL";
async function fixture(work: (f: Awaited<ReturnType<typeof setup>>) => Promise<void>) {
  const f = await setup();
  try { await work(f); }
  finally {
    await f.admin.query("DELETE FROM yucer_catalog.product WHERE workspace_id=$1", [f.ws]);
    await f.admin.query("DELETE FROM yucer_catalog.product_type WHERE workspace_id=$1", [f.ws]);
    await f.admin.query("DELETE FROM yucer_catalog.product_unit WHERE workspace_id=$1", [f.ws]);
    await f.admin.query("DELETE FROM yucer_catalog.product_status WHERE workspace_id=$1", [f.ws]);
    await f.admin.end(); await f.prisma.$disconnect();
  }
}
async function setup() {
  const admin = new Client({ connectionString: process.env.TEST_ADMIN_DATABASE_URL ?? database }); await admin.connect();
  // This suite may be discovered in the default admin lane. Application
  // Prisma still uses only this ephemeral database's non-superuser role.
  const service = new URL(database!); service.username = "yucer_svc"; service.password = "";
  process.env.DATABASE_URL = service.href;
  const prisma = await getPrismaClient();
  assert.equal((await prisma.$queryRaw<Array<{ current_user: string }>>`SELECT current_user`)[0]!.current_user, "yucer_svc");
  const ws = randomUUID(), unit = randomUUID(), type = randomUUID();
  await admin.query("INSERT INTO yucer_catalog.product_unit(id,workspace_id,unit_code,name) VALUES($1,$2,'set','套')", [unit, ws]);
  await admin.query("INSERT INTO yucer_catalog.product_type(id,workspace_id,type_code,type_no,name,status) VALUES($1,$2,'qa','99','QA分类','active')", [type, ws]);
  await admin.query("INSERT INTO yucer_catalog.product_status(workspace_id,status_code,name,sort_order) VALUES($1,'in_development','在研',1),($1,'active','在售',2),($1,'retired','已退役',3)", [ws]);
  const store = new PrismaCatalogStore();
  const ctx = { workspaceId: ws, sub: "qa", holder: { permissions: new Set(permissionsForRoles(["sales_leader"])) }, entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: ws, product: "yucer", tier: "enterprise" as const }, store };
  return { admin, prisma, ws, unit, type, store, ctx };
}
test("native product creation allocates a number and independently reads the actual optional-empty fields", { skip }, async () => fixture(async f => {
  const draft = productDraftFromInput("产品名称：QA生产式登记；单位：套", { units: [{ id: f.unit, name: "套" }], types: [] });
  const result = await upsertProduct(f.ctx, { productCode: "", name: draft.patch.name!, unitId: draft.patch.unitId!, typeId: null, novelty: null }, "create");
  assert.equal(result.ok, true); if (!result.ok) return;
  const read = await new PrismaCatalogStore().listProducts(f.ws); assert.equal(read.length, 1); assert.equal(read[0]!.id, result.value.id); assert.match(read[0]!.productCode, /^PRD/);
  assert.equal(read[0]!.name, "QA生产式登记"); assert.equal(read[0]!.unitId, f.unit); assert.equal(read[0]!.typeId, null); assert.equal(read[0]!.novelty, null);
  assert.equal((await f.store.listProducts(randomUUID())).length, 0);
}));
test("unavailable and foreign unit/category references cannot leave a partial product", { skip }, async () => fixture(async f => {
  const input = { productCode: "", name: "QA refused", unitId: f.unit, typeId: null as string | null };
  assert.equal((await upsertProduct(f.ctx, { ...input, unitId: randomUUID() }, "create")).ok, false);
  assert.equal((await upsertProduct(f.ctx, { ...input, typeId: randomUUID() }, "create")).ok, false);
  assert.equal((await upsertProduct({ ...f.ctx, workspaceId: randomUUID() }, input, "create")).ok, false);
  assert.equal((await f.store.listProducts(f.ws)).length, 0);
}));
test("explicit create cannot overwrite an existing product code; an ordinary edit preserves identity and birth status", { skip }, async () => fixture(async f => {
  const input = { productCode: "PRD-QA-ONE", name: "Original QA", unitId: f.unit, typeId: f.type, novelty: "new" as const };
  const saved = await upsertProduct(f.ctx, input, "create"); assert.equal(saved.ok, true); if (!saved.ok) return;
  assert.equal((await upsertProduct(f.ctx, { ...input, name: "Must not replace" }, "create")).ok, false);
  const { novelty: _novelty, ...unchanged } = input;
  const edited = await upsertProduct(f.ctx, { ...unchanged, name: "Human correction QA", typeId: null }, { editId: saved.value.id }); assert.equal(edited.ok, true);
  const read = await f.store.listProducts(f.ws); assert.equal(read.length, 1); assert.equal(read[0]!.id, saved.value.id); assert.equal(read[0]!.name, "Human correction QA"); assert.equal(read[0]!.statusId, saved.value.statusId); assert.equal(read[0]!.unitId, f.unit); assert.equal(read[0]!.novelty, "new");
}));
