import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { PERM_CODES } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { InMemoryCatalogStore, type ProductRecord, type SolutionRecord } from "../catalog/store";
import { InMemoryStrategyStore, type SegmentRecord } from "../strategy/store";
import { InMemoryAccountStore } from "../account/store";
import { InMemoryPipelineStore } from "../pipeline/store";
import { readBasicLookup } from "./basic-lookup-service";

function fixture() {
  const workspaceId = randomUUID(), catalog = new InMemoryCatalogStore(), strategy = new InMemoryStrategyStore();
  const product: ProductRecord = { id: randomUUID(), workspaceId, productCode: "custom-product", name: "Same", typeId: null, unitId: randomUUID(), statusId: randomUUID(), sortOrder: 0, novelty: "new", firstPublishedAt: null };
  const solution: SolutionRecord = { id: randomUUID(), workspaceId, solutionCode: "SOL-20261228-001", name: "Solution", summary: "Known summary", scenario: null, status: "retired", sortOrder: 0, firstPublishedAt: null };
  const segment: SegmentRecord = { id: randomUUID(), workspaceId, segmentCode: "SG-CUSTOM", name: "Market", status: "paused", priority: 0, criteria: { industries: ["Retail"], regions: [], customerNeed: "Known need", expectedOutcome: "A hypothesis" } };
  catalog.seed({ products: [product], solutions: [solution], units: [{ id: product.unitId, workspaceId, unitCode: "store", name: "Store", sortOrder: 0 }], statuses: [{ id: product.statusId, workspaceId, statusCode: "draft", name: "Custom draft", description: null, sortOrder: 0 }] });
  strategy.seed({ segments: [segment] });
  const ctx = { workspaceId, sub: "alice", holder: { permissions: new Set(PERM_CODES) }, entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: workspaceId, product: "yucer", tier: "enterprise" as const }, accounts: new InMemoryAccountStore(), pipeline: new InMemoryPipelineStore(), catalogStore: () => catalog, strategyStore: () => strategy };
  catalog.listPrices = async () => assert.fail("no price book"); catalog.allLines = async () => assert.fail("no deal expansion");
  ctx.accounts.listAccounts = async () => assert.fail("no customer expansion"); ctx.pipeline.listOpportunities = async () => assert.fail("no deal expansion");
  catalog.saveProductType = async () => assert.fail("no vocabulary writes"); catalog.upsertProductUnit = async () => assert.fail("no unit writes"); catalog.upsertStatusConfig = async () => assert.fail("no status writes");
  return { ctx, catalog, strategy, product, solution, segment };
}

test("exact product code uses one predicate, preserves a custom draft status and unknown publication", async () => {
  const f = fixture(), read = f.catalog.listProducts.bind(f.catalog); let calls = 0;
  f.catalog.listProducts = async (ws, filter) => { calls++; assert.deepEqual(filter, { term: "custom-product" }); return read(ws, filter); };
  const r = await readBasicLookup(f.ctx, { kind: "product", term: "custom-product" }); assert.ok(r.ok && r.result.state === "found");
  assert.equal(calls, 1); assert.equal(r.result.record.href, `/catalog?product=${f.product.id}`);
  assert.equal(r.result.fields.find(x => x.key === "catalogStatus")?.value, "Custom draft");
  assert.equal(r.result.fields.find(x => x.key === "firstPublishedAt")?.value, null);
  assert.equal(r.result.fields.find(x => x.key === "productType")?.value, null);
  assert.equal(r.result.fields.find(x => x.key === "unit")?.value, "Store");
  assert.doesNotMatch(JSON.stringify(r), /workspaceId|statusId|unitId|typeId|floorPrice/);
});

test("one optional product vocabulary failing retains other known fields without seeding", async () => {
  const f = fixture(); f.catalog.listStatusConfigs = async () => { throw Error("unavailable"); };
  const r = await readBasicLookup(f.ctx, { kind: "product", term: "Same" }); assert.ok(r.ok && r.result.state === "found");
  assert.equal(r.result.fields.find(x => x.key === "unit")?.value, "Store");
  assert.equal(r.result.fields.find(x => x.key === "catalogStatus")?.unavailable, true);
});

for (const kind of ["product", "solution", "segment"] as const) test(`${kind}: same-name selection rechecks term, id and workspace`, async () => {
  const f = fixture(), row = f[kind], second = { ...row, id: randomUUID() }, foreign = { ...row, id: randomUUID(), workspaceId: randomUUID() };
  if (kind === "product") f.catalog.seed({ products: [row as ProductRecord, second as ProductRecord, foreign as ProductRecord] });
  else if (kind === "solution") f.catalog.seed({ solutions: [row as SolutionRecord, second as SolutionRecord, foreign as SolutionRecord] });
  else f.strategy.seed({ segments: [second as SegmentRecord, foreign as SegmentRecord] });
  const r = await readBasicLookup(f.ctx, { kind, term: row.name }); assert.ok(r.ok && r.result.state === "choose"); assert.equal(r.result.candidates.length, 2);
  const selected = await readBasicLookup(f.ctx, { kind, term: row.name, id: second.id }); assert.ok(selected.ok && selected.result.state === "found"); assert.equal(selected.result.record.id, second.id);
  for (const [term, id] of [["Different", second.id], [row.name, foreign.id]]) assert.deepEqual(await readBasicLookup(f.ctx, { kind, term, id }), { ok: true, result: { state: "missing", kind } });
});

