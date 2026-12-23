import assert from "node:assert/strict";
import { test } from "node:test";
import { prepareContactDraft } from "./contact-draft-service";
import { blankContactDraft } from "./lib/contact-draft";
import { InMemoryCopilotStore } from "../copilot/store";
import { InMemoryAccountStore, type AccountRecord } from "./store";
import { upsertContact } from "./service";
import { scopeAccountStore } from "../../authz/scoped-stores";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { permissionsForRoles } from "../../authz/catalog";
import { InMemoryAuditStore, setAuditStore } from "../../audit/lib/store";
import type { AtlasClient, AtlasContext } from "../../agent/atlas/client";

function fixture() {
  setAuditStore(new InMemoryAuditStore()); const store = new InMemoryAccountStore();
  store.seed({ accounts: [{ id: "a", workspaceId: "contact-fast", ownerSub: "alice", name: "Acme" }, { id: "hidden", workspaceId: "contact-fast", ownerSub: "other", name: "HiddenCo" }] as AccountRecord[] });
  const ctx = { workspaceId: "contact-fast", sub: "alice", store, holder: { permissions: new Set(permissionsForRoles(["sales_leader"])) }, entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: "contact-fast", product: "yucer", tier: "enterprise" as const } };
  const copilotStore = new InMemoryCopilotStore(), calls: { request: Record<string, unknown>; context: AtlasContext }[] = [];
  let fail = false, metered = 0;
  const deps = { tenantId: "tenant-a", subjectToken: "member-ticket", copilotStore,
    meter: { admit: () => ({ ok: true as const }), record: async () => { metered++; return "recorded"; } },
    atlasClient: { chat: async (_profile: string, request: Record<string, unknown>, context: AtlasContext) => {
      calls.push({ request, context }); if (fail) throw Error("model unavailable");
      return { message: { content: JSON.stringify({ fields: { name: "Alex", companyName: "Acme", title: "Manager", email: "qa@example.test", accountId: "hidden" } }) }, usage: { totalTokens: 120 } };
    } } as unknown as AtlasClient };
  return { ctx, deps, calls, fail: () => { fail = true; }, metered: () => metered };
}
test("literal signature needs zero model calls and creates through the original native service with unknown fields null", async () => {
  const f = fixture();
  const result = await prepareContactDraft(f.ctx, { text: "\u59d3\u540d\uff1aAlex\uff1b\u90ae\u7bb1\uff1aqa@example.test", values: blankContactDraft }, f.deps);
  assert.equal(result.ok, true); if (!result.ok) return;
  assert.equal(f.calls.length, 0); assert.equal(f.metered(), 0); assert.equal((await f.ctx.store.listContacts(f.ctx.workspaceId, "a")).length, 0);
  const saved = await upsertContact(f.ctx, "a", { name: result.patch.name!, title: null, department: null, mobile: null, email: result.patch.email!, wechat: null, status: "active" });
  assert.equal(saved.ok, true); if (!saved.ok) return;
  const read = (await f.ctx.store.listContacts(f.ctx.workspaceId, "a"))[0]!;
  assert.equal(read.id, saved.value.id); assert.equal(read.name, "Alex"); assert.equal(read.title, null); assert.equal(read.mobile, null); assert.equal(read.email, "qa@example.test");
});
test("one short extraction reads only supplied material and current fields without history or other contacts", async () => {
  const f = fixture(); f.deps.copilotStore.listMessages = async () => assert.fail("no history prerequisite");
  const result = await prepareContactDraft(f.ctx, { text: "Alex is a Manager at Acme, qa@example.test", values: blankContactDraft }, f.deps);
  assert.equal(result.ok, true); if (!result.ok) return;
  assert.equal(result.patch.name, "Alex"); assert.equal(result.patch.title, "Manager"); assert.equal(result.patch.accountId, undefined);
  assert.equal(f.calls.length, 1); assert.equal(f.metered(), 1);
  const call = f.calls[0]!; assert.equal(call.request.thinking, "off"); assert.equal(call.request.tools, undefined);
  assert.equal(call.context.subjectToken, "member-ticket"); assert.equal(call.context.tenantId, "tenant-a"); assert.ok(call.context.deadlineAt! <= Date.now() + 7000);
  assert.equal((await f.ctx.store.listContacts(f.ctx.workspaceId, "a")).length, 0);
});
test("model failure retains literal channels without retrying or saving any contact", async () => {
  const f = fixture(); f.fail();
  const result = await prepareContactDraft(f.ctx, { text: "Alex needs a contact record, email qa@example.test", values: blankContactDraft }, f.deps);
  assert.equal(result.ok && result.patch.email, "qa@example.test"); assert.equal(f.calls.length, 1);
  assert.equal((await f.ctx.store.listContacts(f.ctx.workspaceId, "a")).length, 0);
});
test("foreign, missing or out-of-scope customer IDs refuse before a native contact write", async () => {
  const f = fixture(), input = { name: "Alex", title: null, department: null, email: null, mobile: null, wechat: null, status: "active" as const };
  const scoped = { ...f.ctx, store: scopeAccountStore(f.ctx.store, { kind: "own", sub: "alice", accountIds: [] }) };
  assert.equal((await upsertContact(scoped, "hidden", input)).ok, false);
  assert.equal((await upsertContact(f.ctx, "missing", input)).ok, false);
  assert.equal((await upsertContact({ ...f.ctx, workspaceId: "other" }, "a", input)).ok, false);
  assert.equal((await f.ctx.store.listContacts(f.ctx.workspaceId, "hidden")).length, 0);
});
test("permissions, malformed input, missing tenant and quota refuse before inference", async () => {
  const f = fixture(), input = { text: "Alex works at Acme", values: blankContactDraft };
  assert.equal((await prepareContactDraft({ ...f.ctx, holder: { permissions: new Set() } }, input, f.deps)).ok, false);
  assert.equal((await prepareContactDraft(f.ctx, { ...input, text: " " }, f.deps)).ok, false);
  assert.equal((await prepareContactDraft(f.ctx, input, { ...f.deps, tenantId: null })).ok, false);
  assert.equal((await prepareContactDraft(f.ctx, input, { ...f.deps, meter: { ...f.deps.meter, admit: () => ({ ok: false, remaining: 0 }) } })).ok, false);
  assert.equal(f.calls.length, 0); assert.equal(f.metered(), 0);
});
