import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import type { AppSession } from "../../../(app)/lib/session";
import { PERM_CODES } from "../../../authz/catalog";
import { scopeAccountStore, scopePipelineStore } from "../../../authz/scoped-stores";
import type { DataScope } from "../../../authz/scope";
import { EMPTY_ENTITLEMENT } from "../../../entitlement/types";
import { InMemoryAccountStore, type AccountRecord, type ContactRecord } from "../../../domains/account/store";
import { InMemoryFieldStore } from "../../../domains/account/field-store";
import { InMemoryPipelineStore, type OpportunityRecord } from "../../../domains/pipeline/store";
import { InMemoryCatalogStore } from "../../../domains/catalog/store";
import { readStageDefinitions } from "../../../domains/pipeline/stage-read-service";
import { estimateTokens } from "../../../agent/orchestrator/prompt";
import { BUSINESS_QUERY_TOKENS } from "../../../domains/copilot/lib/business-query";
import { businessBindings, accessSource } from "./business";
import { queryBusinessDetail, readBusinessDetailSnapshot, readBusinessDetailSource, BUSINESS_DETAIL_CONTRACT } from "./business-detail";

function fixture() {
  const ws = randomUUID(), accountId = randomUUID(), otherAccountId = randomUUID(), a = randomUUID(), b = randomUUID(), person = randomUUID(), otherPerson = randomUUID();
  const accounts = new InMemoryAccountStore(), pipeline = new InMemoryPipelineStore(), field = new InMemoryFieldStore(), catalog = new InMemoryCatalogStore();
  const account = (id: string, name: string): AccountRecord => ({ id, workspaceId: ws, name, accountNo: `ACC-${id}`, ownerSub: "alice", tier: "standard", status: "prospect", industryId: null, industry: null, customerTypeId: null, customerType: null, customerSizeId: null, customerSize: null, customerNatureId: null, customerNature: null, region: null, province: null, segmentId: null, healthScore: null, creditCode: null, website: null, employeeCount: null, parentId: null });
  const contact = (id: string, accountId: string, name: string): ContactRecord => ({ id, workspaceId: ws, accountId, name, title: "Manager", department: "IT", email: null, mobile: null, wechat: null, status: "active", sortOrder: 0 });
  accounts.seed({ accounts: [account(accountId, "Customer A"), account(otherAccountId, "Customer B")], contacts: [contact(person, accountId, "Alex"), contact(otherPerson, otherAccountId, "Foreign person")],
    opportunityContacts: [
      { id: randomUUID(), workspaceId: ws, opportunityId: a, personId: person, buyingRole: "economic", influence: 90, isPrimary: true, stance: "supporter" },
      { id: randomUUID(), workspaceId: ws, opportunityId: b, personId: person, buyingRole: "user", influence: 20, isPrimary: false, stance: "neutral" },
    ] });
  const deal = (id: string, ownerSub: string, budget: number): OpportunityRecord => ({ id, workspaceId: ws, name: `Deal ${ownerSub}`, accountId, ownerSub, opportunityNo: `OPP-${id}`, requirement: `Requirement ${id}`, planId: null, campaignId: null, territoryId: null, stage: "discovery", forecastCategory: "pipeline", amount: { amount: budget, currency: "CNY" }, probability: 20, expectedCloseAt: null, closedAt: null, status: "open", currency: "CNY", sourceProjectId: null, createdAt: new Date("2026-12-01T00:00:00Z"), contractTypeId: null, businessFormId: null, customerBudget: budget });
  pipeline.seed([deal(a, "alice", 100), deal(b, "bob", 900)]);
  const scope: DataScope = { kind: "workspace" };
  const session = { workspaceId: ws, user: { sub: "alice" }, scope, authz: { permissions: new Set(PERM_CODES) }, entitlement: { ...EMPTY_ENTITLEMENT, product: "yucer", workspace_id: ws, tier: "enterprise" }, stores: { account: () => scopeAccountStore(accounts, session.scope), pipeline: () => scopePipelineStore(pipeline, session.scope, "alice") } } as unknown as AppSession;
  const stores = { field, catalog }, access = accessSource(session);
  const query = (kind: "account" | "opportunity", id: string, section?: string, extra: Record<string, unknown> = {}) => queryBusinessDetail(session, { kind, id, section, ...extra }, accessSource(session), stores);
  const snapshot = (kind: "account" | "opportunity", id: string) => readBusinessDetailSnapshot(session, { kind, id }, stores);
  return { ws, accountId, otherAccountId, a, b, person, otherPerson, accounts, pipeline, field, catalog, stores, session, access, query, snapshot };
}

