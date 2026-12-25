import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { prepareInstalmentCreationDraft } from "./instalment-creation-service";
import { createNativeInstalment, instalmentCreationChoices, type NativeInstalmentInput } from "./native-instalment-service";
import { InMemoryDeliveryStore } from "./store";
import { InMemoryAccountStore } from "../account/store";
import { InMemoryCopilotStore } from "../copilot/store";
import { permissionsForRoles } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { emptyInstalmentCreation } from "./lib/instalment-creation";
import { InMemoryAuditStore, setAuditStore } from "../../audit/lib/store";
import type { AtlasClient } from "../../agent/atlas/client";
async function fixture() {
  setAuditStore(new InMemoryAuditStore()); const store = new InMemoryDeliveryStore(), projectId = randomUUID(), milestoneId = randomUUID();
  await store.createProject("ws", { accountId: randomUUID(), projectNo: "PRJ-1", name: "Rollout", opportunityId: null, managerSub: null, contractAmount: null, currency: "CNY", endsAt: null, engagementType: "one_off" }, projectId);
  await store.upsertMilestone("ws", projectId, { sequence: 1, name: "Pilot", dueAt: null, status: "pending", completedAt: null, baselineDueAt: null, acceptance: null }, milestoneId);
  const ctx = { workspaceId: "ws", sub: "member", holder: { permissions: new Set(permissionsForRoles(["sales_leader"])) }, entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: "ws", product: "yucer", tier: "enterprise" as const }, store };
  const calls: Record<string, unknown>[] = []; let fail = false;
  const deps = { tenantId: "tenant", subjectToken: "member-ticket", copilotStore: new InMemoryCopilotStore(), meter: { admit: () => ({ ok: true as const }), record: async () => "recorded" }, atlasClient: { chat: async (_p: string, request: Record<string, unknown>) => { calls.push(request); if (fail) throw Error("unavailable"); return { message: { content: '{"fields":{"milestoneRef":"Pilot","plannedAmount":"100"}}' }, usage: { totalTokens: 20 } }; } } as unknown as AtlasClient };
  const input: NativeInstalmentInput = { createId: randomUUID(), projectId, milestoneId, plannedAmount: 125.5, currency: "CNY", dueAt: null };
  return { ctx, deps, calls, input, fail: () => { fail = true; }, account: { ...ctx, store: new InMemoryAccountStore() } };
}
test("literal instalment has zero inference and saves planned metadata with optional date empty", async () => {
  const f = await fixture(), result = await prepareInstalmentCreationDraft(f.ctx, { text: "new instalment; milestone: Pilot; amount: 100", values: emptyInstalmentCreation }, f.deps);
  assert.equal(result.ok, true); assert.equal(f.calls.length, 0); assert.equal((await f.ctx.store.listInstalments("ws")).length, 0);
  const saved = await createNativeInstalment(f.ctx, f.input); assert.ok(saved.ok); if (!saved.ok) return;
  assert.equal(saved.value.id, f.input.createId); assert.equal(saved.value.status, "planned"); assert.equal(saved.value.actualAmount, null); assert.equal(saved.value.settledAt, null); assert.equal(saved.value.dueAt, null);
  assert.equal((await f.ctx.store.listMilestones("ws"))[0]!.status, "pending");
});
test("one short extraction needs no history, choice reload or business write; failure keeps literal fields", async () => {
  const f = await fixture(); f.deps.copilotStore.listMessages = async () => assert.fail("no history"); f.ctx.store.listProjects = async () => assert.fail("no options reload");
  await prepareInstalmentCreationDraft(f.ctx, { text: "Use Pilot, amount: 100 and nothing else", values: emptyInstalmentCreation }, f.deps);
  assert.equal(f.calls.length, 1); assert.equal(f.calls[0]!.maxTokens, 240); assert.equal(f.calls[0]!.thinking, "off"); assert.equal(f.calls[0]!.tools, undefined);
  f.fail(); const failed = await prepareInstalmentCreationDraft(f.ctx, { text: "amount: 100; please organize", values: emptyInstalmentCreation }, f.deps);
  assert.equal(failed.ok && failed.patch.plannedAmount, "100"); assert.equal(failed.ok && failed.partial, true); assert.equal(f.calls.length, 2);
});
test("choices read projects and milestones once, no schedule or per-project view, invalid explicit scope never widens", async () => {
  const f = await fixture(); let projects = 0, milestones = 0; const lp = f.ctx.store.listProjects.bind(f.ctx.store), lm = f.ctx.store.listMilestones.bind(f.ctx.store);
  f.ctx.store.listProjects = async (...a) => { projects++; return lp(...a); }; f.ctx.store.listMilestones = async (...a) => { milestones++; return lm(...a); }; f.ctx.store.listInstalments = async () => assert.fail("no revenue");
  const result = await instalmentCreationChoices(f.ctx, f.account, { project: f.input.projectId }); assert.ok(result.ok); if (result.ok) assert.equal(result.value.milestones[0]!.id, f.input.milestoneId);
  assert.equal(projects, 1); assert.equal(milestones, 1);
  for (const scope of [{ project: "bad" }, { project: randomUUID() }, { account: randomUUID() }]) assert.equal((await instalmentCreationChoices(f.ctx, f.account, scope)).ok, false);
});
test("same ID replay is unique; changed and foreign contents never overwrite; next distinct ID gets next sequence", async () => {
  const f = await fixture(); const pair = await Promise.all([createNativeInstalment(f.ctx, f.input), createNativeInstalment(f.ctx, f.input)]); assert.ok(pair.every(r => r.ok)); assert.equal((await f.ctx.store.listInstalments("ws")).length, 1);
  assert.equal((await createNativeInstalment(f.ctx, { ...f.input, plannedAmount: 500 })).ok, false);
  assert.equal((await createNativeInstalment({ ...f.ctx, workspaceId: "foreign", entitlement: { ...f.ctx.entitlement, workspace_id: "foreign" } }, f.input)).ok, false);
  const second = await createNativeInstalment(f.ctx, { ...f.input, createId: randomUUID() }); assert.ok(second.ok); if (second.ok) assert.equal(second.value.sequence, 2);
});
test("missing, foreign, ended, denied and invalid values create no partial rows", async () => {
  const f = await fixture();
  for (const patch of [{ projectId: randomUUID() }, { milestoneId: randomUUID() }, { plannedAmount: 0 }, { plannedAmount: 1.001 }, { plannedAmount: Infinity }, { dueAt: "2027-02-30" }, { currency: "bad code" }, { createId: "bad" }]) assert.equal((await createNativeInstalment(f.ctx, { ...f.input, ...patch })).ok, false);
  assert.equal((await createNativeInstalment({ ...f.ctx, holder: { permissions: new Set() } }, f.input)).ok, false);
  await f.ctx.store.updateProject("ws", f.input.projectId, { status: "closed" }); assert.equal((await createNativeInstalment(f.ctx, f.input)).ok, false); assert.equal((await f.ctx.store.listInstalments("ws")).length, 0);
});
