import { test } from "node:test";
import assert from "node:assert/strict";
import { createNativeOpportunity, type NativeOpportunityInput } from "./native-creation-service";
import { InMemoryPipelineStore } from "./store";
import { InMemoryAccountStore, type AccountRecord } from "../account/store";
import { InMemoryPlanningStore } from "../planning/store";
import { InMemoryCatalogStore } from "../catalog/store";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { permissionsForRoles } from "../../authz/catalog";
function fixture() {
  const accounts = new InMemoryAccountStore(); let visible = true;
  accounts.getAccount = async (ws, id) => visible && ws === "ws" && id === "a" ? { id, workspaceId: ws, name: "Customer" } as AccountRecord : null;
  return { ctx: { workspaceId: "ws", sub: "alice", holder: { permissions: new Set(permissionsForRoles(["sales_leader"])) }, entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: "ws", product: "yucer", tier: "enterprise" as const }, store: new InMemoryPipelineStore(), accounts, planning: new InMemoryPlanningStore(), catalog: new InMemoryCatalogStore() }, hide: () => { visible = false; } };
}
const input: NativeOpportunityInput = { name: "Inspection", accountId: "a", territoryId: null, requirement: "Unify records", amount: null, expectedCloseAt: null };
test("basic native save uses original stage, attribution, owner and optional-empty conventions", async () => {
  const f = fixture(), result = await createNativeOpportunity(f.ctx, input);
  assert.equal(result.ok, true); if (!result.ok) return;
  assert.equal(result.value.name, input.name); assert.equal(result.value.requirement, input.requirement); assert.equal(result.value.ownerSub, "alice");
  assert.equal(result.value.stage, "qualify"); assert.equal(result.value.campaignId, null); assert.equal(result.value.planId, null);
  assert.equal(result.value.amount, null); assert.equal(result.value.expectedCloseAt, null); assert.match(result.value.opportunityNo, /^OPP/);
});
test("save rechecks current customer visibility and optional territory; it cannot save guessed or foreign references", async () => {
  const f = fixture(); f.hide(); assert.equal((await createNativeOpportunity(f.ctx, input)).ok, false);
  const other = fixture(); assert.equal((await createNativeOpportunity(other.ctx, { ...input, accountId: "foreign" })).ok, false);
  assert.equal((await createNativeOpportunity(other.ctx, { ...input, territoryId: "missing" })).ok, false);
  assert.equal((await other.ctx.store.listOpportunities("ws", {})).length, 0);
});
test("unknown need, invalid date and invalid money fail before any opportunity is created; valid manual correction works", async () => {
  const f = fixture();
  for (const patch of [{ requirement: " " }, { expectedCloseAt: "2026-02-30" }, { amount: NaN }, { amount: Infinity }, { amount: -1 }, { name: "x".repeat(256) }]) assert.equal((await createNativeOpportunity(f.ctx, { ...input, ...patch })).ok, false);
  assert.equal((await f.ctx.store.listOpportunities("ws", {})).length, 0);
  assert.equal((await createNativeOpportunity(f.ctx, { ...input, amount: 0, expectedCloseAt: "2027-01-31" })).ok, true);
});
test("a reader cannot acquire create authority through the native boundary", async () => {
  const f = fixture(); f.ctx.accounts.getAccount = async () => assert.fail("no data read before gate");
  assert.equal((await createNativeOpportunity({ ...f.ctx, holder: { permissions: new Set() } }, input)).ok, false);
});
