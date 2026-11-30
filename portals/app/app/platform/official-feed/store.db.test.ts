import assert from "node:assert/strict";
import { test } from "node:test";
import { Client } from "pg";
import { PrismaFeedStore } from "./store";
import { queryKey } from "./config";
import { drainOfficialFeed } from "./service";
import { SourceError, type FeedAdapter } from "./types";
import { PrismaSignalStore } from "../../domains/signal/prisma-store";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import type { SignalContext } from "../../domains/signal/service";

const URL = process.env.DATABASE_URL, skip = URL ? false : "no DATABASE_URL";
const WS = "c7c7c7c7-1460-4000-8000-000000000001", OTHER = "c7c7c7c7-1460-4000-8000-000000000002";
const config = { enabled: true, keywords: ["software"], sources: ["ccgp"] as const };
const key = { workspaceId: WS, source: "ccgp" as const, queryKey: queryKey("software") };
const now = () => new Date();
async function fixture(work: (db: Client, store: PrismaFeedStore, ctx: SignalContext) => Promise<void>) {
  const db = new Client({ connectionString: URL }); await db.connect();
  const clean = async () => { await db.query("RESET ROLE"); await db.query("DELETE FROM yucer_pipeline.official_feed_state WHERE workspace_id IN ($1,$2)", [WS, OTHER]); await db.query("DELETE FROM yucer_pipeline.signal WHERE workspace_id IN ($1,$2)", [WS, OTHER]); };
  try { await clean(); await work(db, new PrismaFeedStore(), { workspaceId: WS, sub: "svc:official-feed", holder: { permissions: new Set(["signal.triage"]) },
    entitlement: { ...EMPTY_ENTITLEMENT, product: "yucer", workspace_id: WS, tier: "enterprise" }, store: new PrismaSignalStore() }); }
  finally { await clean(); await db.end(); }
}
const adapter: FeedAdapter = {
  source: "ccgp", async list() { return { total: 1, pages: 1, records: [{ ref: "db-1", title: "Procurement", url: "https://www.ccgp.gov.cn/cggg/a.htm", kind: "tender", publishedAt: "2026-11-30T10:00:00+08:00", precision: "second" }] }; },
  async detail(stub) { return { source: "ccgp", sourceRef: stub.ref, subject: stub.title, signalType: "tender", detectedAt: new Date(stub.publishedAt), payload: { notice_kind: "tender" } }; },
};
test("official feed PG: one lease winner, workspace isolation, expired worker cannot commit", { skip }, async () => fixture(async (_db, store) => {
  const at = now(); await store.ensure(key, at);
  const claims = await Promise.all([store.claim(key, at), new PrismaFeedStore().claim(key, at)]);
  assert.equal(claims.filter(Boolean).length, 1); const first = claims.find(Boolean)!;
  assert.equal(await store.read({ ...key, workspaceId: OTHER }), null);
  const later = new Date(at.getTime() + 16 * 60_000), second = await store.claim(key, later); assert.ok(second);
  await assert.rejects(() => store.save(first, first.leaseToken!, later), { code: "lease_lost" });
}));
test("official feed PG: signal and complete checkpoint persist together; replay is idempotent", { skip }, async () => fixture(async (_db, store, ctx) => {
  const result = await drainOfficialFeed(ctx, [adapter], { config, store }); assert.equal(result.recorded, 1); assert.equal(result.failed, 0);
  const row = await store.read(key); assert.equal(row?.state, "updated"); assert.ok(row?.checkpointAt); assert.equal(row.cursor, null);
  const later = () => new Date(Date.now() + 9 * 3600_000);
  const replay = await drainOfficialFeed(ctx, [adapter], { config, store, now: later }); assert.equal(replay.recorded, 0); assert.equal(replay.duplicates, 1);
  assert.equal((await ctx.store.listSignals(WS)).length, 1);
}));
test("official feed PG: failed checkpoint rolls back evidence and keeps completed watermark unchanged", { skip }, async () => fixture(async (_db, _store, ctx) => {
  class Failing extends PrismaFeedStore {
    fail = true;
    override async save(...args: Parameters<PrismaFeedStore["save"]>) {
      await super.save(...args);
      if (this.fail) { this.fail = false; throw new SourceError("network"); }
    }
  }
  const store = new Failing(), result = await drainOfficialFeed(ctx, [adapter], { config, store });
  assert.equal(result.failed, 1); assert.equal(result.recorded, 0); assert.equal((await ctx.store.listSignals(WS)).length, 0);
  const row = await store.read(key); assert.equal(row?.checkpointAt, null); assert.equal(row?.state, "failed");
  const replay = await drainOfficialFeed(ctx, [adapter], { config, store, now: () => new Date(Date.now() + 16 * 60_000) });
  assert.equal(replay.recorded, 1); assert.ok((await store.read(key))?.checkpointAt);
}));
test("official feed PG: service-role operational writes work, immutable keys and constraints are enforced", { skip }, async () => fixture(async (db, store) => {
  await store.ensure(key, now()); await db.query("SET ROLE yucer_svc");
  await db.query("UPDATE yucer_pipeline.official_feed_state SET recorded=2,state='queued' WHERE workspace_id=$1", [WS]);
  const result = await db.query("SELECT recorded FROM yucer_pipeline.official_feed_state WHERE workspace_id=$1", [WS]); assert.equal(result.rows[0].recorded, 2);
  for (const [column, value] of [["workspace_id", OTHER], ["source", "ggzy"], ["query_key", queryKey("other")], ["created_at", new Date()]]) {
    await assert.rejects(() => db.query(`UPDATE yucer_pipeline.official_feed_state SET ${column}=$2 WHERE workspace_id=$1`, [WS, value]), (e: unknown) => (e as {code:string}).code === "42501");
  }
  await assert.rejects(() => db.query("UPDATE yucer_pipeline.official_feed_state SET recorded=-1 WHERE workspace_id=$1", [WS]), (e: unknown) => (e as {code:string}).code === "23514");
  await assert.rejects(() => db.query("UPDATE yucer_pipeline.official_feed_state SET lease_token=gen_random_uuid(),lease_until=NULL WHERE workspace_id=$1", [WS]), (e: unknown) => (e as {code:string}).code === "23514");
}));
