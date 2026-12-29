import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { randomUUID, createHash } from "node:crypto";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { PERM_CODES } from "../../authz/catalog";
import type { AppSession } from "../../(app)/lib/session";
import { InMemoryCatalogStore } from "../catalog/store";
import { InMemoryStrategyStore } from "../strategy/store";
import { setCatalogStore, setStrategyStore } from "../shared/registry";
import { changeCatalogText } from "../catalog/text-service";
import { changeSegmentText } from "../strategy/text-service";
import { listSolutions } from "../catalog/service";
import { readTaskSource } from "../../api/copilot/tasks/context";
import { catalogUpdateIntent, catalogUpdateLimit } from "./lib/catalog-update";
import { directCreationIntent, type DirectCreation } from "./lib/direct-creation";
import { directCreation, type DirectCreationDeps } from "./direct-creation-service";
import type { DirectCreationStore } from "./direct-creation-store";
import { resolveReferenceCreation } from "./reference-creation-domain";
import { writeDirectCreation, readDirectCreationResult } from "./direct-creation-domain";

afterEach(() => { setCatalogStore(null); setStrategyStore(null); });
const valid = [
  ["把产品 PRD-0001 的名称改为 新名称", "product", "name", "新名称"],
  ["方案 SOL-0001 的简介改为 适合门店", "solution", "summary", "适合门店"],
  ["修改细分市场 MKT-0001 的客户需求为 缺少数据", "segment", "customerNeed", "缺少数据"],
  ["清空方案 SOL-0001 的简介", "solution", "summary", ""],
  ["Update solution SOL-0001 scenario to Retail shops", "solution", "scenario", "Retail shops"],
  ["产品“门店助手”的名称改为“门店助手 V2”", "product", "name", "门店助手 V2"],
] as const;
for (const [text, module, field, value] of valid) test(`literal correction: ${text}`, () => {
  const intent = catalogUpdateIntent(text); assert.ok(intent);
  assert.equal(intent.module, module); assert.equal(intent.catalogUpdate.field, field); assert.equal(intent.fields.value, value); assert.equal(intent.perform, true);
  assert.equal(directCreationIntent(text), null);
});
for (const text of ["怎么把产品 PRD-1 的名称改为 新名称", "如果把产品 PRD-1 的名称改为 新名称", "原文：把产品 PRD-1 的名称改为 新名称", "不要把产品 PRD-1 的名称改为 新名称", "把产品 PRD-1 的名称改为 新名，然后删除方案 SOL-1", "把产品 PRD-1 的名称改为 新名然后删除方案 SOL-1", "set product PRD-1 name to New, and delete solution SOL-1", "set product PRD-1 name to New and delete solution SOL-1", "产品 PRD-1 的名称改为 新名，价格改为1", "发布战略 PLAN-1", "把客户 ACC-1 的名称改为 新名"]) test(`does not reduce another intent to a text correction: ${text}`, () => assert.equal(catalogUpdateIntent(text), null));

