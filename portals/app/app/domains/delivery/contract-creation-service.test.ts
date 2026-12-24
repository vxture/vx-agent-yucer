import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { prepareContractCreationDraft } from "./contract-creation-service";
import { createNativeContract, type NativeContractInput } from "./native-contract-service";
import { InMemoryDeliveryStore } from "./store";
import { InMemoryAccountStore, type AccountRecord } from "../account/store";
import { InMemoryPipelineStore, type OpportunityRecord } from "../pipeline/store";
import { InMemoryCopilotStore } from "../copilot/store";
import { permissionsForRoles } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { emptyContractCreation } from "./lib/contract-creation";
import { InMemoryAuditStore, setAuditStore } from "../../audit/lib/store";
import type { AtlasClient, AtlasContext } from "../../agent/atlas/client";
function fixture() {
  setAuditStore(new InMemoryAuditStore());
  const accounts = new InMemoryAccountStore(), pipeline = new InMemoryPipelineStore(), account = randomUUID(), deal = randomUUID(); let visible = true, fail = false;
  accounts.getAccount = async (ws, id) => visible && ws === "ws" && id === account ? { id, name: "\u7532\u516c\u53f8", workspaceId: ws } as AccountRecord : null;
  pipeline.getOpportunity = async (ws, id) => ws === "ws" && id === deal ? { id, name: "\u5de1\u68c0", accountId: account, workspaceId: ws } as OpportunityRecord : null;
  const ctx = { workspaceId: "ws", sub: "member", holder: { permissions: new Set(permissionsForRoles(["sales_leader"])) }, entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: "ws", product: "yucer", tier: "enterprise" as const }, accounts, pipeline, store: new InMemoryDeliveryStore() };
  const calls: { request: Record<string, unknown>; context: AtlasContext }[] = [];
  const deps = { tenantId: "tenant", subjectToken: "member-ticket", copilotStore: new InMemoryCopilotStore(), meter: { admit: () => ({ ok: true as const }), record: async () => "recorded" }, atlasClient: { chat: async (_p: string, request: Record<string, unknown>, context: AtlasContext) => { calls.push({ request, context }); if (fail) throw Error("unavailable"); return { message: { content: '{"fields":{"name":"\u5de1\u68c0\u670d\u52a1","totalAmount":"2\u4e07"}}' }, usage: { totalTokens: 20 } }; } } as unknown as AtlasClient };
  const input: NativeContractInput = { createId: randomUUID(), accountId: account, contractNo: "HT-QA-1", name: "QA metadata", opportunityId: null, totalAmount: null, currency: "CNY", termStart: null, termEnd: null, signedAt: null, noticeDays: 30 };
  return { ctx, deps, calls, input, deal, hide: () => { visible = false; }, fail: () => { fail = true; } };
}
test("literal basic contract is zero-model, saves a draft with no amount/term and no lines or events", async () => {
  const f = fixture(), draft = await prepareContractCreationDraft(f.ctx, { text: "\u65b0\u589e\u5408\u540c\uff1b\u7f16\u53f7\uff1aHT-QA-1\uff1b\u540d\u79f0\uff1aQA metadata", values: emptyContractCreation }, f.deps);
  assert.equal(draft.ok, true); assert.equal(f.calls.length, 0); assert.equal((await f.ctx.store.listContracts("ws")).length, 0);
  const saved = await createNativeContract(f.ctx, f.input); assert.equal(saved.ok, true); if (!saved.ok) return;
  assert.equal(saved.value.id, f.input.createId); assert.equal(saved.value.status, "draft"); assert.equal(saved.value.totalAmount, null); assert.equal(saved.value.termEnd, null); assert.deepEqual(saved.value.lines, []); assert.deepEqual(saved.value.events, []);
});
test("free text makes one bounded extraction and no history or catalog/business reads", async () => {
  const f = fixture(); f.deps.copilotStore.listMessages = async () => assert.fail("no history"); f.ctx.store.listContracts = async () => assert.fail("no contracts"); f.ctx.accounts.listAccounts = async () => assert.fail("no repeated choices");
  const result = await prepareContractCreationDraft(f.ctx, { text: "\u53eb\u5de1\u68c0\u670d\u52a1\uff0c\u91d1\u989d2\u4e07", values: emptyContractCreation }, f.deps);
  assert.equal(result.ok && result.patch.totalAmount, "20000"); assert.equal(f.calls.length, 1); const c = f.calls[0]!;
  assert.equal(c.request.thinking, "off"); assert.equal(c.request.maxTokens, 360); assert.equal(c.request.tools, undefined); assert.equal(c.context.tenantId, "tenant"); assert.equal(c.context.subjectToken, "member-ticket");
});
test("failed or aborted extraction retains local input and cannot save or retry automatically", async () => {
  const f = fixture(); f.fail(); const result = await prepareContractCreationDraft(f.ctx, { text: "\u540d\u79f0\uff1a\u5de1\u68c0\u670d\u52a1\uff1b\u5e2e\u6211\u6574\u7406\u8d44\u6599", values: emptyContractCreation }, f.deps);
  assert.equal(result.ok && result.patch.name, "\u5de1\u68c0\u670d\u52a1"); assert.equal(result.ok && result.partial, true); assert.equal(f.calls.length, 1);
  const abort = new AbortController(); abort.abort(); await prepareContractCreationDraft(f.ctx, { text: "\u6574\u7406\u8fd9\u6bb5\u8d44\u6599", values: emptyContractCreation }, { ...f.deps, signal: abort.signal }); assert.equal(f.calls.length, 1); assert.equal((await f.ctx.store.listContracts("ws")).length, 0);
});
test("save rechecks visible customer and optional deal membership without acquiring authority", async () => {
  const f = fixture(); f.hide(); assert.equal((await createNativeContract(f.ctx, f.input)).ok, false);
  const g = fixture(); assert.equal((await createNativeContract(g.ctx, { ...g.input, accountId: randomUUID() })).ok, false); assert.equal((await createNativeContract(g.ctx, { ...g.input, opportunityId: randomUUID() })).ok, false);
  assert.equal((await createNativeContract({ ...g.ctx, holder: { permissions: new Set() } }, g.input)).ok, false);
  assert.equal((await createNativeContract({ ...g.ctx, workspaceId: "foreign" }, g.input)).ok, false);
  assert.equal((await g.ctx.store.listContracts("ws")).length, 0); assert.equal((await createNativeContract(g.ctx, { ...g.input, opportunityId: g.deal })).ok, true);
});
test("same-ID concurrent retries create once, changed content/foreign identity cannot overwrite or add lines", async () => {
  const f = fixture(), pair = await Promise.all([createNativeContract(f.ctx, f.input), createNativeContract(f.ctx, f.input)]); assert.ok(pair.every(r => r.ok)); assert.equal((await f.ctx.store.listContracts("ws")).length, 1);
  assert.equal((await createNativeContract(f.ctx, { ...f.input, name: "changed" })).ok, false);
  assert.equal((await createNativeContract(f.ctx, { ...f.input, createId: randomUUID() })).ok, false);
  const held = await f.ctx.store.getContract("ws", f.input.createId); assert.equal(held?.name, f.input.name); assert.deepEqual(held?.lines, []);
});
test("invalid calendar dates, term order, amount, notice and required metadata leave no partial record", async () => {
  const f = fixture();
  for (const patch of [{ contractNo: " " }, { name: "" }, { signedAt: "2027-02-30" }, { termStart: "2027-03-01", termEnd: "2027-01-01" }, { totalAmount: -1 }, { totalAmount: Infinity }, { totalAmount: 0.001 }, { noticeDays: 366 }, { currency: "???" }, { createId: "bad" }]) assert.equal((await createNativeContract(f.ctx, { ...f.input, ...patch })).ok, false);
  assert.equal((await f.ctx.store.listContracts("ws")).length, 0);
});
