import { test } from "node:test";
import assert from "node:assert/strict";
import { prepareOpportunityDraft } from "./opportunity-draft-service";
import { emptyOpportunityCreation } from "./lib/opportunity-draft";
import { InMemoryCopilotStore } from "../copilot/store";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { permissionsForRoles } from "../../authz/catalog";
import { InMemoryAuditStore, setAuditStore } from "../../audit/lib/store";
import type { AtlasClient, AtlasContext } from "../../agent/atlas/client";
function fixture() {
  setAuditStore(new InMemoryAuditStore());
  const ctx = { workspaceId: "ws", sub: "alice", holder: { permissions: new Set(permissionsForRoles(["sales_leader"])) }, entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: "ws", product: "yucer", tier: "enterprise" as const } };
  const calls: { request: Record<string, unknown>; context: AtlasContext }[] = []; let fail = false, metered = 0;
  const deps = { tenantId: "tenant", subjectToken: "member-ticket", copilotStore: new InMemoryCopilotStore(),
    meter: { admit: () => ({ ok: true as const }), record: async () => { metered++; return "recorded"; } },
    atlasClient: { chat: async (_profile: string, request: Record<string, unknown>, context: AtlasContext) => {
      calls.push({ request, context }); if (fail) throw Error("provider failed");
      return { message: { content: '{"fields":{"name":"巡检","requirement":"统一记录","amount":"9000","stage":"won"}}' }, usage: { totalTokens: 45 } };
    } } as unknown as AtlasClient };
  return { ctx, deps, calls, fail: () => { fail = true; }, metered: () => metered };
}
test("literal opportunity fields are returned with zero model calls and no business store", async () => {
  const f = fixture(); const result = await prepareOpportunityDraft(f.ctx, { text: "客户：华东零售；商机名称：巡检；需求：统一记录", values: emptyOpportunityCreation }, f.deps);
  assert.equal(result.ok && result.patch.name, "巡检"); assert.equal(result.ok && result.patch.requirement, "统一记录"); assert.equal(f.calls.length, 0); assert.equal(f.metered(), 0);
});
test("free introduction uses one short call with current input only; unavailable fields remain empty", async () => {
  const f = fixture(); f.deps.copilotStore.listMessages = async () => assert.fail("no historical messages");
  const result = await prepareOpportunityDraft(f.ctx, { text: "这单叫巡检，客户要统一记录", values: emptyOpportunityCreation }, f.deps);
  assert.equal(result.ok && result.patch.name, "巡检"); assert.equal(result.ok && result.patch.requirement, "统一记录"); assert.equal(result.ok && result.patch.amount, undefined);
  assert.equal(f.calls.length, 1); assert.equal(f.metered(), 1); const { request, context } = f.calls[0]!;
  assert.equal(request.thinking, "off"); assert.equal(request.tools, undefined); assert.equal(request.maxTokens, 400);
  assert.equal(context.tenantId, "tenant"); assert.equal(context.workspaceId, "ws"); assert.equal(context.subjectToken, "member-ticket"); assert.ok(context.deadlineAt! <= Date.now() + 7000);
});
test("one failed or stopped extraction retains local facts and never retries", async () => {
  const f = fixture(); f.fail();
  const result = await prepareOpportunityDraft(f.ctx, { text: "名称：巡检；其他信息不清楚", values: emptyOpportunityCreation }, f.deps);
  assert.equal(result.ok && result.patch.name, "巡检"); assert.equal(result.ok && result.partial, true); assert.equal(f.calls.length, 1);
  const c = new AbortController(); c.abort(); await prepareOpportunityDraft(f.ctx, { text: "再整理这个介绍", values: emptyOpportunityCreation }, { ...f.deps, signal: c.signal }); assert.equal(f.calls.length, 1);
});
test("permissions, malformed text, tenant and quota remain necessary before inference", async () => {
  const f = fixture(), input = { text: "客户的巡检商机请整理", values: emptyOpportunityCreation };
  for (const result of [await prepareOpportunityDraft({ ...f.ctx, holder: { permissions: new Set() } }, input, f.deps),
    await prepareOpportunityDraft(f.ctx, { ...input, text: " " }, f.deps), await prepareOpportunityDraft(f.ctx, input, { ...f.deps, tenantId: null }),
    await prepareOpportunityDraft(f.ctx, input, { ...f.deps, meter: { ...f.deps.meter, admit: () => ({ ok: false, remaining: 0 }) } })]) assert.equal(result.ok, false);
  assert.equal(f.calls.length, 0);
});