function fixture() {
  const ws = randomUUID(), product = randomUUID(), solution = randomUUID(), segment = randomUUID(), other = randomUUID();
  const catalog = new InMemoryCatalogStore(), strategy = new InMemoryStrategyStore();
  const unit = randomUUID(), status = randomUUID(), item = randomUUID();
  catalog.seed({ products: [{ id: product, workspaceId: ws, productCode: "PRD-0001", name: "Widget", unitId: unit, typeId: null, statusId: status, sortOrder: 7, novelty: "existing", firstPublishedAt: new Date("2025-01-01") }],
    solutions: [{ id: solution, workspaceId: ws, solutionCode: "SOL-0001", name: "Bundle", novelty: null, summary: "Original", scenario: "Old scenario", status: "retired", sortOrder: 3, firstPublishedAt: null }],
    items: [{ id: item, workspaceId: ws, solutionId: solution, productId: product, quantity: 2, optional: true, note: "Kept" }],
    prices: [{ id: randomUUID(), workspaceId: ws, productId: product, currency: "EUR", listPrice: 0, floorPrice: 0, minPrice: null, effectiveAt: new Date(), supersedesId: null }],
    units: [], statuses: [] });
  strategy.seed({ segments: [{ id: segment, workspaceId: ws, segmentCode: "MKT-0001", name: "Retail", priority: 0, status: "paused", criteria: { industries: ["Retail"], regions: ["East"], sizes: [], needSummary: "Old", customerNeed: "Known", buyingScenario: "Budget", expectedOutcome: "Growth", entryBarrier: "Delivery" }, productIds: [product], solutionIds: [solution] }] });
  setCatalogStore(catalog); setStrategyStore(strategy);
  const ctx = { workspaceId: ws, sub: "alice", holder: { permissions: new Set(PERM_CODES) }, entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: ws, product: "yucer", tier: "business" as const } };
  const session = { workspaceId: ws, user: { sub: "alice" }, authz: ctx.holder, entitlement: ctx.entitlement } as unknown as AppSession;
  const ledger = new Map<string, DirectCreation>();
  const key = (s: { workspaceId: string; actorSub: string }, id: string) => `${s.workspaceId}:${s.actorSub}:${id}`;
  const store: DirectCreationStore = {
    async start(s, id, command, initial) { const previous = ledger.get(key(s, id)); if (previous) { if (previous.command !== command) throw Error("creation_request_changed"); return { created: false, state: structuredClone(previous) }; } const state = { ...initial, taskId: randomUUID() }; ledger.set(key(s, id), structuredClone(state)); return { created: true, state }; },
    async read(s, id) { return structuredClone(ledger.get(key(s, id)) ?? null); },
    async change(s, id, revision, work) { const state = ledger.get(key(s, id)); if (!state) throw Error("creation_not_found"); if (["succeeded", "existing", "cancelled"].includes(state.status)) return structuredClone(state); if (state.revision !== revision) throw Error("creation_changed"); const next = { ...await work(structuredClone(state)), revision: revision + 1 }; ledger.set(key(s, id), structuredClone(next)); return next; },
  };
  let writes = 0;
  const deps: DirectCreationDeps = { store, prepare: async () => assert.fail("no preparation/model/context"), refresh: async () => ctx,
    resolve: state => resolveReferenceCreation(session, state), write: async state => { writes++; return writeDirectCreation(session, state); }, result: result => readDirectCreationResult(session, result) };
  const start = (text: string, id: string = randomUUID()) => directCreation(ctx, { action: "start", requestId: id, text }, deps);
  const answer = (state: DirectCreation, text: string, fields?: Record<string, string>) => directCreation(ctx, { action: "answer", requestId: state.requestId, revision: state.revision, text, ...(fields ? { fields } : {}) }, deps);
  return { ws, product, solution, segment, other, catalog, strategy, ctx, session, deps, start, answer, writes: () => writes };
}

