import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_DISCOVERY_PROFILE, parseDiscoveryProfile, relateDiscoverySignal, selectedDiscoveryAccounts, discoverSignals, discoveryEventKey, groupDiscoveryEvents, type DiscoveryContext, type DiscoveryProfile } from "./lib/discovery";
import { MemoryDiscoveryStore } from "./discovery-store";
import { readDiscoveryInputs, saveDiscoveryProfile } from "./discovery-service";
import { InMemorySignalStore, type SignalRecord } from "./store";
import { InMemoryAccountStore, type AccountRecord } from "../account/store";
import { InMemoryStrategyStore } from "../strategy/store";
import { permissionsForRoles } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { promoteSignal } from "./service";
import { discoveryFeedConfig } from "../../platform/official-feed/config";

const profile = (): DiscoveryProfile => ({ ...structuredClone(DEFAULT_DISCOVERY_PROFILE), markets: { enabled: true, selections: [{ id: "m", keywords: ["encryption"] }] } });
const data = (): DiscoveryContext => ({
  accountsAvailable: true, inventoryComplete: true, marketsAvailable: true, keywords: ["software"], focusIds: new Set(["focus"]),
  accounts: [
    { id: "top", name: "Top Ltd", tier: "custom", healthScore: 90 },
    { id: "focus", name: "Focus Ltd", tier: "standard", healthScore: null },
    { id: "low", name: "Low Ltd", tier: "standard", healthScore: 50 },
  ], markets: [{ id: "m", name: "Security", status: "active" }],
  levels: [{ id: "l", subject: "account", levelCode: "custom", name: "Renamed", rank: 1, isDefault: false, sortOrder: 1, description: null }],
});
function signal(id = "s", over: Partial<SignalRecord> = {}): SignalRecord {
  return { id, workspaceId: "ws", source: "ccgp", sourceRef: id, subject: "Encryption software procurement", signalType: "tender", detectedAt: new Date("2026-11-30"), targeting: null, score: null, accountId: null, status: "new",
    payload: { company_name: "New Buyer", project_number: "PR-01", notice_kind: "tender", published_at: "2026-11-30T02:00:00+08:00" }, ...over };
}
test("discovery profile validates structure, thresholds, duplicate markets, keywords and bounds", () => {
  assert.deepEqual(parseDiscoveryProfile(profile()), profile());
  for (const raw of [null, {}, { ...profile(), customers: { ...profile().customers, minHealth: -1 } }, { ...profile(), expansion: { enabled: true, limit: 11 } }, { ...profile(), markets: { enabled: true, selections: [{ id: "m", keywords: ["x"] }] } }, { ...profile(), markets: { enabled: true, selections: [...profile().markets.selections, ...profile().markets.selections] } }]) assert.equal(parseDiscoveryProfile(raw), null);
});
test("customer presets union configured top ranks with global focus, health excludes unknowns", () => {
  const p = profile(), ctx = data();
  assert.deepEqual(selectedDiscoveryAccounts(p, ctx).map(a => a.id), ["top", "focus"]);
  p.customers.preset = "health"; assert.deepEqual(selectedDiscoveryAccounts(p, ctx).map(a => a.id), ["top"]);
  p.customers.minHealth = 50; assert.equal(selectedDiscoveryAccounts(p, ctx).length, 2);
  p.customers.preset = "all"; assert.equal(selectedDiscoveryAccounts(p, ctx).length, 3);
});
test("known customer wins over market and exploration, with identity confirmation kept explicit", () => {
  const p = profile(), ctx = data(), r = signal("s", { payload: { company_name: "Top Ltd" } });
  assert.equal(relateDiscoverySignal(r, p, ctx)?.kind, "account");
  assert.equal(relateDiscoverySignal(r, p, ctx)?.confirmed, false);
  assert.equal(relateDiscoverySignal({ ...r, accountId: "top" }, p, ctx)?.confirmed, true);
});
test("known customer outside preset never masquerades as a new customer", () => {
  assert.equal(relateDiscoverySignal(signal("s", { payload: { company_name: "Low Ltd" } }), profile(), data()), null);
});
test("outside buyer plus explicit public market term produces buyer-and-signal match", () => {
  const r = relateDiscoverySignal(signal(), profile(), data());
  assert.deepEqual(r, { kind: "market", name: "New Buyer", terms: ["encryption"], marketNames: ["Security"], accountId: null, confirmed: false });
});
test("weak discovery requires a public term, not just absence from customers", () => {
  assert.equal(relateDiscoverySignal(signal("s", { subject: "General software" }), profile(), data())?.kind, "expansion");
  assert.equal(relateDiscoverySignal(signal("s", { subject: "Office chairs" }), profile(), data()), null);
});
test("unknown/incomplete inventories never assert a new customer or bypass hidden links", () => {
  assert.equal(relateDiscoverySignal(signal(), profile(), { ...data(), accountsAvailable: false }), null);
  assert.equal(relateDiscoverySignal(signal("s", { accountId: "invisible" }), profile(), data()), null);
  const ctx = data(); ctx.accounts = [...ctx.accounts, { ...ctx.accounts[0], id: "ambiguous" }];
  assert.equal(relateDiscoverySignal(signal("s", { payload: { company_name: "Top Ltd" } }), profile(), ctx), null);
});
test("disabled markets do not leak old terms into discovery; inactive segments do not match", () => {
  const p = profile(); p.markets.enabled = false;
  assert.equal(relateDiscoverySignal(signal("s", { subject: "Encryption only" }), p, data()), null);
  const ctx = data(); ctx.markets = [{ ...ctx.markets[0], status: "inactive" }];
  assert.notEqual(relateDiscoverySignal(signal(), profile(), ctx)?.kind, "market");
});
test("cross-source copies merge once and retain original evidence, promoted copy wins", () => {
  const a = signal("a"), b = signal("b", { source: "ggzy", status: "promoted" });
  assert.equal(discoveryEventKey(a), discoveryEventKey(b));
  const result = discoverSignals([a, b], profile(), data());
  assert.equal(result.events.length, 1); assert.equal(result.merged, 1);
  assert.equal(result.events[0].record.id, "b"); assert.equal(result.events[0].copies.length, 2);
  assert.equal(a.status, "new");
});
test("same customer different project, package, stage or day never collapses", () => {
  const base = signal();
  const variants = [signal("project", { payload: { ...base.payload, project_number: "PR-02" } }), signal("package", { subject: base.subject + " Package B" }), signal("stage", { payload: { ...base.payload, notice_kind: "award" } }), signal("day", { payload: { ...base.payload, published_at: "2026-12-01" } }), signal("unknown", { payload: {} })];
  assert.equal(groupDiscoveryEvents([base, ...variants]).length, 6);
});
test("small exploration allowance counts pending work independently of processed history", () => {
  const rows = [signal("done", { subject: "Software", status: "dismissed" }), ...Array.from({ length: 5 }, (_, i) => signal(`weak${i}`, { subject: `Software package ${i}` }))];
  const result = discoverSignals(rows, profile(), data());
  assert.equal(result.events.length, 4); assert.equal(result.expansionMore, 2);
  assert.equal(result.rawCount, 6); assert.equal(groupDiscoveryEvents(rows).length, 6);
});
test("saved preset is workspace isolated, cloned and compare-and-swap protected", async () => {
  const store = new MemoryDiscoveryStore(), p = profile();
  assert.equal(await store.save("ws", p, 0), true);
  p.customers.enabled = false;
  assert.equal((await store.read("ws"))?.profile.customers.enabled, true);
  assert.equal(await store.read("other"), null);
  assert.deepEqual(await Promise.all([store.save("ws", profile(), 1), store.save("ws", profile(), 1)]), [true, false]);
});
function fixture() {
  const accounts = new InMemoryAccountStore(), strategy = new InMemoryStrategyStore(), store = new InMemorySignalStore();
  accounts.seed({ accounts: [{ id: "a", name: "Private Customer", workspaceId: "ws", accountNo: "A", tier: "standard", healthScore: 80, ownerSub: "ops" } as AccountRecord] });
  return { workspaceId: "ws", sub: "ops", holder: { permissions: new Set(permissionsForRoles(["sales_leader"])) }, entitlement: { ...EMPTY_ENTITLEMENT, product: "yucer", workspace_id: "ws", tier: "enterprise" as const }, scope: { kind: "workspace" as const }, store, accounts, strategy };
}
test("workspace scope and triage permission required before profile read/write", async () => {
  const ctx = fixture(), store = new MemoryDiscoveryStore(), p = profile(); p.markets.enabled = false; p.markets.selections = [];
  assert.equal((await saveDiscoveryProfile({ ...ctx, scope: { kind: "own", sub: "ops", accountIds: ["a"] } }, p, 0, store)).ok, false);
  assert.equal((await saveDiscoveryProfile({ ...ctx, holder: { permissions: new Set() } }, p, 0, store)).ok, false);
  assert.equal(await store.read("ws"), null);
  assert.equal((await saveDiscoveryProfile(ctx, p, 0, store)).ok, true);
  assert.equal((await saveDiscoveryProfile(ctx, p, 0, store)).ok, false);
});
test("scoped customer read is not mistaken for a complete customer inventory", async () => {
  const ctx = fixture();
  const read = await readDiscoveryInputs({ ...ctx, scope: { kind: "own", sub: "ops", accountIds: ["a"] } }, [], new MemoryDiscoveryStore());
  assert.equal(read.data.inventoryComplete, false);
});
test("public query expansion contains only deliberately selected terms, supports all-off", () => {
  const base = { enabled: true, keywords: ["software"], sources: ["ccgp" as const] }, p = profile();
  assert.deepEqual(discoveryFeedConfig(base, p, true).keywords, ["software", "encryption"]);
  p.customers.enabled = p.markets.enabled = p.expansion.enabled = false;
  assert.equal(discoveryFeedConfig(base, p, true).enabled, false);
  assert.equal(discoveryFeedConfig(base, profile(), false).enabled, false);
});
test("concurrent source copies produce only one lead through the native service", async () => {
  const ctx = fixture();ctx.store.seed({ signals: [signal("a"), signal("b", { source: "ggzy" })] });
  const results = await Promise.all(["a", "b"].map(id => promoteSignal(ctx, id, { companyName: "New Buyer", manualConfirmed: true })));
  assert.equal(results.filter(r => r.ok).length, 1);
  assert.equal((await ctx.store.listLeads("ws")).length, 1);
  const failed = results.find(r => !r.ok)!; assert.ok(!failed.ok); assert.equal(failed.violations[0].code, "official_event_already_promoted");
});
test("scope-limited inventory can match visible customers but never assert a new buyer", () => {
  const ctx = { ...data(), inventoryComplete: false };
  assert.equal(relateDiscoverySignal(signal(), profile(), ctx), null);
  assert.equal(relateDiscoverySignal(signal("s", { accountId: "top" }), profile(), ctx)?.kind, "account");
});
test("profile service rejects unrecognized markets and customer names used as public queries", async () => {
  const ctx = fixture(), store = new MemoryDiscoveryStore();
  ctx.strategy.seed({ segments: [{ id: "m", workspaceId: "ws", name: "Security", status: "active" }] as never });
  const p = profile(); p.markets.selections[0].keywords = ["Private Customer"];
  assert.equal((await saveDiscoveryProfile(ctx, p, 0, store)).error, "discovery_private_keyword");
  p.markets.selections[0].id = "other";
  assert.equal((await saveDiscoveryProfile(ctx, p, 0, store)).error, "discovery_invalid");
  assert.equal(await store.read("ws"), null);
});

