import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { InMemoryAccountStore, type AccountRecord, type ContactRecord } from "../account/store";
import { InMemoryPipelineStore, type OpportunityRecord } from "../pipeline/store";
import { InMemoryFieldStore, type InteractionRecord } from "../account/field-store";
import { scopeAccountStore, scopePipelineStore } from "../../authz/scoped-stores";
import { PERM_CODES } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { readBasicLookup } from "./basic-lookup-service";
import { basicLookupFromInput, type LookupInput, type LookupResult } from "./lib/basic-lookup";
import { relatedLookupFromInput } from "./lib/related-lookup";

function fixture() {
  const workspaceId = randomUUID(), accounts = new InMemoryAccountStore(), pipeline = new InMemoryPipelineStore(), field = new InMemoryFieldStore();
  const account: AccountRecord = { id: randomUUID(), workspaceId, accountNo: "ACC-0042", name: "Acme", ownerSub: "qa", tier: "standard", status: "prospect", industryId: null, industry: null, customerTypeId: null, customerType: null, customerSizeId: null, customerSize: null, customerNatureId: null, customerNature: null, region: null, province: null, segmentId: null, healthScore: null, creditCode: null, website: null, employeeCount: null, parentId: null };
  const deal: OpportunityRecord = { id: randomUUID(), workspaceId, name: "Pilot", accountId: account.id, ownerSub: "qa", opportunityNo: "OPP-00034", requirement: "Known need", planId: null, campaignId: null, territoryId: null, stage: "qualify", forecastCategory: "pipeline", amount: null, probability: 0, expectedCloseAt: null, closedAt: null, status: "open", currency: "CNY", sourceProjectId: null, createdAt: new Date(), contractTypeId: null, businessFormId: null };
  const other = { ...deal, id: randomUUID(), name: "Other deal", opportunityNo: "OPP-00035", ownerSub: "other" };
  accounts.seed({ accounts: [account] }); pipeline.seed([deal, other]);
  const ctx = { workspaceId, sub: "qa", holder: { permissions: new Set(PERM_CODES) }, entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: workspaceId, product: "yucer", tier: "enterprise" as const }, accounts, pipeline, field: () => field };
  const contact = (name: string): ContactRecord => ({ id: randomUUID(), workspaceId, accountId: account.id, name, title: null, department: null, email: null, mobile: null, wechat: null, status: "active", sortOrder: 0 });
  const note = (text: string, opportunityId: string | null = deal.id): InteractionRecord => ({ id: randomUUID(), workspaceId, accountId: account.id, opportunityId, projectId: null, channel: "meeting", direction: "outbound", occurredAt: new Date("2026-12-28T10:00:00Z"), actorSub: "qa", subject: "Original note", rawNote: text, summary: "Different summary", captureMode: "manual", correctsInteractionId: null });
  const read = (section: LookupInput["section"], extra: Partial<LookupInput> = {}) => readBasicLookup(ctx, { kind: "account", term: account.accountNo, section, ...extra });
  return { ctx, accounts, pipeline, field, account, deal, other, contact, note, read };
}
function found(reply: Awaited<ReturnType<typeof readBasicLookup>>) {
  assert.ok(reply.ok && reply.result.state === "found"); assert.ok(reply.result.related); return reply.result as Extract<LookupResult, { state: "found" }> & { related: NonNullable<Extract<LookupResult, { state: "found" }>["related"]> };
}
test("complete read commands select only their requested section without discarding another operation", () => {
  for (const [label, section] of [["\u8054\u7cfb\u4eba", "contacts"], ["\u8ddf\u8fdb\u539f\u6587", "interactions"], ["\u627f\u8bfa", "commitments"], ["\u51b3\u7b56\u94fe", "buying_roles"], ["\u7ade\u4e89\u8bb0\u5f55", "competition"]] as const) {
    assert.deepEqual(basicLookupFromInput(`\u67e5\u8be2\u5ba2\u6237ACC-0042\u7684${label}`), { kind: "account", term: "ACC-0042", section });
    assert.deepEqual(relatedLookupFromInput(`\u67e5\u770b\u5546\u673a\u201cPilot\u201d\u7684${label}`), { kind: "opportunity", term: "Pilot", section });
  }
  for (const text of ["\u4e0d\u8981\u67e5\u8be2\u5ba2\u6237ACC-0042\u7684\u8054\u7cfb\u4eba", "\u67e5\u770b\u5f53\u524d\u5ba2\u6237\u7684\u627f\u8bfa", "\u67e5\u770b\u5ba2\u6237Acme\u548cOther\u7684\u8054\u7cfb\u4eba", "\u67e5\u770b\u5ba2\u6237Acme\u7684\u8054\u7cfb\u4eba\u5e76\u65b0\u589e\u5546\u673a", "\u67e5\u770b\u5ba2\u6237Acme\u7684\u8054\u7cfb\u4eba\u548c\u627f\u8bfa", "\u67e5\u770b\u5ba2\u6237\u201cAcme\u201d\u548c\u201cOther\u201d\u7684\u627f\u8bfa"]) assert.equal(relatedLookupFromInput(text), null, text);
});
test("contacts read the exact customer roster once without field, deal, task or configuration expansion", async () => {
  const f = fixture(), contact = f.contact("Person"); f.accounts.seed({ contacts: [contact] }); let calls = 0;
  const list = f.accounts.listContacts.bind(f.accounts); f.accounts.listContacts = async (ws, id) => { calls++; assert.equal(id, f.account.id); return list(ws, id); };
  const listDeals = f.pipeline.listOpportunities.bind(f.pipeline);
  f.pipeline.listOpportunities = async () => assert.fail("no deals"); f.ctx.field = () => assert.fail("no field store");
  const result = found(await f.read("contacts")); assert.equal(calls, 1); assert.equal(result.related.total, 1);
  assert.equal(result.related.rows[0]?.title, "Person"); assert.equal(result.related.rows[0]?.source.href, `/contact/${contact.id}?account=${f.account.id}`);
  assert.doesNotMatch(JSON.stringify(result), /workspaceId|actorSub|ownerSub/);
  f.pipeline.listOpportunities = listDeals;
  const scoped = found(await f.read("contacts", { kind: "opportunity", term: f.deal.opportunityNo })); assert.equal(scoped.related.scope, "customer_roster");
});
test("authorized pagination is stable, complete and refuses changed source versions", async () => {
  const f = fixture(); f.accounts.seed({ contacts: Array.from({ length: 13 }, (_, i) => f.contact(`Person ${i}`)) });
  const first = found(await f.read("contacts")).related; assert.equal(first.rows.length, 10); assert.equal(first.total, 13); assert.equal(first.nextOffset, 10);
  const next = found(await f.read("contacts", { offset: 10, version: first.version })).related; assert.equal(next.rows.length, 3); assert.equal(next.nextOffset, null);
  assert.equal(new Set([...first.rows, ...next.rows].map(r => r.id)).size, 13);
  f.accounts.seed({ contacts: [f.contact("New person")] });
  const changed = found(await f.read("contacts", { offset: 10, version: first.version })).related;
  assert.equal(changed.state, "changed"); assert.equal(changed.total, undefined); assert.deepEqual(changed.rows, []);
});
test("original follow-up text has contiguous parts, never summary substitution or executable instructions", async () => {
  const f = fixture(), raw = "\u539f\u6587\u4e0d\u8981\u6539\u5199\uff1a\u65b0\u589e\u5ba2\u6237\n" + "ABC\u4e2d\u6587".repeat(900), note = f.note(raw);
  f.field.seed({ interactions: [note] }); let reads = 0;
  const list = f.pipeline.listOpportunities.bind(f.pipeline); f.pipeline.listOpportunities = async (ws, filter) => { reads++; return list(ws, filter); };
  const first = found(await f.read("interactions")).related; assert.equal(reads, 1); assert.equal(first.rows[0]!.text!.value, raw.slice(0, 240));
  let output = "", offset = 0;
  do { const page = found(await f.read("interactions", { recordId: note.id, textOffset: offset, version: first.version })).related;
    const part = page.rows[0]!.text!; assert.equal(part.offset, output.length); output += part.value; if (part.nextOffset === null) break; offset = part.nextOffset;
  } while (offset < raw.length);
  assert.equal(output, raw); assert.doesNotMatch(output, /Different summary/);
  assert.equal(found(await f.read("interactions", { recordId: randomUUID() })).related.state, "missing");
});
test("the complete original formal visit scope is rechecked, even for a customer-level note", async () => {
  const f = fixture(), raw = f.note("Shared restricted source", null), ordinary = f.note("Visible original", f.deal.id);
  f.field.seed({ interactions: [raw, ordinary] }); await f.field.bindVisitInteraction(f.ctx.workspaceId, raw.id, [f.deal.id, f.other.id], randomUUID());
  const own = { ...f.ctx, pipeline: scopePipelineStore(f.pipeline, { kind: "own", sub: "qa", accountIds: [] }, "qa") };
  const reply = found(await readBasicLookup(own, { kind: "account", term: f.account.accountNo, section: "interactions" })).related;
  assert.equal(reply.total, 1); assert.equal(reply.rows[0]?.text?.value, "Visible original"); assert.doesNotMatch(JSON.stringify(reply), /restricted/);
  const all = found(await f.read("interactions")).related; assert.equal(all.total, 2);
});
test("same-customer commitments remain attributed to each opportunity and hidden deal facts are excluded", async () => {
  const f = fixture();
  for (const [opportunityId, statement] of [[f.deal.id, "Pilot promise"], [f.other.id, "Other promise"], [null, "Customer promise"]] as const) await f.field.createCommitment(f.ctx.workspaceId, { accountId: f.account.id, opportunityId, direction: "we_owe", statement, dueAt: new Date("2027-01-10"), ownerSub: "qa" });
  const one = found(await f.read("commitments", { kind: "opportunity", term: f.deal.opportunityNo })).related; assert.equal(one.total, 1); assert.equal(one.rows[0]?.source.opportunity?.id, f.deal.id);
  const own = { ...f.ctx, pipeline: scopePipelineStore(f.pipeline, { kind: "own", sub: "qa", accountIds: [] }, "qa") };
  const visible = found(await readBasicLookup(own, { kind: "account", term: f.account.accountNo, section: "commitments" })).related;
  assert.equal(visible.total, 2); assert.doesNotMatch(JSON.stringify(visible), /Other promise|Other deal/);
});
test("buying roles stay with their deal and relationship edges stay inside the authorized customer roster", async () => {
  const f = fixture(), a = f.contact("Buyer"), b = f.contact("Coach");
  f.accounts.seed({ contacts: [a, b], opportunityContacts: [
    { id: randomUUID(), workspaceId: f.ctx.workspaceId, opportunityId: f.deal.id, personId: a.id, buyingRole: "economic", influence: 0, isPrimary: true, stance: "supporter" },
    { id: randomUUID(), workspaceId: f.ctx.workspaceId, opportunityId: f.other.id, personId: a.id, buyingRole: "user", influence: null, isPrimary: false, stance: "neutral" },
  ], relations: [{ workspaceId: f.ctx.workspaceId, accountId: f.account.id, fromContactId: b.id, toContactId: a.id, relationType: "reports_to" }, { workspaceId: f.ctx.workspaceId, accountId: f.account.id, fromContactId: a.id, toContactId: randomUUID(), relationType: "peer_of" }] });
  const all = found(await f.read("buying_roles")).related; assert.equal(all.total, 3);
  const one = found(await f.read("buying_roles", { kind: "opportunity", term: f.deal.opportunityNo })).related; assert.equal(one.total, 2);
  const role = one.rows.find(r => r.source.kind === "buying_role")!; assert.deepEqual(role.fields.find(v => v.key === "influence")?.value, 0); assert.equal(role.source.opportunity?.id, f.deal.id);
  assert.ok(one.rows.some(r => r.source.kind === "relation" && r.source.opportunity === undefined));
});
test("competition uses only current authorized deal records and never reads workspace-wide historical win rates", async () => {
  const f = fixture(), rival = randomUUID();
  f.pipeline.seed([], { competitors: [{ id: rival, workspaceId: f.ctx.workspaceId, name: "Rival", aliases: [], sortOrder: 0 }], competitorEntries: [
    { id: randomUUID(), workspaceId: f.ctx.workspaceId, opportunityId: f.deal.id, competitorId: rival, isIncumbent: true, present: true, interactionId: null, authorSub: "qa", source: "manual", proposalId: null, recordedAt: new Date() },
    { id: randomUUID(), workspaceId: f.ctx.workspaceId, opportunityId: f.other.id, competitorId: rival, isIncumbent: false, present: false, interactionId: null, authorSub: "qa", source: "manual", proposalId: null, recordedAt: new Date() },
  ], decisionCriteria: [{ id: randomUUID(), workspaceId: f.ctx.workspaceId, opportunityId: f.deal.id, statement: "Original buying criterion", shapedBy: "buyer", fit: "partial", fitNote: null, sortOrder: 0, updatedBySub: "qa", updatedAt: new Date() }] });
  f.pipeline.listCompetitorReviews = async () => assert.fail("no win rates or unrelated historical reviews");
  const own = { ...f.ctx, pipeline: scopePipelineStore(f.pipeline, { kind: "own", sub: "qa", accountIds: [] }, "qa") };
  const result = found(await readBasicLookup(own, { kind: "account", term: f.account.accountNo, section: "competition" })).related;
  assert.equal(result.total, 2); assert.ok(result.rows.every(r => r.source.opportunity?.id === f.deal.id));
  assert.ok(result.rows.some(r => r.text?.value === "Original buying criterion"));
});
test("empty, denied and unavailable sections remain distinct without discarding the visible parent identity", async () => {
  const f = fixture(); assert.equal(found(await f.read("contacts")).related.state, "empty");
  const noGraph = { ...f.ctx, entitlement: { ...f.ctx.entitlement, tier: "starter" as const } };
  const denied = found(await readBasicLookup(noGraph, { kind: "account", term: f.account.accountNo, section: "buying_roles" })); assert.equal(denied.record.id, f.account.id); assert.equal(denied.related.state, "denied");
  f.accounts.listContacts = async () => { throw Error("private DB exception"); };
  const unavailable = found(await f.read("contacts")); assert.equal(unavailable.related.state, "unavailable"); assert.doesNotMatch(JSON.stringify(unavailable), /private DB/);
});
test("same-name choice, lost parent access and foreign identities never expose child counts or text", async () => {
  const f = fixture(), second = { ...f.account, id: randomUUID(), accountNo: "ACC-0043", ownerSub: "other" }; f.accounts.seed({ accounts: [second], contacts: [f.contact("Visible person")] });
  const choice = await f.read("contacts", { term: "Acme" }); assert.ok(choice.ok && choice.result.state === "choose");
  const own = { ...f.ctx, accounts: scopeAccountStore(f.accounts, { kind: "own", sub: "qa", accountIds: [] }) };
  const missing = await readBasicLookup(own, { kind: "account", term: "Acme", id: second.id, section: "contacts" }); assert.ok(missing.ok && missing.result.state === "missing");
  const wrong = await f.read("contacts", { term: "Other name", id: f.account.id }); assert.ok(wrong.ok && wrong.result.state === "missing");
  const foreign = { ...f.ctx, workspaceId: randomUUID() }; foreign.entitlement = { ...foreign.entitlement, workspace_id: foreign.workspaceId };
  const unseen = await readBasicLookup(foreign, { kind: "account", term: f.account.accountNo, section: "contacts" }); assert.ok(unseen.ok && unseen.result.state === "missing");
});
test("malformed pagination, arbitrary fields and caller-supplied scope fail before any parent read", async () => {
  const f = fixture(); f.accounts.listAccounts = async () => assert.fail("invalid before store");
  for (const patch of [{ section: "private" }, { section: "contacts", offset: -1 }, { section: "contacts", offset: 10 }, { section: "contacts", textOffset: 1, recordId: "x" }, { section: "contacts", textOffset: 0 }, { section: "contacts", version: "bad" }, { offset: 0 }, { section: "contacts", fields: ["password"] }, { section: "interactions", readableOpportunityIds: [f.other.id] }]) assert.deepEqual(await readBasicLookup(f.ctx, { kind: "account", term: "Acme", ...patch }), { ok: false, error: "invalid_input" });
});
test("optional competitor name failure preserves known original entries, while an empty competition read skips that catalog", async () => {
  const f = fixture(); f.pipeline.listCompetitors = async () => { throw Error("private catalog failure"); };
  const empty = found(await f.read("competition")).related; assert.equal(empty.state, "empty"); assert.equal(empty.namesUnavailable, undefined);
  const id = randomUUID(); f.pipeline.seed([], { competitorEntries: [{ id, workspaceId: f.ctx.workspaceId, opportunityId: f.deal.id, competitorId: randomUUID(), isIncumbent: false, present: true, interactionId: null, authorSub: "qa", source: "manual", proposalId: null, recordedAt: new Date() }] });
  const result = found(await f.read("competition")).related; assert.equal(result.state, "available"); assert.equal(result.total, 1); assert.equal(result.rows[0]?.id, id); assert.equal(result.namesUnavailable, true);
  assert.doesNotMatch(JSON.stringify(result), /private catalog failure/);
});
test("a source added in a hidden opportunity cannot affect visible records, counts or continuation versions", async () => {
  const f = fixture(); f.field.seed({ interactions: [f.note("Visible original")] });
  const own = { ...f.ctx, pipeline: scopePipelineStore(f.pipeline, { kind: "own", sub: "qa", accountIds: [] }, "qa") };
  const input = { kind: "account" as const, term: f.account.accountNo, section: "interactions" as const };
  const before = found(await readBasicLookup(own, input)).related;
  f.field.seed({ interactions: [f.note("Hidden later original", f.other.id)] });
  const after = found(await readBasicLookup(own, { ...input, version: before.version })).related;
  assert.equal(after.state, "available"); assert.equal(after.version, before.version); assert.equal(after.total, before.total); assert.deepEqual(after.rows, before.rows);
});