test("explicit product rename has no extra authorization, creation or vocabulary initialization", async () => {
  const f = fixture(), before = (await f.catalog.listProducts(f.ws))[0]!;
  const state = await f.start("把产品 PRD-0001 的名称改为 New widget");
  assert.equal(state.status, "succeeded"); assert.equal(state.answers.length, 0); assert.equal(state.result?.id, f.product);
  assert.deepEqual(state.result?.change, { field: "name", before: "Widget", after: "New widget" });
  assert.deepEqual((await f.catalog.listProducts(f.ws))[0], { ...before, name: "New widget" });
  assert.deepEqual(await f.catalog.listStatusConfigs(f.ws), []); assert.deepEqual(await f.catalog.listProductUnits(f.ws), []);
  await f.start(state.command, state.requestId); await directCreation(f.ctx, { action: "check", requestId: state.requestId }, f.deps); assert.equal(f.writes(), 1);
});
test("solution summary correction keeps exact composition, status and original publication", async () => {
  const f = fixture(), before = (await f.catalog.listSolutions(f.ws))[0]!, items = await f.catalog.listSolutionItems(f.ws, f.solution);
  const state = await f.start("方案 SOL-0001 的简介改为 New summary");
  assert.equal(state.status, "succeeded"); assert.deepEqual((await f.catalog.listSolutions(f.ws))[0], { ...before, summary: "New summary" });
  assert.deepEqual(await f.catalog.listSolutionItems(f.ws, f.solution), items);
  const cleared = await f.start("清空方案 SOL-0001 的简介"); assert.equal(cleared.status, "succeeded"); assert.equal((await f.catalog.listSolutions(f.ws))[0]!.summary, null);
});
test("market narrative changes one member, preserving filters, links, priority and lifecycle", async () => {
  const f = fixture(), before = structuredClone((await f.strategy.listSegments(f.ws))[0]!);
  const state = await f.start("细分市场 MKT-0001 的客户痛点改为 New need");
  assert.equal(state.status, "succeeded"); assert.deepEqual((await f.strategy.listSegments(f.ws))[0], { ...before, criteria: { ...before.criteria, customerNeed: "New need" } });
});
test("duplicate target asks only which record and continues the original requested correction", async () => {
  const f = fixture(), row = (await f.catalog.listProducts(f.ws))[0]!; f.catalog.seed({ products: [row, { ...row, id: f.other, productCode: "PRD-0002" }] });
  const state = await f.start("产品 Widget 的名称改为 Specific widget"); assert.equal(state.status, "needs_input"); assert.deepEqual(state.missing, ["targetId"]); assert.equal(f.writes(), 0);
  const saved = await f.answer(state, "已选择", { targetId: f.other }); assert.equal(saved.status, "succeeded"); assert.equal(saved.result?.id, f.other);
  assert.equal((await f.catalog.listProducts(f.ws, { id: f.product }))[0]!.name, "Widget");
});
test("unknown target never becomes a create and the user can correct its reference", async () => {
  const f = fixture(), state = await f.start("方案 Missing 的简介改为 New summary"); assert.equal(state.error, "update_target_missing"); assert.equal(f.writes(), 0);
  const saved = await f.answer(state, "保存修改", { targetRef: "SOL-0001" }); assert.equal(saved.status, "succeeded"); assert.equal(saved.result?.id, f.solution); assert.equal((await f.catalog.listSolutions(f.ws)).length, 1);
});
test("draft-only, missing text, deliberate clearing and cancellation remain separate effects", async () => {
  const f = fixture(), draft = await f.start("方案 SOL-0001 的适用场景改为 New scene，先不保存"); assert.equal(draft.status, "draft"); assert.equal(f.writes(), 0);
  const saved = await f.answer(draft, "保存修改"); assert.equal(saved.status, "succeeded");
  const pending = await f.start("方案 SOL-0001 的简介改为"); assert.deepEqual(pending.missing, ["value"]);
  const saveOnly = await f.answer(pending, "保存修改"); assert.equal(saveOnly.status, "needs_input"); assert.equal(saveOnly.fields.value, undefined);
  const ignored = await f.answer(saveOnly, "删除产品PRD-0001"); assert.equal(ignored.status, "needs_input"); assert.equal(f.writes(), 1);
  const cancelled = await f.answer(ignored, "取消"); assert.equal(cancelled.status, "cancelled"); assert.equal(f.writes(), 1);
});
test("strict field length, precise target, workspace and current permissions are retained", async () => {
  const f = fixture(), long = await f.start("方案 SOL-0001 的简介改为 " + "x".repeat(121)); assert.equal(long.status, "needs_input"); assert.deepEqual(long.missing, ["value"]);
  const fixed = await f.answer(long, "Manual concise summary"); assert.equal(fixed.status, "succeeded");
  const denied = { ...f.ctx, holder: { permissions: new Set<(typeof PERM_CODES)[number]>() } };
  await assert.rejects(directCreation(denied, { action: "start", requestId: randomUUID(), text: "产品 PRD-0001 的名称改为 Bad" }, f.deps), /creation_denied/);
  for (const patch of [{ mode: "autonomous" }, { authorized: true }, { fields: { targetId: f.product } }]) await assert.rejects(directCreation(f.ctx, { action: "start", requestId: randomUUID(), text: "产品 PRD-0001 的名称改为 Bad", ...patch }, f.deps), /invalid_creation_/);
  const cross = await changeCatalogText({ ...f.ctx, workspaceId: randomUUID(), store: f.catalog }, { kind: "product", id: f.product, field: "name", value: "Bad" }); assert.equal(cross.ok, false);
});
test("narrow domain and store surfaces refuse status/price and keep missing/foreign targets unchanged", async () => {
  const f = fixture(), ctx = { ...f.ctx, store: f.catalog };
  assert.equal((await changeCatalogText(ctx, { kind: "product", id: f.product, field: "statusId", value: "active" } as never)).ok, false);
  assert.equal((await changeSegmentText({ ...f.ctx, store: f.strategy }, { id: f.segment, field: "priority", value: "9" } as never)).ok, false);
  assert.equal(await f.catalog.patchText(randomUUID(), { kind: "product", id: f.product, field: "name", value: "Bad" }), null);
  assert.equal(await f.strategy.patchSegmentText(randomUUID(), f.segment, "name", "Bad"), null);
  await assert.rejects(f.catalog.patchText(f.ws, { kind: "product", id: f.product, field: "statusId", value: "active" } as never), /invalid_catalog_text_field/);
  assert.equal(catalogUpdateLimit("product", "summary"), null);
});
test("targeted solution source version equals the former full-roster shape and reads no unrelated compositions", async () => {
  const f = fixture(), ctx = { ...f.ctx, store: f.catalog };
  const solutions = await f.catalog.listSolutions(f.ws);
  f.catalog.seed({ solutions: [...solutions, { ...solutions[0]!, id: f.other, solutionCode: "SOL-0002" }] });
  const original = (await listSolutions(ctx)); assert.ok(original.ok);
  const expected = createHash("sha256").update(JSON.stringify(original.value[0])).digest("hex");
  const reads: string[] = [], read = f.catalog.listSolutionItems.bind(f.catalog);
  f.catalog.listSolutionItems = async (ws, id) => { reads.push(id); return read(ws, id); };
  const source = await readTaskSource(f.session, { kind: "solution", id: f.solution }); assert.equal(source?.version, expected); assert.deepEqual(reads, [f.solution]);
});


