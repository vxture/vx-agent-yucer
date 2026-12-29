import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { getPrismaClient } from "../../lib/db";
import { PERM_CODES } from "../../authz/catalog";
import { scopeSignalStore } from "../../authz/scoped-stores";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { PrismaSignalStore } from "../signal/prisma-store";
import { InMemoryAccountStore } from "../account/store";
import { InMemoryPipelineStore } from "../pipeline/store";
import { readBasicLookup } from "./basic-lookup-service";
const url = process.env.DATABASE_URL, skip = url ? false : "no DATABASE_URL";

test("real service-role demand reads preserve scope, original evidence and lifecycle without writes", { skip }, async t => {
  const admin = new Client({ connectionString: process.env.TEST_ADMIN_DATABASE_URL ?? url }); await admin.connect();
  const service = new URL(url!); service.username = "yucer_svc"; service.password = ""; process.env.DATABASE_URL = service.href;
  const prisma = await getPrismaClient(), ws = randomUUID(), other = randomUUID(), lead = randomUUID(), hidden = randomUUID(), foreignLead = randomUUID();
  const signal = randomUUID(), second = randomUUID(), foreignSignal = randomUUID();
  try {
    assert.equal((await prisma.$queryRaw<Array<{ current_user: string }>>`SELECT current_user`)[0]!.current_user, "yucer_svc");
    await admin.query("INSERT INTO yucer_pipeline.signal(id,workspace_id,source,source_ref,signal_type,subject,payload,status,score,detected_at) VALUES($1,$4,'manual','opaque-qa','intent','Same signal',$5::jsonb,'dismissed',0,'2026-11-01'),($2,$4,'partner',NULL,'intent','Same signal','{}','scored',NULL,'2026-11-02'),($3,$6,'manual','opaque-qa','intent','Same signal','{}','new',NULL,'2026-11-03')", [signal, second, foreignSignal, ws, JSON.stringify({ company_name: "Original company", summary: "Recorded summary", unknown: "DO_NOT_EXPOSE" }), other]);
    await admin.query("INSERT INTO yucer_pipeline.lead(id,workspace_id,lead_no,company_name,subject,summary,owner_sub,status,score,signal_id) VALUES($1,$4,'LEAD-00001','Same company','Same lead','Known need','alice','converted',0,$5),($2,$4,'LEAD-00002','Same company','Same lead',NULL,'bob','working',NULL,NULL),($3,$6,'LEAD-00001','Same company','Same lead',NULL,'alice','new',NULL,NULL)", [lead, hidden, foreignLead, ws, signal, other]);
    const store = new PrismaSignalStore(), ctx = { workspaceId: ws, sub: "alice", holder: { permissions: new Set(PERM_CODES) }, entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: ws, product: "yucer", tier: "enterprise" as const }, accounts: new InMemoryAccountStore(), pipeline: new InMemoryPipelineStore(), signalStore: () => store };
    const own = { ...ctx, signalStore: () => scopeSignalStore(store, { kind: "own", sub: "alice", accountIds: [] }) };
    const snapshot = async () => Promise.all(["signal", "lead"].map(async table => (await admin.query(`SELECT * FROM yucer_pipeline.${table} WHERE workspace_id IN($1,$2) ORDER BY id`, [ws, other])).rows));
    const baseline = await snapshot();
    await t.test("exact lead number keeps terminal state, stored zero, source attribution and missing optional fields", async () => {
      const r = await readBasicLookup(own, { kind: "lead", term: "LEAD-00001" }); assert.ok(r.ok && r.result.state === "found");
      assert.equal(r.result.record.id, lead); assert.equal(r.result.record.href, `/lead?focus=${lead}`);
      for (const [key, value] of [["leadStatus", "converted"], ["storedScore", 0], ["leadOrigin", "signal"], ["contactName", null], ["nextFollowUpOn", null]]) assert.equal(r.result.fields.find(x => x.key === key)?.value, value);
    });
    await t.test("duplicate company or subject is resolved only after original member visibility", async () => {
      const all = await readBasicLookup(ctx, { kind: "lead", term: "Same company" }); assert.ok(all.ok && all.result.state === "choose"); assert.equal(all.result.candidates.length, 2);
      const visible = await readBasicLookup(own, { kind: "lead", term: "Same lead" }); assert.ok(visible.ok && visible.result.state === "found"); assert.equal(visible.result.record.id, lead);
      for (const [term, id] of [["Different", lead], ["Same lead", hidden], ["Same company", foreignLead]]) assert.deepEqual(await readBasicLookup(own, { kind: "lead", term, id }), { ok: true, result: { state: "missing", kind: "lead" } });
    });
    await t.test("shared signal duplicate choices expose provenance, not a fabricated business number", async () => {
      const r = await readBasicLookup(own, { kind: "signal", term: "Same signal" }); assert.ok(r.ok && r.result.state === "choose"); assert.equal(r.result.candidates.length, 2);
      assert.ok(r.result.candidates.every(row => row.number === "" && row.evidence));
      const chosen = await readBasicLookup(own, { kind: "signal", term: "Same signal", id: signal }); assert.ok(chosen.ok && chosen.result.state === "found");
      assert.equal(chosen.result.record.href, `/signal?focus=${signal}`); assert.equal(chosen.result.fields.find(x => x.key === "signalStatus")?.value, "dismissed");
      assert.equal(chosen.result.fields.find(x => x.key === "storedScore")?.value, 0); assert.equal(chosen.result.fields.find(x => x.key === "evidenceSummary")?.value, "Recorded summary");
      assert.doesNotMatch(JSON.stringify(chosen), /DO_NOT_EXPOSE|payload|ownerSub|workspaceId/);
    });
    await t.test("known signal UUID is exact and foreign or changed subject cannot be selected", async () => {
      const r = await readBasicLookup(own, { kind: "signal", term: signal }); assert.ok(r.ok && r.result.state === "found"); assert.equal(r.result.record.id, signal);
      for (const [term, id] of [["Different", signal], ["Same signal", foreignSignal]]) assert.deepEqual(await readBasicLookup(own, { kind: "signal", term, id }), { ok: true, result: { state: "missing", kind: "signal" } });
    });
    await t.test("unknown signal payload and score do not replace known state or fabricate facts", async () => {
      const r = await readBasicLookup(ctx, { kind: "signal", term: "Same signal", id: second }); assert.ok(r.ok && r.result.state === "found");
      for (const key of ["companyName", "evidenceSummary", "storedScore", "sourceRef"]) assert.equal(r.result.fields.find(x => x.key === key)?.value, null);
      assert.equal(r.result.fields.find(x => x.key === "signalStatus")?.value, "scored");
    });
    await t.test("fresh domain permission removal and entitlement workspace mismatch prevent data reads", async () => {
      for (const kind of ["lead", "signal"]) {
        assert.deepEqual(await readBasicLookup({ ...ctx, holder: { permissions: new Set(["copilot.use"]) } }, { kind, term: "Same signal" }), { ok: false, error: "denied" });
        assert.deepEqual(await readBasicLookup({ ...ctx, entitlement: { ...ctx.entitlement, workspace_id: other } }, { kind, term: "Same signal" }), { ok: false, error: "denied" });
      }
    });
    assert.deepEqual(await snapshot(), baseline);
  } finally {
    await admin.query("DELETE FROM yucer_pipeline.lead WHERE workspace_id IN($1,$2)", [ws, other]);
    await admin.query("DELETE FROM yucer_pipeline.signal WHERE workspace_id IN($1,$2)", [ws, other]);
    await prisma.$disconnect(); await admin.end();
  }
});
