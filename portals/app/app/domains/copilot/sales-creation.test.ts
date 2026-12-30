import { opportunityDraftFromInput } from "../pipeline/lib/opportunity-draft";
import { creationOperationCount } from "./lib/direct-creation";
import { salesCreationFields } from "./lib/sales-creation";
import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { InMemoryAuthzStore, setAuthzStore } from "../../authz/store";
import { scopeAccountStore, scopePipelineStore } from "../../authz/scoped-stores";
import { permissionsForRoles } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import type { AppSession } from "../../(app)/lib/session";
import { InMemoryAccountStore } from "../account/store";
import { InMemoryVisitStore } from "../account/visit-store";
import { InMemoryPipelineStore } from "../pipeline/store";
import { InMemoryCatalogStore } from "../catalog/store";
import { InMemoryStrategyStore } from "../strategy/store";
import { InMemoryPlanningStore } from "../planning/store";
import { setCatalogStore, setStrategyStore, setPlanningStore, setVisitStore } from "../shared/registry";
import { directCreation, type DirectCreationDeps } from "./direct-creation-service";
import { prepareDirectCreation } from "./direct-creation-preparation";
import { creationSourceObject, directCreationIntent, type DirectCreation, type CreationModule } from "./lib/direct-creation";
import { resolveReferenceCreation } from "./reference-creation-domain";
import { writeDirectCreation, readDirectCreationResult } from "./direct-creation-domain";
import type { TaskScope } from "./lib/task-contract";

