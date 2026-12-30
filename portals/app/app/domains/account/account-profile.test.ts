import assert from "node:assert/strict";
import { test } from "node:test";
import { permissionsForRoles } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { InMemoryAccountStore } from "./store";
import { createAccount, updateAccountProfile } from "./service";

async function fixture() {
  const workspaceId = crypto.randomUUID(), store = new InMemoryAccountStore();
  const ctx = { workspaceId, sub: "alice", holder: { permissions: new Set(permissionsForRoles(["sales_leader"])) }, entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: workspaceId, product: "yucer", tier: "business" as const }, store };
  const created = await createAccount(ctx, { name: "QA Profile", region: null, province: null, industryId: null, segmentId: null, customerTypeId: null, customerSizeId: null, customerNatureId: null, creditCode: null, website: null, employeeCount: null });
  assert.ok(created.ok);
  return { ctx, row: created.value };
}
test("same-customer facts and tier are saved together while unrelated facts stay intact", async () => {
  const { ctx, row } = await fixture();
  const saved = await updateAccountProfile(ctx, row.id, { province: "陕西省", employeeCount: 20 }, { tier: "key" });
  assert.ok(saved.ok);
  assert.deepEqual({ ...saved.value, tier: row.tier, province: row.province, employeeCount: row.employeeCount }, row);
  assert.equal(saved.value.tier, "key"); assert.equal(saved.value.province, "陕西省"); assert.equal(saved.value.employeeCount, 20);
});
test("an invalid province or incomplete strategic plan leaves every original field unchanged", async () => {
  const { ctx, row } = await fixture();
  for (const [patch, tier] of [[{ province: "Unknown" }, "key"], [{ province: "陕西省" }, "strategic"], [{ province: "陕西省" }, "invalid"]] as const) {
    const result = await updateAccountProfile(ctx, row.id, patch, { tier: tier as "key" });
    assert.equal(result.ok, false); assert.deepEqual(await ctx.store.getAccount(ctx.workspaceId, row.id), row);
  }
  const denied = await updateAccountProfile({ ...ctx, holder: { permissions: new Set() } }, row.id, { province: "陕西省" }, { tier: "key" });
  assert.equal(denied.ok, false); assert.deepEqual(await ctx.store.getAccount(ctx.workspaceId, row.id), row);
});

test("strategic customer facts require a complete new plan and cannot silently overwrite an existing period", async () => {
  const { ctx, row } = await fixture();
  const plan = { period: "2027", targetAmount: 100000, contactCadenceDays: 30, execCadenceDays: 7 };
  const saved = await updateAccountProfile(ctx, row.id, { province: "陕西省" }, { tier: "strategic", plan });
  assert.ok(saved.ok);
  const existing = await ctx.store.getAccountPlanForPeriod(ctx.workspaceId, row.id, plan.period);
  assert.ok(existing);
  const conflict = await updateAccountProfile(ctx, row.id, { province: "北京市" }, { tier: "strategic", plan: { ...plan, targetAmount: 200000 } });
  assert.equal(conflict.ok, false);
  assert.deepEqual(await ctx.store.getAccount(ctx.workspaceId, row.id), saved.value);
  assert.deepEqual(await ctx.store.getAccountPlanForPeriod(ctx.workspaceId, row.id, plan.period), existing);
  assert.equal((await updateAccountProfile(ctx, crypto.randomUUID(), { province: "陕西省" })).ok, false);
});
