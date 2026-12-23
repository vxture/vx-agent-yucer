import assert from "node:assert/strict";
import { test } from "node:test";
import { prepareLeadDraft } from "./lead-draft-service";
import { InMemoryCopilotStore } from "../copilot/store";
import { InMemorySignalStore } from "./store";
import { createLead } from "./service";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { permissionsForRoles } from "../../authz/catalog";
import { InMemoryAuditStore, setAuditStore } from "../../audit/lib/store";
import type { AtlasClient, AtlasContext } from "../../agent/atlas/client";
import type { LeadDraftValues } from "./lib/lead-draft";

const values: LeadDraftValues = { companyName: "", subject: "", summary: "", accountId: null, contactId: null, contactName: null, ownerSub: null, nextFollowUpOn: null };
function fixture() {
  setAuditStore(new InMemoryAuditStore());
  const store = new InMemorySignalStore(), copilotStore = new InMemoryCopilotStore();
  const ctx = { workspaceId: "lead-fast", sub: "alice", store, holder: { permissions: new Set(permissionsForRoles(["sales_leader"])) },
    entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: "lead-fast", product: "yucer", tier: "enterprise" as const } };
  const calls: { profile: string; request: Record<string, unknown>; context: AtlasContext }[] = [];
  let fail = false, metered = 0;
  const deps = { tenantId: "tenant-a", subjectToken: "member-ticket", copilotStore,
    meter: { admit: () => ({ ok: true as const }), record: async () => { metered++; return "recorded"; } },
    atlasClient: { chat: async (profile: string, request: Record<string, unknown>, context: AtlasContext) => {
      calls.push({ profile, request, context }); if (fail) throw Error("unavailable");
      return { message: { content: JSON.stringify({ fields: { companyName: "Acme", subject: "Store upgrade", summary: "Upgrade20 stores", ownerSub: "other" } }) }, usage: { totalTokens: 120 } };
    } } as unknown as AtlasClient };
  return { ctx, deps, calls, fail: () => { fail = true; }, metered: () => metered };
}
test("literal input needs zero model calls and one native save creates an optional-empty lead", async () => {
  const f = fixture();
  const result = await prepareLeadDraft(f.ctx, { text: "\u516c\u53f8\uff1aAcme\uff1b\u9700\u6c42\uff1a\u95e8\u5e97\u5347\u7ea7", values }, f.deps);
  assert.equal(result.ok, true); if (!result.ok) return;
  assert.equal(f.calls.length, 0); assert.equal(f.metered(), 0);
  assert.equal((await f.ctx.store.listLeads(f.ctx.workspaceId)).length, 0);
  const saved = await createLead(f.ctx, { ...values, ...result.patch });
  assert.equal(saved.ok, true); if (!saved.ok) return;
  const read = await f.ctx.store.getLead(f.ctx.workspaceId, saved.value.id);
  assert.equal(read?.companyName, "Acme"); assert.equal(read?.subject, "\u95e8\u5e97\u5347\u7ea7");
  assert.equal(read?.accountId, null); assert.equal(read?.ownerSub, null); assert.equal(read?.campaignId, null);
});
test("company-only input stays incomplete without spending a model request or fabricating a demand", async () => {
  const f = fixture();
  const result = await prepareLeadDraft(f.ctx, { text: "Company: Acme", values }, f.deps);
  assert.equal(result.ok, true); if (!result.ok) return;
  assert.deepEqual(result.patch, { companyName: "Acme" }); assert.equal(f.calls.length, 0); assert.equal(f.metered(), 0);
});
test("free text uses one short extraction with only this form and input, without reading history", async () => {
  const f = fixture();
  f.deps.copilotStore.listMessages = async () => assert.fail("no history read");
  const result = await prepareLeadDraft(f.ctx, { text: "Acme asked us to upgrade20 stores", values }, f.deps);
  assert.equal(result.ok, true); if (!result.ok) return;
  assert.equal(result.patch.subject, "Store upgrade"); assert.equal(result.patch.ownerSub, undefined);
  assert.equal(f.calls.length, 1); assert.equal(f.metered(), 1);
  const call = f.calls[0]!; assert.equal(call.profile, "drafting"); assert.equal(call.request.thinking, "off"); assert.equal(call.request.tools, undefined);
  assert.equal(call.context.subjectToken, "member-ticket"); assert.equal(call.context.tenantId, "tenant-a");
  assert.ok(call.context.deadlineAt! <= Date.now() + 7000);
  assert.equal((await f.ctx.store.listLeads(f.ctx.workspaceId)).length, 0);
});
test("model failure returns the already usable literal company without retrying or writing a lead", async () => {
  const f = fixture(); f.fail();
  const result = await prepareLeadDraft(f.ctx, { text: "\u516c\u53f8\uff1aAcme\uff0c\u4e8c\u5341\u5bb6\u95e8\u5e97\u6709\u5347\u7ea7\u8bc9\u6c42", values }, f.deps);
  assert.equal(result.ok && result.patch.companyName, "Acme"); assert.equal(f.calls.length, 1);
  assert.equal((await f.ctx.store.listLeads(f.ctx.workspaceId)).length, 0);
});
test("permission, invalid input, missing tenant and quota refuse before inference", async () => {
  const f = fixture();
  assert.equal((await prepareLeadDraft({ ...f.ctx, holder: { permissions: new Set() } }, { text: "Acme", values }, f.deps)).ok, false);
  assert.equal((await prepareLeadDraft(f.ctx, { text: " ", values }, f.deps)).ok, false);
  assert.equal((await prepareLeadDraft(f.ctx, { text: "Acme", values }, { ...f.deps, tenantId: null })).ok, false);
  assert.equal((await prepareLeadDraft(f.ctx, { text: "Acme", values }, { ...f.deps, meter: { ...f.deps.meter, admit: () => ({ ok: false, remaining: 0 }) } })).ok, false);
  assert.equal(f.calls.length, 0); assert.equal(f.metered(), 0);
});
