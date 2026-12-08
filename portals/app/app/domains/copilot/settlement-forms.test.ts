import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { afterEach, test } from "node:test";
import type { AppSession } from "../../(app)/lib/session";
import { PERM_CODES } from "../../authz/catalog";
import { scopeAccountStore, scopePipelineStore } from "../../authz/scoped-stores";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { InMemoryAccountStore, type AccountRecord } from "../account/store";
import { InMemoryPipelineStore, type OpportunityRecord } from "../pipeline/store";
import { InMemoryCatalogStore } from "../catalog/store";
import { InMemoryDeliveryStore, type ContractRecord, type ProjectRecord, type MilestoneRecord, type InstalmentRecord } from "../delivery/store";
import { setCatalogStore, setDeliveryStore } from "../shared/registry";
import { readSettlementSnapshot, readSettlementSource, querySettlementDetail, listSettlementRecords } from "../../api/copilot/tasks/settlement-detail";
import { businessBindings } from "../../api/copilot/tasks/business";
import { formReviewCatalog } from "../../api/copilot/tasks/form-review";
import { InMemoryTaskStore } from "./task-store";
import { prepareSettlementForm, writeSettlementForm, settlementFormReviewCatalog } from "./settlement-forms";
import { validateSettlementFields, settlementFormRequiresConfirmation } from "./lib/settlement-form";
import type { BusinessForm } from "./lib/business-form";
import type { TaskObject, TaskSource } from "./lib/task-contract";

