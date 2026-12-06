import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { test } from "node:test";
import { Client } from "pg";
import type { AppSession } from "../../(app)/lib/session";
import { PERM_CODES } from "../../authz/catalog";
import { scopeAccountStore, scopePipelineStore } from "../../authz/scoped-stores";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { getPrismaClient } from "../../lib/db";
import { accessSource, businessBindings } from "../../api/copilot/tasks/business";
import { readTaskSource } from "../../api/copilot/tasks/context";
import { readSettlementSnapshot, readSettlementSource, listSettlementRecords } from "../../api/copilot/tasks/settlement-detail";
import { createAccount } from "../account/service";
import { createOpportunity } from "../pipeline/service";
import { createProject, upsertContract, upsertMilestone, createInstalment, transitionInstalment, recordRenewalOutcome } from "../delivery/service";
import { getAccountStore, getCatalogStore, getDeliveryStore, getPipelineStore, getSignalStore, getStrategyStore } from "../shared/registry";
import { unwrap } from "../shared/result";
import { executeStep, grantExecution, proposeExecution, readExecutions, type ExecutionContext } from "./execution-service";
import { writeBusinessForm } from "./execution-domain";
import { mergeForm, type FormModule } from "./lib/business-form";
import { TASK_RULE_VERSION, type TaskObject } from "./lib/task-contract";
import { PrismaCopilotStore } from "./prisma-store";
import { PrismaTaskStore } from "./task-prisma-store";
import type { TaskContext } from "./task-service";

