import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { prepareMilestoneCreationDraft } from "./milestone-creation-service";
import { createNativeMilestone, milestoneCreationChoices, type NativeMilestoneInput } from "./native-milestone-service";
import { InMemoryDeliveryStore } from "./store";
import { InMemoryCopilotStore } from "../copilot/store";
import { permissionsForRoles } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { emptyMilestoneCreation } from "./lib/milestone-creation";
import { InMemoryAuditStore, setAuditStore } from "../../audit/lib/store";
import type { AtlasClient, AtlasContext } from "../../agent/atlas/client";
async function fixture() {
  setAuditStore(new InMemoryAuditStore());
  const store = new InMemoryDeliveryStore(), projectId = randomUUID();
  await store.createProject("ws", { accountId: randomUUID(), projectNo: "PRJ-1", name: "Rollout", opportunityId: null, managerSub: null, contractAmount: null, currency: "CNY", endsAt: null, engagementType: "one_off" }, projectId);
  const ctx = { workspaceId: "ws", sub: "member", holder: { permissions: new Set(permissionsForRoles(["sales_leader"])) }, entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: "ws", product: "yucer", tier: "enterprise" as const }, store };
  const calls: { request: Record<string, unknown>; context: AtlasContext }[] = []; let fail = false;
  const deps = { tenantId: "tenant", subjectToken: "member-ticket", copilotStore: new InMemoryCopilotStore(), meter: { admit: () => ({ ok: true as const }), record: async () => "recorded" }, atlasClient: { chat: async (_p: string, request: Record<string, unknown>, context: AtlasContext) => { calls.push({ request, context }); if (fail) throw Error("unavailable"); return { message: { content: '{"fields":{"name":"Pilot","dueAt":"2027-01-02"}}' }, usage: { totalTokens: 20 } }; } } as unknown as AtlasClient };
  const input: NativeMilestoneInput = { createId: randomUUID(), projectId, name: "Pilot", sequence: 1, dueAt: null };
  return { ctx, deps, calls, input, fail: () => { fail = true; } };
}
test("literal milestone fills without inference and saves pending metadata with optional date empty", async () => {
  const f = await fixture(), result = await prepareMilestoneCreationDraft(f.ctx, { text: "new milestone; name: Pilot; project: PRJ-1", values: emptyMilestoneCreation }, f.deps);
  assert.equal(result.ok, true); assert.equal(f.calls.length, 0); assert.equal((await f.ctx.store.listMilestones("ws")).length, 0);
  const saved = await createNativeMilestone(f.ctx, f.input); assert.equal(saved.ok, true); if (!saved.ok) return;
  assert.equal(saved.value.id, f.input.createId); assert.equal(saved.value.status, "pending"); assert.equal(saved.value.dueAt, null); assert.equal(saved.value.baselineDueAt, null); assert.equal(saved.value.completedAt, null); assert.equal(saved.value.acceptance, null); assert.equal((await f.ctx.store.listInstalments("ws")).length, 0);
});
test("free text makes one200-token extraction without history or project reads", async () => {
  const f = await fixture(); f.deps.copilotStore.listMessages = async () => assert.fail("no history"); f.ctx.store.listProjects = async () => assert.fail("no repeated choices");
  const result = await prepareMilestoneCreationDraft(f.ctx, { text: "Call it Pilot and use 2027-01-02", values: emptyMilestoneCreation }, f.deps);
  assert.equal(result.ok && result.patch.name, "Pilot"); assert.equal(f.calls.length, 1);
  const call = f.calls[0]!; assert.equal(call.request.maxTokens, 200); assert.equal(call.request.thinking, "off"); assert.equal(call.request.tools, undefined); assert.equal(call.context.subjectToken, "member-ticket");
});
test("failed extraction retains local fields and does not retry or create", async () => {
  const f = await fixture(); f.fail();
  const result = await prepareMilestoneCreationDraft(f.ctx, { text: "name: Pilot; please organize this", values: emptyMilestoneCreation }, f.deps);
  assert.equal(result.ok && result.patch.name, "Pilot"); assert.equal(result.ok && result.partial, true); assert.equal(f.calls.length, 1); assert.equal((await f.ctx.store.listMilestones("ws")).length, 0);
});
test("choice loading reads only projects and milestones once and suggests max plus one", async () => {
  const f = await fixture(); await createNativeMilestone(f.ctx, { ...f.input, sequence: 4 });
  let projectReads = 0, milestoneReads = 0;
  const projects = f.ctx.store.listProjects.bind(f.ctx.store), milestones = f.ctx.store.listMilestones.bind(f.ctx.store);
  f.ctx.store.listProjects = async (...args) => { projectReads++; return projects(...args); }; f.ctx.store.listMilestones = async (...args) => { milestoneReads++; return milestones(...args); };
  f.ctx.store.listInstalments = async () => assert.fail("no revenue/health view");
  const result = await milestoneCreationChoices(f.ctx); assert.equal(result.ok && result.value[0]?.nextSequence, 5); assert.equal(projectReads, 1); assert.equal(milestoneReads, 1);
});
test("same-ID retry is unique and a taken sequence cannot overwrite the existing milestone", async () => {
  const f = await fixture(), pair = await Promise.all([createNativeMilestone(f.ctx, f.input), createNativeMilestone(f.ctx, f.input)]); assert.ok(pair.every(r => r.ok));
  assert.equal((await f.ctx.store.listMilestones("ws")).length, 1);
  const changed = await createNativeMilestone(f.ctx, { ...f.input, name: "changed" }); assert.equal(!changed.ok && changed.violations[0]?.code, "creation_changed");
  const secondId = randomUUID(), collision = await createNativeMilestone(f.ctx, { ...f.input, createId: secondId, name: "other" }); assert.equal(!collision.ok && collision.violations[0]?.code, "sequence_taken");
  assert.equal((await createNativeMilestone(f.ctx, { ...f.input, createId: secondId, sequence: 2 })).ok, true);
  assert.equal((await f.ctx.store.listMilestones("ws"))[0]?.name, "Pilot");
});
test("missing, foreign, ended, denied and invalid inputs do not create partial rows", async () => {
  const f = await fixture();
  for (const patch of [{ projectId: randomUUID() }, { name: " " }, { sequence: -1 }, { sequence: 1.1 }, { sequence: 2147483648 }, { dueAt: "2027-02-30" }, { createId: "bad" }]) assert.equal((await createNativeMilestone(f.ctx, { ...f.input, ...patch })).ok, false);
  assert.equal((await createNativeMilestone({ ...f.ctx, holder: { permissions: new Set() } }, f.input)).ok, false);
  assert.equal((await createNativeMilestone({ ...f.ctx, workspaceId: "foreign" }, f.input)).ok, false);
  await f.ctx.store.updateProject("ws", f.input.projectId, { status: "closed" });
  assert.equal((await createNativeMilestone(f.ctx, f.input)).ok, false); assert.equal((await f.ctx.store.listMilestones("ws")).length, 0);
});
