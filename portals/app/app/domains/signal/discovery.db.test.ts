import { test } from "node:test";
import assert from "node:assert/strict";
import { Client } from "pg";
import { PrismaDiscoveryStore } from "./discovery-store";
import { DEFAULT_DISCOVERY_PROFILE } from "./lib/discovery";
import { PrismaSignalStore } from "./prisma-store";
import { promoteSignal, type SignalContext } from "./service";
import { permissionsForRoles } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
const URL = process.env.DATABASE_URL, skip = !URL;
const WS = "c7c7c7c7-1470-4000-8000-000000000001", OTHER = "c7c7c7c7-1470-4000-8000-000000000002";
async function fixture(work: (db: Client, store: PrismaDiscoveryStore) => Promise<void>) {
  const db = new Client({ connectionString: URL }); await db.connect();
  const clean = async () => { await db.query("RESET ROLE"); for (const table of ["signal_discovery_profile", "lead", "signal"]) await db.query(`DELETE FROM yucer_pipeline.${table} WHERE workspace_id IN ($1,$2)`, [WS, OTHER]); };
  try { await clean(); await work(db, new PrismaDiscoveryStore()); }
  finally { await clean(); await db.end(); }
}
test("discovery PG: persisted profile, workspace isolation and concurrent revision protection", { skip }, async () => fixture(async (_db, store) => {
  const p = structuredClone(DEFAULT_DISCOVERY_PROFILE);
  assert.deepEqual(await Promise.all([store.save(WS, p, 0), store.save(WS, p, 0)]).then(a => a.sort()), [false, true]);
  assert.equal((await store.read(WS))?.revision, 1); assert.equal(await store.read(OTHER), null);
  assert.deepEqual(await Promise.all([store.save(WS, p, 1), store.save(WS, p, 1)]).then(a => a.sort()), [false, true]);
  assert.equal((await store.read(WS))?.revision, 2);
}));
test("discovery PG: operational fields writable by service role; anchors and invalid profile protected", { skip }, async () => fixture(async (db, store) => {
  await store.save(WS, structuredClone(DEFAULT_DISCOVERY_PROFILE), 0); await db.query("SET ROLE yucer_svc");
  await db.query("UPDATE yucer_pipeline.signal_discovery_profile SET revision=revision+1,updated_at=now() WHERE workspace_id=$1", [WS]);
  for (const [col, value] of [["workspace_id", OTHER], ["created_at", new Date()]]) await assert.rejects(() => db.query(`UPDATE yucer_pipeline.signal_discovery_profile SET ${col}=$2 WHERE workspace_id=$1`, [WS, value]), (e: unknown) => (e as { code: string }).code === "42501");
  await assert.rejects(() => db.query("UPDATE yucer_pipeline.signal_discovery_profile SET profile='[]'::jsonb WHERE workspace_id=$1", [WS]), (e: unknown) => (e as { code: string }).code === "23514");
  await assert.rejects(() => db.query("UPDATE yucer_pipeline.signal_discovery_profile SET revision=0 WHERE workspace_id=$1", [WS]), (e: unknown) => (e as { code: string }).code === "23514");
}));
test("discovery PG: two simultaneous official source copies create one native lead", { skip }, async () => fixture(async (_db) => {
  const store = new PrismaSignalStore();
  const ctx: SignalContext = { workspaceId: WS, sub: "ops", holder: { permissions: new Set(permissionsForRoles(["sales_leader"])) }, entitlement: { ...EMPTY_ENTITLEMENT, product: "yucer", workspace_id: WS, tier: "enterprise" }, store };
  const ids = [];
  for (const source of ["ccgp", "ggzy"]) {
    const r = await store.recordSignal(WS, { source, sourceRef: "discovery-race", signalType: "tender", subject: "Software procurement", payload: { company_name: "Buyer", project_number: "PR-147", published_at: "2026-11-30", notice_kind: "tender" } }); ids.push(r!.id);
  }
  const results = await Promise.all(ids.map(id => promoteSignal(ctx, id, { companyName: "Buyer", manualConfirmed: true })));
  assert.equal(results.filter(r => r.ok).length, 1); assert.equal((await store.listLeads(WS)).length, 1);
  assert.equal((await promoteSignal(ctx, ids[1], { companyName: "Buyer", manualConfirmed: true })).ok, false);
}));
test("discovery PG: concurrent copies inside shared serializable business transactions remain unique", { skip }, async () => fixture(async () => {
  const { withDomainTransaction } = await import("../../lib/db");
  const store = new PrismaSignalStore();
  const ctx: SignalContext = { workspaceId: WS, sub: "ops", holder: { permissions: new Set(permissionsForRoles(["sales_leader"])) }, entitlement: { ...EMPTY_ENTITLEMENT, product: "yucer", workspace_id: WS, tier: "enterprise" }, store };
  const ids = [];
  for (const source of ["ccgp", "ggzy"]) ids.push((await store.recordSignal(WS, { source, sourceRef: "nested-race", signalType: "tender", subject: "Public software procurement", payload: { company_name: "Buyer", project_number: "PR-148", published_at: "2026-11-30", notice_kind: "tender" } }))!.id);
  const results = await Promise.all(ids.map(id => withDomainTransaction(() => promoteSignal(ctx, id, { companyName: "Buyer", manualConfirmed: true }))));
  assert.equal(results.filter(r => r.ok).length, 1); assert.equal((await store.listLeads(WS)).length, 1);
}));
