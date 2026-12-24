import { test } from "node:test";
import assert from "node:assert/strict";
import { prepareCampaignDraft } from "./creation-service";
import { emptyCampaignCreation } from "./lib/creation";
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
    calls++; assert.equal(request.thinking, "off"); assert.equal(request.tools, undefined); assert.equal(request.maxTokens, 400); assert.equal(context.workspaceId, "ws"); assert.equal(context.tenantId, "tenant"); assert.ok(context.deadlineAt! <= Date.now() + 7000);
    const data = JSON.parse((request.messages as { content: string }[])[1]!.content); assert.equal(data.current.ownerSub, undefined); assert.equal(data.current.planId, undefined);
    if (failed) throw Error("provider unavailable");
    return { message: { content: '{"fields":{"name":"Spring exchange","channel":"线上研讨会","ownerName":"Alex","budget":"invented"}}' }, usage: { totalTokens: 15 } };
  } } as unknown as AtlasClient };
  return { actor, deps, calls: () => calls, fail: () => { failed = true; } };
}
test("literal campaigns spend zero model calls, while free text needs at most one short request", async () => {
  const f = fixture(); const literal = await prepareCampaignDraft(f.actor, { text: "名称：Spring exchange；渠道：线上研讨会", values: emptyCampaignCreation }, f.deps);
  assert.equal(literal.ok && literal.patch.channel, "webinar"); assert.equal(f.calls(), 0);
  const result = await prepareCampaignDraft(f.actor, { text: "Spring exchange 线上研讨会 Alex", values: emptyCampaignCreation, manualFields: ["name"] }, f.deps);
  assert.equal(result.ok && result.patch.name, undefined); assert.equal(result.ok && result.patch.channel, "webinar"); assert.equal(result.ok && result.patch.ownerName, "Alex"); assert.equal(result.ok && result.patch.budget, undefined); assert.equal(f.calls(), 1);
});
test("provider failure retains local facts; abort never retries", async () => {
  const f = fixture(); f.fail(); const result = await prepareCampaignDraft(f.actor, { text: "名称：Spring exchange；还有一些介绍", values: emptyCampaignCreation }, f.deps);
  assert.equal(result.ok && result.patch.name, "Spring exchange"); assert.equal(result.ok && result.partial, true); assert.equal(f.calls(), 1);
  const controller = new AbortController(); controller.abort(); await prepareCampaignDraft(f.actor, { text: "Some description", values: emptyCampaignCreation }, { ...f.deps, signal: controller.signal }); assert.equal(f.calls(), 1);
});
test("scope, entitlement, malformed input and quota are checked before any model request", async () => {
  const f = fixture(), input = { text: "Some description", values: emptyCampaignCreation };
  const results = [await prepareCampaignDraft({ ...f.actor, workspaceId: "foreign" }, input, f.deps), await prepareCampaignDraft({ ...f.actor, holder: { permissions: new Set() } }, input, f.deps), await prepareCampaignDraft(f.actor, { ...input, text: " " }, f.deps), await prepareCampaignDraft(f.actor, input, { ...f.deps, tenantId: null }), await prepareCampaignDraft(f.actor, input, { ...f.deps, meter: { ...f.deps.meter, admit: () => ({ ok: false, remaining: 0 }) } })];
  assert.ok(results.every(v => !v.ok)); assert.equal(f.calls(), 0);
});