afterEach(() => { setCatalogStore(null); setDeliveryStore(null); });
function fixture() {
  const ws = randomUUID(), customerId = randomUUID(), hiddenCustomerId = randomUUID(), dealId = randomUUID(), hiddenDealId = randomUUID(), projectId = randomUUID(), hiddenProjectId = randomUUID(), contractId = randomUUID(), hiddenContractId = randomUUID(), milestoneId = randomUUID(), instalmentId = randomUUID(), productId = randomUUID();
  const accounts = new InMemoryAccountStore(), pipeline = new InMemoryPipelineStore(), delivery = new InMemoryDeliveryStore(), catalog = new InMemoryCatalogStore();
  const customer: AccountRecord = { id: customerId, workspaceId: ws, name: "Visible customer", accountNo: "ACC-1", ownerSub: "alice", tier: "standard", status: "prospect", industryId: null, industry: null, customerTypeId: null, customerType: null, customerSizeId: null, customerSize: null, customerNatureId: null, customerNature: null, region: null, province: null, segmentId: null, healthScore: null, creditCode: null, website: null, employeeCount: null, parentId: null };
  accounts.seed({ accounts: [customer, { ...customer, id: hiddenCustomerId, accountNo: "ACC-hidden", name: "Hidden customer", ownerSub: "bob" }] });
  const deal: OpportunityRecord = { id: dealId, workspaceId: ws, name: "Visible equipment", accountId: customerId, ownerSub: "alice", opportunityNo: "OPP-1", requirement: "Equipment", planId: null, campaignId: null, territoryId: null, stage: "discovery", forecastCategory: "pipeline", amount: { amount: 100, currency: "CNY" }, probability: 20, expectedCloseAt: null, closedAt: null, status: "open", currency: "CNY", sourceProjectId: null, createdAt: new Date("2026-12-01"), contractTypeId: null, businessFormId: null, customerBudget: 100 };
  pipeline.seed([deal, { ...deal, id: hiddenDealId, name: "Hidden second deal", opportunityNo: "OPP-hidden", ownerSub: "bob" }]);
  const project: ProjectRecord = { id: projectId, workspaceId: ws, projectNo: "PRJ-1", name: "Equipment subscription", opportunityId: dealId, accountId: customerId, managerSub: "alice", contractAmount: { amount: 100, currency: "CNY" }, health: "green", status: "active", currency: "CNY", endsAt: new Date("2026-12-31"), engagementType: "subscription", contractId };
  const contract: ContractRecord = { id: contractId, workspaceId: ws, contractNo: "CON-1", name: "Equipment contract", accountId: customerId, opportunityId: dealId, totalAmount: 100, currency: "CNY", status: "active", termStart: new Date("2026-01-01"), termEnd: new Date("2026-12-31"), noticeDays: 30, signedAt: new Date("2026-01-01"), renewedFromContractId: null, renewedBy: null, lines: [{ id: randomUUID(), contractId, productId, quantity: 1, unitPrice: 100, amount: 100, currency: "CNY", termEnd: null }], events: [] };
  const milestone: MilestoneRecord = { id: milestoneId, projectId, sequence: 1, name: "Equipment accepted", dueAt: new Date("2026-12-31"), completedAt: null, status: "pending", baselineDueAt: new Date("2026-12-31"), acceptance: null };
  const instalment: InstalmentRecord = { id: instalmentId, projectId, milestoneId, sequence: 1, status: "invoiced", plannedAmount: { amount: 100, currency: "CNY" }, actualAmount: null, dueAt: new Date("2026-12-31"), settledAt: null };
  delivery.seed({ projects: [project, { ...project, id: hiddenProjectId, projectNo: "PRJ-hidden", name: "Hidden project", opportunityId: hiddenDealId, contractId: hiddenContractId }], contracts: [contract, { ...contract, id: hiddenContractId, contractNo: "CON-hidden", name: "Hidden contract", opportunityId: hiddenDealId, lines: [] }], milestones: [{ ...milestone, workspaceId: ws }], instalments: [{ ...instalment, workspaceId: ws }] });
  const statusId = randomUUID();
  catalog.seed({ products: [{ id: productId, workspaceId: ws, productCode: "PROD-1", name: "Equipment", typeId: null, unitId: randomUUID(), statusId, sortOrder: 0 }], statuses: [{ id: statusId, workspaceId: ws, statusCode: "active", name: "Active", description: null, sortOrder: 0 }] });
  setCatalogStore(catalog); setDeliveryStore(delivery);
  const session = { workspaceId: ws, user: { sub: "alice" }, scope: { kind: "own", sub: "alice", accountIds: [] }, authz: { permissions: new Set(PERM_CODES) }, entitlement: { ...EMPTY_ENTITLEMENT, product: "yucer", workspace_id: ws, tier: "enterprise" }, stores: { account: () => scopeAccountStore(accounts, session.scope), pipeline: () => scopePipelineStore(pipeline, session.scope, "alice") } } as unknown as AppSession;
  const access: TaskSource = { kind: "access", id: ws, version: "access/1" };
  const source = async (object: TaskObject): Promise<TaskSource | null> => {
    if (["contract", "project", "instalment"].includes(object.kind)) return readSettlementSource(session, object);
    if (object.kind === "access") return access;
    const record = object.kind === "account" ? await session.stores.account().getAccount(ws, object.id) : object.kind === "opportunity" ? await session.stores.pipeline().getOpportunity(ws, object.id) : object.kind === "product" ? (await catalog.listProducts(ws)).find(item => item.id === object.id) : null;
    return record ? { ...object, version: JSON.stringify(record) } : null;
  };
  const form = (module: "contract" | "project" | "instalment", targetId: string | null, fields: Record<string, unknown>): BusinessForm => ({ module, targetId, fields, baseVersion: null, manualFields: [], sources: [] });
  const prepare = (module: "contract" | "project" | "instalment", targetId: string | null, fields: Record<string, unknown>) => prepareSettlementForm(session, form(module, targetId, fields), source, access).then(result => result!);
  return { ws, customerId, hiddenCustomerId, dealId, hiddenDealId, projectId, hiddenProjectId, contractId, hiddenContractId, milestoneId, instalmentId, productId, accounts, pipeline, delivery, catalog, session, access, source, form, prepare, contract, project, milestone, instalment };
}

test("settlement records require both scoped parents and keep same-customer hidden deals out of details and versions", async () => {
  const f = fixture();
  for (const [kind, hidden] of [["contract", f.hiddenContractId], ["project", f.hiddenProjectId]] as const) {
    assert.equal(await readSettlementSource(f.session, { kind, id: hidden }), null);
    const records = await listSettlementRecords(f.session, kind);
    assert.equal(records.length, 1); assert.ok(!JSON.stringify(records).includes("Hidden"));
  }
  const before = await readSettlementSource(f.session, { kind: "contract", id: f.contractId });
  await f.delivery.updateContract(f.ws, f.hiddenContractId, { name: "Hidden changed" });
  assert.deepEqual(await readSettlementSource(f.session, { kind: "contract", id: f.contractId }), before);
  assert.equal(await readSettlementSource({ ...f.session, workspaceId: randomUUID() }, { kind: "project", id: f.projectId }), null);
  await assert.rejects(f.prepare("contract", f.hiddenContractId, { action: "edit", name: "Forbidden" }), /source_unavailable/);
});

