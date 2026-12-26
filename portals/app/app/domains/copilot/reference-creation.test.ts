import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { permissionsForRoles } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import type { AppSession } from "../../(app)/lib/session";
import { InMemoryAccountStore } from "../account/store";
import { InMemoryCatalogStore } from "../catalog/store";
import { InMemoryStrategyStore } from "../strategy/store";
import { setCatalogStore, setStrategyStore } from "../shared/registry";
import { directCreation, type DirectCreationDeps } from "./direct-creation-service";
import { prepareDirectCreation } from "./direct-creation-preparation";
import { directCreationIntent, creationFields, creationSourceObject, type DirectCreation } from "./lib/direct-creation";
import { resolveReferenceCreation } from "./reference-creation-domain";
import { writeDirectCreation, readDirectCreationResult } from "./direct-creation-domain";
import { creationItems, creationItemsText } from "./lib/reference-creation";
import type { TaskScope } from "./lib/task-contract";

async function fixture() {
  const ws = randomUUID(), catalog = new InMemoryCatalogStore(), strategy = new InMemoryStrategyStore(), account = new InMemoryAccountStore();
  setCatalogStore(catalog); setStrategyStore(strategy);
  const customer = await account.createAccount(ws, { name: "测试客户", ownerSub: "qa", region: null, province: null, industryId: null, segmentId: null,
    customerTypeId: null, customerSizeId: null, customerNatureId: null, creditCode: null, website: null, employeeCount: null });
  const unit = randomUUID(), product = randomUUID(), status = randomUUID();
  catalog.seed({ units: [{ id: unit, workspaceId: ws, unitCode: "set", name: "套", sortOrder: 1 }],
    statuses: [{ id: status, workspaceId: ws, statusCode: "active", name: "在售", description: null, sortOrder: 1 }],
    products: [{ id: product, workspaceId: ws, productCode: "PRD-00001", name: "测试软件", unitId: unit, typeId: null, statusId: status, sortOrder: 1 }] });
  const ctx = { workspaceId: ws, sub: "qa", holder: { permissions: new Set(permissionsForRoles(["sales_leader"])) },
    entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: ws, product: "yucer", tier: "business" as const } };
  const session = { workspaceId: ws, user: { sub: ctx.sub }, authz: ctx.holder, entitlement: ctx.entitlement, stores: { account: () => account } } as unknown as AppSession;
  const states = new Map<string, DirectCreation>(), key = (s: TaskScope, id: string) => `${s.workspaceId}:${s.actorSub}:${id}`;
  const deps: DirectCreationDeps = {
    store: {
      async start(s, id, _command, initial) {
        const previous = states.get(key(s, id)); if (previous) return { created: false, state: structuredClone(previous) };
        const state = { ...initial, taskId: randomUUID() }; states.set(key(s, id), structuredClone(state)); return { created: true, state };
      },
      async read(s, id) { return structuredClone(states.get(key(s, id)) ?? null); },
      async change(s, id, revision, work) {
        const state = states.get(key(s, id)); assert.ok(state);
        if (["succeeded", "existing", "cancelled"].includes(state.status)) return structuredClone(state);
        assert.equal(state.revision, revision);
        const next = { ...await work(structuredClone(state)), revision: revision + 1 }; states.set(key(s, id), structuredClone(next)); return next;
      },
    },
    refresh: async () => ctx, prepare: async () => ({ fields: {}, sources: [] }),
    resolve: state => resolveReferenceCreation(session, state), write: state => writeDirectCreation(session, state), result: result => readDirectCreationResult(session, result),
  };
  const start = (text: string, fields?: Record<string, string>, requestId: string = randomUUID()) => directCreation(ctx, { action: "start", requestId, text, ...(fields ? { fields } : {}) }, deps);
  const answer = (state: DirectCreation, text: string, fields?: Record<string, string>) => directCreation(ctx, { action: "answer", requestId: state.requestId, revision: state.revision, text, ...(fields ? { fields } : {}) }, deps);
  return { ws, catalog, strategy, account, unit, product, customer, ctx, session, deps, start, answer };
}
async function withFixture(work: (f: Awaited<ReturnType<typeof fixture>>) => Promise<void>) {
  try { await work(await fixture()); } finally { setCatalogStore(null); setStrategyStore(null); }
}

test("the four explicit creation intents retain draft-only and refuse quoted, help and negated instructions", () => {
  for (const [text, module] of [["新增联系人张三，公司：测试客户", "contact"], ["给测试客户添加联系人张三", "contact"], ["新增产品 测试工具，单位：套", "product"],
    ["新增细分市场 零售企业", "segment"], ["新增方案；名称：测试组合；产品：测试软件×2", "solution"]]) {
    assert.equal(directCreationIntent(text!)?.module, module);
    assert.equal(directCreationIntent(`${text}，先不保存`)?.perform, false);
    for (const variant of [`不要${text}`, `如何${text}`, `请翻译：${text}`, `“${text}”`]) assert.equal(directCreationIntent(variant), null, variant);
  }
  for (const text of ["新增联系人张三，再新增产品测试软件", "新增产品测试软件，同时添加联系人张三", "新增产品测试软件，状态：下架", "新增方案测试组合，定价100"]) assert.equal(directCreationIntent(text), null, text);
});

