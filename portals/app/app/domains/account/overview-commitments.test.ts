import { test } from "node:test";
import assert from "node:assert/strict";
import { permissionsForRoles } from "../../authz/catalog";
import { scopeAccountStore, scopePipelineStore } from "../../authz/scoped-stores";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { InMemoryPipelineStore, type OpportunityRecord } from "../pipeline/store";
import { InMemoryFieldStore, type NewCommitment } from "./field-store";
import { readAccountOverviewCommitments } from "./overview-commitments";
import { InMemoryAccountStore, type AccountRecord } from "./store";

const WS = "overview-commitments", NOW = new Date("2026-12-01T12:00:00Z"), DUE = new Date("2026-11-30T12:00:00Z");
function fixture() {
  const accounts = new InMemoryAccountStore(), pipeline = new InMemoryPipelineStore(), field = new InMemoryFieldStore();
  accounts.seed({ accounts: [
    { id: "a", workspaceId: WS, name: "Visible", ownerSub: "rep", healthScore: null },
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
  const promise = (statement: string, over: Partial<NewCommitment> = {}, workspaceId = WS) =>
    field.createCommitment(workspaceId, { accountId: "a", direction: "we_owe", statement, ownerSub: "rep", dueAt: DUE, ...over });
  const interaction = (accountId = "a", opportunityId: string | null = null, workspaceId = WS) =>
    field.recordInteraction(workspaceId, { accountId, opportunityId, actorSub: "rep", channel: "meeting", occurredAt: DUE, rawNote: "private original source" });
  return { ctx, accounts, pipeline, field, promise, interaction };
}

test("overdue overview includes only visible customer and deal scopes, including readable closed-deal promises", async () => {
  const f = fixture();
  await f.promise("customer");
  await f.promise("visible deal", { opportunityId: "visible" });
  await f.promise("closed deal", { opportunityId: "closed" });
  await f.promise("hidden same-customer deal", { opportunityId: "hidden" });
  await f.promise("private customer", { accountId: "private" });
  await f.promise("foreign workspace", {}, "other-workspace");
  await f.promise("foreign account", { accountId: "foreign" });
  await f.promise("mismatched deal account", { opportunityId: "wrong-customer" });
  await f.promise("not due", { dueAt: new Date("2026-12-02T12:00:00Z") });
  const settled = await f.promise("settled");
  await f.field.applyClosure(WS, settled.id, { status: "waived", waiveReason: "no longer required" });
  const result = await readAccountOverviewCommitments(f.ctx, NOW);
  assert.ok(result.ok);
  assert.deepEqual(result.value.map(row => row.statement), ["customer", "visible deal", "closed deal"]);
});

test("origin must itself be readable on the same customer, including complete multi-deal visit history", async () => {
  const f = fixture();
  const customer = await f.interaction(), visible = await f.interaction("a", "visible"), hidden = await f.interaction("a", "hidden");
  const privateCustomer = await f.interaction("private"), foreign = await f.interaction("a", null, "other-workspace");
  const multi = await f.interaction();
  await f.field.bindVisitInteraction(WS, multi.id, ["visible", "hidden"], "multi-visit");
  const safeVisit = await f.interaction();
  await f.field.bindVisitInteraction(WS, safeVisit.id, ["visible"], "safe-visit");
  await f.promise("customer origin", { originInteractionId: customer.id });
  await f.promise("visible origin", { originInteractionId: visible.id });
  await f.promise("safe visit origin", { originInteractionId: safeVisit.id });
  await f.promise("hidden origin", { originInteractionId: hidden.id });
  await f.promise("private customer origin", { originInteractionId: privateCustomer.id });
  await f.promise("foreign origin", { originInteractionId: foreign.id });
  await f.promise("unknown origin", { originInteractionId: "missing" });
  await f.promise("partly hidden visit origin", { opportunityId: "visible", originInteractionId: multi.id });
  const result = await readAccountOverviewCommitments(f.ctx, NOW);
  assert.ok(result.ok);
  assert.deepEqual(result.value.map(row => row.statement), ["customer origin", "visible origin", "safe visit origin"]);
  assert.equal(JSON.stringify(result.value).includes("private original source"), false);
});

test("account-only access retains safe customer promises and origins, while hiding every deal-derived statement", async () => {
  const f = fixture();
  const customer = await f.interaction(), deal = await f.interaction("a", "visible"), visit = await f.interaction();
  await f.field.bindVisitInteraction(WS, visit.id, ["visible"], "deal-visit");
  await f.promise("plain customer");
  await f.promise("safe origin", { originInteractionId: customer.id });
  await f.promise("deal", { opportunityId: "visible" });
  await f.promise("deal origin", { originInteractionId: deal.id });
  await f.promise("deal visit origin", { originInteractionId: visit.id });
  f.pipeline.listOpportunities = async () => { throw Error("pipeline permission must prevent the read"); };
  const result = await readAccountOverviewCommitments({ ...f.ctx, holder: { permissions: new Set(["account.read"] as const) } }, NOW);
  assert.ok(result.ok);
  assert.deepEqual(result.value.map(row => row.statement), ["plain customer", "safe origin"]);
});

test("missing customer access refuses before reading any domain source", async () => {
  const f = fixture();
  let reads = 0;
  f.ctx.store.listAccounts = async () => { reads++; return []; };
  f.field.listCommitments = async () => { reads++; return []; };
  f.pipeline.listOpportunities = async () => { reads++; return []; };
  const noPermission = await readAccountOverviewCommitments({ ...f.ctx, holder: { permissions: new Set() } }, NOW);
  assert.equal(noPermission.ok, false);
  const noEntitlement = await readAccountOverviewCommitments({ ...f.ctx, entitlement: { ...f.ctx.entitlement, tier: null } }, NOW);
  assert.equal(noEntitlement.ok, false);
  assert.equal(reads, 0);
});

test("required source failures are unavailable results rather than invented complete zero counts", async () => {
  for (const source of ["accounts", "commitments", "opportunities", "interactions"] as const) {
    const f = fixture();
    const origin = await f.interaction();
    await f.promise("requires complete read", { originInteractionId: origin.id });
    const reject = async (): Promise<never> => { throw Error("source offline"); };
    if (source === "accounts") f.ctx.store.listAccounts = reject;
    if (source === "commitments") f.field.listCommitments = reject;
    if (source === "opportunities") f.ctx.pipeline.listOpportunities = reject;
    if (source === "interactions") f.field.listInteractions = reject;
    const result = await readAccountOverviewCommitments(f.ctx, NOW);
    assert.equal(result.ok, false, source);
    if (!result.ok) assert.deepEqual(result.violations.map(row => [row.code, row.field]), [["source_unavailable", source]]);
  }
});

test("full authorized overdue roster is not capped at twenty, and absent origins need no interaction read", async () => {
  const f = fixture();
  for (let i = 0; i < 27; i++) await f.promise(`customer-${i}`);
  f.field.listInteractions = async () => { throw Error("no origin needs this source"); };
  const result = await readAccountOverviewCommitments(f.ctx, NOW);
  assert.ok(result.ok);
  assert.equal(result.value.length, 27);
  const empty = fixture();
  const noRows = await readAccountOverviewCommitments(empty.ctx, NOW);
  assert.ok(noRows.ok);
  assert.deepEqual(noRows.value, []);
});