test("registered business list and detail tools bind exactly the canonical full settlement snapshot", async () => {
  const f = fixture(), bindings = businessBindings(f.session, f.source);
  for (const kind of ["contract", "project", "instalment"] as const) {
    const result = await bindings.query({ kind, limit: 2 });
    assert.equal(result.returnedCount, 1);
    const source = result.records[0]!.source;
    assert.equal(source.kind, kind); assert.equal(source.version, (await f.source(source))?.version);
  }
  const detail = await bindings.query({ kind: "project", id: f.projectId, section: "milestones" });
  assert.equal("status" in detail && detail.status, "available"); assert.equal(detail.returnedCount, 1);
});

test("read-only review catalogs retain switchable scoped parents, narrow new children, and use names for lines and members", async () => {
  const f = fixture(), otherCustomer = (await f.accounts.getAccount(f.ws, f.hiddenCustomerId))!, deal = (await f.pipeline.getOpportunity(f.ws, f.dealId))!, newDealId = randomUUID(), newProjectId = randomUUID(), newMilestoneId = randomUUID();
  f.session.user.displayName = "Alice sales manager";
  f.accounts.seed({ accounts: [{ ...otherCustomer, ownerSub: "alice", name: "Other authorized customer" }] });
  f.pipeline.seed([{ ...deal, id: newDealId, opportunityNo: "OPP-NEW-CUSTOMER", name: "Other customer's equipment", accountId: f.hiddenCustomerId }]);
  f.delivery.seed({ projects: [{ ...f.project, id: newProjectId, projectNo: "PRJ-NEW-CUSTOMER", name: "Other customer's delivery", accountId: f.hiddenCustomerId, opportunityId: newDealId, contractId: null }], milestones: [{ ...f.milestone, workspaceId: f.ws, id: newMilestoneId, projectId: newProjectId, name: "Other customer's gate" }] });
  const ids = (items: unknown[] | undefined) => items?.map(item => (item as { id: string }).id);
  for (const [accountId, opportunityId] of [[f.customerId, f.dealId], [f.hiddenCustomerId, newDealId]]) {
    const catalog = await settlementFormReviewCatalog(f.session, f.form("contract", null, { action: "create", accountId }));
    assert.equal(catalog?.vocabulary.accounts?.length, 2); assert.deepEqual(ids(catalog?.vocabulary.opportunities), [opportunityId]);
    assert.equal(catalog?.members[0]?.name, "Alice sales manager");
  }
  for (const [projectId, milestoneId] of [[f.projectId, f.milestoneId], [newProjectId, newMilestoneId]]) {
    const catalog = await settlementFormReviewCatalog(f.session, f.form("instalment", null, { action: "create", projectId }));
    assert.equal(catalog?.vocabulary.projects?.length, 2); assert.deepEqual(ids(catalog?.vocabulary.milestones), [milestoneId]);
  }
  const taskStore = new InMemoryTaskStore(), scope = { workspaceId: f.ws, actorSub: "alice" }, task = await taskStore.create(scope, "Read-only named settlement review", "xiaoyu/1", [], randomUUID());
  const line = f.form("contract", f.contractId, { action: "line", lineId: f.contract.lines[0]!.id, quantity: 2 });
  await taskStore.mutate(scope, task.id, task.revision, { ruleVersion: "xiaoyu/1", draft: { key: "line", contractVersion: "business-form/1", text: JSON.stringify(line) } });
  const bundle = (await taskStore.load(scope, task.id, true))!, catalogs = await formReviewCatalog(f.session, bundle);
  assert.equal(catalogs.line?.options.lines?.[0]?.label, "Equipment");
  assert.equal(catalogs.line?.labels[f.contract.lines[0]!.id], "Equipment");
  assert.equal(catalogs.line?.options.members?.[0]?.label, "Alice sales manager");
  assert.equal((await taskStore.load(scope, task.id, true))?.task.revision, bundle.task.revision);
});