async function fixture() {
  const ws = randomUUID(), account = new InMemoryAccountStore(), pipeline = new InMemoryPipelineStore(), strategy = new InMemoryStrategyStore(), visits = new InMemoryVisitStore(), catalog = new InMemoryCatalogStore();
  const planning = new InMemoryPlanningStore(), authz = new InMemoryAuthzStore();
  setCatalogStore(catalog); setStrategyStore(strategy); setPlanningStore(planning); setVisitStore(visits); setAuthzStore(authz);
  const customer = await account.createAccount(ws, { name: "测试客户", ownerSub: "qa", region: null, province: null, industryId: null, segmentId: null,
    customerTypeId: null, customerSizeId: null, customerNatureId: null, creditCode: null, website: null, employeeCount: null });
  const ctx = { workspaceId: ws, sub: "qa", holder: { permissions: new Set(permissionsForRoles(["sales_leader"])) },
    entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: ws, product: "yucer", tier: "business" as const } };
  const session = { workspaceId: ws, user: { sub: ctx.sub }, authz: ctx.holder, entitlement: ctx.entitlement,
    stores: { account: () => account, pipeline: () => pipeline } } as unknown as AppSession;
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
  return { ws, account, pipeline, strategy, visits, catalog, planning, authz, customer, ctx, session, deps, start, answer };
}
async function withFixture(work: (f: Awaited<ReturnType<typeof fixture>>) => Promise<void>) {
  try { await work(await fixture()); } finally { setCatalogStore(null); setStrategyStore(null); setPlanningStore(null); setVisitStore(null); setAuthzStore(null); }
}
const commands: [CreationModule, string][] = [
  ["opportunity", "新增商机；名称：门店系统；客户：测试客户；需求：统一库存"],
  ["visit", "安排拜访；主题：需求交流；客户：测试客户"],
  ["campaign", "新增营销活动；名称：需求交流会"],
  ["execution", "新增活动执行项；标题：客户邀约；活动：需求交流会"],
];
test("four explicit sales commands identify their actual action and refuse help, quotations, negations and multiple operations", () => {
  for (const [module, command] of commands) {
    assert.equal(directCreationIntent(command)?.module, module, command);
    assert.equal(directCreationIntent(`${command}，先不保存`)?.perform, false);
    if (module === "execution") assert.equal(directCreationIntent(command.replace("客户邀约", "发送邀请"))?.module, "execution");
    for (const prefix of ["不要", "如何", "请翻译：", "“"]) assert.equal(directCreationIntent(`${prefix}${command}`), null);
  }
  for (const command of ["新增商机A，再新增活动B", "新增执行项A，再新增活动B", "新增活动A，再创建执行项B", "安排拜访A，同时新增客户B", "新增活动A，并发布", "新增商机A，推进阶段", "新增活动A；状态：进行中"]) assert.equal(directCreationIntent(command), null, command);
});
test("an opportunity asks only for its real need, resumes once, and leaves commercial facts empty", () => withFixture(async f => {
  const pending = await f.start("新增商机；名称：门店系统；客户：测试客户");
  assert.deepEqual(pending.missing, ["requirement"]); assert.equal((await f.pipeline.listOpportunities(f.ws, {})).length, 0);
  const saved = await f.answer(pending, "统一库存"); assert.equal(saved.status, "succeeded"); assert.ok(saved.result);
  const row = await f.pipeline.getOpportunity(f.ws, saved.result.id); assert.ok(row);
  assert.equal(row.requirement, "统一库存"); assert.equal(row.accountId, f.customer.id); assert.equal(row.amount, null); assert.equal(row.expectedCloseAt, null);
  assert.equal(row.stage, "qualify"); assert.equal(row.campaignId, null); assert.equal(row.planId, null); assert.equal(row.ownerSub, "qa");
  assert.equal(saved.result.href, `/pipeline/${row.id}`);
  assert.equal((await f.start(saved.command, undefined, saved.requestId)).result?.id, row.id); assert.equal((await f.pipeline.listOpportunities(f.ws, {})).length, 1);
}));
test("customer choices resume the original visit draft; no plan is confirmed and no attendance is invented", () => withFixture(async f => {
  const pending = await f.start("新增拜访；主题：需求交流"); assert.deepEqual(pending.missing, ["accountId"]);
  const saved = await f.answer(pending, "已选择", { accountId: f.customer.id, companyName: "" }); assert.equal(saved.status, "succeeded"); assert.ok(saved.result);
  const bundle = await f.visits.load(f.ws, saved.result.id); assert.ok(bundle);
  assert.equal(bundle.visit.status, "draft"); assert.equal(bundle.visit.confirmedPlanId, null); assert.equal(bundle.feedback.length, 0);
  assert.equal(bundle.plans[0]?.content.plannedAt, null); assert.deepEqual(bundle.plans[0]?.content.attendees, []); assert.deepEqual(bundle.plans[0]?.content.goals, []);
  assert.equal(saved.result.href, `/copilot?visit=${bundle.visit.id}`);
  assert.deepEqual(creationSourceObject(saved.result), { kind: "account", id: f.customer.id });
}));
test("a supplied visit plan keeps time, attendees, goal and same-customer opportunity without scheduling", () => withFixture(async f => {
  const deal = await f.start(commands[0]![1]); assert.ok(deal.result);
  const row = await f.pipeline.getOpportunity(f.ws, deal.result.id); assert.ok(row);
  const opportunityId = randomUUID(); f.pipeline.seed([{ ...row, id: opportunityId }]);
  const saved = await f.start("新增拜访；主题：需求交流；客户：测试客户；时间：2027-01-15 14:30；时长：90分钟；拜访对象：李明、王芳；地点：客户办公室；目标：核实库存需求", { opportunityId });
  assert.equal(saved.status, "succeeded"); assert.ok(saved.result);
  const bundle = await f.visits.load(f.ws, saved.result.id), plan = bundle?.plans[0]?.content; assert.ok(plan);
  assert.equal(plan.plannedAt, "2027-01-15T06:30:00.000Z"); assert.equal(plan.durationMinutes, 90); assert.equal(plan.location, "客户办公室");
  assert.deepEqual(plan.opportunityIds, [opportunityId]); assert.deepEqual(plan.attendees.map(a => a.externalName), ["李明", "王芳"]); assert.equal(plan.goals[0]?.text, "核实库存需求");
  assert.equal(bundle?.visit.status, "draft");
}));
test("campaign creation applies workspace currency and native draft lifecycle with no invented budget or owner", () => withFixture(async f => {
  f.catalog.getPricingPolicy = async () => ({ defaultCurrency: "USD" } as never);
  const saved = await f.start(commands[2]![1]); assert.equal(saved.status, "succeeded"); assert.ok(saved.result);
  const row = await f.strategy.getCampaign(f.ws, saved.result.id); assert.ok(row);
  assert.equal(row.status, "draft"); assert.equal(row.currency, "USD"); assert.equal(row.budgetAmount, null); assert.equal(row.ownerSub, null); assert.equal(row.planId, null); assert.equal(row.segmentId, null); assert.equal(row.startsAt, null);
  assert.match(row.campaignNo, /^CAMP-[A-F0-9]{32}$/); assert.equal(saved.result.href, `/campaign?focus=${row.id}`);
}));
test("an execution resolves its parent by business number and creates one pending item without launching the campaign", () => withFixture(async f => {
  const campaign = await f.start(commands[2]![1]); assert.ok(campaign.result);
  const parent = await f.strategy.getCampaign(f.ws, campaign.result.id); assert.ok(parent);
  const campaignId = randomUUID(); f.strategy.seed({ campaigns: [{ ...parent, id: campaignId, campaignNo: "QA-PARENT-UUID" }] });
  const pending = await f.start("新增执行项；标题：客户邀约"); assert.deepEqual(pending.missing, ["campaignId"]);
  const saved = await f.answer(pending, "QA-PARENT-UUID"); assert.equal(saved.status, "succeeded"); assert.ok(saved.result);
  const rows = await f.strategy.listExecutions(f.ws, campaignId); assert.equal(rows.length, 1); const row = rows[0]!;
  assert.equal(row.status, "pending"); assert.equal(row.actionType, "outreach"); assert.equal(row.assigneeSub, null); assert.equal(row.dueAt, null);
  assert.equal((await f.strategy.getCampaign(f.ws, campaign.result.id))?.status, "draft"); assert.equal(saved.result.href, `/campaign/new?execution=${row.id}`);
  assert.deepEqual(creationSourceObject(saved.result), { kind: "campaign", id: campaignId });
  assert.equal((await f.answer(pending, "QA-PARENT-UUID")).result?.id, row.id); assert.equal((await f.strategy.listExecutions(f.ws, campaignId)).length, 1);
}));
test("an execution cannot attach to another workspace or a settled campaign", () => withFixture(async f => {
  const campaign = await f.start(commands[2]![1]); assert.ok(campaign.result);
  await f.strategy.updateCampaign(f.ws, campaign.result.id, { status: "cancelled" });
  const state = await f.start("新增执行项；标题：客户邀约", { campaignId: campaign.result.id }); assert.deepEqual(state.missing, ["campaignId"]);
  assert.equal((await f.strategy.listExecutions(f.ws, campaign.result.id)).length, 0);
  const foreign = await f.strategy.createCampaign(randomUUID(), { name: "Foreign", campaignNo: "FOREIGN", currency: "CNY", channel: null, budgetAmount: null, planId: null, segmentId: null, ownerSub: null, startsAt: null, endsAt: null }); assert.ok(foreign);
  const other = await f.start("新增执行项；标题：客户邀约", { campaignId: foreign.id }); assert.deepEqual(other.missing, ["campaignId"]);
}));
test("a native page default never overrides the explicitly requested customer", () => withFixture(async f => {
  const other = { ...f.customer, id: randomUUID(), accountNo: "ACC-OTHER", name: "另一客户" }; f.account.seed({ accounts: [other] });
  const saved = await f.start(commands[0]![1], { accountId: other.id, companyName: other.name }); assert.ok(saved.result);
  assert.equal((await f.pipeline.getOpportunity(f.ws, saved.result.id))?.accountId, f.customer.id);
}));
test("draft-only, manual clears and cancellation keep formal data untouched", () => withFixture(async f => {
  const draft = await f.start(`${commands[0]![1]}；先不保存`, { amount: "100" }); assert.equal(draft.status, "draft");
  const amended = await f.answer(draft, "只草稿", { requirement: "人工修正", amount: "" }); assert.equal(amended.status, "draft"); assert.equal(amended.fields.amount, "");
  assert.equal((await f.pipeline.listOpportunities(f.ws, {})).length, 0); assert.equal((await f.answer(amended, "保存")).status, "succeeded");
  const visit = await f.start(`${commands[1]![1]}；先不保存`); assert.equal((await f.answer(visit, "取消")).status, "cancelled"); assert.equal((await f.visits.list(f.ws, f.customer.id)).length, 0);
}));
test("all four supplied-field workflows skip model dependencies, even with missing required data", () => withFixture(async f => {
  let calls = 0; const extract = async () => { calls++; return { ok: false as const, error: "should_not_run" }; };
  for (const [, command] of commands) {
    const state = await f.start(command);
    await prepareDirectCreation(state, { customer: extract, lead: extract, opportunity: extract, visit: extract, campaign: extract, execution: extract });
  }
  assert.equal(calls, 0);
}));

