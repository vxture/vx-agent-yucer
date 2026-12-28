import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { InMemoryAccountStore, type AccountRecord } from "../account/store";
import { InMemoryPipelineStore, type OpportunityRecord } from "../pipeline/store";
import { scopeAccountStore, scopePipelineStore } from "../../authz/scoped-stores";
import { PERM_CODES } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { readBasicLookup } from "./basic-lookup-service";
import { basicLookupFromInput, type LookupInput } from "./lib/basic-lookup";
import { listLookupFromInput, type ListLookupFilters } from "./lib/list-lookup";

function fixture() {
  const ws = randomUUID(), accounts = new InMemoryAccountStore(), pipeline = new InMemoryPipelineStore();
  const account: AccountRecord = { id: randomUUID(), workspaceId: ws, accountNo: "ACC-0042", name: "Acme", ownerSub: "qa", tier: "standard", status: "prospect", industryId: null, industry: null, customerTypeId: null, customerType: null, customerSizeId: null, customerSize: null, customerNatureId: null, customerNature: null, region: null, province: null, segmentId: null, healthScore: null, creditCode: null, website: null, employeeCount: 0, parentId: null };
  const deal: OpportunityRecord = { id: randomUUID(), workspaceId: ws, name: "Pilot", accountId: account.id, ownerSub: "qa", opportunityNo: "OPP-00034", requirement: "Known", planId: null, campaignId: null, territoryId: null, stage: "qualify", forecastCategory: "pipeline", amount: { amount: 0, currency: "CNY" }, probability: 0, expectedCloseAt: null, closedAt: null, status: "open", currency: "CNY", sourceProjectId: null, createdAt: new Date(), contractTypeId: null, businessFormId: null };
  accounts.seed({ accounts: [account] }); pipeline.seed([deal]);
  const ctx = { workspaceId: ws, sub: "qa", holder: { permissions: new Set(PERM_CODES) }, entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: ws, product: "yucer", tier: "enterprise" as const }, accounts, pipeline };
  const read = (kind: LookupInput["kind"] = "account", filters: ListLookupFilters = {}, patch: Partial<LookupInput> = {}, context: Parameters<typeof readBasicLookup>[0] = ctx) => readBasicLookup(context, { kind, mode: "list", term: "", filters, ...patch });
  return { ctx, account, deal, accounts, pipeline, read };
}
function page(reply: Awaited<ReturnType<typeof readBasicLookup>>) {
  assert.ok(reply.ok && reply.result.state === "list", JSON.stringify(reply)); return reply.result.page;
}

test("literal list requests route before a generic task and keep all supported qualifiers", () => {
  for (const [text, expected] of [
    ["\u67e5\u770b\u5ba2\u6237\u5217\u8868", { kind: "account", term: "", filters: {} }],
    ["\u5217\u51fa\u6211\u8d1f\u8d23\u7684\u6d3b\u8dc3\u5173\u952e\u7ea7\u5ba2\u6237", { kind: "account", term: "", filters: { owner: "me", status: "active", tier: "key" } }],
    ["\u7edf\u8ba1\u8fdb\u884c\u4e2d\u5546\u673a\u6570\u91cf\u548c\u91d1\u989d", { kind: "opportunity", term: "", filters: { status: "open" } }],
    ["\u67e5\u770b\u5ba2\u6237ACC-0042\u7684\u5168\u90e8\u5546\u673a\u5217\u8868", { kind: "opportunity", term: "", filters: { account: "ACC-0042", status: "all" } }],
    ["\u67e5\u770b\u540d\u79f0\u5305\u542b\u201cPilot\u201d\u7684\u5546\u673a\u5217\u8868", { kind: "opportunity", term: "Pilot", filters: {} }],
  ] as const) assert.deepEqual(basicLookupFromInput(text), { mode: "list", ...expected });
  for (const text of ["\u4e0d\u8981\u67e5\u770b\u5ba2\u6237\u5217\u8868", "\u67e5\u770b\u5168\u90e8\u8fdb\u884c\u4e2d\u5546\u673a\u5217\u8868", "\u67e5\u770b\u4e0a\u4e2a\u6708\u5546\u673a\u5217\u8868", "\u67e5\u770b\u5ba2\u6237\u5217\u8868\u5e76\u5220\u9664", "\u67e5\u770b\u5f53\u524d\u5ba2\u6237\u7684\u5546\u673a\u5217\u8868", "\u67e5\u770b\u5ba2\u6237\u91d1\u989d"]) assert.equal(listLookupFromInput(text), null, text);
});