test("detail sections preserve unavailable, empty, unsupported, source failures and bounded paging", async () => {
  const f = fixture(), query = (section: string, extra = {}) => querySettlementDetail(f.session, { kind: "project", id: f.projectId, section, ...extra }, f.access);
  assert.equal((await query("plan_changes")).status, "empty");
  assert.equal((await query("invented")).status, "unsupported");
  assert.equal((await query("record", { fields: ["invented"] })).status, "unsupported");
  const original = f.session.entitlement.tier;
  f.session.entitlement.tier = "starter";
  const restricted = await readSettlementSnapshot(f.session, { kind: "project", id: f.projectId });
  assert.equal(restricted?.sections.instalments?.status, "unavailable");
  f.session.entitlement.tier = original;
  for (let index = 2; index < 8; index++) await f.delivery.upsertMilestone(f.ws, f.projectId, { ...f.milestone, sequence: index, name: `Gate ${index}`, baselineDueAt: null });
  const first = await query("milestones", { limit: 2 });
  assert.equal(first.returnedCount, 2); assert.equal(first.nextOffset, 2);
  const second = await query("milestones", { limit: 2, offset: 2 });
  assert.notEqual(first.records[0]?.source.id, undefined); assert.notEqual(JSON.stringify(first.records), JSON.stringify(second.records));
  await assert.rejects(query("milestones", { limit: 100 }), /business_query_denied/);
  f.delivery.listMilestones = async () => { throw Error("private backend error"); };
  assert.equal((await query("milestones")).status, "unavailable");
  await assert.rejects(readSettlementSource(f.session, { kind: "project", id: f.projectId }), /settlement_detail_unavailable/);
});

test("each authorized child change invalidates its parent version and prepare stays read-only", async () => {
  const f = fixture(), initial = await f.source({ kind: "project", id: f.projectId });
  const prepared = await f.prepare("project", f.projectId, { action: "edit", name: "Equipment extended" });
  assert.equal(prepared.baseline?.name, f.project.name);
  await f.delivery.updateInstalment(f.ws, f.instalmentId, { status: "overdue" });
  assert.notEqual((await f.source({ kind: "project", id: f.projectId }))?.version, initial?.version);
  await assert.rejects(prepareSettlementForm(f.session, prepared, f.source, f.access), /source_changed/);
  f.delivery.setRenewalPolicy = async () => { throw Error("must_not_seed"); };
  f.delivery.setAgeingCutoffs = async () => { throw Error("must_not_seed"); };
  await f.prepare("project", f.projectId, { action: "edit", name: "Still read-only" });
  let reads = 0;
  await assert.rejects(prepareSettlementForm(f.session, f.form("project", f.projectId, { action: "edit", name: "Racing" }), async object => {
    const ref = await f.source(object); return ref && object.kind === "project" && ++reads > 1 ? { ...ref, version: "changed" } : ref;
  }, f.access), /source_changed/);
});

test("hidden successor lineage cannot influence visible contract/project facts or their versions", async () => {
  const f = fixture(), contractBefore = await f.source({ kind: "contract", id: f.contractId }), projectBefore = await f.source({ kind: "project", id: f.projectId });
  f.delivery.seed({ contracts: [{ ...f.contract, id: randomUUID(), contractNo: "HIDDEN-NEXT", name: "Private next contract", opportunityId: f.hiddenDealId, renewedFromContractId: f.contractId, lines: [] }] });
  assert.deepEqual(await f.source({ kind: "contract", id: f.contractId }), contractBefore);
  assert.deepEqual(await f.source({ kind: "project", id: f.projectId }), projectBefore);
});

test("partial edits retain precise native timestamps and existing acceptance attribution", async () => {
  const f = fixture(), precise = new Date("2026-12-05T14:23:45.000Z");
  await f.delivery.updateContract(f.ws, f.contractId, { signedAt: precise });
  await f.delivery.updateProject(f.ws, f.projectId, { endsAt: precise });
  await f.delivery.upsertMilestone(f.ws, f.projectId, { ...f.milestone, dueAt: precise, status: "done", completedAt: precise, acceptance: { at: precise, by: "Prior signer", recordedBySub: "prior-member" } });
  for (const [module, targetId, fields] of [["contract", f.contractId, { action: "edit", name: "Rename only contract" }], ["project", f.projectId, { action: "edit", name: "Rename only project" }], ["project", f.projectId, { action: "milestone", milestoneId: f.milestoneId, name: "Rename only gate", reason: "Clarify wording" }]] as const)
    await writeSettlementForm(f.session, await f.prepare(module, targetId, fields));
  assert.equal((await f.delivery.getContract(f.ws, f.contractId))?.signedAt?.getTime(), precise.getTime());
  assert.equal((await f.delivery.getProject(f.ws, f.projectId))?.endsAt?.getTime(), precise.getTime());
  const gate = (await f.delivery.listMilestones(f.ws, f.projectId))[0]!;
  assert.equal(gate.dueAt?.getTime(), precise.getTime()); assert.equal(gate.completedAt?.getTime(), precise.getTime());
  assert.equal(gate.acceptance?.at.getTime(), precise.getTime()); assert.equal(gate.acceptance?.recordedBySub, "prior-member");
});

