import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { InMemoryAccountStore, type AccountRecord, type ContactRecord } from "../account/store";
import { InMemoryPipelineStore, type OpportunityRecord } from "../pipeline/store";
import { InMemoryFieldStore } from "../account/field-store";
import { scopeAccountStore, scopePipelineStore } from "../../authz/scoped-stores";
import { specFor } from "../../authz/actions";
import { PERM_CODES } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { readBasicLookup } from "./basic-lookup-service";
import { basicLookupFromInput, type LookupInput } from "./lib/basic-lookup";
import { opportunityCompareFromInput } from "./lib/opportunity-compare";

function fixture() {
  const workspaceId = randomUUID(), accounts = new InMemoryAccountStore(), pipeline = new InMemoryPipelineStore(), field = new InMemoryFieldStore();
  const account: AccountRecord = { id: randomUUID(), workspaceId, accountNo: "ACC-0042", name: "Acme", ownerSub: "qa", tier: "standard", status: "active", industryId: null, industry: null, customerTypeId: null, customerType: null, customerSizeId: null, customerSize: null, customerNatureId: null, customerNature: null, region: null, province: null, segmentId: null, healthScore: null, creditCode: null, website: null, employeeCount: null, parentId: null };
  const deal: OpportunityRecord = { id: randomUUID(), workspaceId, name: "Pilot", accountId: account.id, ownerSub: "qa", opportunityNo: "OPP-00034", requirement: "Known need", planId: null, campaignId: null, territoryId: null, stage: "qualify", forecastCategory: "pipeline", amount: { amount: 0, currency: "EUR" }, probability: 0, expectedCloseAt: null, closedAt: null, status: "lost", currency: "EUR", sourceProjectId: null, createdAt: new Date(), contractTypeId: null, businessFormId: null };
  const other = { ...deal, id: randomUUID(), name: "Expansion", opportunityNo: "OPP-00035", amount: null, probability: null, status: "won" as const, currency: "USD", expectedCloseAt: new Date("2027-01-16") };
  accounts.seed({ accounts: [account] }); pipeline.seed([deal, other]);
  const ctx = { workspaceId, sub: "qa", holder: { permissions: new Set(PERM_CODES) }, entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: workspaceId, product: "yucer", tier: "enterprise" as const }, accounts, pipeline, field: () => field };
  const selections = [{ term: deal.opportunityNo }, { term: other.opportunityNo }];
  const read = (patch: Partial<LookupInput> = {}, context: Parameters<typeof readBasicLookup>[0] = ctx) => readBasicLookup(context, { kind: "opportunity", mode: "compare", term: account.accountNo, ...patch });
  const contact = (name: string): ContactRecord => ({ id: randomUUID(), workspaceId, accountId: account.id, name, title: null, department: null, email: null, mobile: null, wechat: null, status: "active", sortOrder: 0 });
  return { ctx, account, deal, other, accounts, pipeline, field, selections, read, contact };
}
function page(r: Awaited<ReturnType<typeof readBasicLookup>>) { assert.ok(r.ok && r.result.state === "comparison", JSON.stringify(r)); return r.result.comparison; }

