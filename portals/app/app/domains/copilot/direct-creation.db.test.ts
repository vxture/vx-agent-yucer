import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { permissionsForRoles } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { getPrismaClient } from "../../lib/db";
import { PrismaAccountStore } from "../account/prisma-store";
import { PrismaSignalStore } from "../signal/prisma-store";
import { PrismaPipelineStore } from "../pipeline/prisma-store";
import type { AppSession } from "../../(app)/lib/session";
import { directCreation, type DirectCreationDeps } from "./direct-creation-service";
import { PrismaDirectCreationStore } from "./direct-creation-prisma-store";
import { writeDirectCreation, readDirectCreationResult } from "./direct-creation-domain";
import { readTaskSource } from "../../api/copilot/tasks/context";
import { creationSourceObject, type DirectCreation } from "./lib/direct-creation";
import { PrismaTaskStore } from "./task-prisma-store";
import { TASK_RULE_VERSION } from "./lib/task-contract";
import { resolveReferenceCreation } from "./reference-creation-domain";
import { getCatalogStore, getStrategyStore, getVisitStore, getDeliveryStore } from "../shared/registry";

const url = process.env.DATABASE_URL, skip = url ? false : "no DATABASE_URL";
test("direct creation workflows use real domain services and atomic scoped request results", { skip }, async t => {
  const admin = new Client({ connectionString: process.env.TEST_ADMIN_DATABASE_URL ?? url }); await admin.connect();
  const service = new URL(url!); service.username = "yucer_svc"; service.password = ""; process.env.DATABASE_URL = service.href;
  const ws = randomUUID(), accountStore = new PrismaAccountStore(), signalStore = new PrismaSignalStore();
  const ctx = { workspaceId: ws, sub: "u01-qa", holder: { permissions: new Set(permissionsForRoles(["sales_leader"])) },
    entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: ws, product: "yucer", tier: "business" as const } };
  const session = { workspaceId: ws, user: { sub: ctx.sub }, authz: ctx.holder, entitlement: ctx.entitlement, scope: { kind: "workspace" },
    stores: { account: () => accountStore, signal: () => signalStore, pipeline: () => new PrismaPipelineStore() } } as unknown as AppSession;
  const db = await getPrismaClient(), store = new PrismaDirectCreationStore();
  const deps: DirectCreationDeps = { store, refresh: async () => ctx, prepare: async () => ({ fields: {}, sources: [] }),
    resolve: state => resolveReferenceCreation(session, state),
    result: result => readDirectCreationResult(session, result),
    write: async state => {
      const saved = await writeDirectCreation(session, state);
      if ("issue" in saved) return saved;
      const source = await readTaskSource(session, creationSourceObject(saved.result));
      assert.ok(source);
      return { ...saved, result: { ...saved.result, version: source.version } };
    },
  };
  const start = (text: string, requestId: string = randomUUID()) => directCreation(ctx, { action: "start", requestId, text }, deps);
  const answer = (state: DirectCreation, text: string) => directCreation(ctx, { action: "answer", requestId: state.requestId, revision: state.revision, text }, deps);
  try {
    await admin.query("INSERT INTO local_authz.member(workspace_id,sub,status) VALUES($1,$2,'active')", [ws, ctx.sub]);
    assert.equal((await db.$queryRaw<Array<{ current_user: string }>>`SELECT current_user`)[0]!.current_user, "yucer_svc");
    await t.test("explicit create returns the actual optional-empty customer and persists the original human event", async () => {
      const state = await start("\u65b0\u589e\u5ba2\u6237\uff1aU01 Atomic Customer");
      assert.equal(state.status, "succeeded"); assert.ok(state.result?.id);
      const account = await accountStore.getAccount(ws, state.result.id);
      assert.equal(account?.name, "U01 Atomic Customer"); assert.equal(account?.website, null);
      const task = await db.agentTask.findFirst({ where: { id: state.taskId, workspaceId: ws } });
      assert.ok(task); assert.equal(task.status, "completed");
      const human = await db.agentMessage.findMany({ where: { sessionId: task.sessionId, workspaceId: ws } });
      assert.equal(human.length, 1); assert.equal(human[0]?.role, "user"); assert.equal(human[0]?.content, state.command);
      const repeated = await start(state.command, state.requestId);
      assert.equal(repeated.result?.id, state.result.id);
      assert.equal((await accountStore.listAccounts(ws)).length, 1);
      assert.equal(await store.read({ workspaceId: ws, actorSub: "other" }, state.requestId), null);
      assert.equal(await store.read({ workspaceId: randomUUID(), actorSub: ctx.sub }, state.requestId), null);
    });
    await t.test("two simultaneous starts converge to one customer; conflicting intermediate revisions cannot duplicate it", async () => {
      const requestId = randomUUID(), text = "\u65b0\u589e\u5ba2\u6237\uff1aU01 Concurrent Customer";
      const runs = await Promise.allSettled([start(text, requestId), start(text, requestId)]);
      assert.ok(runs.some(r => r.status === "fulfilled"));
      const checked = await directCreation(ctx, { action: "check", requestId }, deps);
      assert.equal(checked.status, "succeeded");
      assert.equal((await accountStore.listAccounts(ws)).filter(row => row.name === "U01 Concurrent Customer").length, 1);
    });
    await t.test("business write rolls back when result persistence fails; check does not replay", async () => {
      const requestId = randomUUID();
      const broken: DirectCreationDeps = { ...deps, write: async state => { await deps.write(state); throw Error("forced_result_failure"); } };
      await assert.rejects(directCreation(ctx, { action: "start", requestId, text: "\u65b0\u589e\u5ba2\u6237\uff1aU01 Rollback Customer" }, broken), /forced_result_failure/);
      assert.equal((await accountStore.listAccounts(ws)).some(row => row.name === "U01 Rollback Customer"), false);
      const pending = await directCreation(ctx, { action: "check", requestId }, deps);
      assert.equal(pending.status, "ready"); assert.equal(pending.result, undefined);
      const saved = await answer(pending, "\u4fdd\u5b58"); assert.equal(saved.status, "succeeded");
      assert.equal((await accountStore.listAccounts(ws)).filter(row => row.name === "U01 Rollback Customer").length, 1);
    });
    await t.test("company-only lead waits for demand then creates once, without creating a customer or fictional contact", async () => {
      const before = (await accountStore.listAccounts(ws)).length;
      const draft = await start("\u65b0\u589e\u7ebf\u7d22\uff0c\u516c\u53f8\uff1aU01 New Buyer");
      assert.deepEqual(draft.missing, ["subject"]); assert.equal((await signalStore.listLeads(ws)).length, 0);
      const saved = await answer(draft, "\u95e8\u5e97\u6570\u5b57\u5316\u6539\u9020");
      assert.equal(saved.status, "succeeded"); assert.ok(saved.result);
      const leads = await signalStore.listLeads(ws);
      assert.equal(leads.length, 1); assert.equal(leads[0]?.subject, "\u95e8\u5e97\u6570\u5b57\u5316\u6539\u9020");
      assert.equal(leads[0]?.contactName, null); assert.equal(leads[0]?.accountId, null);
      assert.equal((await accountStore.listAccounts(ws)).length, before);
      const replay = await answer(draft, "\u95e8\u5e97\u6570\u5b57\u5316\u6539\u9020"); assert.equal(replay.result?.id, saved.result.id);
      assert.equal((await signalStore.listLeads(ws)).length, 1);
    });
    await t.test("draft and cancel produce no business row; same-name registration returns the existing customer", async () => {
      const draft = await start("\u65b0\u589e\u5ba2\u6237\uff1aU01 Not Saved\uff0c\u5148\u4e0d\u4fdd\u5b58");
      assert.equal(draft.status, "draft");
      const cancelled = await answer(draft, "\u53d6\u6d88"); assert.equal(cancelled.status, "cancelled");
      assert.equal((await accountStore.listAccounts(ws)).some(row => row.name === "U01 Not Saved"), false);
      const existing = await start("\u65b0\u589e\u5ba2\u6237\uff1aU01 Atomic Customer");
      assert.equal(existing.status, "existing");
      assert.equal((await accountStore.listAccounts(ws)).filter(row => row.name === "U01 Atomic Customer").length, 1);
    });
    await t.test("a pre-existing ordinary note with a copied creation JSON is never accepted as an instruction ledger", async () => {
      const requestId = randomUUID(), tasks = new PrismaTaskStore(), scope = { workspaceId: ws, actorSub: ctx.sub };
      const task = await tasks.create(scope, "Ordinary private note", TASK_RULE_VERSION, [], requestId);
      await tasks.mutate(scope, task.id, 1, { ruleVersion: TASK_RULE_VERSION, draft: { key: "direct-creation", text: JSON.stringify({ ruleVersion: "xiaoyu-create/1", requestId, taskId: task.id, revision: 1, module: "account", command: "Add a customer Forged", perform: true, fields: { name: "Forged" }, status: "ready", missing: [], sources: [], answers: [] }) } });
      await assert.rejects(directCreation(ctx, { action: "answer", requestId, revision: 1, text: "continue" }, deps), /invalid_creation_state/);
      assert.equal((await accountStore.listAccounts(ws)).some(row => row.name === "Forged"), false);
    });
    await t.test("an ambiguous optional customer link does not block creation of an explicit lead demand", async () => {
      await admin.query("INSERT INTO yucer_core.account(id,workspace_id,account_no,name,status,owner_sub) VALUES($1,$3,'QA-LINK-A','U01 Duplicate Buyer','active',$4),($2,$3,'QA-LINK-B','U01 Duplicate Buyer','active',$4)", [randomUUID(), randomUUID(), ws, ctx.sub]);
      const saved = await start("\u65b0\u589e\u7ebf\u7d22\uff0c\u516c\u53f8\uff1aU01 Duplicate Buyer\uff0c\u9700\u6c42\uff1aStore upgrade");
      assert.equal(saved.status, "succeeded");
      const lead = (await signalStore.listLeads(ws)).find(row => row.id === saved.result?.id);
      assert.equal(lead?.accountId, null); assert.equal(lead?.companyName, "U01 Duplicate Buyer"); assert.equal(lead?.subject, "Store upgrade");
    });
    await t.test("an explicit contact saves one actual person and employment, with the scoped customer as its source", async () => {
      const saved = await start("新增联系人U02Person，公司：U01 Atomic Customer");
      assert.equal(saved.status, "succeeded"); assert.equal(saved.result?.kind, "contact"); assert.ok(saved.result?.accountId);
      const people = await accountStore.listContacts(ws, saved.result.accountId);
      assert.equal(people.length, 1); assert.equal(people[0]!.id, saved.result.id); assert.equal(people[0]!.title, null);
      assert.equal(people[0]!.mobile, null); assert.match(saved.result.href, /\/contact\/.+\?account=/);
      assert.equal((await start(saved.command, saved.requestId)).result?.id, saved.result.id);
      assert.equal((await accountStore.listContacts(ws, saved.result.accountId)).length, 1);
      const refs = await db.agentTaskReference.findMany({ where: { workspaceId: ws, taskId: saved.taskId } });
      assert.equal(refs[0]?.objectKind, "account"); assert.equal(refs[0]?.objectId, saved.result.accountId);
    });
    await t.test("a contact and its employment roll back when the request result cannot be recorded", async () => {
      const broken = { ...deps, write: async (state: DirectCreation) => { await deps.write(state); throw Error("u02_result_failure"); } };
      await assert.rejects(directCreation(ctx, { action: "start", requestId: randomUUID(), text: "新增联系人U02Rollback，公司：U01 Atomic Customer" }, broken), /u02_result_failure/);
      assert.equal((await db.person.findMany({ where: { workspaceId: ws, name: "U02Rollback" } })).length, 0);
    });
    await t.test("the configured unit answer creates and independently reads back one real product identity", async () => {
      await admin.query("INSERT INTO yucer_catalog.product_unit(id,workspace_id,unit_code,name) VALUES($1,$2,'set','套')", [randomUUID(), ws]);
      const pending = await start("新增产品 U02Product"); assert.deepEqual(pending.missing, ["unitId"]);
      const saved = await answer(pending, "套"); assert.equal(saved.status, "succeeded"); assert.ok(saved.result);
      const rows = await getCatalogStore().listProducts(ws), row = rows.find(p => p.id === saved.result!.id)!;
      assert.equal(row.name, "U02Product"); assert.equal(row.typeId, null); assert.equal(row.productCode, saved.result.number);
      assert.equal((await start(saved.command, saved.requestId)).result?.id, row.id);
      assert.equal((await getCatalogStore().listProducts(ws)).length, 1);
    });
    await t.test("a name-only market saves the requested scope with no invented selection or research", async () => {
      const saved = await start("新增细分市场 U02零售企业"); assert.equal(saved.status, "succeeded");
      const rows = await getStrategyStore().listSegments(ws); assert.equal(rows.length, 1); assert.equal(rows[0]!.id, saved.result?.id);
      assert.equal(rows[0]!.name, "U02零售企业"); assert.deepEqual(rows[0]!.criteria.industries, []); assert.deepEqual(rows[0]!.criteria.regions, []);
      assert.equal((await start(saved.command, saved.requestId)).result?.id, saved.result?.id);
    });
    await t.test("a missing bundle quantity is supplied in the original request and saved with actual product links", async () => {
      const pending = await start("新增方案；名称：U02组合；产品：U02Product"); assert.deepEqual(pending.missing, ["quantity"]);
      const saved = await answer(pending, "2"); assert.equal(saved.status, "succeeded"); assert.ok(saved.result);
      const products = await getCatalogStore().listProducts(ws), items = await getCatalogStore().listSolutionItems(ws, saved.result.id);
      assert.deepEqual(items.map(row => [row.productId, row.quantity, row.optional]), [[products[0]!.id, 2, false]]);
      const solutions = await getCatalogStore().listSolutions(ws); assert.equal(solutions.length, 1); assert.equal(solutions[0]!.summary, null);
      assert.equal((await start(saved.command, saved.requestId)).result?.id, saved.result.id);
    });
    await t.test("a bundle header and items roll back together when its result persistence fails", async () => {
      const broken = { ...deps, write: async (state: DirectCreation) => { await deps.write(state); throw Error("u02_result_failure"); } };
      await assert.rejects(directCreation(ctx, { action: "start", requestId: randomUUID(), text: "新增方案；名称：U02Rollback；产品：U02Product×2" }, broken), /u02_result_failure/);
      assert.equal((await getCatalogStore().listSolutions(ws)).some(row => row.name === "U02Rollback"), false);
    });
    await t.test("reference-module draft creation and cancellation write no formal records", async () => {
      const before = await db.person.count({ where: { workspaceId: ws } });
      const draft = await start("新增联系人U02Draft，公司：U01 Atomic Customer，先不保存"); assert.equal(draft.status, "draft");
      assert.equal((await answer(draft, "取消")).status, "cancelled");
      assert.equal(await db.person.count({ where: { workspaceId: ws } }), before);
    });
    await t.test("U03 opportunity required-need answer writes the real scoped deal once with optional commercial facts empty", async () => {
      const pending = await start("新增商机；名称：U03门店系统；客户：U01 Atomic Customer");
      assert.deepEqual(pending.missing, ["requirement"]);
      const saved = await answer(pending, "统一库存"); assert.equal(saved.status, "succeeded"); assert.ok(saved.result);
      const row = await session.stores.pipeline().getOpportunity(ws, saved.result.id); assert.ok(row);
      assert.equal(row.accountId, (await accountStore.listAccounts(ws)).find(a => a.name === "U01 Atomic Customer")?.id);
      assert.equal(row.requirement, "统一库存"); assert.equal(row.amount, null); assert.equal(row.expectedCloseAt, null);
      assert.equal(row.stage, "qualify"); assert.equal(row.campaignId, null); assert.equal(saved.result.href, `/pipeline/${row.id}`);
      assert.equal((await start(saved.command, saved.requestId)).result?.id, row.id);
      assert.equal((await session.stores.pipeline().listOpportunities(ws, {})).filter(o => o.name === row.name).length, 1);
      const refs = await db.agentTaskReference.findMany({ where: { workspaceId: ws, taskId: saved.taskId } });
      assert.equal(refs[0]?.objectKind, "opportunity"); assert.equal(refs[0]?.objectId, row.id);
    });
    await t.test("U03 visit plan and its command receipt share the request transaction without confirmation or feedback", async () => {
      const deal = (await session.stores.pipeline().listOpportunities(ws, {})).find(o => o.name === "U03门店系统"); assert.ok(deal);
      const saved = await directCreation(ctx, { action: "start", requestId: randomUUID(), text: "新增拜访；主题：U03需求交流；客户：U01 Atomic Customer；目标：核实需求", fields: { opportunityId: deal.id } }, deps);
      assert.equal(saved.status, "succeeded"); assert.ok(saved.result);
      const bundle = await getVisitStore().load(ws, saved.result.id); assert.ok(bundle);
      assert.equal(bundle.visit.status, "draft"); assert.equal(bundle.visit.confirmedPlanId, null); assert.equal(bundle.feedback.length, 0);
      assert.deepEqual(bundle.plans[0]?.content.opportunityIds, [deal.id]); assert.equal(bundle.plans[0]?.content.plannedAt, null);
      assert.equal(bundle.plans[0]?.content.goals[0]?.text, "核实需求"); assert.deepEqual(bundle.plans[0]?.content.attendees, []);
      assert.equal(saved.result.href, `/copilot?visit=${bundle.visit.id}`);
      assert.equal((await start(saved.command, saved.requestId)).result?.id, bundle.visit.id);
      assert.equal((await getVisitStore().list(ws, deal.accountId)).length, 1);
      const refs = await db.agentTaskReference.findMany({ where: { workspaceId: ws, taskId: saved.taskId } }); assert.equal(refs[0]?.objectKind, "account"); assert.equal(refs[0]?.objectId, bundle.visit.accountId);
    });
    await t.test("U03 name-only campaign and parent-selected execution save actual draft and pending records with readable result routes", async () => {
      const campaign = await start("新增营销活动；名称：U03交流会"); assert.equal(campaign.status, "succeeded"); assert.ok(campaign.result);
      const row = await getStrategyStore().getCampaign(ws, campaign.result.id); assert.ok(row);
      assert.equal(row.status, "draft"); assert.equal(row.budgetAmount, null); assert.equal(row.ownerSub, null); assert.equal(row.startsAt, null); assert.equal(row.currency, "CNY");
      assert.equal(campaign.result.href, `/campaign?focus=${row.id}`);
      const pending = await start("新增活动执行项；标题：U03客户邀约"); assert.deepEqual(pending.missing, ["campaignId"]);
      const saved = await answer(pending, row.campaignNo); assert.equal(saved.status, "succeeded"); assert.ok(saved.result);
      const executions = await getStrategyStore().listExecutions(ws, row.id); assert.equal(executions.length, 1);
      const execution = executions[0]!; assert.equal(execution.id, saved.result.id); assert.equal(execution.status, "pending"); assert.equal(execution.actionType, "outreach"); assert.equal(execution.assigneeSub, null); assert.equal(execution.dueAt, null);
      assert.equal(saved.result.href, `/campaign/new?execution=${execution.id}`);
      assert.equal((await start(campaign.command, campaign.requestId)).result?.id, row.id);
      assert.equal((await answer(pending, row.campaignNo)).result?.id, execution.id);
      assert.equal((await getStrategyStore().listExecutions(ws, row.id)).length, 1);
      const refs = await db.agentTaskReference.findMany({ where: { workspaceId: ws, taskId: saved.taskId } }); assert.equal(refs[0]?.objectKind, "campaign"); assert.equal(refs[0]?.objectId, row.id);
    });
    await t.test("all four U03 business writes roll back if their durable result fails, and checking never resumes them", async () => {
      const before = { opportunities: (await session.stores.pipeline().listOpportunities(ws, {})).length, visits: (await getVisitStore().list(ws)).length, campaigns: (await getStrategyStore().listCampaigns(ws)).length };
      const campaign = (await getStrategyStore().listCampaigns(ws)).find(c => c.name === "U03交流会"); assert.ok(campaign);
      const executionCount = (await getStrategyStore().listExecutions(ws, campaign.id)).length;
      const commands = ["新增商机；名称：U03回滚商机；客户：U01 Atomic Customer；需求：统一库存", "新增拜访；主题：U03回滚拜访；客户：U01 Atomic Customer", "新增活动；名称：U03回滚活动", `新增执行项；标题：U03回滚执行；活动：${campaign.campaignNo}`];
      for (const text of commands) {
        const requestId = randomUUID(), broken = { ...deps, write: async (state: DirectCreation) => { const written = await deps.write(state); assert.ok("result" in written); throw Error("u03_result_failure"); } };
        await assert.rejects(directCreation(ctx, { action: "start", requestId, text }, broken), /u03_result_failure/);
        const checked = await directCreation(ctx, { action: "check", requestId }, deps); assert.equal(checked.status, "ready"); assert.equal(checked.result, undefined);
      }
      assert.equal((await session.stores.pipeline().listOpportunities(ws, {})).length, before.opportunities);
      assert.equal((await getVisitStore().list(ws)).length, before.visits); assert.equal((await getStrategyStore().listCampaigns(ws)).length, before.campaigns);
      assert.equal((await getStrategyStore().listExecutions(ws, campaign.id)).length, executionCount);
    });
    await t.test("U03 supplied foreign and settled parents remain selectable gaps, never business writes", async () => {
      const draft = await directCreation(ctx, { action: "start", requestId: randomUUID(), text: "新增执行项；标题：U03不越界", fields: { campaignId: randomUUID() } }, deps);
      assert.deepEqual(draft.missing, ["campaignId"]);
      for (const text of ["新增商机；名称：U03不越界；客户：不存在；需求：统一库存", "新增拜访；主题：U03不越界；客户：不存在"]) {
        const pending = await start(text); assert.ok(pending.missing.includes("accountId")); assert.equal(pending.result, undefined);
        assert.equal((await answer(pending, "取消")).status, "cancelled");
      }
    });
    await t.test("U04 contract number answer saves draft metadata and the scoped account anchor exactly once", async () => {
      const pending = await start("新增合同；客户：U01 Atomic Customer；名称：U04合同"); assert.deepEqual(pending.missing, ["contractNo"]);
      const saved = await answer(pending, "U04-HT-1"); assert.equal(saved.status, "succeeded"); assert.ok(saved.result);
      const row = await getDeliveryStore().getContract(ws, saved.result.id); assert.ok(row);
      assert.equal(row.status, "draft"); assert.equal(row.totalAmount, null); assert.equal(row.termStart, null); assert.equal(row.signedAt, null); assert.equal(row.noticeDays, 30);
      assert.equal((await start(saved.command, saved.requestId)).result?.id, row.id);
      const refs = await db.agentTaskReference.findMany({ where: { workspaceId: ws, taskId: saved.taskId } });
      assert.equal(refs[0]?.objectKind, "account"); assert.equal(refs[0]?.objectId, row.accountId);
    });
    await t.test("U04 project delivery type answer saves the original planning project without fictional commercial facts", async () => {
      const pending = await start("新增项目；客户：U01 Atomic Customer；名称：U04部署；编号：U04-PRJ-1"); assert.deepEqual(pending.missing, ["engagementType"]);
      const saved = await answer(pending, "类型：一次性"); assert.equal(saved.status, "succeeded"); assert.ok(saved.result);
      const row = await getDeliveryStore().getProject(ws, saved.result.id); assert.ok(row);
      assert.equal(row.status, "planning"); assert.equal(row.engagementType, "one_off"); assert.equal(row.contractAmount, null); assert.equal(row.endsAt, null); assert.equal(row.managerSub, null);
      assert.equal((await getDeliveryStore().listMilestones(ws, row.id)).length, 0); assert.equal((await getDeliveryStore().listInstalments(ws, row.id)).length, 0);
      assert.equal((await start(saved.command, saved.requestId)).result?.id, row.id);
    });
    await t.test("U04 milestone and amount continuation persist actual pending/planned children without completion or cash receipt", async () => {
      const milestone = await start("新增里程碑；项目：U04-PRJ-1；名称：U04方案确认"); assert.equal(milestone.status, "succeeded"); assert.ok(milestone.result);
      const parent = (await getDeliveryStore().listProjects(ws)).find(p => p.projectNo === "U04-PRJ-1"); assert.ok(parent);
      const gate = (await getDeliveryStore().listMilestones(ws, parent.id))[0]!;
      assert.equal(gate.id, milestone.result.id); assert.equal(gate.sequence, 1); assert.equal(gate.status, "pending"); assert.equal(gate.acceptance, null); assert.equal(gate.completedAt, null);
      const pending = await start("新增回款计划；项目：U04-PRJ-1；里程碑：U04方案确认"); assert.deepEqual(pending.missing, ["plannedAmount"]);
      const saved = await answer(pending, "200"); assert.equal(saved.status, "succeeded"); assert.ok(saved.result);
      const row = (await getDeliveryStore().listInstalments(ws, parent.id))[0]!;
      assert.equal(row.id, saved.result.id); assert.equal(row.milestoneId, gate.id); assert.equal(row.status, "planned"); assert.equal(row.plannedAmount.amount, 200); assert.equal(row.plannedAmount.currency, parent.currency); assert.equal(row.actualAmount, null); assert.equal(row.settledAt, null);
      assert.equal((await start(milestone.command, milestone.requestId)).result?.id, gate.id); assert.equal((await answer(pending, "200")).result?.id, row.id);
      assert.equal((await getDeliveryStore().listInstalments(ws, parent.id)).length, 1);
    });
    await t.test("all four U04 writes roll back with their failed result receipt; checks cannot replay them", async () => {
      const counts = async () => [await getDeliveryStore().listContracts(ws), await getDeliveryStore().listProjects(ws), await getDeliveryStore().listMilestones(ws), await getDeliveryStore().listInstalments(ws)].map(r => r.length);
      const before = await counts();
      for (const text of ["新增合同；客户：U01 Atomic Customer；名称：U04回滚合同；编号：U04-HT-R", "新增项目；客户：U01 Atomic Customer；名称：U04回滚项目；编号：U04-PRJ-R；类型：一次性", "新增里程碑；项目：U04-PRJ-1；名称：U04回滚节点", "新增回款计划；项目：U04-PRJ-1；里程碑：U04方案确认；金额：30"]) {
        const requestId = randomUUID(), broken = { ...deps, write: async (state: DirectCreation) => { const written = await deps.write(state); assert.ok("result" in written); throw Error("u04_result_failure"); } };
        await assert.rejects(directCreation(ctx, { action: "start", requestId, text }, broken), /u04_result_failure/);
        const checked = await directCreation(ctx, { action: "check", requestId }, deps); assert.equal(checked.status, "ready"); assert.equal(checked.result, undefined);
      }
      assert.deepEqual(await counts(), before);
    });
  } finally {
    await admin.query("BEGIN"); await admin.query("SET CONSTRAINTS ALL DEFERRED");
    await admin.query("DELETE FROM yucer_agent.agent_task_reference WHERE workspace_id=$1", [ws]);
    await admin.query("DELETE FROM yucer_agent.agent_task_draft WHERE workspace_id=$1", [ws]);
    await admin.query("DELETE FROM yucer_agent.agent_task_checkpoint WHERE workspace_id=$1", [ws]);
    await admin.query("DELETE FROM yucer_agent.agent_task WHERE workspace_id=$1", [ws]);
    await admin.query("DELETE FROM yucer_agent.agent_message WHERE workspace_id=$1", [ws]);
    await admin.query("DELETE FROM yucer_agent.agent_session WHERE workspace_id=$1", [ws]);
    await admin.query("DELETE FROM yucer_pipeline.lead WHERE workspace_id=$1", [ws]);
    await admin.query("DELETE FROM yucer_core.person WHERE workspace_id=$1", [ws]);
    await admin.query("DELETE FROM yucer_gtm.market_segment WHERE workspace_id=$1", [ws]);
    for (const table of ["solution", "product", "product_unit", "product_status", "product_type"]) await admin.query(`DELETE FROM yucer_catalog.${table} WHERE workspace_id=$1`, [ws]);
    for (const table of ["visit_command_receipt", "visit_opportunity_scope", "visit_plan_revision", "visit"]) await admin.query(`DELETE FROM yucer_field.${table} WHERE workspace_id=$1`, [ws]);
    for (const table of ["revenue_schedule", "project_milestone", "project", "contract"]) await admin.query(`DELETE FROM yucer_delivery.${table} WHERE workspace_id=$1`, [ws]);
    await admin.query("DELETE FROM yucer_pipeline.opportunity WHERE workspace_id=$1", [ws]);
    await admin.query("DELETE FROM yucer_gtm.campaign_execution WHERE workspace_id=$1", [ws]);
    await admin.query("DELETE FROM yucer_gtm.campaign WHERE workspace_id=$1", [ws]);
    await admin.query("DELETE FROM yucer_core.account WHERE workspace_id=$1", [ws]);
    await admin.query("DELETE FROM local_authz.member WHERE workspace_id=$1", [ws]);
    await admin.query("COMMIT");
    await admin.end(); await db.$disconnect();
  }
});
