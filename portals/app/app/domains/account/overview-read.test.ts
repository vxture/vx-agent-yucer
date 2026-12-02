import { test } from "node:test";
import assert from "node:assert/strict";
import { permissionsForRoles } from "../../authz/catalog";
import { scopeAccountStore, scopePipelineStore } from "../../authz/scoped-stores";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { InMemoryPipelineStore, type OpportunityRecord } from "../pipeline/store";
import { money } from "../shared/money";
import { readAccountOverview } from "./overview-read";
import { InMemoryAccountStore, type AccountRecord, type ContactRecord } from "./store";

const WS = "overview-workspace";
const account = (id: string, ownerSub = "rep", workspaceId = WS) => ({
  id, workspaceId, name: id, accountNo: id, ownerSub, healthScore: null,
} as AccountRecord);
const contact = (id: string, accountId = "a", sortOrder = 0, status = "active", workspaceId = WS): ContactRecord => ({
  id, accountId, workspaceId, sortOrder, status, name: id, title: "Director", department: "Procurement",
  email: "secret@example.test", mobile: "secret-phone", wechat: "secret-wechat",
});
const opportunity = (id: string, accountId: string, status: OpportunityRecord["status"] = "open", workspaceId = WS, ownerSub = "rep") => ({
  id, accountId, status, workspaceId, ownerSub, expectedCloseAt: null,
} as OpportunityRecord);

function fixture() {
  const store = new InMemoryAccountStore();
  const pipeline = new InMemoryPipelineStore();
  store.seed({
    accounts: [account("a"), account("empty"), account("private", "other"), account("foreign", "rep", "other-workspace")],
    contacts: [contact("inactive-first", "a", 0, "left"), contact("second", "a", 2), contact("first", "a", 1), contact("other", "private"), contact("foreign", "a", 0, "active", "other-workspace")],
  });
  pipeline.seed([
    opportunity("open", "a"), opportunity("won", "a", "won"), opportunity("lost", "a", "lost"), opportunity("abandoned", "a", "abandoned"),
    opportunity("private", "private"), opportunity("foreign", "a", "open", "other-workspace"),
  ]);
  const ctx = {
    workspaceId: WS, sub: "rep", store, pipeline,
    holder: { permissions: new Set(permissionsForRoles(["sales_rep"])) },
    entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: WS, product: "yucer", tier: "starter" as const },
  };
  return { ctx, store, pipeline };
}

test("overview exposes ordered contact identity and visible open/total counts, including truthful empty rows", async () => {
  const { ctx } = fixture();
  const rows = await readAccountOverview(ctx, ["a", "empty", "a", "missing", "foreign"]);
  assert.deepEqual([...rows.keys()], ["a", "empty"]);
  assert.deepEqual(rows.get("a"), {
    contacts: { state: "ready", total: 3, first: { id: "first", name: "first", title: "Director", department: "Procurement", status: "active" } },
    opportunities: { state: "ready", open: 1, total: 4, amounts: [], missingAmount: 1 },
  });
  assert.deepEqual(rows.get("empty"), {
    contacts: { state: "ready", total: 0, first: null }, opportunities: { state: "ready", open: 0, total: 0, amounts: [], missingAmount: 0 },
  });
  assert.equal(JSON.stringify([...rows]).includes("secret"), false);
});

test("overview reads each source once for a large requested customer set and never falls back to per-account reads", async () => {
  const { ctx, store, pipeline } = fixture();
  const ids = Array.from({ length: 80 }, (_, i) => `batch-${i}`);
  store.seed({ accounts: ids.map(id => account(id)) });
  let accountReads = 0, contactReads = 0, opportunityReads = 0;
  const listAccounts = store.listAccounts.bind(store), listContacts = store.listContactSummaries.bind(store), listOpportunities = pipeline.listOpportunities.bind(pipeline);
  store.listAccounts = async (...args) => { accountReads++; return listAccounts(...args); };
  store.listContactSummaries = async (...args) => { contactReads++; assert.equal(args[1].length, ids.length); return listContacts(...args); };
  store.listContacts = async () => { throw Error("per-account roster must not be read"); };
  pipeline.listOpportunities = async (...args) => { opportunityReads++; assert.deepEqual(args[1], { includeClosed: true }); return listOpportunities(...args); };
  assert.equal((await readAccountOverview(ctx, ids)).size, ids.length);
  assert.deepEqual({ accountReads, contactReads, opportunityReads }, { accountReads: 1, contactReads: 1, opportunityReads: 1 });
});

test("overview intersects requested ids with the scoped customer read before querying any aggregates", async () => {
  const { ctx, store, pipeline } = fixture();
  pipeline.seed([opportunity("same-customer-private", "a", "open", WS, "other")]);
  const scope = { kind: "own", sub: "rep", accountIds: [] } as const;
  let contacted: readonly string[] = [];
  const listContacts = store.listContactSummaries.bind(store);
  store.listContactSummaries = async (ws, ids) => { contacted = ids; return listContacts(ws, ids); };
  const scoped = { ...ctx, store: scopeAccountStore(store, scope), pipeline: scopePipelineStore(pipeline, scope) };
  const rows = await readAccountOverview(scoped, ["a", "private", "foreign", "missing"]);
  assert.deepEqual([...rows.keys()], ["a"]);
  assert.deepEqual(contacted, ["a"]);
  assert.deepEqual(rows.get("a")?.opportunities, { state: "ready", open: 1, total: 4, amounts: [], missingAmount: 1 });
  assert.equal((await readAccountOverview({ ...scoped, workspaceId: "missing-workspace" }, ["a"])).size, 0);
});