const skip = process.env.DATABASE_URL ? false : "no DATABASE_URL";
async function cleanup(admin: Client, workspaceId: string) {
  try {
    await admin.query("BEGIN");
    try {
      await admin.query("SET LOCAL session_replication_role=replica");
      const tables = await admin.query("SELECT c.table_schema,c.table_name FROM information_schema.columns c JOIN information_schema.tables t USING(table_schema,table_name) WHERE c.column_name='workspace_id' AND c.table_schema LIKE 'yucer\\_%' ESCAPE '\\' AND t.table_type='BASE TABLE' ORDER BY c.table_schema,c.table_name");
      for (const row of tables.rows) await admin.query(`DELETE FROM "${row.table_schema}"."${row.table_name}" WHERE workspace_id=$1`, [workspaceId]);
      await admin.query("COMMIT");
    } catch (error) { await admin.query("ROLLBACK"); throw error; }
  } finally { await admin.end(); }
}
async function fixture(work: (f: Awaited<ReturnType<typeof setup>>) => Promise<void>) {
  const f = await setup();
  try { await work(f); } finally { await cleanup(f.admin, f.workspaceId); }
}
async function setup() {
  if (!process.env.TEST_ADMIN_DATABASE_URL) throw Error("TEST_ADMIN_DATABASE_URL_required");
  const admin = new Client({ connectionString: process.env.TEST_ADMIN_DATABASE_URL });
  await admin.connect();
  const workspaceId = randomUUID(), sub = "ai04-settlement-owner";
  try {
    const session = { workspaceId, user: { sub }, scope: { kind: "workspace" }, authz: { permissions: new Set(PERM_CODES) },
      entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: workspaceId, product: "yucer", tier: "enterprise" },
      stores: { account: () => scopeAccountStore(getAccountStore(), session.scope), pipeline: () => scopePipelineStore(getPipelineStore(), session.scope, sub), signal: () => getSignalStore() } } as unknown as AppSession;
    const base = { workspaceId, sub, holder: session.authz, entitlement: session.entitlement };
    const accountContext = { ...base, store: getAccountStore(), strategy: getStrategyStore() }, pipelineContext = { ...base, store: getPipelineStore(), catalog: getCatalogStore() }, delivery = { ...base, store: getDeliveryStore() };
    const customer = unwrap(await createAccount(accountContext, { name: "AI04 settlement customer", region: null, province: null, industryId: null, segmentId: null,
      customerTypeId: null, customerSizeId: null, customerNatureId: null, creditCode: null, website: null, employeeCount: 300, tier: "standard" }));
    const makeDeal = (name: string, ownerSub: string) => createOpportunity(pipelineContext, { name, accountId: customer.id, ownerSub, territoryId: null, requirement: name, amount: { amount: 1000, currency: "CNY" }, expectedCloseAt: null }).then(unwrap);
    const deal = await makeDeal("AI04 equipment deal", sub), otherDeal = await makeDeal("AI04 separate assistant deal", "ai04-other-owner");
    const project = unwrap(await createProject(delivery, { projectNo: "PRJ-AI04", name: "AI04 equipment delivery", accountId: customer.id, opportunityId: deal.id, managerSub: sub,
      contractAmount: 1000, currency: "CNY", endsAt: new Date("2027-12-31"), engagementType: "subscription" }, { accountFound: true, opportunityAccountId: customer.id }));
    const otherProject = unwrap(await createProject(delivery, { projectNo: "PRJ-AI04-OTHER", name: "AI04 hidden assistant delivery", accountId: customer.id, opportunityId: otherDeal.id, managerSub: "ai04-other-owner",
      contractAmount: 9000, currency: "CNY", endsAt: null, engagementType: "one_off" }, { accountFound: true, opportunityAccountId: customer.id }));
    const contract = unwrap(await upsertContract(delivery, { contractNo: "CON-AI04", name: "AI04 equipment contract", accountId: customer.id, opportunityId: deal.id, totalAmount: 1000, currency: "CNY", status: "active", noticeDays: 30,
      termStart: new Date("2026-01-01"), termEnd: new Date("2027-12-31"), signedAt: new Date("2026-01-01") }));
    const otherContract = unwrap(await upsertContract(delivery, { contractNo: "CON-AI04-OTHER", name: "AI04 hidden assistant contract", accountId: customer.id, opportunityId: otherDeal.id, totalAmount: 9000, currency: "CNY", status: "draft", noticeDays: 30,
      termStart: null, termEnd: null, signedAt: null }));
    // Fixture relation only: there is no public contract-link mutator. Every
    // action being tested below still uses the service role and original verbs.
    await admin.query("UPDATE yucer_delivery.project SET contract_id=$1,status='active' WHERE id=$2 AND workspace_id=$3", [contract.id, project.id, workspaceId]);
    const milestone = unwrap(await upsertMilestone(delivery, project.id, { sequence: 1, name: "AI04 acceptance gate", dueAt: new Date("2027-06-01"), completedAt: null, status: "pending", baselineDueAt: null, acceptance: null }));
    const instalment = unwrap(await createInstalment(delivery, { projectId: project.id, milestoneId: milestone.id, plannedAmount: 1000, currency: "CNY", dueAt: new Date("2027-06-01") }));
    unwrap(await transitionInstalment(delivery, { projectId: project.id, instalmentId: instalment.id, to: "invoiced" }));
    const source = (object: TaskObject) => readTaskSource(session, object), store = new PrismaTaskStore(), scope = { workspaceId, actorSub: sub };
    const task: TaskContext = { ...base, store, sessions: new PrismaCopilotStore(), source, refresh: async () => task, business: businessBindings(session, source) };
    const execution: ExecutionContext = { task, sessionHash: createHash("sha256").update(`ai04-settlement-${workspaceId}`).digest("hex"), write: (...args) => writeBusinessForm(session, ...args) };
    async function prepared(module: FormModule, targetId: string | null, fields: Record<string, unknown>) {
      const form = await task.business!.prepare(mergeForm(null, module, targetId, fields));
      const record = await store.create(scope, "AI04 settlement exact reviewed operation", TASK_RULE_VERSION, [], randomUUID());
      assert.equal(await store.mutate(scope, record.id, record.revision, { ruleVersion: TASK_RULE_VERSION, draft: { key: "review", contractVersion: "business-form/1", text: JSON.stringify(form) } }), true);
      const draft = (await store.load(scope, record.id, true))!.drafts.find(item => item.key === "review")!;
      const step = await proposeExecution(execution, record.id, { key: "review", draftId: draft.id, operation: "save" });
      return { form, record, draft, step,
        grant: (confirmed = true) => grantExecution(execution, record.id, { stepIds: [step.id], confirmedIds: confirmed ? [step.id] : [], mode: confirmed ? "ask_always" : "autonomous" }) };
    }
    return { admin, workspaceId, sub, session, base, customer, deal, otherDeal, delivery, project, otherProject, contract, otherContract, milestone, instalment, source, task, execution, store, scope, prepared };
  } catch (error) { await cleanup(admin, workspaceId); throw error; }
}