test("only the selected solution composition is read and original catalogue permission is required", async () => {
  const f = fixture(); let calls = 0;
  f.catalog.seed({ items: Array.from({ length: 12 }, (_, i) => ({ id: randomUUID(), workspaceId: f.ctx.workspaceId, solutionId: f.solution.id, productId: f.product.id, quantity: i + 1, optional: i > 0, note: i ? null : "Known note" })) });
  const read = f.catalog.listSolutionItems.bind(f.catalog);
  f.catalog.listSolutionItems = async (ws, id) => { calls++; assert.equal(id, f.solution.id); return read(ws, id); };
  const r = await readBasicLookup(f.ctx, { kind: "solution", term: f.solution.solutionCode }); assert.ok(r.ok && r.result.state === "found");
  assert.equal(calls, 1); assert.equal(r.result.record.href, `/solution?solution=${f.solution.id}`); assert.equal(r.result.fields.find(x => x.key === "status")?.value, "retired");
  assert.equal(r.result.composition?.total, 12); assert.equal(r.result.composition?.items.length, 10); assert.equal(r.result.composition?.items[0]?.name, "Same");
  f.catalog.listProducts = async () => assert.fail("denied product names must not reach store");
  assert.deepEqual(await readBasicLookup({ ...f.ctx, holder: { permissions: new Set(["copilot.use"]) } }, { kind: "solution", term: "Solution" }), { ok: false, error: "denied" });
});

test("unavailable composition retains the original solution facts; unavailable names retain item quantities", async () => {
  const f = fixture(); f.catalog.listSolutionItems = async () => { throw Error("offline"); };
  const r = await readBasicLookup(f.ctx, { kind: "solution", term: "Solution" }); assert.ok(r.ok && r.result.state === "found");
  assert.equal(r.result.fields.find(x => x.key === "summary")?.value, "Known summary"); assert.equal(r.result.composition?.unavailable, true);
  f.catalog.listSolutionItems = async () => [{ id: randomUUID(), workspaceId: f.ctx.workspaceId, solutionId: f.solution.id, productId: f.product.id, quantity: 3, optional: false, note: "Preserved" }];
  f.catalog.listProducts = async () => { throw Error("offline"); };
  const partial = await readBasicLookup(f.ctx, { kind: "solution", term: "Solution" }); assert.ok(partial.ok && partial.result.state === "found");
  assert.deepEqual(partial.result.composition?.items[0], { name: null, number: null, href: null, quantity: 3, optional: false, note: "Preserved" });
});

test("paused market retains zero priority, qualitative hypotheses and native link without coverage analytics", async () => {
  const f = fixture(); f.strategy.listPlans = async () => assert.fail("no strategy expansion");
  const r = await readBasicLookup(f.ctx, { kind: "segment", term: "SG-CUSTOM" }); assert.ok(r.ok && r.result.state === "found");
  assert.equal(r.result.record.href, `/segment/${f.segment.id}`);
  for (const [key, value] of [["status", "paused"], ["priority", 0], ["regions", null], ["industries", "Retail"], ["expectedOutcome", "A hypothesis"]]) assert.equal(r.result.fields.find(x => x.key === key)?.value, value);
});

for (const kind of ["product", "solution", "segment"] as const) test(`${kind}: missing rights, mismatched workspace and unavailable source are distinct`, async () => {
  const f = fixture();
  assert.deepEqual(await readBasicLookup({ ...f.ctx, holder: { permissions: new Set(["copilot.use"]) } }, { kind, term: "Same" }), { ok: false, error: "denied" });
  assert.deepEqual(await readBasicLookup({ ...f.ctx, entitlement: { ...f.ctx.entitlement, workspace_id: randomUUID() } }, { kind, term: "Same" }), { ok: false, error: "denied" });
  assert.deepEqual(await readBasicLookup({ ...f.ctx, catalogStore: undefined, strategyStore: undefined }, { kind, term: "Same" }), { ok: false, error: "unavailable" });
  f.catalog.listProducts = f.catalog.listSolutions = async () => { throw Error("private backend"); }; f.strategy.listSegments = async () => { throw Error("private backend"); };
  assert.deepEqual(await readBasicLookup(f.ctx, { kind, term: "Same" }), { ok: false, error: "unavailable" });
});

test("catalog-specific invalid modes and injected scope never reach any store", async () => {
  const f = fixture(); f.ctx.catalogStore = () => assert.fail("no store access");
  for (const patch of [{ mode: "list" }, { section: "contacts" }, { offset: 1 }, { term: "" }, { term: "x".repeat(201) }, { workspaceId: "other" }, { id: "bad" }]) assert.deepEqual(await readBasicLookup(f.ctx, { kind: "product", term: "Same", ...patch }), { ok: false, error: "invalid_input" });
});

test("product hierarchy preserves the known leaf when an optional parent reference is unavailable", async () => {
  const f = fixture(), parent = randomUUID(), child = randomUUID();
  f.catalog.seed({ products: [{ ...f.product, typeId: child }], types: [{ id: parent, workspaceId: f.ctx.workspaceId, typeCode: null, typeNo: "01", parentId: null, name: "Parent", sortOrder: 0, status: "active", customizable: false }, { id: child, workspaceId: f.ctx.workspaceId, typeCode: "leaf", typeNo: "01-01", parentId: parent, name: "Leaf", sortOrder: 0, status: "active", customizable: false }] });
  const full = await readBasicLookup(f.ctx, { kind: "product", term: "Same" }); assert.ok(full.ok && full.result.state === "found"); assert.equal(full.result.fields.find(x => x.key === "productType")?.value, "Parent / Leaf");
  const types = await f.catalog.listProductTypes(f.ctx.workspaceId); f.catalog.seed({ types: types.filter(x => x.id === child) });
  const partial = await readBasicLookup(f.ctx, { kind: "product", term: "Same" }); assert.ok(partial.ok && partial.result.state === "found");
  assert.equal(partial.result.fields.find(x => x.key === "productType")?.value, "Leaf"); assert.equal(partial.result.fields.find(x => x.key === "productType")?.unavailable, false);
});
