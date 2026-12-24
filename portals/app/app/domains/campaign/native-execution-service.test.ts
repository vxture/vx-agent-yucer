import { test } from "node:test";
import assert from "node:assert/strict";
import { createNativeExecution } from "./native-execution-service";
import { InMemoryStrategyStore } from "../strategy/store";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { permissionsForRoles } from "../../authz/catalog";
function fixture() {
  const store = new InMemoryStrategyStore();
  const ctx = { workspaceId: "ws", sub: "alice", store, holder: { permissions: new Set(permissionsForRoles(["sales_leader"])) }, entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: "ws", product: "yucer", tier: "enterprise" as const }, memberDirectory: { listMembers: async () => [{ sub: "alice", status: "active", displayName: "Alex" }, { sub: "former", status: "inactive", displayName: "Former" }] } };
  const input = { createId: "11111111-1111-4111-a111-111111111111", campaignId: "22222222-2222-4222-a222-222222222222", title: "Supplied item", actionType: "outreach", assigneeSub: null, dueAt: null };
  return { ctx, store, input };
}
test("unknown optional assignee never reads a directory; native creation returns the original writer result", async () => {
  const f = fixture(); f.ctx.memberDirectory.listMembers = async () => assert.fail("no assignee supplied");
  f.store.getCampaign = async () => ({ id: f.input.campaignId, name: "Spring", status: "draft" } as never);
  const saved = await createNativeExecution(f.ctx, f.input); assert.equal(saved.ok, true); if (!saved.ok) return;
  assert.equal(saved.value.id, f.input.createId); assert.equal(saved.value.status, "pending"); assert.equal(saved.value.assigneeSub, null); assert.equal(saved.value.dueAt, null);
  assert.deepEqual(await createNativeExecution(f.ctx, f.input), saved);
  assert.equal((await createNativeExecution(f.ctx, { ...f.input, title: "Do not overwrite" })).ok, false);
});
test("malformed fields, absent permissions and inactive or unavailable assignees are rejected before writes", async () => {
  const f = fixture();
  for (const patch of [{ title: "" }, { title: "x".repeat(256) }, { createId: "bad" }, { campaignId: "bad" }, { actionType: "unknown" }, { dueAt: "2027-02-29" }, { dueAt: "not-a-date" }, { assigneeSub: "x".repeat(129) }, { assigneeSub: "former" }, { assigneeSub: "foreign" }]) assert.equal((await createNativeExecution(f.ctx, { ...f.input, ...patch })).ok, false, JSON.stringify(patch));
  assert.equal((await createNativeExecution({ ...f.ctx, workspaceId: "other" }, f.input)).ok, false);
  assert.equal((await createNativeExecution({ ...f.ctx, holder: { permissions: new Set() } }, f.input)).ok, false);
  f.ctx.memberDirectory.listMembers = async () => { throw Error("unavailable"); };
  assert.equal((await createNativeExecution(f.ctx, { ...f.input, assigneeSub: "alice" })).ok, false);
  assert.deepEqual(await f.store.listExecutions("ws", f.input.campaignId), []);
});
test("an explicitly selected active assignee and due date are retained", async () => {
  const f = fixture(); f.store.getCampaign = async () => ({ id: f.input.campaignId, name: "Spring", status: "draft" } as never);
  const r = await createNativeExecution(f.ctx, { ...f.input, assigneeSub: "alice", dueAt: "2027-03-10" });
  assert.equal(r.ok, true); if (r.ok) { assert.equal(r.value.assigneeSub, "alice"); assert.equal(r.value.dueAt?.toISOString(), "2027-03-10T00:00:00.000Z"); }
});
