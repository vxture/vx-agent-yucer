import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { getPrismaClient } from "../../lib/db";
import { PrismaStrategyStore } from "../strategy/prisma-store";
import { createNativeCampaign } from "./native-creation-service";
import { campaignDraftFromInput } from "./lib/creation";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { permissionsForRoles } from "../../authz/catalog";
const url = process.env.DATABASE_URL, skip = url ? false : "no DATABASE_URL";
async function fixture(work: (f: Awaited<ReturnType<typeof setup>>) => Promise<void>) {
  const f = await setup();
  try { await work(f); } finally {
    await f.admin.query("DELETE FROM yucer_gtm.campaign WHERE workspace_id=$1", [f.ws]);
    await f.prisma.$disconnect(); await f.admin.end();
  }
}
async function setup() {
  const admin = new Client({ connectionString: process.env.TEST_ADMIN_DATABASE_URL ?? url }); await admin.connect();
  const service = new URL(url!); service.username = "yucer_svc"; service.password = ""; process.env.DATABASE_URL = service.href;
  const prisma = await getPrismaClient(); assert.equal((await prisma.$queryRaw<Array<{ current_user: string }>>`SELECT current_user`)[0]!.current_user, "yucer_svc");
  const ws = randomUUID(), store = new PrismaStrategyStore();
  const ctx = { workspaceId: ws, sub: "qa", store, holder: { permissions: new Set(permissionsForRoles(["sales_leader"])) }, entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: ws, product: "yucer", tier: "enterprise" as const } };
  const draft = { campaignNo: `CAMP-${randomUUID()}`, name: "QA fictional campaign", planId: null, segmentId: null, channel: null, budgetAmount: null, currency: "CNY", ownerSub: null, startsAt: null, endsAt: null };
  return { admin, prisma, ws, store, ctx, draft };
}
test("simple campaign saves a real draft with empty optional facts and independently reads the original values", { skip }, async () => fixture(async f => {
  const literal = campaignDraftFromInput("新增活动；名称：QA fictional exchange");
  const saved = await createNativeCampaign(f.ctx, { ...f.draft, name: literal.patch.name! }); assert.equal(saved.ok, true); if (!saved.ok) return;
  const read = await new PrismaStrategyStore().getCampaign(f.ws, saved.value.id); assert.ok(read);
  assert.equal(read.name, "QA fictional exchange"); assert.equal(read.campaignNo, f.draft.campaignNo); assert.equal(read.status, "draft");
  for (const k of ["planId", "segmentId", "channel", "budgetAmount", "ownerSub", "startsAt", "endsAt"] as const) assert.equal(read[k], null, k);
  assert.equal(read.currency, "CNY"); assert.equal(await f.store.getCampaign(randomUUID(), saved.value.id), null);
  assert.equal((await f.admin.query("SELECT count(*)::int n FROM yucer_gtm.campaign_execution WHERE workspace_id=$1", [f.ws])).rows[0].n, 0);
  const again = await createNativeCampaign(f.ctx, { ...f.draft, name: "Must not overwrite" }); assert.equal(again.ok, false);
  assert.equal((await f.admin.query("SELECT count(*)::int n FROM yucer_gtm.campaign WHERE workspace_id=$1", [f.ws])).rows[0].n, 1);
  assert.equal((await f.store.getCampaign(f.ws, saved.value.id))?.name, read.name);
}));
test("foreign links, bad date order, negative budget and absent permissions cannot create partial campaigns", { skip }, async () => fixture(async f => {
  const inputs = [{ ...f.draft, planId: randomUUID() }, { ...f.draft, segmentId: randomUUID() }, { ...f.draft, budgetAmount: -1 }, { ...f.draft, startsAt: "2027-03-11", endsAt: "2027-03-10" }];
  for (const input of inputs) assert.equal((await createNativeCampaign(f.ctx, input)).ok, false);
  assert.equal((await createNativeCampaign({ ...f.ctx, holder: { permissions: new Set() } }, f.draft)).ok, false);
  assert.equal((await f.store.listCampaigns(f.ws)).length, 0);
}));
