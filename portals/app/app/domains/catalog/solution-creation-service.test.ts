import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { prepareSolutionCreationDraft } from "./solution-creation-service";
import { createNativeSolution, type NativeSolutionInput } from "./native-solution-service";
import { InMemoryCatalogStore } from "./store";
import { InMemoryCopilotStore } from "../copilot/store";
import { permissionsForRoles } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { InMemoryAuditStore, setAuditStore } from "../../audit/lib/store";
import type { AtlasClient, AtlasContext } from "../../agent/atlas/client";
import type { SolutionCreationValues } from "./lib/solution-creation";
const values: SolutionCreationValues = { name: "", summary: "", scenario: "", novelty: null, items: [] };
function fixture() {
  setAuditStore(new InMemoryAuditStore());
  const store = new InMemoryCatalogStore(), product = randomUUID();
  store.seed({ products: [{ id: product, workspaceId: "ws", name: "巡检软件", productCode: "PRD1", typeId: null, unitId: "unit", statusId: "active", sortOrder: 1 }], statuses: [{ id: "active", workspaceId: "ws", statusCode: "active", name: "在售", description: null, sortOrder: 1 }] });
  const ctx = { workspaceId: "ws", sub: "member", holder: { permissions: new Set(permissionsForRoles(["sales_leader"])) }, entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: "ws", product: "yucer", tier: "enterprise" as const }, store };
  const calls: { request: Record<string, unknown>; context: AtlasContext }[] = []; let failed = false, metered = 0;
  const deps = { tenantId: "tenant", subjectToken: "member-ticket", copilotStore: new InMemoryCopilotStore(), meter: { admit: () => ({ ok: true as const }), record: async () => { metered++; return "recorded"; } },
    atlasClient: { chat: async (_profile: string, request: Record<string, unknown>, context: AtlasContext) => { calls.push({ request, context }); if (failed) throw Error("unavailable"); return { message: { content: '{"fields":{"summary":"减少重复录入"}}' }, usage: { totalTokens: 20 } }; } } as unknown as AtlasClient };
  const input: NativeSolutionInput = { createId: randomUUID(), name: "巡检组合", summary: null, scenario: null, novelty: null, items: [{ productId: product, quantity: 2, optional: false, note: null }] };
  return { ctx, deps, calls, input, metered: () => metered, fail: () => { failed = true; } };
}
test("literal draft is zero-model and saves a useful bundle with optional fields empty", async () => {
  const f = fixture(), draft = await prepareSolutionCreationDraft(f.ctx, { text: "新增方案；名称：巡检组合；产品：巡检软件×2", values }, f.deps);
  assert.equal(draft.ok, true); assert.equal(f.calls.length, 0); assert.equal(f.metered(), 0); assert.equal((await f.ctx.store.listSolutions("ws")).length, 0);
  const saved = await createNativeSolution(f.ctx, f.input); assert.equal(saved.ok, true); if (!saved.ok) return;
  assert.match(saved.value.solutionCode, /^SOL-/); assert.equal(saved.value.id, f.input.createId); assert.equal(saved.value.summary, null); assert.equal(saved.value.scenario, null);
  assert.deepEqual((await f.ctx.store.listSolutionItems("ws", saved.value.id)).map(i => [i.productId, i.quantity, i.optional]), [[f.input.items[0]!.productId, 2, false]]);
});
test("free text uses one short extraction without catalog, history or research reads", async () => {
  const f = fixture(); f.deps.copilotStore.listMessages = async () => assert.fail("no history");
  for (const key of ["listProducts", "listSolutions", "listPrices"] as const) f.ctx.store[key] = async () => assert.fail("no repeated catalog reads");
  const result = await prepareSolutionCreationDraft(f.ctx, { text: "这个组合的摘要是减少重复录入", values }, f.deps);
  assert.equal(result.ok && result.patch.summary, "减少重复录入"); assert.equal(f.calls.length, 1); assert.equal(f.metered(), 1);
  const call = f.calls[0]!; assert.equal(call.request.thinking, "off"); assert.equal(call.request.maxTokens, 380); assert.equal(call.request.tools, undefined);
  assert.equal(call.context.subjectToken, "member-ticket"); assert.equal(call.context.workspaceId, "ws"); assert.equal(call.context.tenantId, "tenant");
  assert.equal((JSON.parse((call.request.messages as { content: string }[])[1]!.content) as { current?: unknown }).current, undefined);
});
test("failure, abort, malformed output and transcript failure preserve useful fields without retries", async () => {
  const f = fixture(); f.fail();
  const result = await prepareSolutionCreationDraft(f.ctx, { text: "名称：已知组合；请整理摘要", values }, f.deps);
  assert.equal(result.ok && result.patch.name, "已知组合"); assert.equal(result.ok && result.partial, true); assert.equal(f.calls.length, 1);
  const abort = new AbortController(); abort.abort();
  await prepareSolutionCreationDraft(f.ctx, { text: "请整理减少重复录入", values }, { ...f.deps, signal: abort.signal }); assert.equal(f.calls.length, 1);
  const good = fixture(), append = good.deps.copilotStore.appendMessage.bind(good.deps.copilotStore);
  good.deps.copilotStore.appendMessage = async (ws, row) => row.role === "assistant" ? Promise.reject(Error("transcript failed")) : append(ws, row);
  const kept = await prepareSolutionCreationDraft(good.ctx, { text: "摘要应为减少重复录入", values }, good.deps);
  assert.equal(kept.ok && kept.patch.summary, "减少重复录入"); assert.equal(good.calls.length, 1);
});
test("denied, foreign workspace, invalid input and quota requests do not call the model or write", async () => {
  const f = fixture(), input = { text: "这个组合减少重复录入", values };
  for (const ctx of [{ ...f.ctx, holder: { permissions: new Set<never>() } }, { ...f.ctx, workspaceId: "foreign" }]) {
    assert.equal((await prepareSolutionCreationDraft(ctx, input, f.deps)).ok, false); assert.equal((await createNativeSolution(ctx, f.input)).ok, false);
  }
  assert.equal((await prepareSolutionCreationDraft(f.ctx, { ...input, text: "" }, f.deps)).ok, false);
  assert.equal((await prepareSolutionCreationDraft(f.ctx, input, { ...f.deps, tenantId: null })).ok, false);
  assert.equal((await prepareSolutionCreationDraft(f.ctx, input, { ...f.deps, meter: { ...f.deps.meter, admit: () => ({ ok: false, remaining: 0 }) } })).ok, false);
  assert.equal(f.calls.length, 0); assert.equal((await f.ctx.store.listSolutions("ws")).length, 0);
});
test("same creation retries return the same bundle and do not replace its line identities", async () => {
  const f = fixture(), first = await createNativeSolution(f.ctx, f.input); assert.equal(first.ok, true);
  const before = await f.ctx.store.listSolutionItems("ws", f.input.createId);
  const retry = await createNativeSolution(f.ctx, f.input); assert.equal(retry.ok, true);
  assert.deepEqual(await f.ctx.store.listSolutionItems("ws", f.input.createId), before);
  assert.equal((await f.ctx.store.listSolutions("ws")).length, 1);
  const changed = await createNativeSolution(f.ctx, { ...f.input, name: "不同内容" }); assert.equal(changed.ok, false); if (!changed.ok) assert.equal(changed.violations[0]?.code, "creation_changed");
});
test("invalid quantities, optional-only, duplicates, missing products and malformed payloads leave no header", async () => {
  const f = fixture(), row = f.input.items[0]!;
  for (const items of [[], [{ ...row, quantity: 0 }], [{ ...row, quantity: .001 }], [{ ...row, optional: true }], [row, row], [{ ...row, productId: randomUUID() }]]) assert.equal((await createNativeSolution(f.ctx, { ...f.input, items })).ok, false);
  assert.equal((await createNativeSolution(f.ctx, { ...f.input, createId: "bad" })).ok, false);
  assert.equal((await f.ctx.store.listSolutions("ws")).length, 0);
});
