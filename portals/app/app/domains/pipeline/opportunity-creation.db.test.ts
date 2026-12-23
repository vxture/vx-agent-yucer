import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { getPrismaClient } from "../../lib/db";
import { PrismaPipelineStore } from "./prisma-store";
import { PrismaAccountStore } from "../account/prisma-store";
import { PrismaPlanningStore } from "../planning/prisma-store";
import { InMemoryCatalogStore } from "../catalog/store";
import { createNativeOpportunity, type NativeOpportunityInput } from "./native-creation-service";
import { scopeAccountStore } from "../../authz/scoped-stores";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { permissionsForRoles } from "../../authz/catalog";
const url = process.env.DATABASE_URL, skip = url ? false : "no DATABASE_URL";
async function fixture(work: (f: Awaited<ReturnType<typeof setup>>) => Promise<void>) {
  const f = await setup();
  try { await work(f); }
  finally {
    await f.admin.query("DELETE FROM yucer_pipeline.opportunity WHERE workspace_id=$1", [f.ws]);
    await f.admin.query("DELETE FROM yucer_pipeline.stage_definition WHERE workspace_id=$1", [f.ws]);
    await f.admin.query("DELETE FROM yucer_pipeline.contract_type WHERE workspace_id=$1", [f.ws]);
    await f.admin.query("DELETE FROM yucer_core.account WHERE workspace_id=$1", [f.ws]);
    await f.prisma.$disconnect(); await f.admin.end();
  }
}
async function setup() {
  const admin = new Client({ connectionString: process.env.TEST_ADMIN_DATABASE_URL ?? url }); await admin.connect();
  // Administrative lane discovery does not grant application superuser writes.
  const service = new URL(url!); service.username = "yucer_svc"; service.password = ""; process.env.DATABASE_URL = service.href;
  const prisma = await getPrismaClient(); assert.equal((await prisma.$queryRaw<Array<{ current_user: string }>>`SELECT current_user`)[0]!.current_user, "yucer_svc");
  const ws = randomUUID(), account = randomUUID(), hidden = randomUUID();
  await admin.query("INSERT INTO yucer_core.account(id,workspace_id,account_no,name,status,owner_sub) VALUES($1,$3,'ACC-QA','Visible QA','active','qa'),($2,$3,'ACC-HIDE','Hidden QA','active','other')", [account, hidden, ws]);
  const accounts = scopeAccountStore(new PrismaAccountStore(), { kind: "own", sub: "qa", accountIds: [] });
  const ctx = { workspaceId: ws, sub: "qa", holder: { permissions: new Set(permissionsForRoles(["sales_leader"])) }, entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: ws, product: "yucer", tier: "enterprise" as const }, store: new PrismaPipelineStore(), accounts, planning: new PrismaPlanningStore(), catalog: new InMemoryCatalogStore() };
  const input: NativeOpportunityInput = { name: "Native QA", accountId: account, requirement: "Keep supplied need", territoryId: null, amount: null, expectedCloseAt: null };
  return { admin, prisma, ws, account, hidden, ctx, input };
}
test("native create allocates a real number and independent read retains supplied need and optional null values", { skip }, async () => fixture(async f => {
  const result = await createNativeOpportunity(f.ctx, f.input); assert.equal(result.ok, true); if (!result.ok) return;
  const read = await new PrismaPipelineStore().getOpportunity(f.ws, result.value.id); assert.ok(read);
  assert.match(read.opportunityNo, /^OPP-/); assert.equal(read.accountId, f.account); assert.equal(read.requirement, f.input.requirement);
  assert.equal(read.ownerSub, "qa"); assert.equal(read.amount, null); assert.equal(read.expectedCloseAt, null); assert.equal(read.territoryId, null);
  assert.equal(read.campaignId, null); assert.equal(read.stage, "qualify"); assert.equal(read.status, "open");
}));
test("hidden, foreign and missing customer or territory, invalid dates and missing need cannot leave a deal", { skip }, async () => fixture(async f => {
  for (const patch of [{ accountId: f.hidden }, { accountId: randomUUID() }, { territoryId: randomUUID() }, { requirement: " " }, { expectedCloseAt: "2026-02-30" }]) assert.equal((await createNativeOpportunity(f.ctx, { ...f.input, ...patch })).ok, false);
  assert.equal((await createNativeOpportunity({ ...f.ctx, workspaceId: randomUUID() }, f.input)).ok, false);
  assert.equal((await f.ctx.store.listOpportunities(f.ws, {})).length, 0);
  const saved = await createNativeOpportunity(f.ctx, { ...f.input, name: "Human correction", amount: 0, expectedCloseAt: "2027-01-31" }); assert.equal(saved.ok, true);
  if (!saved.ok) return;
  const read = await f.ctx.store.getOpportunity(f.ws, saved.value.id); assert.equal(read?.name, "Human correction"); assert.equal(read?.amount?.amount, 0); assert.equal(read?.expectedCloseAt?.toISOString().slice(0, 10), "2027-01-31");
}));