test("AI04 settlement service role updates only the exact reviewed contract and commits one immutable receipt", { skip }, () => fixture(async f => {
  assert.equal((await (await getPrismaClient()).$queryRaw<Array<{ current_user: string }>>`SELECT current_user`)[0]!.current_user, "yucer_svc");
  const p = await f.prepared("contract", f.contract.id, { action: "edit", name: "AI04 reviewed contract name", totalAmount: 1200 }), grant = await p.grant();
  assert.equal(p.form.baseline?.name, "AI04 equipment contract");
  const receipt = await executeStep(f.execution, p.record.id, { stepId: p.step.id, grantId: grant.id });
  const saved = await getDeliveryStore().getContract(f.workspaceId, f.contract.id), other = await getDeliveryStore().getContract(f.workspaceId, f.otherContract.id);
  assert.equal(saved?.name, "AI04 reviewed contract name"); assert.equal(saved?.totalAmount, 1200); assert.equal(saved?.accountId, f.customer.id); assert.equal(saved?.opportunityId, f.deal.id);
  assert.equal(other?.totalAmount, 9000); assert.equal(receipt.result.object.kind, "contract"); assert.equal(receipt.result.object.id, f.contract.id);
  const replay = await executeStep(f.execution, p.record.id, { stepId: p.step.id, grantId: grant.id });
  assert.equal(replay.id, receipt.id); assert.equal((await readExecutions(f.execution, p.record.id)).receipts.length, 1);
}));

test("AI04 settlement native milestone change preserves baseline, journals reason and attributes the human acceptance", { skip }, () => fixture(async f => {
  const p = await f.prepared("project", f.project.id, { action: "milestone", milestoneId: f.milestone.id, dueAt: "2027-06-15", reason: "Buyer approved a revised acceptance date", status: "done", completedAt: "2026-12-05", acceptanceAt: "2026-12-06", acceptanceBy: "Customer engineer" });
  const unconfirmed = await p.grant(false);
  await assert.rejects(executeStep(f.execution, p.record.id, { stepId: p.step.id, grantId: unconfirmed.id }), /human_decision_required/);
  const grant = await p.grant(), receipt = await executeStep(f.execution, p.record.id, { stepId: p.step.id, grantId: grant.id });
  const milestone = (await getDeliveryStore().listMilestones(f.workspaceId, f.project.id))[0]!;
  assert.equal(milestone.baselineDueAt?.toISOString().slice(0, 10), "2027-06-01"); assert.equal(milestone.dueAt?.toISOString().slice(0, 10), "2027-06-15");
  assert.equal(milestone.acceptance?.recordedBySub, f.sub); assert.equal(milestone.acceptance?.by, "Customer engineer");
  const changes = await getDeliveryStore().listMilestoneChanges(f.workspaceId, f.project.id);
  assert.equal(changes.length, 1); assert.equal(changes[0]!.changedBySub, f.sub); assert.equal(receipt.result.object.id, f.project.id);
}));