test("customer and opportunity detail sections keep one person's different buying roles and budgets separate", async () => {
  const f = fixture();
  const note = await f.field.recordInteraction(f.ws, { accountId: f.accountId, opportunityId: f.a, actorSub: "alice", channel: "meeting", occurredAt: new Date(), rawNote: "Verbatim discussion on A", participants: [{ contactId: f.person, roleAtTime: "buyer" }] });
  await f.field.recordInteraction(f.ws, { accountId: f.accountId, opportunityId: f.b, actorSub: "bob", channel: "meeting", occurredAt: new Date(), rawNote: "Different discussion on B" });
  const a = await f.query("opportunity", f.a, "buying_roles"), b = await f.query("opportunity", f.b, "buying_roles");
  assert.equal((a.records[0]!.record as Record<string, unknown>).buyingRole, "economic");
  assert.equal((b.records[0]!.record as Record<string, unknown>).buyingRole, "user");
  const details = await f.query("opportunity", f.a, "interactions");
  assert.equal(details.returnedCount, 1);
  assert.equal((details.records[0]!.record as Record<string, unknown>).rawNote, note.rawNote);
  assert.ok(JSON.stringify(details).includes(f.person));
  assert.ok(!JSON.stringify(details).includes("Different discussion on B"));
  const record = await f.query("opportunity", f.a, "record", { fields: ["customerBudget"] });
  assert.deepEqual(record.records[0]!.record, { customerBudget: 100 });
  const customers = await f.query("account", f.accountId, "opportunities");
  assert.equal(customers.matchedCount, 2);
  const capabilities = await f.query("opportunity", f.a, "capabilities");
  assert.equal("sourceVersionContract" in capabilities && capabilities.sourceVersionContract, BUSINESS_DETAIL_CONTRACT);
});

test("actual empty, unauthorized, failed, unsupported sections and unsupported fields have distinct states", async () => {
  const f = fixture();
  const empty = await f.query("opportunity", f.a, "commitments");
  assert.equal(empty.status, "empty"); assert.equal(empty.matchedCount, 0);
  const unsupported = await f.query("account", f.accountId, "invented_data");
  assert.equal(unsupported.status, "unsupported"); assert.equal(unsupported.matchedCount, null);
  const missing = await f.query("account", f.accountId, "record", { fields: ["inventedField"] });
  assert.equal(missing.status, "unsupported");
  f.session.entitlement.tier = "starter";
  const denied = await f.query("account", f.accountId, "relations");
  assert.equal(denied.status, "unavailable"); assert.equal(denied.matchedCount, null);
  assert.equal((await f.query("account", f.accountId, "record")).status, "available");
  f.field.listCommitments = async () => { throw Error("private backend diagnostic"); };
  const failed = await f.query("opportunity", f.a, "commitments");
  assert.equal(failed.status, "unavailable"); assert.equal(failed.matchedCount, null);
  assert.ok(!JSON.stringify(failed).includes("private backend diagnostic"));
});