test("complete customer filters precede pagination and no first-page limit can hide visible results", async () => {
  const f = fixture(); f.accounts.seed({ accounts: Array.from({ length: 26 }, (_, i) => ({ ...f.account, id: randomUUID(), accountNo: `ACC-${String(1000 + i)}`, name: `Match ${i}`, status: "active", tier: "key", ownerSub: "qa" })) });
  f.accounts.listContacts = async () => assert.fail("no contacts or history"); f.pipeline.listOpportunities = async () => assert.fail("no pipeline for customer list");
  const list = f.accounts.listAccounts.bind(f.accounts); let calls = 0;
  f.accounts.listAccounts = async (ws, filter) => { calls++; assert.equal(filter?.limit, undefined); assert.equal(filter?.ownerSub, "qa"); return list(ws, filter); };
  const first = page(await f.read("account", { status: "active", tier: "key", owner: "me" }, { term: "match" }));
  assert.equal(first.total, 26); assert.equal(first.rows.length, 10); assert.equal(calls, 1);
  let rows = [...first.rows], offset = first.nextOffset;
  while (offset !== null) { const next = page(await f.read("account", first.filters, { term: "match", offset, version: first.version })); rows.push(...next.rows); offset = next.nextOffset; }
  assert.equal(rows.length, 26); assert.equal(new Set(rows.map(r => r.id)).size, 26); assert.equal(rows[25]!.number, "ACC-1025");
  assert.doesNotMatch(JSON.stringify(first), /ownerSub|workspaceId|requirement|healthScore/);
});

test("opportunity totals cover every page, separate currencies and preserve nulls, zero and decimal cents", async () => {
  const f = fixture(); f.pipeline.seed(Array.from({ length: 24 }, (_, i) => ({ ...f.deal, id: randomUUID(), opportunityNo: `OPP-${String(100 + i).padStart(5, "0")}`, amount: { amount: 0.1, currency: "CNY" } })));
  f.pipeline.seed([{ ...f.deal, id: randomUUID(), opportunityNo: "OPP-01000", amount: null, currency: "USD" }, { ...f.deal, id: randomUUID(), opportunityNo: "OPP-01001", amount: { amount: 1.25, currency: "EUR" }, currency: "EUR", status: "won" }]);
  const first = page(await f.read("opportunity")); assert.equal(first.total, 26); assert.equal(first.rows.length, 10);
  assert.deepEqual(first.amounts, [{ currency: "CNY", total: 2.4, knownCount: 25, missingCount: 0 }, { currency: "USD", total: null, knownCount: 0, missingCount: 1 }]);
  const all = page(await f.read("opportunity", { status: "all" })); assert.equal(all.total, 27); assert.ok(all.amounts!.some(a => a.currency === "EUR" && a.total === 1.25));
  const zero = first.rows.find(r => r.id === f.deal.id)!; assert.equal(zero.amount, 0); assert.equal(zero.expectedCloseAt, null);
  const next = page(await f.read("opportunity", {}, { offset: 10, version: first.version })); assert.deepEqual(next.amounts, first.amounts);
});

test("unsafe aggregate precision keeps readable rows and refuses a misleading total", async () => {
  const f = fixture(); f.pipeline.seed([{ ...f.deal, amount: { amount: Number.MAX_SAFE_INTEGER, currency: "CNY" } }]);
  const result = page(await f.read("opportunity")); assert.equal(result.total, 1); assert.equal(result.rows.length, 1); assert.deepEqual(result.amounts, [{ currency: "CNY", total: null, knownCount: 1, missingCount: 0 }]);
});

test("hidden and foreign rows cannot influence totals, counts, versions or a later page", async () => {
  const f = fixture(), own = { ...f.ctx, pipeline: scopePipelineStore(f.pipeline, { kind: "own", sub: "qa", accountIds: [] }, "qa") };
  const first = page(await f.read("opportunity", {}, {}, own));
  f.pipeline.seed([{ ...f.deal, id: randomUUID(), ownerSub: "other", amount: { amount: 9999, currency: "USD" } }, { ...f.deal, id: randomUUID(), workspaceId: randomUUID(), amount: { amount: 8888, currency: "EUR" } }]);
  const next = page(await f.read("opportunity", {}, { version: first.version }, own)); assert.deepEqual(next, first);
  const denied = await f.read("opportunity", {}, {}, { ...f.ctx, holder: { permissions: new Set() } }); assert.deepEqual(denied, { ok: false, error: "denied" });
  assert.deepEqual(await f.read("account", {}, {}, { ...f.ctx, entitlement: { ...f.ctx.entitlement, workspace_id: randomUUID() } }), { ok: false, error: "denied" });
});