test("an account-read refusal or failure exposes no customer existence and performs no aggregate reads", async () => {
  const { ctx, store, pipeline } = fixture();
  let reads = 0;
  store.listContactSummaries = async () => { reads++; return new Map(); };
  pipeline.listOpportunities = async () => { reads++; return []; };
  const list = store.listAccounts.bind(store);
  store.listAccounts = async (...args) => { reads++; return list(...args); };
  assert.equal((await readAccountOverview({ ...ctx, holder: { permissions: new Set() } }, ["a"])).size, 0);
  assert.equal(reads, 0);
  assert.equal((await readAccountOverview({ ...ctx, entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: WS, product: "yucer" } }, ["a"])).size, 0);
  assert.equal(reads, 0);
  store.listAccounts = async () => { throw Error("source unavailable"); };
  assert.equal((await readAccountOverview(ctx, ["a"])).size, 0);
  assert.equal(reads, 0);
});

test("a pipeline permission refusal preserves contacts and does not become a zero opportunity count", async () => {
  const { ctx, pipeline } = fixture();
  let opportunityReads = 0;
  pipeline.listOpportunities = async () => { opportunityReads++; return []; };
  const rows = await readAccountOverview({ ...ctx, holder: { permissions: new Set(["account.read"] as const) } }, ["a", "empty"]);
  assert.equal(rows.get("a")?.contacts.state, "ready");
  assert.deepEqual(rows.get("empty")?.opportunities, { state: "unavailable" });
  assert.equal(opportunityReads, 0);
});

test("independent contact and pipeline failures preserve the successfully read source", async () => {
  const first = fixture();
  first.store.listContactSummaries = async () => { throw Error("roster source unavailable"); };
  const noContacts = (await readAccountOverview(first.ctx, ["a"])).get("a")!;
  assert.deepEqual(noContacts.contacts, { state: "unavailable" });
  assert.deepEqual(noContacts.opportunities, { state: "ready", open: 1, total: 4, amounts: [], missingAmount: 1 });
  const second = fixture();
  second.pipeline.listOpportunities = async () => { throw Error("pipeline source unavailable"); };
  const noPipeline = (await readAccountOverview(second.ctx, ["a"])).get("a")!;
  assert.equal(noPipeline.contacts.state, "ready");
  assert.deepEqual(noPipeline.opportunities, { state: "unavailable" });
});

test("a partial batch source cannot turn an omitted customer into an empty roster", async () => {
  const { ctx, store } = fixture();
  store.listContactSummaries = async () => new Map([["a", []]]);
  const rows = await readAccountOverview(ctx, ["a", "empty"]);
  assert.deepEqual(rows.get("a")?.contacts, { state: "ready", total: 0, first: null });
  assert.deepEqual(rows.get("empty")?.contacts, { state: "unavailable" });
});

test("empty or wholly unauthorized requests never query the aggregate sources", async () => {
  const { ctx, store, pipeline } = fixture();
  store.listContactSummaries = async () => { throw Error("aggregate should not be queried"); };
  pipeline.listOpportunities = async () => { throw Error("aggregate should not be queried"); };
  assert.equal((await readAccountOverview(ctx, [])).size, 0);
  assert.equal((await readAccountOverview(ctx, ["missing", "foreign"])).size, 0);
});

test("open opportunity amounts retain currency, use cent arithmetic and distinguish unknown from genuine zero", async () => {
  const { ctx, pipeline } = fixture();
  pipeline.seed([
    { ...opportunity("cny-one", "a"), amount: money(0.1, "CNY") },
    { ...opportunity("cny-two", "a"), amount: money(0.2, "CNY") },
    { ...opportunity("usd", "a"), amount: money(120, "USD") },
    { ...opportunity("zero", "a"), amount: money(0, "EUR") },
    { ...opportunity("unknown", "a"), amount: null },
    { ...opportunity("closed-won", "a", "won"), amount: money(100000, "CNY") },
    { ...opportunity("closed-lost", "a", "lost"), amount: money(100000, "USD") },
    { ...opportunity("closed-abandoned", "a", "abandoned"), amount: money(100000, "EUR") },
    { ...opportunity("foreign-amount", "a", "open", "other-workspace"), amount: money(100000, "CNY") },
  ]);
  const result = (await readAccountOverview(ctx, ["a", "empty"])).get("a")!.opportunities;
  assert.deepEqual(result, { state: "ready", open: 6, total: 12, amounts: [money(0.3, "CNY"), money(0, "EUR"), money(120, "USD")], missingAmount: 2 });
});

test("open opportunity monetary totals cannot include hidden same-customer deals", async () => {
  const { ctx, store, pipeline } = fixture();
  pipeline.seed([
    { ...opportunity("readable-amount", "a"), amount: money(30, "USD") },
    { ...opportunity("hidden-amount", "a", "open", WS, "other"), amount: money(100000, "USD") },
    { ...opportunity("hidden-unknown", "a", "open", WS, "other"), amount: null },
  ]);
  const scope = { kind: "own", sub: "rep", accountIds: [] } as const;
  const scoped = { ...ctx, store: scopeAccountStore(store, scope), pipeline: scopePipelineStore(pipeline, scope) };
  assert.deepEqual((await readAccountOverview(scoped, ["a"])).get("a")?.opportunities,
    { state: "ready", open: 2, total: 5, amounts: [money(30, "USD")], missingAmount: 1 });
});