test("an unrelated unimplemented effect cannot become the missing replacement text", async () => {
  const f=fixture(); let pending=await f.start("方案 SOL-0001 的简介改为");
  for(const text of ["产品PRD-0001的价格改为1", "set product PRD-0001 price to1"]){pending=await f.answer(pending,text);assert.equal(pending.status,"needs_input");assert.equal(pending.fields.value,undefined);}
  assert.equal(f.writes(),0);
});


test("common draft-only phrasings, including no separator, never save a formal correction", async () => {
  const f=fixture();
  for(const ending of ["，不要保存", "先别保存", "，别提交", "，等我看一下", "，只要草稿"]){
    const state=await f.start("产品 PRD-0001 的名称改为 New"+ending);assert.equal(state.status,"draft");assert.equal(state.fields.value,"New");
  }
  assert.equal(f.writes(),0);
  const pending=await f.start("方案 SOL-0001 的简介改为");const paused=await f.answer(pending,"不要保存");assert.equal(paused.perform,false);assert.equal(paused.fields.value,undefined);assert.equal(f.writes(),0);
});


test("catalog lifecycle commands are explicit, draft-aware and never a delete or compound action", async () => {
  for (const [command, module, value] of [["启用产品PRD-0001", "product", "active"], ["停用方案 SOL-0001", "solution", "retired"], ["暂停细分市场 MKT-0001", "segment", "paused"], ["retire solution SOL-0001", "solution", "retired"], ["产品 PRD-0001 的状态改为 预售", "product", "预售"]]) {
    const state = catalogUpdateIntent(command!); assert.equal(state?.module, module); assert.equal(state?.catalogUpdate.field, "status"); assert.equal(state?.fields.value, value);
  }
  for (const command of ["如何启用产品PRD-0001", "不要停用方案SOL-1", "停用方案SOL-1然后删除产品PRD-1", "pause product PRD-0001", "原文：停用方案SOL-1"]) assert.equal(catalogUpdateIntent(command), null);
  assert.equal(catalogUpdateIntent("启用方案 SOL-0001，先别保存")?.perform, false);
});

