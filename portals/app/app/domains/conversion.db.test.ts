import { test } from "node:test";
import assert from "node:assert/strict";
import { Client } from "pg";
import { withDomainTransaction, getPrismaClient } from "../lib/db";
import { EMPTY_ENTITLEMENT } from "../entitlement/types";
import { permissionsForRoles } from "../authz/catalog";
import { scopePipelineStore, scopeSignalStore } from "../authz/scoped-stores";
import { unwrap } from "./shared/result";
import { InMemoryCatalogStore } from "./catalog/store";
import { PrismaSignalStore } from "./signal/prisma-store";
import { PrismaPipelineStore } from "./pipeline/prisma-store";
import { promoteSignal } from "./signal/service";
import { convertLeadToOpportunity, type ConversionContext } from "./conversion";

const database = process.env.DATABASE_URL;
const skip = database ? false : "no DATABASE_URL";
const WS = "eeeeeeee-0000-0000-0000-000000000091";
const ACC = "eeeeeeee-0000-0000-0000-000000000092";

async function pg<T>(work: (c: Client) => Promise<T>) {
  const c = new Client({ connectionString: database });
  await c.connect();
  try { return await work(c); } finally { await c.end(); }
}
async function clean() {
  await pg(async c => {
    for (const table of ["yucer_pipeline.lead", "yucer_pipeline.opportunity", "yucer_pipeline.signal", "yucer_core.account"]) {
      await c.query(`DELETE FROM ${table} WHERE workspace_id = $1`, [WS]);
    }
  });
}
function context(signalStore = new PrismaSignalStore()): ConversionContext {
  return { workspaceId: WS, sub: "rca_owner", holder: { permissions: new Set(permissionsForRoles(["sales_rep"])) },
    entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: WS, product: "yucer", tier: "pro" },
    signalStore, pipelineStore: new PrismaPipelineStore(), catalogStore: new InMemoryCatalogStore() };
}
async function qualified(ctx: ConversionContext) {
  await pg(c => c.query(`INSERT INTO yucer_core.account (id, workspace_id, account_no, name, status) VALUES ($1,$2,'ACC-RCA','Conversion client','active')`, [ACC, WS]));
  const lead = await ctx.signalStore.createLead(WS, { companyName: "Conversion client", accountId: ACC, signalId: null, campaignId: null, score: null, ownerSub: ctx.sub });
  await ctx.signalStore.updateLead(WS, lead.id, { status: "qualified" });
  return lead.id;
}

test("real conversion serializes concurrent requests and recovers the same committed result", { skip }, async () => {
  await clean();
  try {
    const ctx = context();
    const leadId = await qualified(ctx);
    const results = await Promise.all(Array.from({ length: 4 }, () => convertLeadToOpportunity(ctx, { leadId, requirement: "Replace service" })));
    const ids = results.map(r => unwrap(r).opportunity.id);
    assert.equal(new Set(ids).size, 1);
    assert.equal((await ctx.pipelineStore.listOpportunities(WS, { includeClosed: true })).length, 1);
    assert.equal((await ctx.signalStore.getLead(WS, leadId))?.convertedOpportunityId, ids[0]);
    assert.equal(unwrap(await convertLeadToOpportunity(ctx, { leadId, requirement: "Retry after lost receipt" })).opportunity.id, ids[0]);
    const hidden = { ...ctx, signalStore: scopeSignalStore(ctx.signalStore, { kind: "own", sub: "another_owner", accountIds: [] }), pipelineStore: scopePipelineStore(ctx.pipelineStore, { kind: "own", sub: "another_owner", accountIds: [] }) };
    assert.equal((await convertLeadToOpportunity(hidden, { leadId, requirement: "Hidden" })).ok, false);
    assert.equal((await convertLeadToOpportunity({ ...ctx, workspaceId: "eeeeeeee-0000-0000-0000-000000000093" }, { leadId, requirement: "Other workspace" })).ok, false);
    const denied = { ...ctx, holder: { permissions: new Set(permissionsForRoles(["marketing_manager"])) } };
    assert.equal((await convertLeadToOpportunity(denied, { leadId, requirement: "No permission" })).ok, false);
  } finally { await clean(); }
});

test("real conversion rolls back both written domains on writeback refusal and database error", { skip }, async () => {
  await clean();
  try {
    class RefusingStore extends PrismaSignalStore {
      mode: "refuse" | "throw" | "allow" = "refuse";
      override async updateLead(...args: Parameters<PrismaSignalStore["updateLead"]>) {
        const result = await super.updateLead(...args);
        if (args[2].status !== "converted" || this.mode === "allow") return result;
        if (this.mode === "throw") await (await getPrismaClient()).$queryRaw`SELECT 1 / 0`;
        return false;
      }
    }
    const store = new RefusingStore(), ctx = context(store), leadId = await qualified(ctx);
    const input = { leadId, requirement: "Replace service" };
    assert.equal((await convertLeadToOpportunity(ctx, input)).ok, false);
    assert.equal((await store.getLead(WS, leadId))?.status, "qualified");
    assert.equal((await ctx.pipelineStore.listOpportunities(WS, { includeClosed: true })).length, 0);
    await assert.rejects(() => withDomainTransaction(() => convertLeadToOpportunity(ctx, input)), /conversion_rolled_back/);
    assert.equal((await ctx.pipelineStore.listOpportunities(WS, { includeClosed: true })).length, 0);
    assert.equal((await store.getLead(WS, leadId))?.status, "qualified");
    store.mode = "throw";
    await assert.rejects(() => convertLeadToOpportunity(ctx, input));
    assert.equal((await store.getLead(WS, leadId))?.convertedOpportunityId, null);
    assert.equal((await ctx.pipelineStore.listOpportunities(WS, { includeClosed: true })).length, 0);
    store.mode = "allow";
    assert.equal((await convertLeadToOpportunity(ctx, input)).ok, true);
    assert.equal((await ctx.pipelineStore.listOpportunities(WS, { includeClosed: true })).length, 1);
  } finally { await clean(); }
});

test("starter human confirmation preserves null score and concurrently creates at most one lead", { skip }, async () => {
  await clean();
  try {
    const ctx = context();
    const record = await ctx.signalStore.recordSignal(WS, { source: "manual", sourceRef: null, signalType: "intent", subject: "Confirmed enquiry" });
    assert.ok(record);
    const signalCtx = { ...ctx, store: ctx.signalStore, entitlement: { ...ctx.entitlement, tier: "starter" as const } };
    assert.equal((await promoteSignal(signalCtx, record.id, { companyName: "Client" })).ok, false);
    const results = await Promise.all(Array.from({ length: 4 }, () => promoteSignal(signalCtx, record.id, { companyName: "Client", manualConfirmed: true })));
    assert.equal(results.filter(r => r.ok).length, 1);
    const leads = await ctx.signalStore.listLeads(WS);
    assert.equal(leads.length, 1);
    assert.equal(leads[0]!.score, null);
    assert.equal(leads[0]!.signalId, record.id);
    assert.equal((await ctx.signalStore.getSignal(WS, record.id))?.score, null);
  } finally { await clean(); }
});