test("a contact is saved through the original person and employment service, with optional channels empty", () => withFixture(async f => {
  const state = await f.start("新增联系人张三，公司：测试客户");
  assert.equal(state.status, "succeeded"); assert.equal(state.answers.length, 0); assert.ok(state.result);
  const rows = await f.account.listContacts(f.ws, f.customer.id);
  assert.equal(rows.length, 1); assert.equal(rows[0]!.name, "张三"); assert.equal(rows[0]!.title, null); assert.equal(rows[0]!.mobile, null);
  assert.equal(state.result.id, rows[0]!.id); assert.equal(state.result.href, `/contact/${rows[0]!.id}?account=${f.customer.id}`);
  assert.deepEqual(creationSourceObject(state.result), { kind: "account", id: f.customer.id });
  assert.equal((await f.start(state.command, undefined, state.requestId)).result?.id, rows[0]!.id);
  assert.equal((await f.account.listContacts(f.ws, f.customer.id)).length, 1);
}));

test("only the missing customer is requested; selecting it continues the original contact creation", () => withFixture(async f => {
  const pending = await f.start("新增联系人李四"); assert.deepEqual(pending.missing, ["accountId"]);
  assert.equal((await f.account.listContacts(f.ws, f.customer.id)).length, 0);
  const saved = await f.answer(pending, "已选择", { accountId: f.customer.id, companyName: "" });
  assert.equal(saved.status, "succeeded"); assert.equal((await f.account.listContacts(f.ws, f.customer.id))[0]!.name, "李四");
}));

test("an ambiguous customer name asks for the actual customer rather than guessing or merging people", () => withFixture(async f => {
  const first = (await f.account.listAccounts(f.ws))[0]!;
  f.account.seed({ accounts: [{ ...first, id: randomUUID(), accountNo: "ACC-00099" }] });
  const pending = await f.start("新增联系人张三，公司：测试客户");
  assert.deepEqual(pending.missing, ["accountId"]); assert.equal(pending.choices?.accountId?.length, 2);
  const stillAmbiguous = await f.answer(pending, "测试客户"); assert.equal(stillAmbiguous.status, "needs_input");
  assert.equal((await f.answer(stillAmbiguous, f.customer.accountNo)).status, "succeeded");
}));

test("an explicit customer selection can correct an unavailable company without the old command restoring it", () => withFixture(async f => {
  const pending = await f.start("新增联系人张三，公司：未登记公司");
  assert.deepEqual(pending.missing, ["accountId"]);
  const saved = await f.answer(pending, "已选择", { accountId: f.customer.id, companyName: "" });
  assert.equal(saved.status, "succeeded"); assert.equal(saved.result?.accountId, f.customer.id);
}));

test("the product unit is the only missing field, and its answer produces a real product identity", () => withFixture(async f => {
  const pending = await f.start("新增产品 测试工具"); assert.deepEqual(pending.missing, ["unitId"]);
  const saved = await f.answer(pending, "套"); assert.equal(saved.status, "succeeded"); assert.ok(saved.result);
  const row = (await f.catalog.listProducts(f.ws)).find(p => p.id === saved.result!.id)!;
  assert.equal(row.name, "测试工具"); assert.equal(row.unitId, f.unit); assert.equal(row.typeId, null); assert.equal(row.novelty, null);
  assert.equal(saved.result.number, row.productCode); assert.equal(saved.result.href, `/catalog/new?id=${row.id}`);
}));

test("a market name alone creates an ordinary market without research or invented qualification criteria", () => withFixture(async f => {
  const saved = await f.start("新增细分市场 零售企业"); assert.equal(saved.status, "succeeded");
  const rows = await f.strategy.listSegments(f.ws); assert.equal(rows.length, 1); assert.equal(rows[0]!.name, "零售企业");
  assert.deepEqual(rows[0]!.criteria, { industries: [], regions: [], sizes: [] });
  assert.equal(rows[0]!.id, saved.requestId);
}));

test("a composition missing quantity asks only for products and quantities, then saves the exact core", () => withFixture(async f => {
  const pending = await f.start("新增方案；名称：测试组合；产品：测试软件");
  assert.deepEqual(pending.missing, ["quantity"]); assert.equal((await f.catalog.listSolutions(f.ws)).length, 0);
  const saved = await f.answer(pending, "2"); assert.equal(saved.status, "succeeded"); assert.ok(saved.result);
  assert.equal(saved.result.href, `/solution?solution=${saved.result.id}`);
  const rows = await f.catalog.listSolutionItems(f.ws, saved.result.id);
  assert.deepEqual(rows.map(row => [row.productId, row.quantity, row.optional]), [[f.product, 2, false]]);
  assert.equal((await f.catalog.listSolutions(f.ws))[0]!.summary, null);
}));