test("scoped customer detail hides foreign deals, their commitments and whole multi-deal raw text without hidden-change fingerprints", async () => {
  const f = fixture();
  f.session.scope = { kind: "own", sub: "alice", accountIds: [] };
  const shared = await f.field.recordInteraction(f.ws, { accountId: f.accountId, actorSub: "alice", channel: "meeting", occurredAt: new Date(), rawNote: "SECRET SHARED A AND B" });
  await f.field.bindVisitInteraction(f.ws, shared.id, [f.a, f.b], randomUUID());
  await f.field.recordInteraction(f.ws, { accountId: f.accountId, opportunityId: f.b, actorSub: "bob", channel: "meeting", occurredAt: new Date(), rawNote: "SECRET LEGACY B" });
  await f.field.createCommitment(f.ws, { accountId: f.accountId, opportunityId: f.b, direction: "they_owe", statement: "SECRET B PROMISE", dueAt: new Date() });
  const before = await f.snapshot("account", f.accountId);
  assert.ok(before);
  assert.equal(before.sections.opportunities!.rows.length, 1);
  assert.ok(!JSON.stringify(before).includes("SECRET"));
  assert.equal(await f.snapshot("opportunity", f.b), null);
  await f.pipeline.updateCommercialTerms(f.ws, f.b, { requirement: "SECRET B CHANGED", customerBudget: { amount: 999, bySub: "bob", at: new Date() } }, { actorSub: "bob", reason: "Native edit", source: "manual", occurredAt: new Date() });
  assert.equal((await f.snapshot("account", f.accountId))!.version, before.version);
  f.session.workspaceId = randomUUID();
  assert.equal(await f.snapshot("account", f.accountId), null);
});

test("section rows and original long text can be read to the end through stable bounded pages", async () => {
  const f = fixture(), long = "\u539f\u59cb\u6c9f\u901a\u8bb0\u5f55. ".repeat(3000);
  const row = await f.field.recordInteraction(f.ws, { accountId: f.accountId, opportunityId: f.a, actorSub: "alice", channel: "meeting", occurredAt: new Date(), rawNote: long });
  for (let i = 0; i < 32; i++) await f.field.recordInteraction(f.ws, { accountId: f.accountId, opportunityId: f.a, actorSub: "alice", channel: "call", occurredAt: new Date(), rawNote: `Record ${i}` });
  const seen = new Set<string>(); let offset: number | null = 0;
  while (offset !== null) {
    const page = await f.query("opportunity", f.a, "interactions", { offset, limit: 20 });
    assert.ok(estimateTokens(JSON.stringify(page)) <= BUSINESS_QUERY_TOKENS);
    for (const item of page.records) { const key = "recordId" in item ? item.recordId as string : ""; assert.ok(key); assert.ok(!seen.has(key)); seen.add(key); }
    assert.ok(page.nextOffset === null || page.nextOffset > offset);
    offset = page.nextOffset;
  }
  assert.equal(seen.size, 33);
  let textOffset: number | null = 0, text = "";
  while (textOffset !== null) {
    const page = await f.query("opportunity", f.a, "interactions", { recordId: row.id, fields: ["rawNote"], textOffset });
    assert.ok(estimateTokens(JSON.stringify(page)) <= BUSINESS_QUERY_TOKENS);
    const result = page.records[0]!;
    text += (result.record as Record<string, string>).rawNote;
    textOffset = result.textPage!.nextOffset;
  }
  assert.equal(text, long);
  await assert.rejects(f.query("opportunity", f.a, "interactions", { fields: ["rawNote"], textOffset: 0 }), /business_query_denied/);
});

test("source versions cover contact edits, relationships, deal roles, raw notes and commitments beyond the main row", async () => {
  const f = fixture();
  let version = (await f.snapshot("opportunity", f.a))!.version;
  const changed = async () => { const next = (await f.snapshot("opportunity", f.a))!.version; assert.notEqual(next, version); version = next; };
  await f.accounts.upsertContact(f.ws, f.accountId, { id: f.person, name: "Alex changed", title: "Director", department: "IT", email: null, mobile: null, wechat: null, status: "active" }); await changed();
  const second = await f.accounts.upsertContact(f.ws, f.accountId, { name: "Chris", title: null, department: null, email: null, mobile: null, wechat: null, status: "active" });
  await f.accounts.addRelation(f.ws, { fromContactId: f.person, toContactId: second!.id, relationType: "reports_to" }); await changed();
  await f.accounts.setOpportunityContact(f.ws, f.a, f.person, { buyingRole: "user", influence: 10, stance: "antagonist" }); await changed();
  await f.field.recordInteraction(f.ws, { accountId: f.accountId, opportunityId: f.a, actorSub: "alice", channel: "meeting", occurredAt: new Date(), rawNote: "New original evidence" }); await changed();
  const commitment = await f.field.createCommitment(f.ws, { accountId: f.accountId, opportunityId: f.a, direction: "we_owe", statement: "Send proposal", dueAt: new Date() }); await changed();
  await f.field.applyClosure(f.ws, commitment.id, { status: "waived", waivedBySub: "alice", waiveReason: "No longer needed" }); await changed();
  const source = await readBusinessDetailSource(f.session, { kind: "opportunity", id: f.a }, f.stores);
  assert.equal(source!.version, version);
});

