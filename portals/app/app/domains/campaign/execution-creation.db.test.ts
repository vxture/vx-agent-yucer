import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { getPrismaClient } from "../../lib/db";
import { PrismaStrategyStore } from "../strategy/prisma-store";
import { createNativeExecution } from "./native-execution-service";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { permissionsForRoles } from "../../authz/catalog";
const url = process.env.DATABASE_URL, skip = url ? false : "no DATABASE_URL";
async function fixture(work: (f: Awaited<ReturnType<typeof setup>>) => Promise<void>) {
  const f = await setup();
  try { await work(f); } finally {
    await f.admin.query("DELETE FROM yucer_gtm.campaign_execution WHERE workspace_id=$1", [f.ws]);
    await f.admin.query("DELETE FROM yucer_gtm.campaign WHERE workspace_id=$1", [f.ws]);
    await f.prisma.$disconnect(); await f.admin.end();
  }
}
async function setup() {
  const admin = new Client({ connectionString: process.env.TEST_ADMIN_DATABASE_URL ?? url }); await admin.connect();
  const service = new URL(url!); service.username = "yucer_svc"; service.password = ""; process.env.DATABASE_URL = service.href;
  const prisma = await getPrismaClient(); assert.equal((await prisma.$queryRaw<Array<{ current_user: string }>>`SELECT current_user`)[0]!.current_user, "yucer_svc");
  const ws = randomUUID(), store = new PrismaStrategyStore(), campaignId = randomUUID();
  await admin.query("INSERT INTO yucer_gtm.campaign(id,workspace_id,campaign_no,name,status) VALUES($1,$2,$3,'QA fictional campaign','draft')", [campaignId, ws, 'QA-'+randomUUID()]);
  const ctx = { workspaceId: ws, sub: "qa", store, holder: { permissions: new Set(permissionsForRoles(["sales_leader"])) }, entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: ws, product: "yucer", tier: "enterprise" as const } };
  const input = { createId: randomUUID(), campaignId, title: "QA fictional pending item", actionType: "content", assigneeSub: null, dueAt: null };
  return { admin, prisma, ws, store, ctx, input };
}
test("simple execution saves a real pending item with optional NULLs and unchanged campaign lifecycle", { skip }, async () => fixture(async f => {
  const result = await createNativeExecution(f.ctx, f.input); assert.equal(result.ok, true); if (!result.ok) return;
  const rows = await new PrismaStrategyStore().listExecutions(f.ws, f.input.campaignId); assert.equal(rows.length, 1);
  assert.equal(rows[0]!.id, f.input.createId); assert.equal(rows[0]!.title, f.input.title); assert.equal(rows[0]!.status, "pending");
  assert.equal(rows[0]!.dueAt, null); assert.equal(rows[0]!.assigneeSub, null); assert.equal(rows[0]!.actionType, "content");
  assert.equal((await f.store.getCampaign(f.ws, f.input.campaignId))?.status, "draft");
  assert.deepEqual(await f.store.listExecutions(randomUUID(), f.input.campaignId), []);
}));
test("concurrent same-identity retries return one row; changed input and foreign scope cannot overwrite it", { skip }, async () => fixture(async f => {
  const pair = await Promise.all([createNativeExecution(f.ctx, f.input), createNativeExecution(f.ctx, f.input)]); assert.ok(pair.every(r => r.ok));
  assert.equal((await f.store.listExecutions(f.ws, f.input.campaignId)).length, 1);
  assert.equal((await createNativeExecution(f.ctx, { ...f.input, title: "Must not overwrite" })).ok, false);
  const other = randomUUID();
  assert.equal((await createNativeExecution({ ...f.ctx, workspaceId: other, entitlement: { ...f.ctx.entitlement, workspace_id: other } }, f.input)).ok, false);
  assert.equal((await f.store.listExecutions(f.ws, f.input.campaignId))[0]!.title, f.input.title);
}));
test("ended or foreign campaign, malformed date, invalid assignee and denied gate leave no partial item", { skip }, async () => fixture(async f => {
  for (const input of [{ ...f.input, dueAt: "2027-02-30" }, { ...f.input, campaignId: randomUUID() }, { ...f.input, actionType: "invented" }, { ...f.input, assigneeSub: "foreign-member" }]) assert.equal((await createNativeExecution(f.ctx, input)).ok, false);
  assert.equal((await createNativeExecution({ ...f.ctx, holder: { permissions: new Set() } }, f.input)).ok, false);
  for (const status of ["completed", "cancelled"]) { await f.admin.query("UPDATE yucer_gtm.campaign SET status=$2 WHERE id=$1", [f.input.campaignId, status]); assert.equal((await createNativeExecution(f.ctx, f.input)).ok, false); }
  assert.deepEqual(await f.store.listExecutions(f.ws, f.input.campaignId), []);
}));
