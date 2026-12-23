import { test } from "node:test";
import assert from "node:assert/strict";
import { Client } from "pg";
import { PrismaSignalStore } from "./prisma-store";
import { createLead } from "./service";
import { leadDraftFromInput } from "./lib/lead-draft";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { permissionsForRoles } from "../../authz/catalog";

const url = process.env.DATABASE_URL;
const skip = url ? false : "no DATABASE_URL";
const WS = "ecececec-0000-0000-0000-000000000001", OTHER = "ecececec-0000-0000-0000-000000000002";
const A = "ecececec-0000-0000-0000-000000000003", B = "ecececec-0000-0000-0000-000000000004", P = "ecececec-0000-0000-0000-000000000005";
const foreign = "ecececec-0000-0000-0000-000000000006";
async function fixture(fn: (c: Client, store: PrismaSignalStore) => Promise<void>) {
  const c = new Client({ connectionString: url }); await c.connect();
  const clean = async () => { await c.query("RESET ROLE"); await c.query("DELETE FROM yucer_pipeline.lead WHERE workspace_id=$1", [WS]);
    await c.query("DELETE FROM yucer_core.person_affiliation WHERE person_id IN ($1,$2)", [P, foreign]);
    await c.query("DELETE FROM yucer_core.person WHERE id IN ($1,$2)", [P, foreign]);
    await c.query("DELETE FROM yucer_core.account WHERE id IN ($1,$2)", [A, B]); };
  try {
    await clean();
    await c.query("INSERT INTO yucer_core.account(id,workspace_id,account_no,name,status) VALUES($1,$3,'ACC-C1','Shared client','active'),($2,$3,'ACC-C2','Other client','active')", [A, B, WS]);
    await c.query("INSERT INTO yucer_core.person(id,workspace_id,name,status) VALUES($1,$3,'Buyer','active'),($2,$4,'Foreign person','active')", [P, foreign, WS, OTHER]);
    await c.query("INSERT INTO yucer_core.person_affiliation(workspace_id,person_id,account_id) VALUES($1,$2,$3),($1,$4,$3)", [WS, P, A, foreign]);
    await fn(c, new PrismaSignalStore());
  } finally { await clean(); await c.end(); }
}
const input = { companyName: "Shared client", accountId: A, signalId: null, campaignId: null, score: null, subject: "Platform upgrade", summary: "Known scope", contactId: P, nextFollowUpOn: "2027-02-01" };

test("Prisma roundtrips the four demand fields and preserves old nullable rows", { skip }, async () => fixture(async (_c, s) => {
  const lead = await s.createLead(WS, input);
  assert.equal(lead.subject, input.subject); assert.equal(lead.contactId, P); assert.equal(lead.nextFollowUpOn, "2027-02-01");
  assert.equal(await s.updateLead(WS, lead.id, { summary: "Refined", nextFollowUpOn: null }, lead), true);
  assert.equal((await s.getLead(WS, lead.id))?.summary, "Refined"); assert.equal((await s.getLead(WS, lead.id))?.nextFollowUpOn, null);
  assert.equal(await s.updateLead(WS, lead.id, { companyName: "Stale" }, lead), false);
  const legacy = await s.createLead(WS, { companyName: "Legacy", accountId: null, signalId: null, campaignId: null, score: null });
  assert.equal(legacy.subject, null); assert.equal(legacy.contactId, null); assert.equal(legacy.nextFollowUpOn, null);
}));

test("contact guard refuses foreign workspace and wrong customer; a departed contact does not block lifecycle", { skip }, async () => fixture(async (c, s) => {
  await assert.rejects(() => s.createLead(WS, { ...input, contactId: foreign }), (e: unknown) => !!e && typeof e === "object" && "code" in e && e.code === "P2003");
  await assert.rejects(() => s.createLead(WS, { ...input, accountId: B }), (e: unknown) => !!e && typeof e === "object" && "code" in e && e.code === "P2003");
  const lead = await s.createLead(WS, input);
  await c.query("UPDATE yucer_core.person_affiliation SET ended_at=now() WHERE person_id=$1", [P]);
  assert.equal(await s.updateLead(WS, lead.id, { status: "working", summary: "Follow-up remains possible" }), true);
  await assert.rejects(() => s.updateLead(WS, lead.id, { accountId: B }), (e: unknown) => !!e && typeof e === "object" && "code" in e && e.code === "P2003");
  assert.equal(await s.updateLead(WS, lead.id, { accountId: B, contactId: null, contactName: null }), true);
  await assert.rejects(() => s.updateLead(WS, lead.id, { accountId: A, contactId: P }), (e: unknown) => !!e && typeof e === "object" && "code" in e && e.code === "P2003");
}));

test("service-role grants allow demand edits but preserve immutable attribution", { skip }, async () => fixture(async (c, s) => {
  const lead = await s.createLead(WS, input);
  await c.query("SET ROLE yucer_svc");
  await c.query("UPDATE yucer_pipeline.lead SET subject='Refined demand',summary='Confirmed',next_follow_up_on='2027-02-02',contact_id=$2 WHERE id=$1", [lead.id, P]);
  await assert.rejects(() => c.query("UPDATE yucer_pipeline.lead SET signal_id=NULL WHERE id=$1", [lead.id]), /permission denied/);
  await assert.rejects(() => c.query("UPDATE yucer_pipeline.lead SET contact_id=$2 WHERE id=$1", [lead.id, foreign]), /lead contact unavailable/);
  await assert.rejects(() => c.query("UPDATE yucer_pipeline.lead SET subject=' ' WHERE id=$1", [lead.id]), /chk_lead_subject/);
  await c.query("RESET ROLE");
  assert.equal((await s.getLead(WS, lead.id))?.subject, "Refined demand");
}));

test("person deletion clears only the reference, retaining a readable contact snapshot", { skip }, async () => fixture(async (c, s) => {
  const lead = await s.createLead(WS, { ...input, contactName: "Buyer" });
  await c.query("DELETE FROM yucer_core.person WHERE id=$1", [P]);
  const stored = await s.getLead(WS, lead.id); assert.equal(stored?.contactId, null); assert.equal(stored?.contactName, "Buyer");
}));


test("fast literal draft saves once through the native service and independently roundtrips unknown optional fields", { skip }, async () => fixture(async (_c, store) => {
  const ctx = { workspaceId: WS, sub: "lead-fast-qa", store,
    holder: { permissions: new Set(permissionsForRoles(["sales_leader"])) },
    entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: WS, product: "yucer", tier: "enterprise" as const } };
  const parsed = leadDraftFromInput("Company: Unlinked QA company; demand: Validate editable creation; contact: Alex");
  assert.equal(parsed.complete, true);
  const result = await createLead(ctx, { companyName: parsed.patch.companyName!, subject: parsed.patch.subject!, summary: parsed.patch.summary!, contactName: parsed.patch.contactName });
  assert.equal(result.ok, true); if (!result.ok) return;
  const read = await new PrismaSignalStore().getLead(WS, result.value.id);
  assert.equal(read?.subject, "Validate editable creation"); assert.equal(read?.contactName, "Alex");
  assert.equal(read?.accountId, null); assert.equal(read?.ownerSub, null); assert.equal(read?.nextFollowUpOn, null); assert.equal(read?.campaignId, null);
  assert.equal((await store.listLeads(WS)).filter(row => row.id === result.value.id).length, 1);
  assert.equal(await store.getLead(OTHER, result.value.id), null);
}));