test("contract edits freeze parents and lines reuse native arithmetic and product identity", async () => {
  const f = fixture(), edit = await f.prepare("contract", f.contractId, { action: "edit", name: "Signed equipment" });
  assert.deepEqual(await writeSettlementForm(f.session, edit), { kind: "contract", id: f.contractId });
  assert.equal((await f.delivery.getContract(f.ws, f.contractId))?.name, "Signed equipment");
  const line = f.contract.lines[0]!;
  const patch = await f.prepare("contract", f.contractId, { action: "line", lineId: line.id, quantity: 3, unitPrice: 12.35 });
  await writeSettlementForm(f.session, patch);
  assert.equal((await f.delivery.getContract(f.ws, f.contractId))?.lines[0]?.amount, 37.05);
  await assert.rejects(f.prepare("contract", f.contractId, { action: "line", lineId: line.id, productId: randomUUID(), quantity: 1 }), /invalid_form_relation/);
  await assert.rejects(f.prepare("contract", f.contractId, { action: "edit", currency: "USD" }), /currency_mismatch/);
  assert.throws(() => validateSettlementFields("contract", { action: "edit", accountId: f.customerId }), /form_action_fields_mixed/);
  assert.throws(() => validateSettlementFields("contract", { action: "line", renewedFromContractId: f.contractId }), /form_action_fields_mixed/);
});

test("new contract/project/instalment writes use explicit creates and real same-customer relations", async () => {
  const f = fixture();
  const contract = await f.prepare("contract", null, { action: "create", contractNo: "CON-NEW", name: "New contract", accountId: f.customerId, opportunityId: f.dealId, totalAmount: 120, currency: "CNY", status: "draft", noticeDays: 30 });
  const savedContract = await writeSettlementForm(f.session, contract);
  assert.equal(savedContract?.kind, "contract");
  const project = await f.prepare("project", null, { action: "create", projectNo: "PRJ-NEW", name: "New delivery", accountId: f.customerId, opportunityId: f.dealId, currency: "CNY", engagementType: "one_off" });
  const savedProject = await writeSettlementForm(f.session, project);
  assert.equal(savedProject?.kind, "project");
  const instalment = await f.prepare("instalment", null, { action: "create", projectId: f.projectId, milestoneId: f.milestoneId, plannedAmount: 150, currency: "CNY" });
  assert.equal((await writeSettlementForm(f.session, instalment))?.kind, "instalment");
  await assert.rejects(f.prepare("contract", null, { ...contract.fields, contractNo: "WRONG", opportunityId: f.hiddenDealId }), /invalid_form_relation/);
  await assert.rejects(f.prepare("instalment", null, { ...instalment.fields, currency: "USD" }), /currency_mismatch/);
  await assert.rejects(f.prepare("instalment", null, { ...instalment.fields, milestoneId: randomUUID() }), /instalment_gate_not_found/);
  await assert.rejects(f.prepare("contract", f.contractId, contract.fields), /new_target_required/);
  await assert.rejects(f.prepare("contract", null, { action: "edit", name: "No target" }), /saved_target_required/);
});

