import { test } from "node:test";
import assert from "node:assert/strict";
import { prepareProductDraft } from "./product-draft-service";
import { InMemoryCatalogStore } from "./store";
import { InMemoryCopilotStore } from "../copilot/store";
import { emptyProductCreation } from "./lib/product-draft";
import { upsertProduct, listProducts } from "./service";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { permissionsForRoles } from "../../authz/catalog";
import { InMemoryAuditStore, setAuditStore } from "../../audit/lib/store";
import type { AtlasClient, AtlasContext } from "../../agent/atlas/client";
function fixture() {
  setAuditStore(new InMemoryAuditStore());
  const store = new InMemoryCatalogStore(); store.seed({ units: [{ id: "u", workspaceId: "ws", name: "套", unitCode: "set", sortOrder: 1 }] });
  const ctx = { workspaceId: "ws", sub: "alice", store, holder: { permissions: new Set(permissionsForRoles(["sales_leader"])) }, entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: "ws", product: "yucer", tier: "enterprise" as const } };
  const calls: { request: Record<string, unknown>; context: AtlasContext }[] = []; let failed = false, metered = 0;
  const deps = { tenantId: "tenant", copilotStore: new InMemoryCopilotStore(), subjectToken: "member-ticket",
    meter: { admit: () => ({ ok: true as const }), record: async () => { metered++; return "recorded"; } },
    atlasClient: { chat: async (_profile: string, request: Record<string, unknown>, context: AtlasContext) => {
      calls.push({ request, context }); if (failed) throw Error("provider unavailable");
      return { message: { content: '{"fields":{"name":"巡检软件","unit":"套","unitId":"foreign","price":10}}' }, usage: { totalTokens: 50 } };
    } } as unknown as AtlasClient };
  return { ctx, deps, calls, metered: () => metered, fail: () => { failed = true; } };
}
test("name plus literal unit spends no model and the independent native writer creates a numbered editable product", async () => {
  const f = fixture(), result = await prepareProductDraft(f.ctx, { text: "产品名称：巡检软件；单位：套", values: emptyProductCreation }, f.deps);
  assert.equal(result.ok, true); if (!result.ok) return;
  assert.deepEqual(result.patch, { name: "巡检软件", unitId: "u" }); assert.equal(f.calls.length, 0); assert.equal(f.metered(), 0);
  assert.equal((await f.ctx.store.listProducts("ws")).length, 0);
  const saved = await upsertProduct(f.ctx, { productCode: "", name: result.patch.name!, unitId: result.patch.unitId!, typeId: null }, "create");
  assert.equal(saved.ok, true); if (!saved.ok) return;
  const read = await listProducts(f.ctx); assert.equal(read.ok && read.value.length, 1); assert.equal(saved.value.typeId, null); assert.match(saved.value.productCode, /^PRD/);
});
test("free text uses one short extraction with only the two required vocabularies, never catalog research or history", async () => {
  const f = fixture();
  f.ctx.store.listProducts = async () => assert.fail("no product roster for extraction");
  f.ctx.store.listSolutions = async () => assert.fail("no solutions"); f.ctx.store.listPrices = async () => assert.fail("no pricebook");
  f.deps.copilotStore.listMessages = async () => assert.fail("no history");
  const result = await prepareProductDraft(f.ctx, { text: "这款叫巡检软件，单位使用套", values: emptyProductCreation }, f.deps);
  assert.equal(result.ok && result.patch.name, "巡检软件"); assert.equal(result.ok && result.patch.unitId, "u");
  assert.equal(f.calls.length, 1); assert.equal(f.metered(), 1);
  const call = f.calls[0]!; assert.equal(call.request.thinking, "off"); assert.equal(call.request.tools, undefined);
  assert.ok(Number(call.request.maxTokens) <= 250); assert.equal(call.context.subjectToken, "member-ticket"); assert.equal(call.context.tenantId, "tenant");
  assert.ok(call.context.deadlineAt! <= Date.now() + 7000);
});
test("failed extraction keeps immediately known fields and cannot retry or persist a product", async () => {
  const f = fixture(); f.fail();
  const result = await prepareProductDraft(f.ctx, { text: "产品名称：巡检软件；另外整理这些资料", values: emptyProductCreation }, f.deps);
  assert.equal(result.ok && result.patch.name, "巡检软件"); assert.equal(result.ok && result.partial, true); assert.equal(f.calls.length, 1);
  assert.equal((await f.ctx.store.listProducts("ws")).length, 0);
});
test("a useful extraction survives assistant transcript persistence failure without repeating inference", async () => {
  const f = fixture(), append = f.deps.copilotStore.appendMessage.bind(f.deps.copilotStore);
  f.deps.copilotStore.appendMessage = async (workspaceId, message) => {
    if (message.role === "assistant") throw Error("transcript unavailable after extraction");
    return append(workspaceId, message);
  };
  const result = await prepareProductDraft(f.ctx, { text: "这款叫巡检软件，单位使用套", values: emptyProductCreation }, f.deps);
  assert.equal(result.ok && result.patch.name, "巡检软件");
  assert.equal(result.ok && result.patch.unitId, "u");
  assert.equal(f.calls.length, 1);
  assert.equal((await f.ctx.store.listProducts("ws")).length, 0);
});
test("no permissions, malformed input, missing tenant, quota and a cancelled request never invoke inference", async () => {
  const f = fixture(), input = { text: "这款叫巡检软件", values: emptyProductCreation };
  assert.equal((await prepareProductDraft({ ...f.ctx, holder: { permissions: new Set() } }, input, f.deps)).ok, false);
  assert.equal((await prepareProductDraft(f.ctx, { ...input, text: " " }, f.deps)).ok, false);
  assert.equal((await prepareProductDraft(f.ctx, input, { ...f.deps, tenantId: null })).ok, false);
  assert.equal((await prepareProductDraft(f.ctx, input, { ...f.deps, meter: { ...f.deps.meter, admit: () => ({ ok: false, remaining: 0 }) } })).ok, false);
  const abort = new AbortController(); abort.abort();
  const cancelled = await prepareProductDraft(f.ctx, input, { ...f.deps, signal: abort.signal }); assert.equal(cancelled.ok && cancelled.partial, true);
  assert.equal(f.calls.length, 0);
});
