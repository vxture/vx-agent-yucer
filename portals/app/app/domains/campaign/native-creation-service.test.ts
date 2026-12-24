import { test } from "node:test";
import assert from "node:assert/strict";
import { createNativeCampaign } from "./native-creation-service";
import { InMemoryStrategyStore } from "../strategy/store";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { permissionsForRoles } from "../../authz/catalog";
function fixture() {
  const store = new InMemoryStrategyStore();
  const ctx = { workspaceId: "ws", sub: "alice", store, holder: { permissions: new Set(permissionsForRoles(["sales_leader"])) }, entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: "ws", product: "yucer", tier: "enterprise" as const }, memberDirectory: { listMembers: async () => [{ sub: "alice", status: "active", displayName: "Alex" }, { sub: "former", status: "inactive", displayName: "Former" }] } };
  const input = { name: "Supplied campaign", campaignNo: "CAMP-QA", currency: "cny", channel: null, budgetAmount: null, ownerSub: null, planId: null, segmentId: null, startsAt: null, endsAt: null };
  return { ctx, store, input };
}
test("a name, number and currency save immediately without reading optional histories or members", async () => {
  const f = fixture(); f.ctx.memberDirectory.listMembers = async () => assert.fail("no owner supplied"); f.store.listSegments = async () => assert.fail("no market supplied");
  const result = await createNativeCampaign(f.ctx, f.input); assert.equal(result.ok, true); if (!result.ok) return;
  assert.equal(result.value.status, "draft"); assert.equal(result.value.currency, "CNY"); assert.equal(result.value.ownerSub, null); assert.equal(result.value.startsAt, null);
  assert.equal((await createNativeCampaign(f.ctx, f.input)).ok, false); assert.equal((await f.store.listCampaigns("ws")).length, 1);
});
test("invalid native fields and foreign scope are rejected before a write", async () => {
  const f = fixture();
  for (const patch of [{ name: "" }, { name: "x".repeat(256) }, { campaignNo: "" }, { campaignNo: "x".repeat(65) }, { currency: "bad-currency" }, { channel: "x".repeat(65) }, { planId: "foreign" }, { segmentId: "foreign" }, { startsAt: "2027-02-29" }, { endsAt: "not-a-date" }, { budgetAmount: NaN }, { budgetAmount: -1 }, { ownerSub: "former" }, { ownerSub: "not-member" }]) assert.equal((await createNativeCampaign(f.ctx, { ...f.input, ...patch })).ok, false, JSON.stringify(patch));
  assert.equal((await createNativeCampaign({ ...f.ctx, workspaceId: "other" }, f.input)).ok, false);
  assert.equal((await f.store.listCampaigns("ws")).length, 0);
});
test("an explicitly selected active owner is retained and directory failures do not leave a campaign", async () => {
  const f = fixture(); const saved = await createNativeCampaign(f.ctx, { ...f.input, ownerSub: "alice" }); assert.equal(saved.ok && saved.value.ownerSub, "alice");
  f.ctx.memberDirectory.listMembers = async () => { throw Error("unavailable"); };
  assert.equal((await createNativeCampaign(f.ctx, { ...f.input, campaignNo: "CAMP-SECOND", ownerSub: "alice" })).ok, false); assert.equal((await f.store.listCampaigns("ws")).length, 1);
});
