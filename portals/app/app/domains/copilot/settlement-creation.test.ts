import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { InMemoryAuthzStore, setAuthzStore } from "../../authz/store";
import { scopeAccountStore, scopePipelineStore } from "../../authz/scoped-stores";
import { permissionsForRoles } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import type { AppSession } from "../../(app)/lib/session";
import { InMemoryAccountStore } from "../account/store";
import { InMemoryPipelineStore } from "../pipeline/store";
import { InMemoryCatalogStore } from "../catalog/store";
import { InMemoryDeliveryStore } from "../delivery/store";
import { prepareSettlementCreation } from "./settlement-creation-preparation";
import { settlementCreationPatch } from "./lib/settlement-creation";
import { setCatalogStore, setDeliveryStore } from "../shared/registry";
import { directCreation, type DirectCreationDeps } from "./direct-creation-service";
import { creationSourceObject, directCreationIntent, type DirectCreation, type CreationModule } from "./lib/direct-creation";
import { resolveReferenceCreation } from "./reference-creation-domain";
import { writeDirectCreation, readDirectCreationResult } from "./direct-creation-domain";
import type { TaskScope } from "./lib/task-contract";

async function fixture() {
  const ws = randomUUID(), account = new InMemoryAccountStore(), pipeline = new InMemoryPipelineStore(), catalog = new InMemoryCatalogStore();
  const delivery = new InMemoryDeliveryStore(); setDeliveryStore(delivery);
  const authz = new InMemoryAuthzStore();
  setCatalogStore(catalog); setAuthzStore(authz);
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
  return { delivery, ws, account, pipeline, catalog, authz, customer, ctx, session, deps, start, answer };
}
async function withFixture(work: (f: Awaited<ReturnType<typeof fixture>>) => Promise<void>) {
  try { await work(await fixture()); } finally { setCatalogStore(null); setAuthzStore(null); setDeliveryStore(null); }
}
const commands: [CreationModule, string][] = [
  ["contract", "新增合同；客户：测试客户；名称：交付合同；编号：HT-1"],
  ["project", "新增交付项目；客户：测试客户；名称：系统部署；编号：PRJ-1；类型：一次性"],
  ["milestone", "新增里程碑；项目：PRJ-1；名称：方案确认"],
  ["instalment", "新增回款计划；项目：PRJ-1；里程碑：方案确认；金额：200"],
];
async function project(f: Awaited<ReturnType<typeof fixture>>) {
  const saved = await f.start(commands[1]![1]); assert.equal(saved.status, "succeeded"); assert.ok(saved.result); return saved;
}
test("explicit settlement commands authorize registration only, excluding help, quotes, lifecycle transitions and multiple actions", () => {
  for (const [module, text] of commands) {
    assert.equal(directCreationIntent(text)?.module, module);
    assert.equal(directCreationIntent(text.replace("新增", "录入"))?.module, module);
    assert.equal(directCreationIntent(`${text}，先不保存`)?.perform, false);
    for (const prefix of ["不要", "如何", "请翻译：", "“"]) assert.equal(directCreationIntent(`${prefix}${text}`), null);
  }
  for (const text of ["新增合同A并签署", "新增项目A然后验收", "新增里程碑A，标记完成", "新增回款计划，同时实收", "新增合同A，再新增里程碑B", "新增交付项目A，并新增回款计划", "Create contract and create collection plan", "新增合同；状态：生效"]) assert.equal(directCreationIntent(text), null, text);
});
test("contract needs only the missing number, resumes once and saves draft metadata without fictional dates or amounts", () => withFixture(async f => {
  const pending = await f.start("新增合同；客户：测试客户；名称：交付合同"); assert.deepEqual(pending.missing, ["contractNo"]);
  const saved = await f.answer(pending, "HT-1"); assert.equal(saved.status, "succeeded"); assert.ok(saved.result);
  const row = await f.delivery.getContract(f.ws, saved.result.id); assert.ok(row);
  assert.equal(row.contractNo, "HT-1"); assert.equal(row.status, "draft"); assert.equal(row.totalAmount, null);
  assert.equal(row.termStart, null); assert.equal(row.termEnd, null); assert.equal(row.signedAt, null); assert.equal(row.noticeDays, 30); assert.equal(row.currency, "CNY");
  assert.equal(saved.result.href, `/account/${f.customer.id}?ledger=contracts#account-business`);
  assert.deepEqual(creationSourceObject(saved.result), { kind: "account", id: f.customer.id });
  assert.equal((await f.start(saved.command, undefined, saved.requestId)).result?.id, row.id); assert.equal((await f.delivery.listContracts(f.ws)).length, 1);
}));
test("project requires delivery type and original number without guessing manager or creating milestones and revenue", () => withFixture(async f => {
  const pending = await f.start("新增项目；客户：测试客户；名称：系统部署；编号：PRJ-1"); assert.deepEqual(pending.missing, ["engagementType"]);
  const saved = await f.answer(pending, "订阅"); assert.equal(saved.status, "succeeded"); assert.ok(saved.result);
  const row = await f.delivery.getProject(f.ws, saved.result.id); assert.ok(row);
  assert.equal(row.projectNo, "PRJ-1"); assert.equal(row.engagementType, "subscription"); assert.equal(row.status, "planning");
  assert.equal(row.managerSub, null); assert.equal(row.contractAmount, null); assert.equal(row.endsAt, null); assert.equal(row.opportunityId, null); assert.equal(row.contractId, null);
  assert.equal((await f.delivery.listMilestones(f.ws)).length, 0); assert.equal((await f.delivery.listInstalments(f.ws)).length, 0);
  assert.equal(saved.result.href, `/delivery?project=${row.id}`);
}));
test("milestone project selection uses next sequence and creates pending, never completion or acceptance", () => withFixture(async f => {
  const parent = await project(f), pending = await f.start("新增里程碑；名称：方案确认");
  assert.deepEqual(pending.missing, ["projectId"]);
  const saved = await f.answer(pending, "已选择", { projectId: parent.result!.id, projectRef: "" }); assert.equal(saved.status, "succeeded"); assert.ok(saved.result);
  const row = (await f.delivery.listMilestones(f.ws, parent.result!.id))[0]!;
  assert.equal(row.id, saved.result.id); assert.equal(row.sequence, 1); assert.equal(row.status, "pending");
  assert.equal(row.dueAt, null); assert.equal(row.completedAt, null); assert.equal(row.acceptance, null); assert.equal(row.baselineDueAt, null);
  const next = await f.start("新增里程碑；项目：PRJ-1；名称：交付检查"); assert.equal(next.result?.number, "2");
  assert.equal(saved.result.href, `/delivery?project=${parent.result!.id}`);
}));
test("collection asks only an explicit amount, uses project currency and creates one planned receivable without actual cash", () => withFixture(async f => {
  const parent = await project(f), milestone = await f.start(commands[2]![1]); assert.ok(milestone.result);
  const pending = await f.start("新增回款计划；项目：PRJ-1；里程碑：方案确认"); assert.deepEqual(pending.missing, ["plannedAmount"]);
  const saved = await f.answer(pending, "200"); assert.equal(saved.status, "succeeded"); assert.ok(saved.result);
  const row = (await f.delivery.listInstalments(f.ws, parent.result!.id))[0]!;
  assert.equal(row.id, saved.result.id); assert.equal(row.milestoneId, milestone.result.id); assert.equal(row.plannedAmount.amount, 200); assert.equal(row.plannedAmount.currency, "CNY");
  assert.equal(row.status, "planned"); assert.equal(row.actualAmount, null); assert.equal(row.settledAt, null); assert.equal(row.dueAt, null);
  assert.equal((await f.answer(pending, "200")).result?.id, row.id); assert.equal((await f.delivery.listInstalments(f.ws)).length, 1);
  assert.match(saved.result.href, /\/collection\?account=.+&project=/);
}));
test("literal input uses zero model calls and unstructured supplied facts use at most one original extractor", async () => {
  const initial: DirectCreation = { ruleVersion: "xiaoyu-create/1", requestId: randomUUID(), taskId: randomUUID(), revision: 1, module: "contract", command: "", answers: [], perform: true, fields: {}, status: "ready", missing: [], sources: [] };
  let calls = 0; const extract = async () => { calls++; return { ok: true as const, patch: {} }; };
  for (const [module, command] of commands) {
    const deps = { contract: extract, project: extract, milestone: extract, instalment: extract };
    await prepareSettlementCreation({ ...initial, module, command }, deps); assert.equal(calls, 0, command);
    await prepareSettlementCreation({ ...initial, module, command: `${command}；请按我说的整理其他资料` }, deps); assert.equal(calls, 1); calls = 0;
  }
});
test("draft and cancellation create no formal records in all four modules", () => withFixture(async f => {
  await project(f); await f.start(commands[2]![1]);
  const counts = async () => [await f.delivery.listContracts(f.ws), await f.delivery.listProjects(f.ws), await f.delivery.listMilestones(f.ws), await f.delivery.listInstalments(f.ws)].map(r => r.length);
  const before = await counts();
  for (const [, command] of commands) { const draft = await f.start(`${command}，先不保存`); assert.equal(draft.status, "draft"); assert.equal((await f.answer(draft, "取消")).status, "cancelled"); }
  assert.deepEqual(await counts(), before);
}));
test("invalid amount, currency, dates, sequence and duplicate numbers require a specific correction and write nothing", () => withFixture(async f => {
  await project(f); await f.start(commands[2]![1]);
  for (const [text, fields, missing] of [
    [commands[0]![1], { totalAmount: "-1" }, "totalAmount"], [commands[0]![1], { termStart: "2027-02-31" }, "termStart"],
    [commands[0]![1], { noticeDays: "900" }, "noticeDays"], [commands[1]![1], {}, "projectNo"],
    [commands[2]![1], { sequence: "1" }, "sequence"], ["新增回款计划；项目：PRJ-1；里程碑：方案确认", { plannedAmount: "0" }, "plannedAmount"], [commands[3]![1], { currency: "USD" }, "currency"],
  ] as const) { const state = await f.start(text, { ...fields }); assert.equal(state.status, "needs_input"); assert.deepEqual(state.missing, [missing]); assert.equal(state.result, undefined); }
  assert.equal((await f.delivery.listContracts(f.ws)).length, 0); assert.equal((await f.delivery.listInstalments(f.ws)).length, 0);
}));
test("parent edits clear stale aliases and optional references while explicit child replacements survive", () => {
  const previous = { accountId: "a", companyName: "Acme", opportunityId: "o", opportunityName: "Old" };
  assert.deepEqual(settlementCreationPatch("project", previous, { accountId: "b" }), { accountId: "b", companyName: "", opportunityId: "", opportunityName: "" });
  assert.deepEqual(settlementCreationPatch("instalment", { projectId: "a", projectRef: "Old", milestoneId: "m", milestoneRef: "Gate" }, { projectRef: "New" }), { projectRef: "New", projectId: "", milestoneId: "", milestoneRef: "" });
  assert.equal(settlementCreationPatch("project", previous, { accountId: "b", opportunityId: "new" }).opportunityId, "new");
});
test("invalid optional links stay unresolved across unrelated answers and may be deliberately cleared", () => withFixture(async f => {
  const pending = await f.start(commands[0]![1], { opportunityId: randomUUID() }); assert.deepEqual(pending.missing, ["opportunityId"]);
  const still = await f.answer(pending, "合同金额：200"); assert.deepEqual(still.missing, ["opportunityId"]); assert.equal(still.result, undefined);
  const saved = await f.answer(still, "保存", { opportunityId: "", opportunityName: "", totalAmount: "" }); assert.equal(saved.status, "succeeded");
  assert.equal((await f.delivery.getContract(f.ws, saved.result!.id))?.totalAmount, null);
}));
test("hidden and settled project parents and revoked permissions cannot create or expose records", () => withFixture(async f => {
  const saved = await project(f), id = saved.result!.id;
  const hidden = { ...f.session, stores: { ...f.session.stores, account: () => scopeAccountStore(f.account, { kind: "own", sub: "other", accountIds: [] }) } } as AppSession;
  const pending = await resolveReferenceCreation(hidden, { ...(await f.start("新增里程碑；名称：Hidden，先不保存")), fields: { projectId: id, name: "Hidden" } });
  assert.ok(pending.missing.includes("projectId")); assert.equal(pending.choices?.projectId?.length, 0); assert.equal(await readDirectCreationResult(hidden, saved.result!), null);
  await f.delivery.updateProject(f.ws, id, { status: "closed" });
  assert.ok((await f.start(commands[2]![1])).missing.includes("projectId"));
  const revoked = { ...f.ctx, holder: { permissions: new Set<never>() } };
  await assert.rejects(directCreation(revoked, { action: "start", requestId: randomUUID(), text: commands[0]![1] }, f.deps), /creation_denied/);
  assert.equal((await f.delivery.listMilestones(f.ws)).length, 0);
}));
test("project registration avoids unrelated member and opportunity reads, while delivered projects still accept a collection plan", () => withFixture(async f => {
  f.authz.listMembers = async () => assert.fail("no manager supplied");
  f.pipeline.listOpportunities = async () => assert.fail("no opportunity supplied");
  const parent = await project(f); const gate = await f.start(commands[2]![1]); assert.ok(gate.result);
  await f.delivery.updateProject(f.ws, parent.result!.id, { status: "delivered" });
  const saved = await f.start(commands[3]![1]); assert.equal(saved.status, "succeeded");
  assert.equal((await f.delivery.listInstalments(f.ws)).length, 1);
  assert.ok((await f.start("新增里程碑；项目：PRJ-1；名称：Later")).missing.includes("projectId"));
}));
test("project children require the linked opportunity's original member scope, and foreign milestone IDs cannot cross projects", () => withFixture(async f => {
  const deal = await f.start("新增商机；客户：测试客户；名称：源商机；需求：部署系统"); assert.ok(deal.result);
  const original = await f.pipeline.getOpportunity(f.ws, deal.result.id); assert.ok(original);
  f.pipeline.seed([{ ...original, id: randomUUID(), name: "独立源商机" }]);
  const parent = await f.start("新增项目；客户：测试客户；名称：关联项目；编号：PRJ-1；类型：一次性；商机：独立源商机"); assert.ok(parent.result);
  const hidden = { ...f.session, stores: { ...f.session.stores, pipeline: () => scopePipelineStore(f.pipeline, { kind: "own", sub: "other", accountIds: [] }, "other") } };
  const pending = await f.start("新增里程碑；名称：No scope，先不保存");
  const resolved = await resolveReferenceCreation(hidden, { ...pending, fields: { projectId: parent.result.id, name: "No scope" } });
  assert.equal(resolved.choices?.projectId?.length, 0); assert.equal(await readDirectCreationResult(hidden, parent.result), null);
  const bad = await f.start("新增回款计划；项目：PRJ-1；金额：200", { milestoneId: randomUUID() }); assert.deepEqual(bad.missing, ["milestoneId"]);
  const still = await f.answer(bad, "日期：2027-01-15"); assert.deepEqual(still.missing, ["milestoneId"]);
  assert.equal((await f.delivery.listInstalments(f.ws)).length, 0);
}));