test("exact customer parent resolution preserves duplicate choices and rechecks conjunctive identity and row scope", async () => {
  const f = fixture(), other = { ...f.account, id: randomUUID(), accountNo: "ACC-0043", ownerSub: "other" }; f.accounts.seed({ accounts: [other] });
  f.pipeline.seed([{ ...f.deal, id: randomUUID(), accountId: other.id, opportunityNo: "OPP-00035" }]);
  const choose = page(await f.read("opportunity", { account: "Acme" })); assert.equal(choose.state, "choose_parent"); assert.equal(choose.candidates!.length, 2); assert.equal(choose.total, undefined);
  const chosen = page(await f.read("opportunity", { account: "Acme", accountId: f.account.id })); assert.equal(chosen.total, 1); assert.equal(chosen.parent!.id, f.account.id);
  assert.equal(page(await f.read("opportunity", { account: "Wrong", accountId: f.account.id })).state, "parent_missing");
  const own = { ...f.ctx, accounts: scopeAccountStore(f.accounts, { kind: "own", sub: "qa", accountIds: [] }) };
  assert.equal(page(await f.read("opportunity", { account: "Acme", accountId: other.id }, {}, own)).state, "parent_missing");
  const numbered = page(await f.read("opportunity", { account: "acc-0042" })); assert.equal(numbered.total, 1);
});

test("source changes or changed filters invalidate continuations without stale counts or sums", async () => {
  const f = fixture(), first = page(await f.read("opportunity"));
  f.pipeline.seed([{ ...f.deal, amount: { amount: 20, currency: "CNY" } }]);
  const changed = page(await f.read("opportunity", {}, { version: first.version })); assert.equal(changed.state, "changed"); assert.equal(changed.total, undefined); assert.equal(changed.amounts, undefined); assert.deepEqual(changed.rows, []);
  const second = page(await f.read("opportunity")); assert.equal(page(await f.read("opportunity", { status: "all" }, { version: second.version })).state, "changed");
  assert.equal(page(await f.read("opportunity", {}, { offset: 10, version: second.version })).state, "changed");
});

test("an optional stage-catalog outage preserves readable deals but never silently drops an explicit stage filter", async () => {
  const f = fixture(); f.pipeline.listStageDefinitions = async () => { throw Error("private catalog failure"); };
  const result = page(await f.read("opportunity")); assert.equal(result.total, 1); assert.equal(result.stagesUnavailable, true); assert.equal(result.rows[0]!.stage, null);
  const filtered = page(await f.read("opportunity", { stage: "Qualified" })); assert.equal(filtered.state, "filter_unavailable"); assert.equal(filtered.total, undefined); assert.equal(filtered.amounts, undefined);
  f.pipeline.listStageDefinitions = async () => []; assert.equal(page(await f.read("opportunity", { stage: "Missing" })).state, "stage_missing");
  f.pipeline.listOpportunities = async () => { throw Error("private read failure"); };
  assert.deepEqual(await f.read("opportunity"), { ok: false, error: "unavailable" });
});

test("untrusted scope, unsupported filters and mixed detail/list selectors fail before business reads", async () => {
  const f = fixture(); f.accounts.listAccounts = async () => assert.fail("invalid input before store"); f.pipeline.listOpportunities = async () => assert.fail("invalid input before store");
  for (const patch of [{ offset: 10 }, { version: "bad" }, { id: randomUUID() }, { section: "contacts" }, { term: null }, { offset: -1 }, { filters: { status: "open" } }, { filters: { owner: "other" } }, { filters: { accountId: randomUUID() } }, { filters: { stage: "qualify" } }, { filters: { workspaceId: randomUUID() } }]) assert.deepEqual(await f.read("account", {}, patch as unknown as Partial<LookupInput>), { ok: false, error: "invalid_input" });
});