test("literal same-customer comparison routes only complete fact requests", () => {
  assert.deepEqual(basicLookupFromInput('比较客户Acme的商机'), { kind: "opportunity", mode: "compare", term: "Acme" });
  assert.deepEqual(basicLookupFromInput('比较客户“Acme”的商机'), { kind: "opportunity", mode: "compare", term: "Acme" });
  assert.deepEqual(basicLookupFromInput('对比客户acc-0042的商机opp-00034和OPP-2027-0002'), { kind: "opportunity", mode: "compare", term: "ACC-0042", selections: [{ term: "OPP-00034" }, { term: "OPP-2027-0002" }] });
  assert.deepEqual(basicLookupFromInput('比较客户“Acme”的商机“Pilot”和“Expansion”的基本信息'), { kind: "opportunity", mode: "compare", term: "Acme", selections: [{ term: "Pilot" }, { term: "Expansion" }] });
  for (const s of ['比较当前客户的商机','比较客户“Acme”和“Other”的商机','比较客户“Acme”的商机并推荐优先级','比较客户“Acme”的商机“Pilot”和“Expansion”并修改金额','比较客户“Acme”的进行中商机','比较客户“Acme”的商机“Pilot”和','比较客户“Acme”的商机“Pilot”','比较客户“Acme”的商机“1”和“2”和“3”和“4”和“5”','不要比较客户“Acme”的商机']) assert.equal(opportunityCompareFromInput(s), null, s);
});
test("missing or ambiguous customer never triggers opportunity or optional source reads", async () => {
  const f = fixture(); f.pipeline.listOpportunities = async () => assert.fail("resolve parent first");
  assert.equal(page(await f.read({ term: "Missing" })).state, "parent_missing");
  f.accounts.seed({ accounts: [{ ...f.account, id: randomUUID(), accountNo: "ACC-0043" }] });
  const p = page(await f.read({ term: "Acme", selections: f.selections })); assert.equal(p.state, "choose_parent"); assert.equal(p.candidates!.length, 2); assert.equal(p.items.length, 0);
});
test("basic comparison pushes exact parent and selectors with one optional stage read, never expands related data", async () => {
  const f = fixture(), filters: unknown[] = []; const list = f.pipeline.listOpportunities.bind(f.pipeline); let catalog = 0;
  f.pipeline.listOpportunities = async (ws, filter) => { filters.push(filter); return list(ws, filter); };
  const stages = f.pipeline.listStageDefinitions.bind(f.pipeline); f.pipeline.listStageDefinitions = async ws => { catalog++; return stages(ws); };
  f.ctx.field = () => assert.fail("no field expansion"); f.accounts.listContacts = async () => assert.fail("no contact roster");
  const p = page(await f.read({ selections: f.selections })); assert.equal(catalog, 1); assert.equal(p.items.length, 2);
  assert.deepEqual(filters, f.selections.map(s => ({ opportunityNo: s.term, accountId: f.account.id, includeClosed: true })));
  const a = p.items[0]!.record!, b = p.items[1]!.record!; assert.equal(a.amount, 0); assert.equal(a.currency, "EUR"); assert.equal(a.status, "lost"); assert.equal(a.probability, 0); assert.equal(a.expectedCloseAt, null); assert.equal(b.amount, null); assert.equal(b.probability, null); assert.equal(b.currency, "USD"); assert.equal(b.status, "won"); assert.equal(b.expectedCloseAt, "2027-01-16"); assert.equal(a.href, `/pipeline/${a.id}`);
  assert.doesNotMatch(JSON.stringify(p), /workspaceId|ownerSub|forecastCategory|sum|winner/);
});
test("optional stage failure and long requirement preserve known facts without inventing labels", async () => {
  const f = fixture(); f.pipeline.seed([{ ...f.deal, requirement: "x".repeat(1800) }]); f.pipeline.listStageDefinitions = async () => { throw Error("private catalog failure"); };
  const a = page(await f.read({ selections: f.selections })).items[0]!.record!; assert.equal(a.stage, null); assert.equal(a.amount, 0); assert.equal(a.requirement!.length, 1600); assert.equal(a.requirementTruncated, true);
});
test("same-name selection is explicit and conjunctive with name, id and original customer", async () => {
  const f = fixture(); f.pipeline.seed([{ ...f.other, name: "Pilot" }]);
  const p = page(await f.read({ selections: [{ term: "Pilot" }, { term: f.other.opportunityNo }] })); assert.equal(p.items[0]!.state, "choose"); assert.equal(p.items[0]!.candidates!.length, 2);
  const exact = page(await f.read({ selections: [{ term: "Pilot", id: f.deal.id }, { term: "OPP-00035" }] })); assert.equal(exact.items[0]!.record!.id, f.deal.id);
  assert.equal(page(await f.read({ selections: [{ term: "Other name", id: f.deal.id }, { term: "OPP-00035" }] })).items[0]!.state, "missing");
  const another = { ...f.account, id: randomUUID(), accountNo: "ACC-0043", name: "Another" }; f.accounts.seed({ accounts: [another] }); f.pipeline.seed([{ ...f.deal, accountId: another.id }]);
  const partial = page(await f.read({ selections: [{ term: f.deal.opportunityNo, id: f.deal.id }, { term: f.other.opportunityNo }] })); assert.equal(partial.items[0]!.state, "missing"); assert.equal(partial.items[1]!.state, "found");
});
test("foreign customer or deal ids and member scopes cannot escape the selected parent", async () => {
  const f = fixture(); const own = { ...f.ctx, accounts: scopeAccountStore(f.accounts, { kind: "own", sub: "qa", accountIds: [] }), pipeline: scopePipelineStore(f.pipeline, { kind: "own", sub: "qa", accountIds: [] }, "qa") };
  f.pipeline.seed([{ ...f.other, ownerSub: "other" }]); const p = page(await f.read({ selections: f.selections }, own)); assert.equal(p.items[0]!.state, "found"); assert.equal(p.items[1]!.state, "missing");
  assert.equal(page(await f.read({ term: f.account.id, id: randomUUID() })).state, "parent_missing");
  const conflicting = page(await f.read({ selections: [{ term: f.deal.id, id: f.other.id }, { term: f.other.opportunityNo }] })); assert.equal(conflicting.items[0]!.state, "missing");
  const foreign = { ...f.ctx, workspaceId: randomUUID() }; foreign.entitlement = { ...foreign.entitlement, workspace_id: foreign.workspaceId }; assert.equal(page(await f.read({}, foreign)).state, "parent_missing");
});
test("one failed or duplicate deal does not discard a different known result", async () => {
  const f = fixture(), list = f.pipeline.listOpportunities.bind(f.pipeline);
  f.pipeline.listOpportunities = async (ws, filter) => { if (filter?.opportunityNo === f.other.opportunityNo) throw Error("private backend exception"); return list(ws, filter); };
  const p = page(await f.read({ selections: f.selections })); assert.equal(p.items[0]!.state, "found"); assert.equal(p.items[1]!.state, "unavailable"); assert.doesNotMatch(JSON.stringify(p), /backend exception/);
  const dup = page(await f.read({ selections: [{ term: "Pilot" }, { term: f.deal.opportunityNo }] })); assert.equal(dup.items[0]!.state, "found"); assert.equal(dup.items[1]!.state, "duplicate");
});
test("selection pages cover the original authorized set including closed deals and refuse changed versions", async () => {
  const f = fixture(); f.pipeline.seed(Array.from({ length: 24 }, (_, i) => ({ ...f.deal, id: randomUUID(), name: `Pilot ${i}`, opportunityNo: `OPP-${String(100 + i).padStart(5, "0")}` })));
  const first = page(await f.read()); assert.equal(first.rows.length, 10); assert.equal(first.total, 26); assert.equal(first.nextOffset, 10);
  const second = page(await f.read({ offset: 10, version: first.version })); const third = page(await f.read({ offset: 20, version: first.version })); assert.equal(new Set([...first.rows, ...second.rows, ...third.rows].map(r => r.id)).size, 26);
  f.pipeline.seed([{ ...f.deal, name: "Changed" }]); const changed = page(await f.read({ offset: 10, version: first.version })); assert.equal(changed.state, "changed"); assert.deepEqual(changed.rows, []); assert.equal(changed.total, undefined);
});
test("commitments remain attributed to the original deal and customer-only promises are not copied", async () => {
  const f = fixture();
  for (const [opportunityId, statement] of [[f.deal.id, "Pilot promise"], [f.other.id, "Expansion promise"], [null, "Customer-only promise"]] as const) await f.field.createCommitment(f.ctx.workspaceId, { accountId: f.account.id, opportunityId, direction: "we_owe", statement, dueAt: new Date("2027-01-01"), ownerSub: "qa" });
  const p = page(await f.read({ selections: f.selections, section: "commitments" }));
  for (let i = 0; i < 2; i++) { const item = p.items[i]!; assert.equal(item.related!.total, 1); assert.equal(item.related!.rows[0]!.source.opportunity!.id, item.record!.id); }
  assert.doesNotMatch(JSON.stringify(p), /Customer-only promise/);
});
test("contacts are labelled customer roster, buying roles retain deal identity and relations remain customer-level", async () => {
  const f = fixture(), a = f.contact("Buyer"), b = f.contact("Sponsor"); f.accounts.seed({ contacts: [a, b], opportunityContacts: [{ id: randomUUID(), workspaceId: f.ctx.workspaceId, opportunityId: f.deal.id, personId: a.id, buyingRole: "economic", stance: "supporter", influence: 0, isPrimary: true }, { id: randomUUID(), workspaceId: f.ctx.workspaceId, opportunityId: f.other.id, personId: a.id, buyingRole: "user", stance: "antagonist", influence: 1, isPrimary: false }], relations: [{ workspaceId: f.ctx.workspaceId, accountId: f.account.id, fromContactId: a.id, toContactId: b.id, relationType: "reports_to" }] });
  const roles = page(await f.read({ selections: f.selections, section: "buying_roles" })).items;
  for (const item of roles) { const role = item.related!.rows.find(r => r.source.kind === "buying_role")!; assert.equal(role.source.opportunity!.id, item.record!.id); assert.ok(item.related!.rows.some(r => r.source.kind === "relation" && !r.source.opportunity)); }
  const contacts = page(await f.read({ selections: [f.selections[0]!], section: "contacts" })); assert.equal(contacts.items[0]!.related!.scope, "customer_roster");
});
test("optional related data failure preserves original facts and per-section access gates", async () => {
  const f = fixture(); f.ctx.field = () => { throw Error("field offline"); };
  const p = page(await f.read({ selections: f.selections, section: "commitments" })); assert.equal(p.items[0]!.state, "found"); assert.equal(p.items[0]!.record!.amount, 0); assert.equal(p.items[0]!.related!.state, "unavailable");
  const ctx = { ...f.ctx, entitlement: { ...f.ctx.entitlement, tier: "starter" as const } }; const q = page(await f.read({ selections: f.selections, section: "buying_roles" }, ctx)); assert.equal(q.items[0]!.related!.state, "denied"); assert.equal(q.items[1]!.state, "found");
});
test("malformed selectors and spoofed scopes stop before any original source read", async () => {
  const f = fixture(); f.accounts.listAccounts = async () => assert.fail("no source read");
  for (const patch of [{ kind: ["opportunity"] }, { kind: { toString: "invalid" } }, { kind: null }, { term: "" }, { term: 1 }, { scope: "all" }, { selections: [] }, { selections: [{}] }, { selections: ["a", "b"] }, { selections: [{ term: "Pilot" }, { term: "Other", id: "bad" }] }, { selections: [{ term: "Pilot", fields: ["private"] }, { term: "Other" }] }, { selections: Array.from({ length: 5 }, () => ({ term: "Pilot" })) }, { offset: 10 }, { version: "bad" }, { section: "competition" }, { selections: f.selections, offset: 10 }, { selections: f.selections, section: "bad" }]) assert.deepEqual(await f.read(patch as Partial<LookupInput>), { ok: false, error: "invalid_input" });
});
test("entitlement mismatch or each original read gate refuses before store access", async () => {
  const f = fixture(); f.accounts.listAccounts = async () => assert.fail("no source read");
  for (const key of ["copilot.ask", "account.view", "pipeline.view"] as const) assert.deepEqual(await f.read({}, { ...f.ctx, holder: { permissions: new Set(PERM_CODES.filter(p => p !== specFor(key).permission)) } }), { ok: false, error: "denied" });
  assert.deepEqual(await f.read({}, { ...f.ctx, entitlement: { ...f.ctx.entitlement, workspace_id: randomUUID() } }), { ok: false, error: "denied" });
});