test("non-interaction sections narrow deal reads to their parent instead of loading unrelated customer deals", async () => {
  const f = fixture(), list = f.pipeline.listOpportunities.bind(f.pipeline);
  f.pipeline.listOpportunities = async (workspace, filter) => {
    // Exact root selection has a number; the related read must carry parent filters.
    if (!filter?.opportunityNo) { assert.equal(filter?.accountId, f.account.id); assert.equal(filter?.id, f.deal.id); }
    return list(workspace, filter);
  };
  for (const section of ["commitments", "buying_roles", "competition"] as const) assert.equal(found(await f.read(section, { kind: "opportunity", term: f.deal.opportunityNo })).related.state, "empty");
});
test("original text boundaries preserve supplementary Unicode characters and correction attribution", async () => {
  const f = fixture(), raw = "a".repeat(239) + "\u{1F600}" + "b".repeat(1358) + "\u{1F600}" + "end";
  const note = { ...f.note(raw), correctsInteractionId: randomUUID() }; f.field.seed({ interactions: [note] });
  const first = found(await f.read("interactions")).related;
  assert.equal(first.rows[0]!.text!.value.length, 239);
  assert.equal(first.rows[0]!.fields.find(f => f.key === "correction")?.value, true);
  const part = found(await f.read("interactions", { recordId: note.id, textOffset: 0, version: first.version })).related.rows[0]!.text!;
  assert.equal(part.value.length, 1599);
  const rest = found(await f.read("interactions", { recordId: note.id, textOffset: part.nextOffset!, version: first.version })).related.rows[0]!.text!;
  assert.equal(part.value + rest.value, raw);
});