test("detail data and source use one snapshot; the generic source callback cannot attach a later version", async () => {
  const f = fixture();
  // No field data is needed for this route proof; the scoped account and deal
  // stores are still real. The callback must never be used by an id detail read.
  const bindings = businessBindings(f.session, async () => { throw Error("second_read_must_not_bind_old_data"); });
  const page = await bindings.query({ kind: "account", id: f.accountId, section: "record", fields: ["name"] });
  assert.equal((page.records[0]!.record as Record<string, unknown>).name, "Customer A");
  const before = page.records[0]!.source.version;
  await f.accounts.updateAccount(f.ws, f.accountId, { name: "A newer name" });
  assert.equal((page.records[0]!.record as Record<string, unknown>).name, "Customer A");
  assert.equal(page.records[0]!.source.version, before);
  const after = await bindings.query({ kind: "account", id: f.accountId, section: "record", fields: ["name"] });
  assert.notEqual(after.records[0]!.source.version, before);
});

test("a concurrent main-record change between a list read and source binding refuses stale list fields", async () => {
  const f = fixture(), original = f.accounts.listAccounts.bind(f.accounts);
  let changed = false;
  f.accounts.listAccounts = async (...args) => {
    const rows = await original(...args);
    if (!changed) { changed = true; await f.accounts.updateAccount(f.ws, f.accountId, { name: "Concurrent native edit" }); }
    return rows;
  };
  const bindings = businessBindings(f.session, async () => { throw Error("unexpected_source_callback"); });
  await assert.rejects(bindings.query({ kind: "account", query: "Customer A" }), /source_changed/);
  const page = await bindings.query({ kind: "account", query: "Concurrent native edit" });
  assert.equal(page.returnedCount, 1);
});

test("the read-only stage service and detail snapshots never seed or reorder workspace stages", async () => {
  const f = fixture(), base = { workspaceId: f.ws, sub: "alice", holder: f.session.authz, entitlement: f.session.entitlement, store: f.pipeline };
  assert.deepEqual(await readStageDefinitions(base), { ok: true, value: [] });
  const before = await f.pipeline.listStageDefinitions(f.ws);
  await f.snapshot("opportunity", f.a);
  assert.deepEqual(await f.pipeline.listStageDefinitions(f.ws), before);
  assert.deepEqual(await f.pipeline.listExitCriteria(f.ws), []);
});

test("temporary backend failures never create replacement source versions or look like revoked/empty business data", async () => {
  const f = fixture(), object = { kind: "opportunity" as const, id: f.a };
  const before = await readBusinessDetailSource(f.session, object, f.stores);
  const read = f.field.listCommitments.bind(f.field);
  f.field.listCommitments = async () => { throw Error("backend connection details"); };
  const unavailable = await f.query("opportunity", f.a, "record");
  assert.equal(unavailable.status, "unavailable"); assert.equal(unavailable.matchedCount, null);
  assert.deepEqual(unavailable.sources, [accessSource(f.session)]);
  await assert.rejects(readBusinessDetailSource(f.session, object, f.stores), /^Error: business_detail_unavailable$/);
  f.field.listCommitments = read;
  assert.deepEqual(await readBusinessDetailSource(f.session, object, f.stores), before);
});

test("cross-customer relationship endpoints cannot leak through relations or inferred buying-chain paths", async () => {
  const f = fixture();
  const before = await f.snapshot("account", f.accountId);
  // Native edges can span accounts, but this parent read only authorizes its
  // own customer roster. Neither endpoints nor derived reachability may widen it.
  await f.accounts.addRelation(f.ws, { fromContactId: f.person, toContactId: f.otherPerson, relationType: "peer_of" });
  const after = await f.snapshot("account", f.accountId);
  assert.equal(after!.version, before!.version);
  assert.ok(!JSON.stringify(after).includes(f.otherPerson));
  assert.equal(after!.sections.relations!.status, "empty");
});