test("milestone edits carry frozen baseline, append reasons and attribute customer acceptance to current member", async () => {
  const f = fixture();
  await assert.rejects(f.prepare("project", f.projectId, { action: "milestone", milestoneId: f.milestoneId, dueAt: "2027-01-15" }), /reason_required/);
  const form = await f.prepare("project", f.projectId, { action: "milestone", milestoneId: f.milestoneId, dueAt: "2027-01-15", reason: "Customer accepted the revised date", status: "done", completedAt: "2026-12-05", acceptanceAt: "2026-12-06", acceptanceBy: "Customer lead" });
  await writeSettlementForm(f.session, form);
  const milestone = (await f.delivery.listMilestones(f.ws, f.projectId))[0]!;
  assert.equal(milestone.baselineDueAt?.toISOString().slice(0, 10), "2026-12-31");
  assert.equal(milestone.acceptance?.recordedBySub, "alice"); assert.equal((await f.delivery.listMilestoneChanges(f.ws, f.projectId)).length, 1);
  await assert.rejects(f.prepare("project", f.projectId, { action: "milestone", milestoneId: f.milestoneId, sequence: 2 }), /invalid_form_relation/);
  await assert.rejects(f.prepare("project", f.projectId, { action: "milestone", milestoneId: randomUUID(), name: "Foreign" }), /invalid_form_relation/);
  await assert.rejects(f.prepare("project", f.projectId, { action: "milestone", sequence: 1, name: "Cannot silently replace gate", status: "pending" }), /invalid_form_relation/);
});

test("the project contract explains the real existing-milestone requirements before drafting", async () => {
  const f = fixture(), bindings = businessBindings(f.session, f.source);
  const contract = await bindings.contract("project");
  assert.match(contract.notes!, /milestoneId/);
  assert.match(contract.notes!, /reason/);
  assert.match(contract.notes!, /completedAt/);
  await f.delivery.upsertMilestone(f.ws, f.projectId, { ...f.milestone, dueAt: null, baselineDueAt: null });
  const fields = { action: "milestone", milestoneId: f.milestoneId, sequence: 1, dueAt: "2026-12-10", status: "done", completedAt: "2026-12-08" };
  await assert.rejects(f.prepare("project", f.projectId, fields), /change_reason_required/);
  const before = await f.source({ kind: "project", id: f.projectId });
  const prepared = await f.prepare("project", f.projectId, { ...fields, reason: "Customer confirmed the revised delivery plan" });
  assert.equal(prepared.fields.milestoneId, f.milestoneId); assert.equal(prepared.fields.reason, "Customer confirmed the revised delivery plan");
  assert.deepEqual(await f.source({ kind: "project", id: f.projectId }), before);
});

test("an exact project contract reads only that scoped target and its action without enumerating unrelated directories", async () => {
  const f = fixture(), bindings = businessBindings(f.session, f.source);
  f.accounts.listAccounts = async () => { assert.fail("exact target must not list customers"); };
  f.pipeline.listOpportunities = async () => { assert.fail("exact target must not list opportunities"); };
  f.delivery.listProjects = async () => { assert.fail("exact target must not list projects"); };
  f.delivery.listContracts = async () => { assert.fail("exact target must not list contracts"); };
  f.delivery.listMilestones = async () => { assert.fail("milestones use their bounded detail query"); };
  for (const action of ["milestone", "edit", "cancel"] as const) {
    const result = await bindings.contract("project", { targetId: f.projectId, action });
    const config = result.configuration as Record<string, unknown>;
    assert.deepEqual(config.actions, [action]);
    assert.equal(config.targetScoped, true);
    assert.deepEqual(config.target, { id: f.projectId, name: f.project.name, currency: "CNY", status: "active" });
    assert.deepEqual(Object.keys(config.actionFields as object), [action]);
    assert.ok(result.fields.includes("action")); assert.ok(!result.fields.includes("accountId"));
    for (const unrelated of ["accounts", "opportunities", "projects", "contracts", "products"]) assert.ok(!Object.hasOwn(config.vocabulary as object, unrelated));
    if (action === "milestone") {
      assert.deepEqual(config.milestoneQuery, { kind: "project", id: f.projectId, section: "milestones", limit: 20 });
      assert.match(String((config.milestoneRules as Record<string, unknown>).reason), /user-provided reason/);
    }
  }
});