test("AI04 settlement received money requires confirmation and receipt faults atomically roll back both value and lifecycle", { skip }, () => fixture(async f => {
  const p = await f.prepared("instalment", f.instalment.id, { action: "transition", to: "settled", actualAmount: 980, at: "2026-12-06" });
  const unconfirmed = await p.grant(false);
  await assert.rejects(executeStep(f.execution, p.record.id, { stepId: p.step.id, grantId: unconfirmed.id }), /human_decision_required/);
  const grant = await p.grant();
  await assert.rejects(executeStep({ ...f.execution, write: async (...args) => { await f.execution.write(...args); throw Error("settlement_receipt_fault"); } }, p.record.id, { stepId: p.step.id, grantId: grant.id }), /settlement_receipt_fault/);
  let saved = (await getDeliveryStore().listInstalments(f.workspaceId, f.project.id))[0]!;
  assert.equal(saved.status, "invoiced"); assert.equal(saved.actualAmount, null); assert.equal((await readExecutions(f.execution, p.record.id)).receipts.length, 0);
  const receipt = await executeStep(f.execution, p.record.id, { stepId: p.step.id, grantId: grant.id });
  saved = (await getDeliveryStore().listInstalments(f.workspaceId, f.project.id))[0]!;
  assert.equal(saved.status, "settled"); assert.deepEqual(saved.actualAmount, { amount: 980, currency: "CNY" });
  assert.equal(saved.settledAt?.toISOString().slice(0, 10), "2026-12-06"); assert.equal(receipt.result.object.kind, "instalment");
  assert.equal((await executeStep(f.execution, p.record.id, { stepId: p.step.id, grantId: grant.id })).id, receipt.id);
  await assert.rejects(f.task.business!.prepare(mergeForm(null, "instalment", f.instalment.id, { action: "transition", to: "overdue" })), /illegal_transition/);
}));

test("AI04 settlement source child changes invalidate approval and revoked write permission refuses before native writes", { skip }, () => fixture(async f => {
  const p = await f.prepared("contract", f.contract.id, { action: "edit", name: "Must remain unsaved" }), grant = await p.grant();
  unwrap(await recordRenewalOutcome(f.delivery, f.contract.id, { eventType: "downgraded", reason: "Later human evidence changes the reviewed source" }));
  let writes = 0;
  await assert.rejects(executeStep({ ...f.execution, write: async (...args) => { writes++; return f.execution.write(...args); } }, p.record.id, { stepId: p.step.id, grantId: grant.id }), /source_changed|proposal_changed/);
  assert.equal(writes, 0); assert.equal((await getDeliveryStore().getContract(f.workspaceId, f.contract.id))?.name, f.contract.name);
  const next = await f.prepared("project", f.project.id, { action: "edit", name: "Denied project edit" }), nextGrant = await next.grant();
  const denied = { ...f.session, authz: { ...f.session.authz, permissions: new Set([...f.session.authz.permissions].filter(code => code !== "delivery.write")) } };
  const task: TaskContext = { ...f.task, holder: denied.authz, source: object => readTaskSource(denied, object), business: businessBindings(denied, object => readTaskSource(denied, object)) };
  task.refresh = async () => task;
  await assert.rejects(executeStep({ ...f.execution, task, write: (...args) => writeBusinessForm(denied, ...args) }, next.record.id, { stepId: next.step.id, grantId: nextGrant.id }), /permission_denied|source_changed|proposal_changed/);
  assert.equal((await getDeliveryStore().getProject(f.workspaceId, f.project.id))?.name, f.project.name);
}));