test("a missing visit topic answer is a topic, without lead-only fields or a second create instruction", () => withFixture(async f => {
  const pending = await f.start("新增拜访；客户：测试客户"); assert.deepEqual(pending.missing, ["subject"]);
  const saved = await f.answer(pending, "核实库存需求"); assert.equal(saved.status, "succeeded"); assert.equal(saved.fields.summary, undefined);
  assert.equal(saved.result?.name, "核实库存需求");
}));
test("unstructured sales input uses one short extractor, and literal data still wins", () => withFixture(async f => {
  for (const [module, text] of [["opportunity", "新增商机，我想给测试客户做库存梳理"], ["visit", "安排拜访，我要和测试客户聊库存"], ["campaign", "新增活动，想组织一次线下需求交流"], ["execution", "新增执行项，帮忙安排一轮客户邀约"]] as const) {
    const state = await f.start(text); let calls = 0;
    const extract = async () => { calls++; return { ok: true as const, patch: { name: "需求交流", subject: "库存梳理", title: "客户邀约", unrelated: "ignored" } }; };
    const prepared = await prepareDirectCreation(state, { customer: async () => assert.fail(), lead: async () => assert.fail(), [module]: extract });
    assert.equal(calls, 1, text); assert.equal(prepared.fields.unrelated, undefined); assert.deepEqual(prepared.sources, []);
  }
}));
test("invalid optional native facts ask for that fact, rather than reasking for a valid title", () => withFixture(async f => {
  const badCurrency = await f.start("新增活动；名称：币种待修正", { currency: "invalid" }); assert.deepEqual(badCurrency.missing, ["currency"]);
  const campaign = await f.answer(badCurrency, "CNY"); assert.equal(campaign.status, "succeeded");
  const badBudget = await f.start("新增活动；名称：预算待修正", { budget: "-1" }); assert.deepEqual(badBudget.missing, ["budget"]);
  assert.equal((await f.answer(badBudget, "保存", { budget: "" })).status, "succeeded");
  const badVisit = await f.start("新增拜访；主题：时长待修正；客户：测试客户", { durationMinutes: "1" }); assert.deepEqual(badVisit.missing, ["durationMinutes"]);
  assert.equal((await f.answer(badVisit, "60")).status, "succeeded");
}));
test("explicit campaign ownership resolves only active workspace members, while unrelated optional references are not queried", () => withFixture(async f => {
  await f.authz.seeMember({ workspaceId: f.ws, sub: "owner", displayName: "张三" });
  await f.authz.seeMember({ workspaceId: f.ws, sub: "former", displayName: "李四" }); await f.authz.setMemberStatus(f.ws, "former", "inactive");
  const pending = await f.start("新增活动；名称：需求交流会；负责人：李四"); assert.deepEqual(pending.missing, ["ownerSub"]);
  assert.deepEqual(pending.choices?.ownerSub?.map(c => c.value), ["owner"]);
  const saved = await f.answer(pending, "已选择", { ownerSub: "owner", ownerName: "" }); assert.equal(saved.status, "succeeded"); assert.ok(saved.result);
  assert.equal((await f.strategy.getCampaign(f.ws, saved.result.id))?.ownerSub, "owner");
  f.authz.listMembers = async () => assert.fail("no owner was supplied"); f.strategy.listPlans = async () => assert.fail("no strategy was supplied"); f.strategy.listSegments = async () => assert.fail("no segment was supplied");
  assert.equal((await f.start("新增活动；名称：独立活动")).status, "succeeded");
}));
test("strategy-linked campaign selection offers only its target markets and does not discard an explicit unresolved market", () => withFixture(async f => {
  const market = await f.start("新增细分市场 测试市场"); assert.ok(market.result);
  const other = await f.start("新增细分市场 其他市场"); assert.ok(other.result);
  const planId = randomUUID(); f.strategy.seed({ plans: [{ id: planId, workspaceId: f.ws, name: "测试战略", planNo: "STR-QA", period: "2027", objective: null, ownerSub: null, solutionIds: [], status: "active", approvedAt: new Date(), targetMarkets: [{ segmentId: market.result.id, intent: "focus", solutionIds: [], marketName: "测试市场", criteria: { industries: [], regions: [] }, approach: null }] }] });
  const pending = await f.start("新增活动；名称：定向交流；关联战略：测试战略；目标市场：其他市场");
  assert.deepEqual(pending.missing, ["segmentId"]); assert.equal(pending.fields.planId, planId); assert.deepEqual(pending.choices?.segmentId?.map(c => c.value), [market.result.id]);
  const saved = await f.answer(pending, "已选择", { segmentId: market.result.id, segmentName: "" }); assert.equal(saved.status, "succeeded"); assert.ok(saved.result);
  const row = await f.strategy.getCampaign(f.ws, saved.result.id); assert.equal(row?.segmentId, market.result.id); assert.equal(row?.planId, planId);
}));
test("a supplied sales territory is resolved to an active row and original commercial facts are preserved", () => withFixture(async f => {
  const id = randomUUID(); f.planning.seed({ territories: [{ id, workspaceId: f.ws, territoryCode: "QA-EAST", name: "东区", parentId: null, ownerSub: null, regions: [], status: "active" }] });
  const saved = await f.start("新增商机；名称：门店系统；客户：测试客户；需求：统一库存；辖区：东区；金额：1.5万；预计成交：2027-02-10"); assert.equal(saved.status, "succeeded"); assert.ok(saved.result);
  const row = await f.pipeline.getOpportunity(f.ws, saved.result.id); assert.equal(row?.territoryId, id); assert.equal(row?.amount?.amount, 15000); assert.equal(row?.expectedCloseAt?.toISOString(), "2027-02-10T00:00:00.000Z");
}));
test("narrow member scope and changed create permission prevent new sales writes and hide existing results", () => withFixture(async f => {
  const scoped = { ...f.session, stores: { ...f.session.stores, account: () => scopeAccountStore(f.account, { kind: "own", sub: "other", accountIds: [] }), pipeline: () => scopePipelineStore(f.pipeline, { kind: "own", sub: "other", accountIds: [] }, "other") } };
  for (const [, text] of commands.slice(0, 2)) {
    const state = await directCreation(f.ctx, { action: "start", requestId: randomUUID(), text }, { ...f.deps, resolve: state => resolveReferenceCreation(scoped, state), write: state => writeDirectCreation(scoped, state) });
    assert.equal(state.status, "needs_input"); assert.ok(state.missing.includes("accountId"));
  }
  const saved = await f.start(commands[0]![1]); assert.ok(saved.result); assert.equal(await readDirectCreationResult(scoped, saved.result), null);
  const denied = { ...f.ctx, holder: { permissions: new Set<never>() } };
  await assert.rejects(directCreation(f.ctx, { action: "start", requestId: randomUUID(), text: commands[0]![1] }, { ...f.deps, refresh: async () => denied }), /creation_denied/);
}));
test("an explicit customer beats even an unavailable page default, and a selected duplicate-name parent remains stable across another required answer", () => withFixture(async f => {
  const opportunity = await f.start(commands[0]![1], { accountId: randomUUID() }); assert.equal(opportunity.status, "succeeded");
  const campaign = await f.start(commands[2]![1]); assert.ok(campaign.result);
  const parent = await f.strategy.getCampaign(f.ws, campaign.result.id); assert.ok(parent); const id = randomUUID();
  f.strategy.seed({ campaigns: [{ ...parent, id, campaignNo: "QA-SELECTED" }, { ...parent, id: randomUUID(), campaignNo: "QA-OTHER" }] });
  const pending = await f.start("新增执行项；标题：客户邀约；负责人：待选择", { campaignId: id }); assert.deepEqual(pending.missing, ["assigneeSub"]);
  const saved = await f.answer(pending, "保存", { assigneeSub: "", assigneeName: "" }); assert.equal(saved.status, "succeeded");
  assert.equal((await f.strategy.listExecutions(f.ws, id)).length, 1);
}));


