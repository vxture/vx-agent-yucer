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
for (const text of ["怎么把产品 PRD-1 的名称改为 新名称", "如果把产品 PRD-1 的名称改为 新名称", "原文：把产品 PRD-1 的名称改为 新名称", "不要把产品 PRD-1 的名称改为 新名称", "方案 SOL-1 的状态改为 停用", "产品 PRD-1 的价格改为 1", "方案 SOL-1 的组成改为 A×2", "把产品 PRD-1 的名称改为 新名，然后删除方案 SOL-1", "把产品 PRD-1 的名称改为 新名然后删除方案 SOL-1", "set product PRD-1 name to New, and delete solution SOL-1", "set product PRD-1 name to New and delete solution SOL-1", "产品 PRD-1 的名称改为 新名，价格改为1", "发布战略 PLAN-1", "把客户 ACC-1 的名称改为 新名"]) test(`does not reduce another intent to a text correction: ${text}`, () => assert.equal(catalogUpdateIntent(text), null));

function fixture() {
  const ws = randomUUID(), product = randomUUID(), solution = randomUUID(), segment = randomUUID(), other = randomUUID();
  const catalog = new InMemoryCatalogStore(), strategy = new InMemoryStrategyStore();
  const unit = randomUUID(), status = randomUUID(), item = randomUUID();
  catalog.seed({ products: [{ id: product, workspaceId: ws, productCode: "PRD-0001", name: "Widget", unitId: unit, typeId: null, statusId: status, sortOrder: 7, novelty: "existing", firstPublishedAt: new Date("2025-01-01") }],
    solutions: [{ id: solution, workspaceId: ws, solutionCode: "SOL-0001", name: "Bundle", summary: "Original", scenario: "Old scenario", status: "retired", sortOrder: 3, firstPublishedAt: null }],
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
