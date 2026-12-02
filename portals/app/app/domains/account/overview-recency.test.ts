import { test } from "node:test";
import assert from "node:assert/strict";
import { permissionsForRoles } from "../../authz/catalog";
import { scopeAccountStore, scopePipelineStore } from "../../authz/scoped-stores";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { InMemoryPipelineStore, type OpportunityRecord } from "../pipeline/store";
import { InMemoryFieldStore, type NewInteraction } from "./field-store";
import { DEFAULT_CONTACT_RECENCY_POLICY } from "./lib/contact-recency-policy";
import { readAccountOverviewRecency } from "./overview-recency";
import { InMemoryAccountStore, type AccountRecord } from "./store";

const BANDS = { quietDays: DEFAULT_CONTACT_RECENCY_POLICY.quietDays, staleDays: DEFAULT_CONTACT_RECENCY_POLICY.staleDays };
const WS = "overview-recency", NOW = new Date("2026-12-01T12:00:00Z"), OLD = new Date("2026-11-20T12:00:00Z");
function fixture() {
  const accounts = new InMemoryAccountStore(), pipeline = new InMemoryPipelineStore(), field = new InMemoryFieldStore();
  accounts.seed({ accounts: [
    { id: "a", workspaceId: WS, name: "Visible", ownerSub: "rep", healthScore: null },
    { id: "empty", workspaceId: WS, name: "Empty", ownerSub: "rep", healthScore: null },
    { id: "private", workspaceId: WS, name: "Private", ownerSub: "other", healthScore: null },
    { id: "foreign", workspaceId: "other-workspace", name: "Foreign", ownerSub: "rep", healthScore: null },
  ] as AccountRecord[] });
  pipeline.seed([
    { id: "visible", accountId: "a", workspaceId: WS, ownerSub: "rep", status: "open", expectedCloseAt: null },
    { id: "closed", accountId: "a", workspaceId: WS, ownerSub: "rep", status: "lost", expectedCloseAt: null },
    { id: "hidden", accountId: "a", workspaceId: WS, ownerSub: "other", status: "open", expectedCloseAt: null },
    { id: "wrong-customer", accountId: "private", workspaceId: WS, ownerSub: "rep", status: "open", expectedCloseAt: null },
  ] as OpportunityRecord[]);
  const scope = { kind: "own", sub: "rep", accountIds: [] } as const;
  const ctx = { workspaceId: WS, sub: "rep", store: scopeAccountStore(accounts, scope), pipeline: scopePipelineStore(pipeline, scope), field,
    holder: { permissions: new Set(permissionsForRoles(["sales_rep"])) },
    entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: WS, product: "yucer", tier: "starter" as const } };
  const interaction = (over: Partial<NewInteraction> = {}, workspaceId = WS) => field.recordInteraction(workspaceId, {
    accountId: "a", actorSub: "rep", channel: "meeting", occurredAt: OLD, rawNote: "private customer notes", ...over,
  });
  return { ctx, accounts, pipeline, field, interaction };
}

test("recency uses the latest actual contact including today, excludes future dates and preserves no-history null", async () => {
  const f = fixture();
  await f.interaction();
  await f.interaction({ occurredAt: NOW });
  await f.interaction({ occurredAt: new Date("2026-12-02T12:00:00Z") });
  await f.interaction({ occurredAt: new Date("2026-12-03T12:00:00Z"), accountId: "private" });
  await f.interaction({ occurredAt: new Date("2026-12-04T12:00:00Z") }, "other-workspace");
  const rows = await readAccountOverviewRecency(f.ctx, ["a", "empty", "private", "foreign", "missing", "a"], NOW);
  assert.deepEqual([...rows], [["a", { state: "ready", at: NOW.toISOString(), bands: BANDS }], ["empty", { state: "ready", at: null, bands: BANDS }]]);
  assert.equal(JSON.stringify([...rows]).includes("private customer notes"), false);
});

test("a correction replaces the original occurrence date, and a future correction is not a completed contact", async () => {
  const f = fixture();
  const original = await f.interaction({ occurredAt: NOW });
  const replacement = await f.interaction({ occurredAt: new Date("2026-11-28T12:00:00Z"), correctsInteractionId: original.id });
  let rows = await readAccountOverviewRecency(f.ctx, ["a"], NOW);
  assert.deepEqual(rows.get("a"), { state: "ready", at: "2026-11-28T12:00:00.000Z", bands: BANDS });
  await f.interaction({ occurredAt: new Date("2026-12-02T12:00:00Z"), correctsInteractionId: replacement.id });
  rows = await readAccountOverviewRecency(f.ctx, ["a"], NOW);
  assert.deepEqual(rows.get("a"), { state: "ready", at: null, bands: BANDS });
});

test("single-deal contact must be visible and belong to the same customer", async () => {
  const f = fixture();
  await f.interaction({ opportunityId: "closed" });
  await f.interaction({ opportunityId: "hidden", occurredAt: NOW });
  await f.interaction({ opportunityId: "wrong-customer", occurredAt: NOW });
  await f.interaction({ opportunityId: "missing", occurredAt: NOW });
  assert.deepEqual((await readAccountOverviewRecency(f.ctx, ["a"], NOW)).get("a"), { state: "ready", at: OLD.toISOString(), bands: BANDS });
});

