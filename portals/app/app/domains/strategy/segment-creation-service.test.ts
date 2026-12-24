import { test } from "node:test";
import assert from "node:assert/strict";
import { prepareNativeSegmentDraft } from "./segment-creation-service";
import { segmentFillValues } from "./lib/segment-draft";
const emptySegmentCreation=segmentFillValues("",{industries:[],regions:[]});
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
    calls++; assert.equal(request.thinking, "off"); assert.equal(request.tools, undefined); assert.equal(request.maxTokens, 320); assert.equal(context.workspaceId, "ws"); assert.equal(context.tenantId, "tenant"); assert.ok(context.deadlineAt! <= Date.now() + 7000);
    const data = JSON.parse((request.messages as { content: string }[])[1]!.content); assert.equal(data.current.productIds, undefined); assert.equal(data.current.solutionIds, undefined);
    if (failed) throw Error("provider unavailable");
    return { message: { content: '{"fields":{"name":"Retail chain","needSummary":"Reduce entry","budget":"invented"}}' }, usage: { totalTokens: 15 } };
  } } as unknown as AtlasClient };
  return { actor, deps, calls: () => calls, fail: () => { failed = true; } };
}
test("literal segments spend zero model calls, while free text needs at most one short request", async () => {
  const f = fixture(); await prepareNativeSegmentDraft(f.actor, { text: "Add a market segment", values: emptySegmentCreation }, f.deps); assert.equal(f.calls(), 0); const literal = await prepareNativeSegmentDraft(f.actor, { text: "name: Retail chain; need: Reduce entry", values: emptySegmentCreation }, f.deps);
  assert.equal(literal.ok && literal.patch.name, "Retail chain"); assert.equal(f.calls(), 0);
  const result = await prepareNativeSegmentDraft(f.actor, { text: "Retail chain needs Reduce entry", values: emptySegmentCreation, manualFields: ["name"] }, f.deps);
  assert.equal(result.ok && result.patch.name, undefined); assert.equal(result.ok && result.patch.needSummary, "Reduce entry"); assert.equal(result.ok && (result.patch as Record<string, unknown>).budget, undefined); assert.equal(f.calls(), 1);
});
test("provider failure retains local facts; abort never retries", async () => {
  const f = fixture(); f.fail(); const result = await prepareNativeSegmentDraft(f.actor, { text: "name: Retail chain; some extra introduction", values: emptySegmentCreation }, f.deps);
  assert.equal(result.ok && result.patch.name, "Retail chain"); assert.equal(result.ok && result.partial, true); assert.equal(f.calls(), 1);
  const controller = new AbortController(); controller.abort(); await prepareNativeSegmentDraft(f.actor, { text: "Some description", values: emptySegmentCreation }, { ...f.deps, signal: controller.signal }); assert.equal(f.calls(), 1);
});
test("scope, entitlement, malformed input and quota are checked before any model request", async () => {
  const f = fixture(), input = { text: "Some description", values: emptySegmentCreation };
  const results = [await prepareNativeSegmentDraft({ ...f.actor, workspaceId: "foreign" }, input, f.deps), await prepareNativeSegmentDraft({ ...f.actor, holder: { permissions: new Set() } }, input, f.deps), await prepareNativeSegmentDraft(f.actor, { ...input, text: " " }, f.deps), await prepareNativeSegmentDraft(f.actor, input, { ...f.deps, tenantId: null }), await prepareNativeSegmentDraft(f.actor, input, { ...f.deps, meter: { ...f.deps.meter, admit: () => ({ ok: false, remaining: 0 }) } })];
  assert.ok(results.every(v => !v.ok)); assert.equal(f.calls(), 0);
});
