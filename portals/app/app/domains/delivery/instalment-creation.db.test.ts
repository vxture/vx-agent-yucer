import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { getPrismaClient } from "../../lib/db";
import { PrismaDeliveryStore } from "./prisma-store";
import { createNativeInstalment, type NativeInstalmentInput } from "./native-instalment-service";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { permissionsForRoles } from "../../authz/catalog";
const url = process.env.DATABASE_URL, skip = url ? false : "no DATABASE_URL";
async function fixture(work: (f: { ctx: Parameters<typeof createNativeInstalment>[0]; input: NativeInstalmentInput; foreign: string; foreignProject: string; foreignMilestone: string; admin: Client }) => Promise<void>) {
  const admin = new Client({ connectionString: process.env.TEST_ADMIN_DATABASE_URL ?? url }); await admin.connect();
  const svc = new URL(url!); svc.username = "yucer_svc"; svc.password = ""; process.env.DATABASE_URL = svc.href;
  const prisma = await getPrismaClient();
  const ws = randomUUID(), foreign = randomUUID(), account = randomUUID(), foreignAccount = randomUUID(), projectId = randomUUID(), foreignProject = randomUUID(), milestoneId = randomUUID(), foreignMilestone = randomUUID();
  try {
    assert.equal((await prisma.$queryRaw<Array<{ current_user: string }>>`SELECT current_user`)[0]!.current_user, "yucer_svc");
    await admin.query("INSERT INTO yucer_core.account(id,workspace_id,account_no,name,status) VALUES($1,$2,'QA-MILESTONE','QA customer','active'),($3,$4,'QA-FOREIGN','QA foreign','active')", [account, ws, foreignAccount, foreign]);
    await admin.query("INSERT INTO yucer_delivery.project(id,workspace_id,project_no,name,account_id) VALUES($1,$2,'QA-PROJECT','QA project',$3),($4,$5,'QA-FOREIGN','QA foreign',$6)", [projectId, ws, account, foreignProject, foreign, foreignAccount]);
    await admin.query("INSERT INTO yucer_delivery.project_milestone(id,workspace_id,project_id,sequence,name,status) VALUES($1,$2,$3,1,'QA gate','pending'),($4,$5,$6,1,'QA foreign gate','pending')", [milestoneId, ws, projectId, foreignMilestone, foreign, foreignProject]);
    const ctx = { workspaceId: ws, sub: "qa", holder: { permissions: new Set(permissionsForRoles(["sales_leader"])) }, entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: ws, product: "yucer", tier: "enterprise" as const }, store: new PrismaDeliveryStore() };
    await work({ ctx, input: { createId: randomUUID(), projectId, milestoneId, plannedAmount: 125.5, currency: "CNY", dueAt: null }, foreign, foreignProject, foreignMilestone, admin });
  } finally {
    await admin.query("DELETE FROM yucer_delivery.revenue_schedule WHERE workspace_id IN ($1,$2)", [ws, foreign]);
    await admin.query("DELETE FROM yucer_delivery.milestone_change WHERE workspace_id IN ($1,$2)", [ws, foreign]);
    await admin.query("DELETE FROM yucer_delivery.project_milestone WHERE workspace_id IN ($1,$2)", [ws, foreign]);
    await admin.query("DELETE FROM yucer_delivery.project WHERE workspace_id IN ($1,$2)", [ws, foreign]);
    await admin.query("DELETE FROM yucer_core.account WHERE workspace_id IN ($1,$2)", [ws, foreign]);
    await prisma.$disconnect(); await admin.end();
  }
}
test("real plan creation reads back planned money and optional null date, never receipt or gate completion", { skip }, () => fixture(async f => {
  const result = await createNativeInstalment(f.ctx, f.input); assert.ok(result.ok); if (!result.ok) return;
  const row = (await new PrismaDeliveryStore().listInstalments(f.ctx.workspaceId, f.input.projectId))[0]!;
  assert.equal(row.id, f.input.createId); assert.equal(row.sequence, 1); assert.equal(row.status, "planned"); assert.equal(row.plannedAmount.amount, 125.5); assert.equal(row.plannedAmount.currency, "CNY"); assert.equal(row.dueAt, null); assert.equal(row.actualAmount, null); assert.equal(row.settledAt, null);
  const gate = (await f.ctx.store.listMilestones(f.ctx.workspaceId, f.input.projectId))[0]!; assert.equal(gate.status, "pending"); assert.equal(gate.completedAt, null); assert.equal(gate.acceptance, null);
}));
test("same ID concurrent and lost-response replay create one; different content and foreign UUID do not overwrite", { skip }, () => fixture(async f => {
  const pair = await Promise.all([createNativeInstalment(f.ctx, f.input), createNativeInstalment(f.ctx, f.input)]); assert.ok(pair.every(r => r.ok)); assert.equal((await f.ctx.store.listInstalments(f.ctx.workspaceId)).length, 1);
  const again = await createNativeInstalment(f.ctx, f.input); assert.ok(again.ok); if (again.ok) assert.equal(again.value.id, f.input.createId);
  const changed = await createNativeInstalment(f.ctx, { ...f.input, plannedAmount: 500 }); assert.equal(!changed.ok && changed.violations[0]?.code, "creation_changed");
  const other = { ...f.ctx, workspaceId: f.foreign, entitlement: { ...f.ctx.entitlement, workspace_id: f.foreign } };
  assert.equal((await createNativeInstalment(other, { ...f.input, projectId: f.foreignProject, milestoneId: f.foreignMilestone })).ok, false); assert.equal((await f.ctx.store.listInstalments(f.foreign)).length, 0);
  assert.equal((await f.ctx.store.listInstalments(f.ctx.workspaceId))[0]!.plannedAmount.amount, 125.5);
}));
test("two new requests racing for a sequence never update old rows; retry can append the next sequence", { skip }, () => fixture(async f => {
  const a = f.input, b = { ...f.input, createId: randomUUID(), plannedAmount: 200 };
  const pair = await Promise.all([createNativeInstalment(f.ctx, a), createNativeInstalment(f.ctx, b)]);
  assert.ok(pair.some(r => r.ok));
  for (const [i, result] of pair.entries()) if (!result.ok) { assert.equal(result.violations[0]?.code, "instalment_conflict"); assert.equal((await createNativeInstalment(f.ctx, [a, b][i]!)).ok, true); }
  const rows = await f.ctx.store.listInstalments(f.ctx.workspaceId); assert.equal(rows.length, 2); assert.deepEqual(rows.map(r => r.sequence), [1, 2]); assert.equal(new Set(rows.map(r => r.id)).size, 2);
  assert.equal(rows.find(r => r.id === a.createId)?.plannedAmount.amount, a.plannedAmount); assert.equal(rows.find(r => r.id === b.createId)?.plannedAmount.amount, b.plannedAmount);
}));
test("invalid fields, foreign gate, denied and closed project leave no partial rows", { skip }, () => fixture(async f => {
  for (const patch of [{ projectId: f.foreignProject }, { milestoneId: f.foreignMilestone }, { plannedAmount: 0 }, { plannedAmount: 1.001 }, { currency: "bad currency" }, { dueAt: "2027-02-30" }]) assert.equal((await createNativeInstalment(f.ctx, { ...f.input, ...patch })).ok, false);
  assert.equal((await createNativeInstalment({ ...f.ctx, holder: { permissions: new Set() } }, f.input)).ok, false);
  await f.admin.query("UPDATE yucer_delivery.project SET status='closed' WHERE id=$1", [f.input.projectId]); assert.equal((await createNativeInstalment(f.ctx, f.input)).ok, false); assert.equal((await f.ctx.store.listInstalments(f.ctx.workspaceId)).length, 0);
}));
test("explicit calendar date persists; replay refuses an already invoiced plan and does not revert it", { skip }, () => fixture(async f => {
  const input = { ...f.input, dueAt: "2027-01-15" }; const result = await createNativeInstalment(f.ctx, input); assert.ok(result.ok);
  assert.equal((await f.ctx.store.listInstalments(f.ctx.workspaceId))[0]!.dueAt?.toISOString().slice(0, 10), input.dueAt);
  await f.ctx.store.updateInstalment(f.ctx.workspaceId, input.createId, { status: "invoiced" });
  const again = await createNativeInstalment(f.ctx, input); assert.equal(!again.ok && again.violations[0]?.code, "creation_changed"); assert.equal((await f.ctx.store.listInstalments(f.ctx.workspaceId))[0]!.status, "invoiced");
}));

test("smallint sequence limit refuses a new request but an existing exact request still replays", { skip }, () => fixture(async f => {
  await f.ctx.store.createInstalment(f.ctx.workspaceId, { projectId: f.input.projectId, milestoneId: f.input.milestoneId, sequence: 32767, plannedAmount: { amount: f.input.plannedAmount, currency: f.input.currency }, dueAt: null }, f.input.createId);
  const replay = await createNativeInstalment(f.ctx, f.input); assert.ok(replay.ok); if (replay.ok) assert.equal(replay.value.sequence, 32767);
  const fresh = await createNativeInstalment(f.ctx, { ...f.input, createId: randomUUID() }); assert.equal(!fresh.ok && fresh.violations[0]?.code, "instalment_sequence_full"); assert.equal((await f.ctx.store.listInstalments(f.ctx.workspaceId)).length, 1);
}));