test("status effects directly use original business verbs and retain composition, criteria and links", async () => {
  const f = fixture();
  const composition = await f.catalog.listSolutionItems(f.ws, f.solution), segment = (await f.strategy.listSegments(f.ws))[0]!;
  const active = await f.start("启用方案 SOL-0001"); assert.equal(active.status, "succeeded"); assert.deepEqual(active.result?.change, { field: "status", before: "retired", after: "active" });
  assert.deepEqual(await f.catalog.listSolutionItems(f.ws, f.solution), composition);
  const same = await f.start("启用方案 SOL-0001"); assert.equal(same.status, "succeeded"); assert.deepEqual(same.result?.change, { field: "status", before: "active", after: "active" });
  const market = await f.start("启用细分市场 MKT-0001"); assert.equal(market.status, "succeeded"); assert.deepEqual((await f.strategy.listSegments(f.ws))[0], { ...segment, status: "active" });
  const draft = await f.start("暂停细分市场 MKT-0001，先不保存"); assert.equal(draft.status, "draft");
  const cancelled = await f.answer(draft, "取消"); assert.equal(cancelled.status, "cancelled"); assert.equal((await f.strategy.listSegments(f.ws))[0]?.status, "active");
  const invalid = await f.start("方案 SOL-0001 的状态改为 paused"); assert.equal(invalid.status, "needs_input"); assert.equal(invalid.error, "status_invalid");
  const fixed = await f.answer(invalid, "retired"); assert.equal(fixed.status, "succeeded"); assert.deepEqual(await f.catalog.listSolutionItems(f.ws, f.solution), composition);
});


test("product unit/category changes resolve configured choices and preserve untouched facts", async () => {
  const f = fixture(), before = (await f.catalog.listProducts(f.ws))[0]!, nextUnit = randomUUID(), typeId = randomUUID();
  f.catalog.seed({ units: [{ id: before.unitId, workspaceId: f.ws, unitCode: "set", name: "Set", sortOrder: 1 }, { id: nextUnit, workspaceId: f.ws, unitCode: "year", name: "Year", sortOrder: 2 }], types: [{ id: typeId, workspaceId: f.ws, typeCode: "software", typeNo: "01", parentId: null, name: "Software", sortOrder: 1, status: "active", customizable: false }] });
  const state = await f.start("产品 PRD-0001 的计价单位改为 Year"); assert.equal(state.status, "succeeded");
  assert.deepEqual((await f.catalog.listProducts(f.ws))[0], { ...before, unitId: nextUnit });
  const category = await f.start("产品 PRD-0001 的分类改为 Software"); assert.equal(category.status, "succeeded");
  assert.equal((await f.catalog.listProducts(f.ws))[0]?.typeId, typeId);
  const clear = await f.start("清空产品 PRD-0001 的分类"); assert.equal(clear.status, "succeeded"); assert.equal((await f.catalog.listProducts(f.ws))[0]?.typeId, null);
  const missing = await f.start("产品 PRD-0001 的计价单位改为 Unknown"); assert.equal(missing.status, "needs_input"); assert.equal((await f.catalog.listProducts(f.ws))[0]?.unitId, nextUnit);
});