test("a restricted correction cannot revive a superseded public date or leak its replacement date", async () => {
  const f = fixture();
  await f.interaction();
  const original = await f.interaction({ occurredAt: NOW });
  await f.interaction({ opportunityId: "hidden", occurredAt: new Date("2026-11-29T12:00:00Z"), correctsInteractionId: original.id });
  assert.deepEqual((await readAccountOverviewRecency(f.ctx, ["a"], NOW)).get("a"), { state: "ready", at: OLD.toISOString(), bands: BANDS });
});

test("multi-deal visit contact is absent when any scoped opportunity or earlier visit scope is hidden", async () => {
  const f = fixture();
  await f.interaction();
  const partlyHidden = await f.interaction({ occurredAt: NOW });
  await f.field.bindVisitInteraction(WS, partlyHidden.id, ["visible", "hidden"], "restricted-visit");
  const safe = await f.interaction({ occurredAt: new Date("2026-11-27T12:00:00Z") });
  await f.field.bindVisitInteraction(WS, safe.id, ["visible"], "safe-visit");
  const later = await f.interaction({ occurredAt: NOW });
  await f.field.bindVisitInteraction(WS, later.id, ["visible"], "restricted-visit");
  assert.deepEqual((await readAccountOverviewRecency(f.ctx, ["a"], NOW)).get("a"), { state: "ready", at: "2026-11-27T12:00:00.000Z", bands: BANDS });
});

test("account-only permission keeps plain customer contact but cannot reveal single or multi-deal contact", async () => {
  const f = fixture();
  await f.interaction();
  await f.interaction({ opportunityId: "visible", occurredAt: NOW });
  const visit = await f.interaction({ occurredAt: NOW });
  await f.field.bindVisitInteraction(WS, visit.id, ["visible"], "deal-visit");
  f.pipeline.listOpportunities = async () => { throw Error("permission must block pipeline source"); };
  const ctx = { ...f.ctx, holder: { permissions: new Set(["account.read"] as const) } };
  assert.deepEqual((await readAccountOverviewRecency(ctx, ["a"], NOW)).get("a"), { state: "ready", at: OLD.toISOString(), bands: BANDS });
});

test("interaction and opportunity source failures retain unavailable instead of claiming no contact", async () => {
  for (const source of ["interactions", "opportunities"] as const) {
    const f = fixture();
    await f.interaction();
    if (source === "interactions") f.field.listInteractions = async () => { throw Error("offline"); };
    else f.ctx.pipeline.listOpportunities = async () => { throw Error("offline"); };
    assert.deepEqual([...await readAccountOverviewRecency(f.ctx, ["a", "empty"], NOW)],
      [["a", { state: "unavailable" }], ["empty", { state: "unavailable" }]], source);
  }
});

test("customer refusal or failed authorization source performs no interaction reads and exposes no customer ids", async () => {
  const f = fixture();
  let reads = 0;
  f.field.listInteractions = async () => { reads++; return []; };
  assert.equal((await readAccountOverviewRecency({ ...f.ctx, holder: { permissions: new Set() } }, ["a"], NOW)).size, 0);
  assert.equal((await readAccountOverviewRecency({ ...f.ctx, entitlement: { ...f.ctx.entitlement, tier: null } }, ["a"], NOW)).size, 0);
  f.ctx.store.listAccounts = async () => { throw Error("accounts unavailable"); };
  assert.equal((await readAccountOverviewRecency(f.ctx, ["a"], NOW)).size, 0);
  assert.equal(reads, 0);
});

test("large recency batches use fixed source reads and no per-customer reads", async () => {
  const f = fixture();
  const ids = Array.from({ length: 80 }, (_, i) => `batch-${i}`);
  f.accounts.seed({ accounts: ids.map(id => ({ id, workspaceId: WS, name: id, ownerSub: "rep", healthScore: null } as AccountRecord)) });
  let accountReads = 0, interactionReads = 0, pipelineReads = 0, policyReads = 0;
  const accounts = f.ctx.store.listAccounts.bind(f.ctx.store), interactions = f.field.listInteractions.bind(f.field), opportunities = f.ctx.pipeline.listOpportunities.bind(f.ctx.pipeline);
  const policy = f.field.getContactRecencyPolicy.bind(f.field);
  f.ctx.store.listAccounts = async (...args) => { accountReads++; return accounts(...args); };
  f.field.listInteractions = async (...args) => { interactionReads++; assert.equal(args[1]?.limit, undefined); return interactions(...args); };
  f.ctx.pipeline.listOpportunities = async (...args) => { pipelineReads++; return opportunities(...args); };
  f.field.getContactRecencyPolicy = async (...args) => { policyReads++; return policy(...args); };
  assert.equal((await readAccountOverviewRecency(f.ctx, ids, NOW)).size, 80);
  assert.deepEqual({ accountReads, interactionReads, pipelineReads, policyReads }, { accountReads: 1, interactionReads: 1, pipelineReads: 2, policyReads: 1 });
});

test("recency reminder bands use workspace policy and fail without guessing a default", async () => {
  const f = fixture();
  await f.interaction();
  await f.field.setContactRecencyPolicy(WS, { quietDays: 7, staleDays: 14, chainWarmDays: 60 });
  assert.deepEqual((await readAccountOverviewRecency(f.ctx, ["a"], NOW)).get("a"), { state: "ready", at: OLD.toISOString(), bands: { quietDays: 7, staleDays: 14 } });
  f.field.getContactRecencyPolicy = async () => { throw Error("policy unavailable"); };
  assert.deepEqual((await readAccountOverviewRecency(f.ctx, ["a"], NOW)).get("a"), { state: "ready", at: OLD.toISOString(), bands: null });
});
