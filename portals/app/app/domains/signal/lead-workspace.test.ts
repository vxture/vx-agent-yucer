import { test } from "node:test";
import assert from "node:assert/strict";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { permissionsForRoles } from "../../authz/catalog";
import type { AccountStore } from "../account/store";
import { unwrap } from "../shared/result";
import { normalizeLeadDetails } from "./lib/lead-workspace";
import { createLead, updateLeadDetails, type SignalContext } from "./service";
import { InMemorySignalStore, type LeadRecord } from "./store";

function context(): SignalContext {
  return { workspaceId: "workspace", sub: "me", holder: { permissions: new Set(permissionsForRoles(["sales_manager"])) },
    entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: "workspace", tier: "enterprise", product: "yucer" }, store: new InMemorySignalStore(),
    accounts: { getAccount: async (_ws: string, id: string) => ["a", "b"].includes(id) ? { id } : null,
      listContacts: async (_ws: string, id: string) => id === "a" ? [{ id: "person", name: "Buyer", status: "active" }, { id: "left", name: "Former", status: "inactive" }] : [] } as unknown as AccountStore,
    members: { listMembers: async () => [{ sub: "rep", status: "active" }, { sub: "left", status: "inactive" }] as never } };
}
const draft = { companyName: " Customer ", contactName: null, subject: " New platform ", summary: " Scope confirmed ", accountId: "a", ownerSub: "rep", contactId: "person", nextFollowUpOn: "2027-01-05" };

test("demand normalization trims text, validates bounds and real calendar dates", () => {
  const valid = unwrap(normalizeLeadDetails(draft));
  assert.equal(valid.subject, "New platform"); assert.equal(valid.companyName, "Customer");
  for (const patch of [{ subject: " " }, { subject: "x".repeat(161) }, { summary: "x".repeat(501) }, { nextFollowUpOn: "2027-02-29" }, { nextFollowUpOn: "2027-1-01" }, { contactId: 42 }])
    assert.equal(normalizeLeadDetails({ ...draft, ...patch } as never).ok, false);
  assert.equal(unwrap(normalizeLeadDetails({ companyName: "Legacy", contactName: null })).subject, undefined);
});

test("one save stores demand, current contact, owner and next follow-up", async () => {
  const ctx = context(); const lead = unwrap(await createLead(ctx, draft));
  assert.equal(lead.subject, "New platform"); assert.equal(lead.contactName, "Buyer"); assert.equal(lead.contactId, "person");
  const changed = unwrap(await updateLeadDetails(ctx, lead.id, { ...draft, summary: "Updated need", nextFollowUpOn: null }));
  assert.equal(changed.summary, "Updated need"); assert.equal(changed.nextFollowUpOn, null); assert.equal(changed.ownerSub, "rep");
});

test("a hidden customer, foreign contact or inactive assignee refuses the entire save", async () => {
  for (const patch of [{ accountId: "hidden" }, { contactId: "left" }, { contactId: "foreign" }, { ownerSub: "left" }, { ownerSub: "stranger" }]) {
    const ctx = context(); const lead = unwrap(await createLead(ctx, { companyName: "Original" }));
    assert.equal((await updateLeadDetails(ctx, lead.id, { ...draft, ...patch })).ok, false);
    assert.equal((await ctx.store.getLead(ctx.workspaceId, lead.id))?.companyName, "Original");
    assert.equal((await ctx.store.getLead(ctx.workspaceId, lead.id))?.subject, null);
  }
});

test("choosing a different customer clears the old contact and never changes lineage", async () => {
  const ctx = context(), lead = unwrap(await createLead(ctx, draft));
  const out = await updateLeadDetails(ctx, lead.id, {companyName:lead.companyName,contactName:null,accountId:"b"}); assert.equal(out.ok, true);
  const stored = await ctx.store.getLead(ctx.workspaceId, lead.id);
  assert.equal(stored?.contactId, null); assert.equal(stored?.contactName, null); assert.equal(stored?.accountId, "b"); assert.equal(stored?.campaignId, null);
  assert.equal((await updateLeadDetails(ctx, lead.id, {companyName:lead.companyName,contactName:null,accountId:"hidden"})).ok, false);
});