test("comparison competition records retain each deal's source and optional missing names", async () => {
  const f = fixture(), rival = randomUUID(); f.pipeline.seed([], { competitorEntries: [f.deal, f.other].map((deal, i) => ({ id: randomUUID(), workspaceId: f.ctx.workspaceId, opportunityId: deal.id, competitorId: rival, isIncumbent: i === 0, present: i === 0, interactionId: null, authorSub: "qa", source: "manual" as const, proposalId: null, recordedAt: new Date() })) });
  f.pipeline.listCompetitorReviews = async () => assert.fail("no historical win-rate expansion"); f.pipeline.listCompetitors = async () => { throw Error("names offline"); };
  const items = page(await f.read({ selections: f.selections, section: "competition" })).items;
  for (const item of items) { assert.equal(item.related!.total, 1); assert.equal(item.related!.rows[0]!.source.opportunity!.id, item.record!.id); assert.equal(item.related!.namesUnavailable, true); }
  assert.equal(items[0]!.related!.rows[0]!.fields.find(x => x.key === "present")!.value, true);
  assert.equal(items[1]!.related!.rows[0]!.fields.find(x => x.key === "present")!.value, false);
});
test("related text continuation verifies the same customer, deal and source version", async () => {
  const f = fixture(), raw = "Original".repeat(500); const note = await f.field.recordInteraction(f.ctx.workspaceId, { accountId: f.account.id, opportunityId: f.deal.id, channel: "call", actorSub: "qa", occurredAt: new Date(), rawNote: raw });
  const selections = [f.selections[0]!], first = page(await f.read({ selections, section: "interactions" })).items[0]!.related!; assert.equal(first.rows[0]!.text!.value, raw.slice(0, 240));
  let output = "", offset = 0;
  while (true) { const part = page(await f.read({ selections, section: "interactions", recordId: note.id, textOffset: offset, version: first.version })).items[0]!.related!.rows[0]!.text!; assert.equal(part.offset, output.length); output += part.value; if (part.nextOffset === null) break; offset = part.nextOffset; }
  assert.equal(output, raw);
  await f.field.recordInteraction(f.ctx.workspaceId, { accountId: f.account.id, opportunityId: f.deal.id, channel: "call", actorSub: "qa", occurredAt: new Date(), rawNote: "New record" });
  const changed = page(await f.read({ selections, section: "interactions", recordId: note.id, textOffset: 1600, version: first.version })).items[0]!.related!; assert.equal(changed.state, "changed"); assert.deepEqual(changed.rows, []);
});
test("same-name candidate cap is explicit and applied after original member filtering", async () => {
  const f = fixture(); f.pipeline.seed(Array.from({ length: 24 }, (_, i) => ({ ...f.deal, id: randomUUID(), opportunityNo: `OPP-${String(300 + i).padStart(5, "0")}`, ownerSub: i === 0 ? "other" : "qa" })));
  const own = { ...f.ctx, pipeline: scopePipelineStore(f.pipeline, { kind: "own", sub: "qa", accountIds: [] }, "qa") }; const item = page(await f.read({ selections: [{ term: "Pilot" }, { term: f.other.opportunityNo }] }, own)).items[0]!;
  assert.equal(item.state, "choose"); assert.equal(item.candidates!.length, 20); assert.equal(item.more, true); assert.ok(item.candidates!.every(r => r.number !== "OPP-00300"));
});
test("base source failure is unavailable, never a fabricated empty comparison", async () => {
  const f = fixture(); f.pipeline.listOpportunities = async () => { throw Error("private store failure"); }; assert.deepEqual(await f.read(), { ok: false, error: "unavailable" });
  f.accounts.listAccounts = async () => { throw Error("private parent failure"); }; assert.deepEqual(await f.read(), { ok: false, error: "unavailable" });
});

test("selection and on-demand related reads do not load the optional stage catalog", async () => {
  const f = fixture(); f.pipeline.listStageDefinitions = async () => assert.fail("no unused stage catalog");
  assert.equal(page(await f.read()).state, "select");
  assert.equal(page(await f.read({ selections: [f.selections[0]!], section: "contacts" })).items[0]!.related!.state, "empty");
});
