import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { getPrismaClient } from "../../lib/db";
import { PERM_CODES } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { PrismaStrategyStore } from "../strategy/prisma-store";
import { readCampaignExecutions } from "../strategy/service";
import { InMemoryAccountStore } from "../account/store";
import { InMemoryPipelineStore } from "../pipeline/store";
import { readBasicLookup } from "./basic-lookup-service";
const url = process.env.DATABASE_URL, skip = url ? false : "no DATABASE_URL";

test("real service-role marketing reads preserve parent/workspace identity and lifecycle without aggregate or write", { skip }, async t => {
  const admin = new Client({ connectionString: process.env.TEST_ADMIN_DATABASE_URL ?? url }); await admin.connect();
  const service = new URL(url!); service.username = "yucer_svc"; service.password = ""; process.env.DATABASE_URL = service.href;
  const prisma = await getPrismaClient(), ws = randomUUID(), other = randomUUID(), campaign = randomUUID(), duplicate = randomUUID(), foreign = randomUUID();
  const execution = randomUUID(), same = randomUUID(), wrongParent = randomUUID(), foreignExecution = randomUUID();
  try {
    assert.equal((await prisma.$queryRaw<Array<{ current_user: string }>>`SELECT current_user`)[0]!.current_user, "yucer_svc");
    await admin.query("INSERT INTO yucer_gtm.campaign(id,workspace_id,campaign_no,name,channel,status,budget_amount,currency) VALUES($1,$4,'CAM-ONE','Same campaign','partner','cancelled',0,'EUR'),($2,$4,'CAM-TWO','Same campaign',NULL,'draft',NULL,'CNY'),($3,$5,'CAM-ONE','Same campaign',NULL,'running',NULL,'USD')", [campaign, duplicate, foreign, ws, other]);
    await admin.query("INSERT INTO yucer_gtm.campaign_execution(id,workspace_id,campaign_id,title,action_type,status,due_at) VALUES($1,$5,$6,'Same action','outreach','skipped',NULL),($2,$5,$6,'Same action','content','done','2027-01-02'),($3,$5,$7,'Same action','event','pending',NULL),($4,$8,$9,'Same action','handoff','in_progress',NULL)", [execution, same, wrongParent, foreignExecution, ws, campaign, duplicate, other, foreign]);
    const store = new PrismaStrategyStore(); store.attributedOpportunities = async () => assert.fail("no opportunity attribution"); store.listPlans = async () => assert.fail("no strategy snapshot"); store.listSegments = async () => assert.fail("no market expansion");
    const ctx = { workspaceId: ws, sub: "qa", holder: { permissions: new Set(PERM_CODES) }, entitlement: { ...EMPTY_ENTITLEMENT, product: "yucer", workspace_id: ws, tier: "enterprise" as const }, accounts: new InMemoryAccountStore(), pipeline: new InMemoryPipelineStore(), strategyStore: () => store };
    const snapshot = async () => Promise.all(["campaign", "campaign_execution"].map(async table => (await admin.query(`SELECT * FROM yucer_gtm.${table} WHERE workspace_id IN($1,$2) ORDER BY id`, [ws, other])).rows));
    const before = await snapshot();
    await t.test("exact activity code preserves cancelled state, original zero budget currency and nullable window", async () => {
      const r = await readBasicLookup(ctx, { kind: "campaign", term: "CAM-ONE" }); assert.ok(r.ok && r.result.state === "found");
      assert.equal(r.result.record.id, campaign); assert.equal(r.result.record.href, `/campaign?focus=${campaign}`);
      assert.deepEqual(r.result.fields.find(x => x.key === "budgetAmount"), { key: "budgetAmount", value: 0, currency: "EUR" });
      assert.equal(r.result.fields.find(x => x.key === "campaignStatus")?.value, "cancelled"); assert.equal(r.result.fields.find(x => x.key === "startsAt")?.value, null);
    });
    await t.test("same-name activities and parents require exact selection, never another tenant", async () => {
      const r = await readBasicLookup(ctx, { kind: "campaign", term: "Same campaign" }); assert.ok(r.ok && r.result.state === "choose"); assert.equal(r.result.candidates.length, 2);
      const parent = await readBasicLookup(ctx, { kind: "execution", term: "Same action", parentTerm: "Same campaign" }); assert.ok(parent.ok && parent.result.state === "choose"); assert.equal(parent.result.selection, "parent"); assert.equal(parent.result.candidates.length, 2);
      for (const [parentTerm, parentId] of [["Different", campaign], ["Same campaign", foreign]]) assert.deepEqual(await readBasicLookup(ctx, { kind: "execution", term: "Same action", parentTerm, parentId }), { ok: true, result: { state: "missing", kind: "execution", missingParent: true } });
    });
    await t.test("execution choice remains inside the selected original activity and retains skipped vs done", async () => {
      const r = await readBasicLookup(ctx, { kind: "execution", term: "Same action", parentTerm: "Same campaign", parentId: campaign }); assert.ok(r.ok && r.result.state === "choose"); assert.equal(r.result.candidates.length, 2);
      const selected = await readBasicLookup(ctx, { kind: "execution", term: "Same action", parentTerm: "Same campaign", parentId: campaign, id: execution }); assert.ok(selected.ok && selected.result.state === "found");
      assert.equal(selected.result.parent?.id, campaign); assert.equal(selected.result.record.number, ""); assert.equal(selected.result.record.href, `/campaign?focus=${campaign}&execution=${execution}`);
      assert.equal(selected.result.fields.find(x => x.key === "executionStatus")?.value, "skipped"); assert.equal(selected.result.fields.find(x => x.key === "dueAt")?.value, null);
      const done = await readBasicLookup(ctx, { kind: "execution", term: same.toUpperCase(), parentTerm: "CAM-ONE" }); assert.ok(done.ok && done.result.state === "found"); assert.equal(done.result.fields.find(x => x.key === "executionStatus")?.value, "done"); assert.equal(done.result.fields.find(x => x.key === "dueAt")?.value, "2027-01-02");
    });
    await t.test("changed title, another parent's item or foreign execution cannot be selected", async () => {
      for (const [term, id] of [["Different", execution], ["Same action", wrongParent], ["Same action", foreignExecution]]) assert.deepEqual(await readBasicLookup(ctx, { kind: "execution", term, id, parentTerm: "CAM-ONE" }), { ok: true, result: { state: "missing", kind: "execution" } });
      const missing = await readCampaignExecutions({ ...ctx, store }, foreign); assert.equal(missing.ok, false); if (!missing.ok) assert.equal(missing.violations[0]?.code, "not_found");
    });
    await t.test("missing parent and unknown budget are useful explicit outcomes", async () => {
      assert.deepEqual(await readBasicLookup(ctx, { kind: "execution", term: "Same action" }), { ok: true, result: { state: "need_parent", kind: "execution" } });
      const r = await readBasicLookup(ctx, { kind: "campaign", term: "CAM-TWO" }); assert.ok(r.ok && r.result.state === "found"); assert.equal(r.result.fields.find(x => x.key === "budgetAmount")?.value, null);
    });
    await t.test("current rights and entitlement workspace remain mandatory for both levels", async () => {
      for (const kind of ["campaign", "execution"]) {
        const input = { kind, term: "CAM-ONE", ...(kind === "execution" ? { parentTerm: "CAM-ONE" } : {}) };
        assert.deepEqual(await readBasicLookup({ ...ctx, holder: { permissions: new Set(["copilot.use"]) } }, input), { ok: false, error: "denied" });
        assert.deepEqual(await readBasicLookup({ ...ctx, entitlement: { ...ctx.entitlement, workspace_id: other } }, input), { ok: false, error: "denied" });
      }
    });
    assert.deepEqual(await snapshot(), before);
  } finally {
    await admin.query("DELETE FROM yucer_gtm.campaign_execution WHERE workspace_id IN($1,$2)", [ws, other]);
    await admin.query("DELETE FROM yucer_gtm.campaign WHERE workspace_id IN($1,$2)", [ws, other]);
    await prisma.$disconnect(); await admin.end();
  }
});