test("explicit composition and market definition edits retain unrelated metadata and unknown JSON", async () => {
  const f = fixture(), before = (await f.catalog.listSolutions(f.ws))[0]!, market = (await f.strategy.listSegments(f.ws))[0]!;
  f.strategy.seed({ segments: [{ ...market, criteria: { ...market.criteria, legacyExtra: { keep: true } } as typeof market.criteria }] });
  const refused = await f.start("方案 SOL-0001 的组成改为 PRD-0001 × 3（可选）"); assert.equal(refused.error, "all_optional");
  const updated = await f.start("方案 SOL-0001 的组成改为 PRD-0001 × 3（备注：备用）"); assert.equal(updated.status, "succeeded", JSON.stringify(updated));
  assert.deepEqual((await f.catalog.listSolutions(f.ws))[0], before);
  const items = await f.catalog.listSolutionItems(f.ws, f.solution); assert.equal(items.length, 1); assert.equal(items[0]?.quantity, 3); assert.equal(items[0]?.optional, false); assert.equal(items[0]?.note, "备用");
  const criteria = await f.start("细分市场 MKT-0001 的目标区域改为 West、North"); assert.equal(criteria.status, "succeeded");
  const after = (await f.strategy.listSegments(f.ws))[0]!;
  assert.deepEqual(after, { ...market, criteria: { ...market.criteria, legacyExtra: { keep: true }, regions: ["West", "North"] } });
  const empty = await f.start("清空细分市场 MKT-0001 的关联产品"); assert.equal(empty.status, "succeeded");
  assert.deepEqual((await f.strategy.listSegments(f.ws))[0]?.productIds, []); assert.deepEqual((await f.strategy.listSegments(f.ws))[0]?.solutionIds, market.solutionIds);
});

test("sales product pricing requires real numeric facts and retains the original price chain", async () => {
  const f = fixture(), prices = await f.catalog.listPrices(f.ws), before = (await f.catalog.listProducts(f.ws))[0]!;
  const incomplete = await f.start("产品 PRD-0001 的价格改为 100"); assert.equal(incomplete.status, "needs_input"); assert.deepEqual(await f.catalog.listPrices(f.ws), prices);
  const saved = await f.answer(incomplete, "币种:CNY，目录价:100，底价:80，最低价:70，生效日期:2027-01-01"); assert.equal(saved.status, "succeeded");
  const all = await f.catalog.listPrices(f.ws); assert.equal(all.length, prices.length + 1); assert.ok(all.some(row => row.currency === "CNY" && row.listPrice === 100 && row.floorPrice === 80 && row.minPrice === 70));
  assert.deepEqual((await f.catalog.listProducts(f.ws))[0], before);
  const invalid = await f.start("产品 PRD-0001 的价格改为 币种:CNY，目录价:100，底价:80，生效日期:2026-99-99"); assert.equal(invalid.status, "needs_input"); assert.equal((await f.catalog.listPrices(f.ws)).length, all.length);
});

test("a permitted explicit deletion has a durable receipt and the list link, not a missing record error", async () => {
  const f = fixture();
  const state = await f.start("删除方案 SOL-0001"); assert.equal(state.status, "succeeded"); assert.equal(state.result?.removed, true); assert.equal(state.result?.href, "/solution");
  assert.equal((await f.catalog.listSolutions(f.ws)).length, 0);
  const checked = await directCreation(f.ctx, { action: "check", requestId: state.requestId }, f.deps); assert.equal(checked.result?.removed, true); assert.equal(f.writes(), 1);
});

test("price removal requires an exact eligible entry, keeps the active price, and preserves the product",async()=>{
  const f=fixture(),before=(await f.catalog.listProducts(f.ws))[0]!;
  const future={id:randomUUID(),workspaceId:f.ws,productId:f.product,currency:"CNY",listPrice:100,floorPrice:80,minPrice:70,effectiveAt:new Date("2099-01-01T00:00:00Z"),supersedesId:null};
  f.catalog.seed({prices:[...(await f.catalog.listPrices(f.ws)),future]});
  const removed=await f.start("删除产品 PRD-0001 的价目 CNY,2099-01-01");assert.equal(removed.status,"succeeded",JSON.stringify(removed));assert.equal((await f.catalog.listPrices(f.ws)).some(row=>row.id===future.id),false);assert.deepEqual((await f.catalog.listProducts(f.ws))[0],before);
  const active=(await f.catalog.listPrices(f.ws))[0]!;
  const refused=await f.start(`删除产品 PRD-0001 的价目 ${active.id}`);assert.equal(refused.status,"needs_input");assert.equal((await f.catalog.listPrices(f.ws)).length,1);
});