test("a later ordinary correction does not invalidate an old contact who has left", async () => {
  const ctx = context(), lead = unwrap(await createLead(ctx, draft));
  ctx.accounts = { ...ctx.accounts, listContacts: async () => [] } as AccountStore;
  assert.equal((await updateLeadDetails(ctx, lead.id, { companyName: "Corrected", contactName: "Buyer", summary: "Refined" })).ok, true);
});

test("qualified leads retain an owner; terminal leads retain linked identities", async () => {
  const ctx = context(), lead = unwrap(await createLead(ctx, draft));
  await ctx.store.updateLead(ctx.workspaceId, lead.id, { status: "qualified" });
  assert.equal((await updateLeadDetails(ctx, lead.id, { ...draft, ownerSub: null })).ok, false);
  await ctx.store.updateLead(ctx.workspaceId, lead.id, { status: "converted" });
  assert.equal((await updateLeadDetails(ctx, lead.id, { ...draft, accountId: "b", contactId: null })).ok, false);
  assert.equal((await updateLeadDetails(ctx, lead.id, { companyName: "Corrected", contactName: "Buyer" })).ok, true);
});

test("lead permission and customer permission remain independent", async () => {
  const ctx = context(); ctx.holder = { permissions: new Set(["signal.triage"]) };
  assert.equal((await createLead(ctx, draft)).ok, false);
  assert.equal((await createLead(ctx, { companyName: "Unlinked", subject: "Research" })).ok, true);
  ctx.holder = { permissions: new Set() };
  assert.equal((await createLead(ctx, { companyName: "Denied" })).ok, false);
});

test("a concurrent conversion prevents an old form from changing the lead", async () => {
  const ctx = context(), lead = unwrap(await createLead(ctx, draft));
  const update = ctx.store.updateLead.bind(ctx.store);
  ctx.store.updateLead = async (ws, id, patch, expected) => {
    await update(ws, id, { status: "converted" }); return update(ws, id, patch, expected);
  };
  const result = await updateLeadDetails(ctx, lead.id, { ...draft, summary: "Late correction" });
  assert.equal(result.ok, false); if (!result.ok) assert.equal(result.violations[0].code, "lead_changed");
  assert.equal((await ctx.store.getLead(ctx.workspaceId, lead.id))?.summary, "Scope confirmed");
});

test("a successful transfer is acknowledged even when it moves outside the caller's scope", async () => {
  const ctx = context(), lead = unwrap(await createLead(ctx, { ...draft, ownerSub: "me" }));
  const get = ctx.store.getLead.bind(ctx.store);
  ctx.store.getLead = async (ws, id) => { const row = await get(ws, id); return row?.ownerSub === "me" ? row : null; };
  const saved = await updateLeadDetails(ctx, lead.id, { companyName: lead.companyName, contactName: lead.contactName, ownerSub: "rep" });
  assert.equal(saved.ok, true); if (saved.ok) assert.equal(saved.value.ownerSub, "rep");
  assert.equal(await ctx.store.getLead(ctx.workspaceId, lead.id), null);
});

test("promotion copies bounded demand without changing the original evidence", async () => {
  const { promoteSignal } = await import("./service");
  const ctx = context();
  const original = await ctx.store.recordSignal(ctx.workspaceId, { source: "web", sourceRef: "rcc-demand", signalType: "intent", subject: "Demand ".repeat(30), payload: { summary: "Scope ".repeat(110) } });
  assert.ok(original);
  await ctx.store.resolveSignal(ctx.workspaceId, original.id, { score: 80, status: "scored" });
  const result = unwrap(await promoteSignal(ctx, original.id, { companyName: "Confirmed client" }));
  assert.equal([...result.lead.subject!].length, 160); assert.equal([...result.lead.summary!].length, 500);
  const source = await ctx.store.getSignal(ctx.workspaceId, original.id);
  assert.equal(source?.subject, original.subject); assert.deepEqual(source?.payload, original.payload);
  assert.equal(result.lead.companyName, "Confirmed client"); assert.equal(result.lead.ownerSub, ctx.sub);
});
