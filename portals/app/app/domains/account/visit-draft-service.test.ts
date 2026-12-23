import { test } from "node:test";
import assert from "node:assert/strict";
import { prepareVisitDraft } from "./visit-draft-service";
import { emptyVisitCreation } from "./lib/visit-draft";
import { InMemoryCopilotStore } from "../copilot/store";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { permissionsForRoles } from "../../authz/catalog";
import { InMemoryAuditStore, setAuditStore } from "../../audit/lib/store";
import type { AtlasClient, AtlasContext } from "../../agent/atlas/client";
function setup() {
  setAuditStore(new InMemoryAuditStore()); let calls = 0, unavailable = false;
  const actor = { workspaceId: "workspace", sub: "owner", holder: { permissions: new Set(permissionsForRoles(["sales_leader"])) }, entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: "workspace", product: "yucer", tier: "enterprise" as const } };
  const store = new InMemoryCopilotStore(); store.listMessages = async () => assert.fail("no historical messages for draft extraction");
  const deps = { tenantId: "tenant", subjectToken: "member-ticket", copilotStore: store, meter: { admit: () => ({ ok: true as const }), record: async () => "recorded" }, atlasClient: { chat: async (_profile: string, request: Record<string, unknown>, context: AtlasContext) => {
    calls++; assert.equal(request.thinking, "off"); assert.equal(request.tools, undefined); assert.equal(request.maxTokens, 400); assert.equal(context.workspaceId, "workspace"); assert.equal(context.tenantId, "tenant"); assert.ok(context.deadlineAt! <= Date.now() + 7000);
    if (unavailable) throw Error("provider unavailable");
    return { message: { content: '{"fields":{"subject":"Scope review","attendeeNames":"Alex","plannedAt":"invented time"}}' }, usage: { totalTokens: 12 } };
  } } as unknown as AtlasClient };
  return { actor, deps, calls: () => calls, fail: () => { unavailable = true; } };
}
test("literal visit facts require neither inference nor business/history stores", async () => {
  const f = setup(), result = await prepareVisitDraft(f.actor, { text: "\u5ba2\u6237\uff1aAcme\uff1b\u4e3b\u9898\uff1aScope review", values: emptyVisitCreation }, f.deps);
  assert.equal(result.ok && result.patch.subject, "Scope review"); assert.equal(f.calls(), 0);
});
test("one short extraction retains literal facts after a provider failure or cancellation", async () => {
  const f = setup(), input = { text: "Meet Alex for Scope review", values: emptyVisitCreation };
  const result = await prepareVisitDraft(f.actor, input, f.deps);
  assert.equal(result.ok && result.patch.attendeeNames, "Alex"); assert.equal(result.ok && result.patch.plannedAt, undefined); assert.equal(f.calls(), 1);
  f.fail(); const failed = await prepareVisitDraft(f.actor, { ...input, text: "\u4e3b\u9898\uff1aScope review\uff1b\u9700\u8981\u518d\u6574\u7406" }, f.deps);
  assert.equal(failed.ok && failed.patch.subject, "Scope review"); assert.equal(failed.ok && failed.partial, true); assert.equal(f.calls(), 2);
  const controller = new AbortController(); controller.abort(); await prepareVisitDraft(f.actor, input, { ...f.deps, signal: controller.signal }); assert.equal(f.calls(), 2);
});
test("access, input, tenant and quota checks precede any inference", async () => {
  const f = setup(), input = { text: "Meet Alex", values: emptyVisitCreation };
  const results = [await prepareVisitDraft({ ...f.actor, workspaceId: "foreign-workspace" }, input, f.deps), await prepareVisitDraft({ ...f.actor, holder: { permissions: new Set() } }, input, f.deps), await prepareVisitDraft(f.actor, { ...input, text: " " }, f.deps), await prepareVisitDraft(f.actor, input, { ...f.deps, tenantId: null }), await prepareVisitDraft(f.actor, input, { ...f.deps, meter: { ...f.deps.meter, admit: () => ({ ok: false, remaining: 0 }) } })];
  assert.ok(results.every(result => !result.ok)); assert.equal(f.calls(), 0);
});