test("exact project configuration refuses hidden and mismatched parents, foreign workspaces, unsupported actions and missing permissions", async () => {
  const f = fixture(), bindings = businessBindings(f.session, f.source), selection = { targetId: f.projectId, action: "milestone" as const };
  await assert.rejects(bindings.contract("project", { ...selection, targetId: f.hiddenProjectId }), /source_unavailable/);
  await assert.rejects(businessBindings({ ...f.session, workspaceId: randomUUID() }, f.source).contract("project", selection), /source_unavailable/);
  await assert.rejects(bindings.contract("contract", selection), /invalid_form_fields/);
  await assert.rejects(bindings.contract("project", { ...selection, action: "create" } as never), /invalid_form_fields/);
  await assert.rejects(bindings.contract("project", { ...selection, targetId: "invalid" }), /invalid_form_fields/);
  const permissions = new Set(f.session.authz.permissions); permissions.delete("delivery.write");
  await assert.rejects(businessBindings({ ...f.session, authz: { ...f.session.authz, permissions } }, f.source).contract("project", selection), /permission_denied/);
  const otherCustomer = (await f.accounts.getAccount(f.ws, f.hiddenCustomerId))!;
  f.accounts.seed({ accounts: [{ ...otherCustomer, ownerSub: "alice" }] });
  f.delivery.seed({ projects: [{ ...f.project, accountId: f.hiddenCustomerId }] });
  await assert.rejects(bindings.contract("project", selection), /source_unavailable/);
});

test("settlement transition requires actual received amount and exact native lifecycle; risky actions require confirmation", async () => {
  const f = fixture();
  await assert.rejects(f.prepare("instalment", f.instalmentId, { action: "transition", to: "settled" }), /invalid_form_fields/);
  const form = await f.prepare("instalment", f.instalmentId, { action: "transition", to: "settled", actualAmount: 98, at: "2026-12-06" });
  assert.equal(settlementFormRequiresConfirmation(form), true);
  assert.deepEqual(await writeSettlementForm(f.session, form), { kind: "instalment", id: f.instalmentId });
  const saved = (await f.delivery.listInstalments(f.ws, f.projectId))[0]!;
  assert.deepEqual(saved.actualAmount, { amount: 98, currency: "CNY" }); assert.equal(saved.settledAt?.toISOString().slice(0, 10), "2026-12-06");
  await assert.rejects(f.prepare("instalment", f.instalmentId, { action: "transition", to: "overdue" }), /illegal_transition/);
  await assert.rejects(f.prepare("project", f.projectId, { action: "cancel" }), /project_has_receipts/);
  for (const fields of [{ action: "transition", to: "settled", currency: "USD", actualAmount: 98 }, { action: "transition", to: "written_off", actualAmount: 98 }, { action: "transition", to: "settled", actualAmount: -1 }, { action: "create", projectId: f.projectId, milestoneId: f.milestoneId, dueAt: "2026-02-30" }]) assert.throws(() => validateSettlementFields("instalment", fields));
});

test("renewal creates a true successor, outcome stays append-only, and configuration candidates obey exact parents", async () => {
  const f = fixture(), catalog = await settlementFormReviewCatalog(f.session, f.form("instalment", f.instalmentId, { action: "transition", to: "settled", actualAmount: 100 }));
  assert.deepEqual(catalog?.vocabulary.revenueStatuses?.map(item => (item as { id: string }).id), ["settled", "overdue", "written_off"]);
  assert.ok(!JSON.stringify(catalog).includes("Hidden")); assert.equal(catalog?.vocabulary.projects?.length, 1);
  const lost = await f.prepare("contract", f.contractId, { action: "renewal_outcome", eventType: "lost", reason: "Customer moved to internal service" });
  assert.equal(settlementFormRequiresConfirmation(lost), true); await writeSettlementForm(f.session, lost);
  const renew = await f.prepare("contract", null, { action: "renew", parentContractId: f.contractId, contractNo: "CON-NEXT", name: "Equipment next term", accountId: f.customerId, opportunityId: f.dealId, totalAmount: 120, currency: "CNY", status: "active", noticeDays: 30, termStart: "2027-01-01", termEnd: "2027-12-31" });
  const saved = await writeSettlementForm(f.session, renew);
  assert.equal((await f.delivery.getContract(f.ws, saved!.id))?.renewedFromContractId, f.contractId);
  assert.deepEqual((await f.delivery.getContract(f.ws, f.contractId))?.events.map(item => item.eventType), ["lost", "renewed"]);
  assert.ok(renew.sources.some(item => item.kind === "contract" && item.id === f.contractId));
  await assert.rejects(f.prepare("contract", null, { ...renew.fields, contractNo: "CON-DUP" }), /already_renewed/);
});