test("an explicit named-customer test opportunity uses the same direct business workflow", () => {
  const text = "给刚登记的陕西省环境信息中心（陕西省环境监控中心）新增一个测试商机，名称：小聿走查-环境信息平台维护，需求：验证客户关联、信息填写和后续修改；金额：10000元。";
  assert.equal(directCreationIntent(text)?.module, "opportunity");
  const fields = salesCreationFields("opportunity", text);
  assert.equal(fields.companyName, "陕西省环境信息中心(陕西省环境监控中心)");
  assert.equal(fields.name, "小聿走查-环境信息平台维护");
  assert.equal(fields.amount, "10000");
  assert.equal(opportunityDraftFromInput(text, {accounts:[],territories:[]}).literalOnly, true);
  assert.equal(fields.requirement, "验证客户关联、信息填写和后续修改");
  for (const value of ["不要"+text, "如何"+text, "“"+text, text+"再新增商机B"]) assert.equal(directCreationIntent(value), null, value);
});


test("the named-customer shortcut saves one real domain record and check never creates another", () => withFixture(async f => {
  const text = "给刚登记的测试客户新增一个测试商机，名称：平台维护；需求：验证关联；金额：10000元。";
  const saved = await f.start(text);
  assert.equal(saved.status, "succeeded");
  const row = await f.pipeline.getOpportunity(f.ws, saved.result!.id);
  assert.equal(row?.accountId, f.customer.id); assert.equal(row?.amount?.amount, 10000);
  assert.equal((await f.start(text, undefined, saved.requestId)).result?.id, saved.result!.id);
  assert.equal((await f.pipeline.listOpportunities(f.ws, {})).length, 1);
}));


test("effect counting preserves compound creation boundaries without a monolithic expression", () => {
  for (const text of ["新增客户A，再新增一个测试商机B", "安排明天下午去一次拜访，再新增客户B", "create a delivery project and add a collection plan"])
    assert.equal(creationOperationCount(text), 2, text);
  for (const text of ["新增客户联系人A", "新增一个测试商机A", "安排下周上午拜访", "create an opportunity", "create delivery   project"])
    assert.equal(creationOperationCount(text), 1, text);
  assert.equal(creationOperationCount("新增产品组合"), 0);
});
