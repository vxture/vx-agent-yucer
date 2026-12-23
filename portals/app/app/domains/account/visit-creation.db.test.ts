import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { getPrismaClient } from "../../lib/db";
import { PrismaVisitStore } from "./visit-prisma-store";
import { PrismaAccountStore } from "./prisma-store";
import { PrismaPipelineStore } from "../pipeline/prisma-store";
import { scopeAccountStore, scopePipelineStore } from "../../authz/scoped-stores";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { permissionsForRoles } from "../../authz/catalog";
import { createVisit, readVisit, type VisitContext } from "./visit-service";
import { unwrap } from "../shared/result";
import { emptyVisitCreation, visitCreationPlan } from "./lib/visit-draft";
import type { VisitReceipt } from "./visit-store";
const url = process.env.DATABASE_URL, skip = url ? false : "no DATABASE_URL";
async function fixture(work: (f: Awaited<ReturnType<typeof setup>>) => Promise<void>) {
  const f = await setup();
  try { await work(f); } finally {
    await f.admin.query("BEGIN"); await f.admin.query("SET CONSTRAINTS ALL DEFERRED");
    for (const table of ["visit_command_receipt", "visit_opportunity_scope", "visit_plan_revision", "visit"]) await f.admin.query(`DELETE FROM yucer_field.${table} WHERE workspace_id=$1`, [f.ws]);
    await f.admin.query("DELETE FROM yucer_core.account WHERE workspace_id=$1", [f.ws]); await f.admin.query("DELETE FROM local_authz.member WHERE workspace_id=$1", [f.ws]); await f.admin.query("COMMIT");
    await f.prisma.$disconnect(); await f.admin.end();
  }
}
async function setup() {
  const admin = new Client({ connectionString: process.env.TEST_ADMIN_DATABASE_URL ?? url }); await admin.connect();
  const service = new URL(url!); service.username = "yucer_svc"; service.password = ""; process.env.DATABASE_URL = service.href;
  const prisma = await getPrismaClient(); assert.equal((await prisma.$queryRaw<Array<{ current_user: string }>>`SELECT current_user`)[0]!.current_user, "yucer_svc");
  const ws = randomUUID(), account = randomUUID(), hidden = randomUUID(), sub = "visit-quick-qa";
  await admin.query("INSERT INTO local_authz.member(workspace_id,sub) VALUES($1,$2)", [ws, sub]);
  await admin.query("INSERT INTO yucer_core.account(id,workspace_id,account_no,name,status,owner_sub) VALUES($1,$3,'VIS-QUICK','Visible QA','active',$4),($2,$3,'VIS-HIDE','Hidden QA','active','other')", [account, hidden, ws, sub]);
  const ctx: VisitContext = { workspaceId: ws, sub, holder: { permissions: new Set(permissionsForRoles(["sales_leader"])) }, entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: ws, product: "yucer", tier: "enterprise" }, store: new PrismaVisitStore(), accountStore: scopeAccountStore(new PrismaAccountStore(), { kind: "own", sub, accountIds: [] }), pipelineStore: scopePipelineStore(new PrismaPipelineStore(), { kind: "workspace" }) };
  const plan = visitCreationPlan({ ...emptyVisitCreation, accountId: account, subject: "QA visit draft" }, randomUUID());
  return { admin, prisma, ws, account, hidden, sub, ctx, plan };
}
test("service-role draft save and replay create one real number, empty optional facts and no interaction", { skip }, async () => fixture(async f => {
  const input = { requestId: randomUUID(), accountId: f.account, subject: "QA corrected visit", plan: f.plan };
  const first = unwrap(await createVisit(f.ctx, input));
  const replay = unwrap(await createVisit({ ...f.ctx, store: new PrismaVisitStore() }, input));
  assert.equal(replay.visit.id, first.visit.id); assert.equal(replay.receipt.id, first.receipt.id); assert.equal(replay.replayed, true);
  const read = unwrap(await readVisit({ ...f.ctx, store: new PrismaVisitStore() }, first.visit.id));
  assert.match(read.visit.visitNo, /^VIS-/); assert.equal(read.visit.subject, input.subject); assert.equal(read.visit.ownerSub, f.sub); assert.equal(read.visit.accountId, f.account); assert.equal(read.visit.status, "draft"); assert.equal(read.visit.confirmedPlanId, null); assert.equal(read.visit.latestFeedbackId, null);
  assert.deepEqual(read.plans[0]!.content, f.plan); assert.equal((await f.admin.query("SELECT count(*)::int AS n FROM yucer_field.visit WHERE workspace_id=$1", [f.ws])).rows[0].n, 1);
  assert.equal((await f.admin.query("SELECT count(*)::int AS n FROM yucer_field.interaction WHERE workspace_id=$1", [f.ws])).rows[0].n, 0);
}));
test("hidden or foreign references cannot create a draft; a receipt failure rolls back the plan and visit before a successful retry", { skip }, async () => fixture(async f => {
  const input = { requestId: randomUUID(), accountId: f.account, subject: "Atomic draft", plan: f.plan };
  for (const accountId of [f.hidden, randomUUID()]) assert.equal((await createVisit(f.ctx, { ...input, requestId: randomUUID(), accountId })).ok, false);
  assert.equal((await createVisit({ ...f.ctx, workspaceId: randomUUID() }, input)).ok, false);
  assert.equal((await createVisit(f.ctx, { ...input, plan: { ...f.plan, opportunityIds: [randomUUID()] } })).ok, false);
  class FailingReceipt extends PrismaVisitStore { override async appendReceipt(_receipt: VisitReceipt) { throw Error("injected receipt failure"); } }
  await assert.rejects(createVisit({ ...f.ctx, store: new FailingReceipt() }, input), /injected receipt failure/);
  assert.equal((await f.admin.query("SELECT count(*)::int AS n FROM yucer_field.visit WHERE workspace_id=$1", [f.ws])).rows[0].n, 0);
  const corrected = { ...input, subject: "Human corrected draft", plan: { ...f.plan, plannedAt: "2027-01-15T06:00:00.000Z", attendees: [{ contactId: null, externalName: "Explicit QA attendee", roleAtTime: null }], location: "Supplied QA location" } };
  const created = unwrap(await createVisit(f.ctx, corrected));
  const read = unwrap(await readVisit(f.ctx, created.visit.id)); assert.equal(read.visit.subject, corrected.subject); assert.deepEqual(read.plans[0]!.content, corrected.plan);
}));
