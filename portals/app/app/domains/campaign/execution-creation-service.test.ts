import { test } from "node:test";
import assert from "node:assert/strict";
import { prepareExecutionDraft } from "./execution-creation-service";
import { emptyExecutionCreation } from "./lib/execution-creation";
import { InMemoryCopilotStore } from "../copilot/store";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { permissionsForRoles } from "../../authz/catalog";
import { InMemoryAuditStore, setAuditStore } from "../../audit/lib/store";
import type { AtlasClient, AtlasContext } from "../../agent/atlas/client";
function fixture() {
  setAuditStore(new InMemoryAuditStore()); let calls = 0, failed = false;
  const actor = { workspaceId: "ws", sub: "alice", holder: { permissions: new Set(permissionsForRoles(["sales_leader"])) }, entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: "ws", product: "yucer", tier: "enterprise" as const } };
  const store = new InMemoryCopilotStore(); store.listMessages = async () => assert.fail("no history for simple extraction");
  const deps = { tenantId: "tenant", subjectToken: "member-ticket", copilotStore: store, meter: { admit: () => ({ ok: true as const }), record: async () => "recorded" }, atlasClient: { chat: async (_profile: string, request: Record<string, unknown>, context: AtlasContext) => {
    calls++; assert.equal(request.thinking, "off"); assert.equal(request.tools, undefined); assert.equal(request.maxTokens, 220); assert.equal(context.workspaceId, "ws"); assert.equal(context.tenantId, "tenant"); assert.ok(context.deadlineAt! <= Date.now() + 7000);
    const data = JSON.parse((request.messages as { content: string }[])[1]!.content); assert.equal(data.current.assigneeSub, undefined); assert.equal(data.current.campaignId, undefined);
    if (failed) throw Error("provider unavailable");
    return { message: { content: '{"fields":{"title":"Prepare invitations","actionType":"content","assigneeName":"Alex","budget":"invented"}}' }, usage: { totalTokens: 15 } };
  } } as unknown as AtlasClient };
  return { actor, deps, calls: () => calls, fail: () => { failed = true; } };
}
test("literal executions spend zero model calls, while free text needs at most one short request", async () => {
  const f = fixture(); await prepareExecutionDraft(f.actor, { text: "Add an execution item", values: emptyExecutionCreation }, f.deps); assert.equal(f.calls(), 0); const literal = await prepareExecutionDraft(f.actor, { text: "\u6807\u9898\uff1aPrepare invitations\uff1b\u7c7b\u578b\uff1acontent", values: emptyExecutionCreation }, f.deps);
  assert.equal(literal.ok && literal.patch.actionType, "content"); assert.equal(f.calls(), 0);
  const result = await prepareExecutionDraft(f.actor, { text: "Prepare invitations content Alex", values: emptyExecutionCreation, manualFields: ["title"] }, f.deps);
  assert.equal(result.ok && result.patch.title, undefined); assert.equal(result.ok && result.patch.actionType, "content"); assert.equal(result.ok && result.patch.assigneeName, "Alex"); assert.equal(result.ok && (result.patch as Record<string, unknown>).budget, undefined); assert.equal(f.calls(), 1);
});
test("provider failure retains local facts; abort never retries", async () => {
  const f = fixture(); f.fail(); const result = await prepareExecutionDraft(f.actor, { text: "\u6807\u9898\uff1aPrepare invitations\uff1b\u8fd8\u6709\u4e00\u4e9b\u4ecb\u7ecd", values: emptyExecutionCreation }, f.deps);
  assert.equal(result.ok && result.patch.title, "Prepare invitations"); assert.equal(result.ok && result.partial, true); assert.equal(f.calls(), 1);
  const controller = new AbortController(); controller.abort(); await prepareExecutionDraft(f.actor, { text: "Some description", values: emptyExecutionCreation }, { ...f.deps, signal: controller.signal }); assert.equal(f.calls(), 1);
});
test("scope, entitlement, malformed input and quota are checked before any model request", async () => {
  const f = fixture(), input = { text: "Some description", values: emptyExecutionCreation };
  const results = [await prepareExecutionDraft({ ...f.actor, workspaceId: "foreign" }, input, f.deps), await prepareExecutionDraft({ ...f.actor, holder: { permissions: new Set() } }, input, f.deps), await prepareExecutionDraft(f.actor, { ...input, text: " " }, f.deps), await prepareExecutionDraft(f.actor, input, { ...f.deps, tenantId: null }), await prepareExecutionDraft(f.actor, input, { ...f.deps, meter: { ...f.deps.meter, admit: () => ({ ok: false, remaining: 0 }) } })];
  assert.ok(results.every(v => !v.ok)); assert.equal(f.calls(), 0);
});