test("old profiles inherit tender-only scope; invalid types fail and empty scope pauses acquisition", () => {
  const old = profile(); delete old.noticeKinds;
  assert.deepEqual(parseDiscoveryProfile(old)?.noticeKinds, ["tender"]);
  for (const noticeKinds of [null, "award", ["unknown"], ["award", "award"]]) assert.equal(parseDiscoveryProfile({ ...old, noticeKinds }), null);
  assert.deepEqual(parseDiscoveryProfile({ ...old, noticeKinds: [] })?.noticeKinds, []);
  assert.equal(discoveryFeedConfig({ enabled: true, keywords: ["software"], sources: ["ccgp"] }, { ...old, noticeKinds: [] }, true).enabled, false);
});
test("retained award notices require opt-in while manual information types keep their flow", () => {
  const tender = signal("tender"), award = signal("award", { payload: { ...tender.payload, notice_kind: "award" } });
  const expired = signal("expired", { payload: { ...tender.payload, deadline: "2000-01-01T00:00:00Z" } });
  const manual = signal("manual", { source: "manual", signalType: "hiring", payload: { company_name: "Top Ltd" } });
  const rows = [tender, award, expired, manual];
  assert.deepEqual(discoverSignals(rows, profile(), data()).events.map(e => e.record.id).sort(), ["manual", "tender"]);
  assert.deepEqual(discoverSignals(rows, { ...profile(), noticeKinds: ["award"] }, data()).events.map(e => e.record.id).sort(), ["award", "manual"]);
  assert.equal(rows.length, 4);
});