test("AI04 settlement new delivery creation rolls back on missing receipt and retry returns one real UUID record", { skip }, () => fixture(async f => {
  const p = await f.prepared("project", null, { action: "create", projectNo: "PRJ-AI04-NEW", name: "AI04 new reviewed project", accountId: f.customer.id, opportunityId: f.deal.id, currency: "CNY", engagementType: "one_off" }), grant = await p.grant();
  const list = () => getDeliveryStore().listProjects(f.workspaceId);
  await assert.rejects(executeStep({ ...f.execution, write: async (...args) => { await f.execution.write(...args); throw Error("create_receipt_fault"); } }, p.record.id, { stepId: p.step.id, grantId: grant.id }), /create_receipt_fault/);
  assert.equal((await list()).length, 2);
  const receipt = await executeStep(f.execution, p.record.id, { stepId: p.step.id, grantId: grant.id });
  assert.match(receipt.result.object.id, /^[a-f0-9-]{36}$/); assert.equal(receipt.result.object.kind, "project"); assert.equal((await list()).length, 3);
  assert.equal((await executeStep(f.execution, p.record.id, { stepId: p.step.id, grantId: grant.id })).id, receipt.id); assert.equal((await list()).length, 3);
}));

test("AI04 settlement renewal returns a new contract receipt and one append-only lineage event", { skip }, () => fixture(async f => {
  const p = await f.prepared("contract", null, { action: "renew", parentContractId: f.contract.id, contractNo: "CON-AI04-NEXT", name: "AI04 renewed equipment", accountId: f.customer.id, opportunityId: f.deal.id, totalAmount: 1200, currency: "CNY", status: "active", noticeDays: 30, termStart: "2028-01-01", termEnd: "2028-12-31" });
  assert.ok(p.form.sources.some(item => item.kind === "contract" && item.id === f.contract.id));
  const unconfirmed = await p.grant(false);
  await assert.rejects(executeStep(f.execution, p.record.id, { stepId: p.step.id, grantId: unconfirmed.id }), /human_decision_required/);
  const grant = await p.grant(), receipt = await executeStep(f.execution, p.record.id, { stepId: p.step.id, grantId: grant.id });
  assert.equal(receipt.result.object.kind, "contract"); assert.notEqual(receipt.result.object.id, f.contract.id);
  const successor = await getDeliveryStore().getContract(f.workspaceId, receipt.result.object.id), original = await getDeliveryStore().getContract(f.workspaceId, f.contract.id);
  assert.equal(successor?.renewedFromContractId, f.contract.id); assert.equal(original?.renewedBy, successor?.id); assert.equal(original?.events.length, 1);
  assert.equal(original?.events[0]?.actorSub, f.sub); assert.equal(original?.events[0]?.successorContractId, successor?.id);
  assert.equal((await executeStep(f.execution, p.record.id, { stepId: p.step.id, grantId: grant.id })).id, receipt.id);
  assert.equal((await getDeliveryStore().getContract(f.workspaceId, f.contract.id))?.events.length, 1);
}));

test("AI04 settlement same customer multiple deals retain scoped isolation for read, lists, derived facts and writes", { skip }, () => fixture(async f => {
  f.session.scope = { kind: "own", sub: f.sub, accountIds: [] };
  assert.equal(await readSettlementSource(f.session, { kind: "project", id: f.otherProject.id }), null);
  assert.equal(await readSettlementSource(f.session, { kind: "contract", id: f.otherContract.id }), null);
  assert.equal((await listSettlementRecords(f.session, "project")).length, 1); assert.equal((await listSettlementRecords(f.session, "contract")).length, 1);
  const snapshot = await readSettlementSnapshot(f.session, { kind: "contract", id: f.contract.id });
  assert.ok(snapshot); assert.doesNotMatch(JSON.stringify(snapshot), /hidden assistant/);
  await assert.rejects(f.task.business!.prepare(mergeForm(null, "contract", f.otherContract.id, { action: "edit", name: "Cannot modify hidden deal" })), /source_unavailable/);
  await assert.rejects(f.task.business!.prepare(mergeForm(null, "contract", null, { action: "create", contractNo: "CON-BAD", name: "Wrong scope", accountId: f.customer.id, opportunityId: f.otherDeal.id, currency: "CNY", status: "draft", noticeDays: 0 })), /invalid_form_relation/);
  assert.equal(await readSettlementSource({ ...f.session, workspaceId: randomUUID() }, { kind: "contract", id: f.contract.id }), null);
  assert.equal(accessSource(f.session).kind, "access");
}));