test("reading a historical solution result repairs only its destination and never creates or rewrites a record", () => withFixture(async f => {
  const saved = await f.start("新增方案；名称：测试组合；产品：测试软件×2"); assert.ok(saved.result);
  const historical = { ...saved.result, href: `/solution/${saved.result.id}` };
  const read = await readDirectCreationResult(f.session, historical); assert.ok(read);
  assert.equal(read.id, saved.result.id); assert.equal(read.href, `/solution?solution=${saved.result.id}`);
  assert.equal(historical.href, `/solution/${saved.result.id}`);
  assert.equal((await f.catalog.listSolutions(f.ws)).length, 1);
  assert.equal((await f.catalog.listSolutionItems(f.ws, saved.result.id)).length, 1);
}));

test("unavailable or unauthorized solution results never expose an open-record destination", () => withFixture(async f => {
  const saved = await f.start("新增方案；名称：测试组合；产品：测试软件×2"); assert.ok(saved.result);
  assert.equal(await readDirectCreationResult(f.session, { ...saved.result, id: randomUUID() }), null);
  const denied: AppSession = { ...f.session, authz: { ...f.session.authz, permissions: new Set() } };
  assert.equal(await readDirectCreationResult(denied, saved.result), null);
  const draft = await f.start("新增方案；名称：未获准组合；产品：测试软件×2；先不保存");
  const refused = await writeDirectCreation(denied, draft);
  assert.ok("issue" in refused); assert.equal(refused.issue, "denied");
  assert.equal((await f.catalog.listSolutions(f.ws)).length, 1);
}));

test("all four draft-only requests remain unsaved until the human actually asks to save", () => withFixture(async f => {
  for (const text of ["新增联系人张三，公司：测试客户", "新增产品 测试工具，单位：套", "新增细分市场 零售企业", "新增方案；名称：测试组合；产品：测试软件×2"]) {
    const draft = await f.start(`${text}，先不保存`); assert.equal(draft.status, "draft", text);
    assert.equal((await f.answer(draft, "取消")).status, "cancelled");
  }
  assert.equal((await f.account.listContacts(f.ws, f.customer.id)).length, 0); assert.equal((await f.catalog.listProducts(f.ws)).length, 1);
  assert.equal((await f.strategy.listSegments(f.ws)).length, 0); assert.equal((await f.catalog.listSolutions(f.ws)).length, 0);
}));

test("literal information in every reference module acquires neither a model token nor a researcher", async () => {
  const no = async (): Promise<never> => assert.fail("literal creation must not acquire model dependencies");
  for (const command of ["新增联系人张三，公司：测试客户", "新增产品 测试工具，单位：套", "新增细分市场 零售企业", "新增方案；名称：测试组合；产品：测试软件×2"]) {
    const intent = directCreationIntent(command)!;
    const result = await prepareDirectCreation({ ...intent, requestId: randomUUID(), taskId: randomUUID(), revision: 1, ruleVersion: "xiaoyu-create/1", command,
      answers: [], fields: creationFields(intent.module, command), status: "ready", missing: [], sources: [] }, { customer: no, lead: no, contact: no, product: no, segment: no, solution: no });
    assert.deepEqual(result, { fields: {}, sources: [] });
  }
});


test("an unknown optional category stays empty instead of blocking an otherwise complete product", () => withFixture(async f => {
  const saved = await f.start("新增产品 测试工具，单位：套，分类：未配置分类");
  assert.equal(saved.status, "succeeded");
  assert.equal((await f.catalog.listProducts(f.ws)).find(row => row.id === saved.result?.id)?.typeId, null);
}));

test("composition editing preserves notes and every supplied product rather than dropping later rows", () => {
  const rows = [{ productId: "", productRef: "PRD-00001", quantity: "2", optional: true, note: "含培训、上线;支持" }];
  assert.deepEqual(creationItems(creationItemsText(JSON.stringify(rows))), rows);
  assert.deepEqual(creationItems("PRD-00001×2+PRD-00002×3").map(row => [row.productRef, row.quantity]), [["PRD-00001", "2"], ["PRD-00002", "3"]]);
});

test("a known product plus an unavailable product never saves only the known part of a bundle", () => withFixture(async f => {
  const pending = await f.start("新增方案；名称：测试组合；产品：测试软件×2、未登记软件×1");
  assert.equal(pending.status, "needs_input"); assert.ok(pending.missing.includes("items"));
  assert.equal((await f.catalog.listSolutions(f.ws)).length, 0);
  assert.equal(creationItems(pending.fields.items).length, 2);
}));
