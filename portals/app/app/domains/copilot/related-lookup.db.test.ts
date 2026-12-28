import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { getPrismaClient } from "../../lib/db";
import { PrismaAccountStore } from "../account/prisma-store";
import { PrismaPipelineStore } from "../pipeline/prisma-store";
import { PrismaFieldStore } from "../account/field-prisma-store";
import { scopeAccountStore, scopePipelineStore } from "../../authz/scoped-stores";
import { permissionsForRoles } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { readBasicLookup } from "./basic-lookup-service";
import type { LookupInput } from "./lib/basic-lookup";
const url = process.env.DATABASE_URL, skip = url ? false : "no DATABASE_URL";
test("related fast reads use real service-role stores and retain exact parent scope and complete original text without writes", { skip }, async t => {
  const admin = new Client({ connectionString: process.env.TEST_ADMIN_DATABASE_URL ?? url }); await admin.connect();
  const service = new URL(url!); service.username = "yucer_svc"; service.password = ""; process.env.DATABASE_URL = service.href;
  const prisma = await getPrismaClient(), ws = randomUUID(), foreignWs = randomUUID(), account = randomUUID(), second = randomUUID(), foreign = randomUUID(), deal = randomUUID(), hidden = randomUUID();
  const accounts = new PrismaAccountStore(), pipeline = new PrismaPipelineStore(), field = new PrismaFieldStore();
  const ctx = { workspaceId: ws, sub: "qa", holder: { permissions: new Set(permissionsForRoles(["sales_leader"])) }, entitlement: { ...EMPTY_ENTITLEMENT, product: "yucer", workspace_id: ws, tier: "enterprise" as const }, accounts, pipeline, field: () => field };
  const read = async (section: LookupInput["section"], extra: Partial<LookupInput> = {}, context: Parameters<typeof readBasicLookup>[0] = ctx) => {
    const reply = await readBasicLookup(context, { kind: "account", term: "ACC-0042", section, ...extra });
    assert.ok(reply.ok && reply.result.state === "found"); assert.ok(reply.result.related); return reply.result.related;
  };
  try {
    assert.equal((await prisma.$queryRaw<Array<{ current_user: string }>>`SELECT current_user`)[0]!.current_user, "yucer_svc");
    await admin.query("INSERT INTO yucer_core.account(id,workspace_id,account_no,name,status,owner_sub) VALUES($1,$4,'ACC-0042','U05 QA','active','qa'),($2,$4,'ACC-0043','U05 QA','active','other'),($3,$5,'ACC-0042','Foreign','active','qa')", [account, second, foreign, ws, foreignWs]);
    await admin.query("INSERT INTO yucer_pipeline.stage_definition(id,workspace_id,stage_code,name,sort_order,default_probability,is_won,is_terminal) VALUES($1,$2,'qualify','QA Stage',1,10,false,false)", [randomUUID(), ws]);
    await admin.query("INSERT INTO yucer_pipeline.opportunity(id,workspace_id,opportunity_no,name,account_id,stage,owner_sub,requirement) VALUES($1,$3,'OPP-00034','U05 Pilot',$4,'qualify','qa','Known'),($2,$3,'OPP-00035','U05 Hidden',$4,'qualify','other','Private')", [deal, hidden, ws, account]);
    const contacts = [];
    for (let i = 0; i < 12; i++) contacts.push(await accounts.upsertContact(ws, account, { name: `U05 Person ${i}`, title: i === 0 ? "Buyer" : null, department: null, email: null, mobile: null, wechat: null, status: "active" }));
    const raw = "U05 Original\n" + "text\u539f\u6587".repeat(850);
    const note = await field.recordInteraction(ws, { accountId: account, opportunityId: deal, channel: "meeting", actorSub: "qa", occurredAt: new Date("2026-12-28T10:00:00Z"), rawNote: raw, summary: "Not the original" });
    await field.recordInteraction(ws, { accountId: account, opportunityId: hidden, channel: "call", actorSub: "qa", occurredAt: new Date(), rawNote: "PRIVATE hidden deal" });
    await field.createCommitment(ws, { accountId: account, opportunityId: deal, direction: "we_owe", statement: "Original pilot promise", dueAt: new Date("2027-01-15") });
    await field.createCommitment(ws, { accountId: account, opportunityId: hidden, direction: "they_owe", statement: "PRIVATE promise", dueAt: new Date("2027-01-15") });
    await accounts.setOpportunityContact(ws, deal, contacts[0]!.id, { buyingRole: "economic", influence: 0, isPrimary: true, stance: "supporter" });
    await accounts.setOpportunityContact(ws, hidden, contacts[0]!.id, { buyingRole: "user", influence: null, isPrimary: false, stance: "neutral" });
    const rival = await pipeline.createCompetitor(ws, { name: "U05 Rival", aliases: [] });
    await pipeline.appendCompetitorEntry(ws, deal, { competitorId: rival.id, isIncumbent: true, present: true, interactionId: null, authorSub: "qa", source: "manual", proposalId: null });
    await pipeline.appendCompetitorEntry(ws, hidden, { competitorId: rival.id, isIncumbent: false, present: true, interactionId: null, authorSub: "qa", source: "manual", proposalId: null });
    const own = { ...ctx, pipeline: scopePipelineStore(pipeline, { kind: "own", sub: "qa", accountIds: [] }, "qa") };
    const counts = async () => (await admin.query("SELECT (SELECT count(*) FROM yucer_field.interaction WHERE workspace_id=$1)::int AS notes,(SELECT count(*) FROM yucer_field.commitment WHERE workspace_id=$1)::int AS promises,(SELECT count(*) FROM yucer_core.person WHERE workspace_id=$1)::int AS people,(SELECT count(*) FROM yucer_pipeline.opportunity_contact WHERE workspace_id=$1)::int AS roles,(SELECT count(*) FROM yucer_agent.agent_task WHERE workspace_id=$1)::int AS tasks,(SELECT count(*) FROM yucer_pipeline.opportunity_competitor WHERE workspace_id=$1)::int AS competition", [ws])).rows[0];
    const before = await counts();
    await t.test("contacts paginate all twelve current customer people with exact source links and no missing optional fiction", async () => {
      const first = await read("contacts"); assert.equal(first.total, 12); assert.equal(first.rows.length, 10); assert.equal(first.nextOffset, 10);
      const next = await read("contacts", { offset: 10, version: first.version }); assert.equal(next.rows.length, 2); assert.equal(next.nextOffset, null);
      assert.equal(new Set([...first.rows, ...next.rows].map(r => r.id)).size, 12);
      assert.ok(first.rows.every(r => r.source.accountId === account && r.source.kind === "contact"));
    });
    await t.test("long original text is contiguous through the last byte and stays distinct from summary", async () => {
      const first = await read("interactions", {}, own); assert.equal(first.total, 1); assert.equal(first.rows[0]?.text?.value, raw.slice(0, 240));
      let output = "", offset = 0;
      do { const result = await read("interactions", { recordId: note.id, textOffset: offset, version: first.version }, own); const part = result.rows[0]!.text!;
        assert.equal(part.offset, output.length); output += part.value; if (part.nextOffset === null) break; offset = part.nextOffset;
      } while (offset < raw.length);
      assert.equal(output, raw); assert.doesNotMatch(output, /Not the original|PRIVATE/);
    });
    await t.test("commitments, buying roles and competition keep the precise opportunity and exclude other member's deal", async () => {
      for (const section of ["commitments", "buying_roles", "competition"] as const) {
        const result = await read(section, {}, own); assert.equal(result.total, 1, section); assert.equal(result.rows[0]?.source.opportunity?.id, deal);
        assert.doesNotMatch(JSON.stringify(result), /PRIVATE|U05 Hidden/);
      }
      const result = await read("buying_roles", { kind: "opportunity", term: "OPP-00034" }); assert.equal(result.rows[0]?.fields.find(f => f.key === "influence")?.value, 0);
    });
    await t.test("same-name choice rechecks current scoped customer and conjunctive identity before any child read", async () => {
      const result = await readBasicLookup(ctx, { kind: "account", term: "U05 QA", section: "contacts" }); assert.ok(result.ok && result.result.state === "choose"); assert.equal(result.result.candidates.length, 2);
      const scoped = { ...ctx, accounts: scopeAccountStore(accounts, { kind: "own", sub: "qa", accountIds: [] }) };
      for (const id of [second, foreign]) {
        const reply = await readBasicLookup(scoped, { kind: "account", term: "U05 QA", id, section: "contacts" }); assert.ok(reply.ok && reply.result.state === "missing");
      }
      const wrong = await readBasicLookup(ctx, { kind: "account", term: "Wrong name", id: account, section: "contacts" }); assert.ok(wrong.ok && wrong.result.state === "missing");
    });
    assert.deepEqual(await counts(), before);
    await t.test("a new source invalidates page continuation instead of mixing snapshots", async () => {
      const first = await read("interactions", {}, own);
      await field.recordInteraction(ws, { accountId: account, opportunityId: deal, channel: "call", actorSub: "qa", occurredAt: new Date(), rawNote: "New correction", correctsInteractionId: note.id });
      const changed = await read("interactions", { recordId: note.id, textOffset: 240, version: first.version }, own); assert.equal(changed.state, "changed"); assert.deepEqual(changed.rows, []); assert.equal(changed.total, undefined);
    });
  } finally {
    for (const table of ["yucer_pipeline.opportunity_competitor", "yucer_field.commitment", "yucer_field.interaction", "yucer_pipeline.opportunity_contact", "yucer_pipeline.opportunity", "yucer_pipeline.competitor", "yucer_pipeline.stage_definition", "yucer_core.person", "yucer_core.account"]) await admin.query(`DELETE FROM ${table} WHERE workspace_id IN($1,$2)`, [ws, foreignWs]);
    await prisma.$disconnect(); await admin.end();
  }
});
