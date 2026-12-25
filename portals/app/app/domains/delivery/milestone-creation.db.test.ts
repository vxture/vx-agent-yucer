import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { getPrismaClient } from "../../lib/db";
import { PrismaDeliveryStore } from "./prisma-store";
import { createNativeMilestone, type NativeMilestoneInput } from "./native-milestone-service";
import { upsertMilestone } from "./service";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { permissionsForRoles } from "../../authz/catalog";
const url = process.env.DATABASE_URL, skip = url ? false : "no DATABASE_URL";
async function fixture(work: (f: { ctx: Parameters<typeof createNativeMilestone>[0]; input: NativeMilestoneInput; foreign: string; foreignProject: string; admin: Client }) => Promise<void>) {
  const admin = new Client({ connectionString: process.env.TEST_ADMIN_DATABASE_URL ?? url }); await admin.connect();
  const svc = new URL(url!); svc.username = "yucer_svc"; svc.password = ""; process.env.DATABASE_URL = svc.href;
  const prisma = await getPrismaClient();
  const ws = randomUUID(), foreign = randomUUID(), account = randomUUID(), foreignAccount = randomUUID(), projectId = randomUUID(), foreignProject = randomUUID();
  try {
    assert.equal((await prisma.$queryRaw<Array<{ current_user: string }>>`SELECT current_user`)[0]!.current_user, "yucer_svc");
    await admin.query("INSERT INTO yucer_core.account(id,workspace_id,account_no,name,status) VALUES($1,$2,'QA-MILESTONE','QA customer','active'),($3,$4,'QA-FOREIGN','QA foreign','active')", [account, ws, foreignAccount, foreign]);
    await admin.query("INSERT INTO yucer_delivery.project(id,workspace_id,project_no,name,account_id) VALUES($1,$2,'QA-PROJECT','QA project',$3),($4,$5,'QA-FOREIGN','QA foreign',$6)", [projectId, ws, account, foreignProject, foreign, foreignAccount]);
    const ctx = { workspaceId: ws, sub: "qa", holder: { permissions: new Set(permissionsForRoles(["sales_leader"])) }, entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: ws, product: "yucer", tier: "enterprise" as const }, store: new PrismaDeliveryStore() };
    await work({ ctx, input: { createId: randomUUID(), projectId, name: "QA fictional milestone", sequence: 1, dueAt: null }, foreign, foreignProject, admin });
  } finally {
    await admin.query("DELETE FROM yucer_delivery.milestone_change WHERE workspace_id IN ($1,$2)", [ws, foreign]);
    await admin.query("DELETE FROM yucer_delivery.project_milestone WHERE workspace_id IN ($1,$2)", [ws, foreign]);
    await admin.query("DELETE FROM yucer_delivery.project WHERE workspace_id IN ($1,$2)", [ws, foreign]);
    await admin.query("DELETE FROM yucer_core.account WHERE workspace_id IN ($1,$2)", [ws, foreign]);
    await prisma.$disconnect(); await admin.end();
  }
}
test("real native milestone saves pending with no date, completion, acceptance or revenue", { skip }, () => fixture(async f => {
  const result = await createNativeMilestone(f.ctx, f.input); assert.equal(result.ok, true); if (!result.ok) return;
  const rows = await new PrismaDeliveryStore().listMilestones(f.ctx.workspaceId, f.input.projectId); assert.equal(rows.length, 1); const row = rows[0]!;
  assert.equal(row.id, f.input.createId); assert.equal(row.status, "pending"); assert.equal(row.name, f.input.name); assert.equal(row.dueAt, null); assert.equal(row.baselineDueAt, null); assert.equal(row.completedAt, null); assert.equal(row.acceptance, null); assert.equal((await f.ctx.store.listInstalments(f.ctx.workspaceId, f.input.projectId)).length, 0);
}));
test("real concurrent same-ID retries create once and changed/foreign identity never overwrites", { skip }, () => fixture(async f => {
  const input = { ...f.input, dueAt: "2027-01-02" };
  const pair = await Promise.all([createNativeMilestone(f.ctx, input), createNativeMilestone(f.ctx, input)]); assert.ok(pair.every(result => result.ok));
  assert.equal((await createNativeMilestone(f.ctx, { ...input, name: "changed" })).ok, false);
  assert.equal((await createNativeMilestone({ ...f.ctx, workspaceId: f.foreign, entitlement: { ...f.ctx.entitlement, workspace_id: f.foreign } }, { ...input, projectId: f.foreignProject })).ok, false);
  const rows = await f.ctx.store.listMilestones(f.ctx.workspaceId, input.projectId); assert.equal(rows.length, 1); assert.equal(rows[0]!.name, input.name); assert.equal(rows[0]!.baselineDueAt?.toISOString().slice(0, 10), input.dueAt); assert.equal((await f.ctx.store.listMilestones(f.foreign)).length, 0);
}));
test("same sequence distinct IDs allows one success; loser can change sequence without touching winner", { skip }, () => fixture(async f => {
  const a = { ...f.input, name: "QA first" }, b = { ...f.input, createId: randomUUID(), name: "QA second" };
  const pair = await Promise.all([createNativeMilestone(f.ctx, a), createNativeMilestone(f.ctx, b)]); assert.equal(pair.filter(result => result.ok).length, 1);
  const index = pair.findIndex(result => !result.ok), refused = pair[index]!; assert.equal(!refused.ok && refused.violations[0]?.code, "sequence_taken");
  assert.equal((await createNativeMilestone(f.ctx, { ...[a, b][index]!, sequence: 2 })).ok, true); const rows = await f.ctx.store.listMilestones(f.ctx.workspaceId, f.input.projectId); assert.equal(rows.length, 2);
  const winner = pair.find(result => result.ok)!; assert.ok(winner.ok); assert.equal(rows.find(row => row.sequence === 1)?.id, winner.value.id);
}));
test("invalid, foreign, denied and ended project are refused without partial rows", { skip }, () => fixture(async f => {
  for (const patch of [{ projectId: f.foreignProject }, { dueAt: "2027-02-30" }, { sequence: -1 }, { sequence: 2147483648 }, { name: " " }]) assert.equal((await createNativeMilestone(f.ctx, { ...f.input, ...patch })).ok, false);
  assert.equal((await createNativeMilestone({ ...f.ctx, holder: { permissions: new Set() } }, f.input)).ok, false);
  await f.admin.query("UPDATE yucer_delivery.project SET status='closed' WHERE id=$1", [f.input.projectId]); assert.equal((await createNativeMilestone(f.ctx, f.input)).ok, false); assert.equal((await f.ctx.store.listMilestones(f.ctx.workspaceId)).length, 0);
}));
test("existing edit retains baseline and reason rule after native create-only registration", { skip }, () => fixture(async f => {
  const result = await createNativeMilestone(f.ctx, { ...f.input, dueAt: "2027-01-02" }); assert.ok(result.ok); if (!result.ok) return;
  const changed = { ...result.value, name: "QA revised", dueAt: new Date("2027-02-02T00:00:00Z") };
  assert.equal((await upsertMilestone(f.ctx, f.input.projectId, changed)).ok, false);
  assert.equal((await upsertMilestone(f.ctx, f.input.projectId, changed, { reason: "QA correction" })).ok, true);
  const row = (await f.ctx.store.listMilestones(f.ctx.workspaceId))[0]!; assert.equal(row.id, f.input.createId); assert.equal(row.baselineDueAt?.toISOString().slice(0, 10), "2027-01-02"); assert.equal(row.name, "QA revised"); assert.equal((await f.ctx.store.listMilestoneChanges(f.ctx.workspaceId, f.input.projectId)).length, 2);
}));
