import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { getPrismaClient } from "../../lib/db";
import { PrismaDeliveryStore } from "./prisma-store";
import { PrismaAccountStore } from "../account/prisma-store";
import { PrismaPipelineStore } from "../pipeline/prisma-store";
import { createNativeContract, type NativeContractInput } from "./native-contract-service";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { permissionsForRoles } from "../../authz/catalog";
const url = process.env.DATABASE_URL, skip = url ? false : "no DATABASE_URL";
async function setup() {
  const admin = new Client({ connectionString: process.env.TEST_ADMIN_DATABASE_URL ?? url }); await admin.connect();
  const svc = new URL(url!); svc.username = "yucer_svc"; svc.password = ""; process.env.DATABASE_URL = svc.href;
  const prisma = await getPrismaClient(); assert.equal((await prisma.$queryRaw<Array<{ current_user: string }>>`SELECT current_user`)[0]!.current_user, "yucer_svc");
  const ws = randomUUID(), foreign = randomUUID(), account = randomUUID(), otherAccount = randomUUID(), foreignAccount = randomUUID(), opportunity = randomUUID();
  try {
  await admin.query("INSERT INTO yucer_pipeline.stage_definition(workspace_id,stage_code,name,sort_order,default_probability,is_won,is_terminal) VALUES($1,'qualify','QA qualification',1,10,false,false)", [ws]);
  await admin.query("INSERT INTO yucer_core.account(id,workspace_id,account_no,name,status) VALUES($1,$2,'QA-ONE','QA customer','active'),($3,$2,'QA-TWO','QA other','active'),($4,$5,'QA-FOREIGN','QA foreign','active')", [account, ws, otherAccount, foreignAccount, foreign]);
  await admin.query("INSERT INTO yucer_pipeline.opportunity(id,workspace_id,opportunity_no,name,account_id,owner_sub,requirement) VALUES($1,$2,'QA-CONTRACT-OPP','QA opportunity',$3,'qa','QA requirement')", [opportunity, ws, account]);
  const store = new PrismaDeliveryStore(), ctx = { workspaceId: ws, sub: "qa", holder: { permissions: new Set(permissionsForRoles(["sales_leader"])) }, entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: ws, product: "yucer", tier: "enterprise" as const }, store, accounts: new PrismaAccountStore(), pipeline: new PrismaPipelineStore() };
  const input: NativeContractInput = { createId: randomUUID(), accountId: account, name: "QA fictional contract metadata", contractNo: "HT-QA-ONE", opportunityId: null, totalAmount: null, currency: "CNY", termStart: null, termEnd: null, signedAt: null, noticeDays: 30 };
  return { admin, prisma, ws, foreign, account, otherAccount, foreignAccount, opportunity, store, ctx, input };
  } catch (error) { await prisma.$disconnect(); await admin.end(); throw error; }
}
async function fixture(work: (f: Awaited<ReturnType<typeof setup>>) => Promise<void>) {
  const f = await setup(); try { await work(f); }
  finally {
    await f.admin.query("DELETE FROM yucer_delivery.contract WHERE workspace_id IN ($1,$2)", [f.ws, f.foreign]);
    await f.admin.query("DELETE FROM yucer_pipeline.opportunity WHERE workspace_id IN ($1,$2)", [f.ws, f.foreign]);
    await f.admin.query("DELETE FROM yucer_pipeline.stage_definition WHERE workspace_id IN ($1,$2)", [f.ws, f.foreign]);
    await f.admin.query("DELETE FROM yucer_core.account WHERE workspace_id IN ($1,$2)", [f.ws, f.foreign]);
    await f.prisma.$disconnect(); await f.admin.end();
  }
}
test("real native contract creates a draft with optional amount/dates empty and independent readback", { skip }, () => fixture(async f => {
  const result = await createNativeContract(f.ctx, f.input); assert.equal(result.ok, true); if (!result.ok) return;
  const rows = await new PrismaDeliveryStore().listContracts(f.ws, { accountId: f.account }); assert.equal(rows.length, 1);
  const row = rows[0]!; assert.equal(row.id, f.input.createId); assert.equal(row.contractNo, f.input.contractNo); assert.equal(row.accountId, f.account); assert.equal(row.status, "draft");
  assert.equal(row.totalAmount, null); assert.equal(row.termStart, null); assert.equal(row.termEnd, null); assert.equal(row.signedAt, null); assert.deepEqual(row.lines, []); assert.deepEqual(row.events, []);
}));
test("same-ID real concurrent retries create one header; changed or foreign identity cannot overwrite", { skip }, () => fixture(async f => {
  const input = { ...f.input, totalAmount: 123.45, opportunityId: f.opportunity, termStart: "2027-01-01", termEnd: "2027-12-31" };
  const pair = await Promise.all([createNativeContract(f.ctx, input), createNativeContract(f.ctx, input)]); assert.ok(pair.every(r => r.ok));
  assert.equal((await f.store.listContracts(f.ws)).length, 1); assert.equal((await createNativeContract(f.ctx, input)).ok, true);
  assert.equal((await createNativeContract(f.ctx, { ...input, totalAmount: 999 })).ok, false);
  assert.equal((await createNativeContract({ ...f.ctx, workspaceId: f.foreign, entitlement: { ...f.ctx.entitlement, workspace_id: f.foreign } }, { ...f.input, accountId: f.foreignAccount })).ok, false);
  assert.equal((await f.store.listContracts(f.foreign)).length, 0); assert.equal((await f.store.getContract(f.ws, input.createId))?.totalAmount, 123.45);
}));
test("foreign customer, mismatched opportunity, denied and invalid optional data leave no partial contract", { skip }, () => fixture(async f => {
  for (const input of [{ ...f.input, accountId: f.foreignAccount }, { ...f.input, accountId: f.otherAccount, opportunityId: f.opportunity }, { ...f.input, signedAt: "2027-02-30" }, { ...f.input, noticeDays: 366 }]) assert.equal((await createNativeContract(f.ctx, input)).ok, false);
  assert.equal((await createNativeContract({ ...f.ctx, holder: { permissions: new Set() } }, f.input)).ok, false);
  assert.equal((await f.store.listContracts(f.ws)).length, 0);
}));
test("same contract number under distinct concurrent create IDs returns one success and never edits the winner", { skip }, () => fixture(async f => {
  const pair = await Promise.all([createNativeContract(f.ctx, { ...f.input, name: "QA first" }), createNativeContract(f.ctx, { ...f.input, createId: randomUUID(), name: "QA second" })]);
  assert.equal(pair.filter(r => r.ok).length, 1); const refused = pair.find(r => !r.ok)!; assert.equal(!refused.ok && refused.violations[0]?.code, "contract_no_taken");
  const rows = await f.store.listContracts(f.ws); assert.equal(rows.length, 1); const winner = pair.find(r => r.ok)!; assert.equal(winner.ok && winner.value.name, rows[0]!.name);
}));