test("invalid and ambiguous catalogue choices preserve the record and accept a precise corrective answer", async () => {
  const f = fixture(), product = (await f.catalog.listProducts(f.ws))[0]!, unit = randomUUID();
  f.catalog.seed({ units: [
    { id: product.unitId, workspaceId: f.ws, unitCode: "set", name: "Shared", sortOrder: 1 },
    { id: unit, workspaceId: f.ws, unitCode: "year", name: "Shared", sortOrder: 2 },
  ], statuses: [
    { id: product.statusId, workspaceId: f.ws, statusCode: "active", name: "Available", description: null, sortOrder: 1 },
    { id: randomUUID(), workspaceId: f.ws, statusCode: "retired", name: "Withdrawn", description: null, sortOrder: 2 },
  ] });
  const ambiguous = await f.start("产品 PRD-0001 的计价单位改为 Shared");
  assert.equal(ambiguous.status, "needs_input");
  assert.deepEqual((await f.catalog.listProducts(f.ws))[0], product);
  const corrected = await f.answer(ambiguous, "保存修改", { value: unit });
  assert.equal(corrected.status, "succeeded");
  const retired = await f.start("产品 PRD-0001 的状态改为 Withdrawn");
  assert.equal(retired.status, "succeeded");
  assert.equal((await f.catalog.listProducts(f.ws))[0]?.unitId, unit);
  assert.equal((await f.start("产品 PRD-0001 的状态改为 Unknown")).status, "needs_input");
  assert.equal((await f.start("启用产品 PRD-0001")).status, "succeeded");
  assert.equal((await f.start("启用产品 PRD-0001")).status, "succeeded");
});

test("malformed commercial facts never append a price or replace a solution composition", async () => {
  const f = fixture(), prices = await f.catalog.listPrices(f.ws), items = await f.catalog.listSolutionItems(f.ws, f.solution);
  for (const raw of [
    "币种:CNY，币种:EUR，目录价:100，底价:80", "币种:CNY，目录价:100，底价:-1",
    "币种:CNY，目录价:100，底价:80，最低价:bad", "币种:CNY，目录价:100，底价:80，生效日期:2027-02-30",
    "币种:CNY，目录价:100，底价:101", "币种:CNY，目录价:100，底价:80，未知:1",
  ]) {
    const held = await f.start("产品 PRD-0001 的价格改为 " + raw);
    assert.equal(held.status, "needs_input", raw);
    assert.deepEqual(await f.catalog.listPrices(f.ws), prices);
  }
  for (const raw of ["Unknown × 2", "PRD-0001 × 0"]) {
    const held = await f.start("方案 SOL-0001 的组成改为 " + raw);
    assert.equal(held.status, "needs_input");
    assert.deepEqual(await f.catalog.listSolutionItems(f.ws, f.solution), items);
  }
});

test("market references resolve exact registered objects and failed replacements keep every existing relationship", async () => {
  const f = fixture(), before = structuredClone((await f.strategy.listSegments(f.ws))[0]!);
  for (const [field, value] of [["关联产品", "PRD-0001"], ["关联方案", "SOL-0001"]]) {
    assert.equal((await f.start(`细分市场 MKT-0001 的${field}改为 ${value}`)).status, "succeeded");
    const saved = structuredClone((await f.strategy.listSegments(f.ws))[0]!);
    assert.equal((await f.start(`细分市场 MKT-0001 的${field}改为 Unknown`)).status, "needs_input");
    assert.deepEqual((await f.strategy.listSegments(f.ws))[0], saved);
  }
  assert.deepEqual((await f.strategy.listSegments(f.ws))[0]?.productIds, before.productIds);
  assert.deepEqual((await f.strategy.listSegments(f.ws))[0]?.solutionIds, before.solutionIds);
});
