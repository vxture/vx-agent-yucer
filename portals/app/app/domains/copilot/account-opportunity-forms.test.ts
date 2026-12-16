import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { afterEach, test } from "node:test";
import type { AppSession } from "../../(app)/lib/session";
import { PERM_CODES } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { InMemoryAccountStore, type AccountRecord, type ContactRecord } from "../account/store";
import { InMemoryFieldStore } from "../account/field-store";
import { InMemoryPipelineStore, type OpportunityRecord } from "../pipeline/store";
import { DEFAULT_STAGE_DEFINITIONS } from "../pipeline/lib/stage";
import { InMemoryCatalogStore } from "../catalog/store";
import { InMemoryStrategyStore } from "../strategy/store";
import { setCatalogStore, setFieldStore, setStrategyStore } from "../shared/registry";
import { accessSource, businessBindings } from "../../api/copilot/tasks/business";
import { prepareAccountOpportunityForm } from "./account-opportunity-forms";
import { writeBusinessForm } from "./execution-domain";
import { executionRisk, needsExecutionConfirmation } from "./execution-policy";
import { fieldsFor, formHref, mergeForm } from "./lib/business-form";
import type { TaskObject, TaskSource } from "./lib/task-contract";

afterEach(() => { setCatalogStore(null); setFieldStore(null); setStrategyStore(null); });
function fixture() {
  const workspaceId = randomUUID(), accountId = randomUUID(), otherAccountId = randomUUID(), opportunityId = randomUUID(), otherOpportunityId = randomUUID();
  const account = new InMemoryAccountStore(), pipeline = new InMemoryPipelineStore(), field = new InMemoryFieldStore();
  setCatalogStore(new InMemoryCatalogStore()); setFieldStore(field); setStrategyStore(new InMemoryStrategyStore());
  const customer: AccountRecord = { id: accountId, workspaceId, accountNo: "ACC-1", name: "Customer original", region: null, province: null,
    industryId: null, industry: null, customerTypeId: null, customerType: null, customerSizeId: null, customerSize: null, customerNatureId: null,
    customerNature: null, segmentId: null, ownerSub: "owner", healthScore: 70, status: "active", tier: "key", creditCode: null, website: null, employeeCount: 120, parentId: null };
  const contact = { id: randomUUID(), workspaceId, accountId, name: "Buyer", status: "active", title: "Manager" } as ContactRecord;
  const foreign = { ...contact, id: randomUUID(), accountId: otherAccountId, name: "Other buyer" };
  account.seed({ accounts: [customer, { ...customer, id: otherAccountId, accountNo: "ACC-2", name: "Other customer" }], contacts: [contact, foreign] });
  const deal = { id: opportunityId, workspaceId, opportunityNo: "OPP-1", name: "Equipment pilot", accountId, ownerSub: "owner", requirement: "Original requirement",
    stage: "qualify", status: "open", forecastCategory: "pipeline", amount: { amount: 900, currency: "USD" }, currency: "USD", probability: 10,
    expectedCloseAt: new Date("2099-12-31"), closedAt: null, customerBudget: 1800, contractTypeId: null, businessFormId: null,
    sourceProjectId: null, campaignId: randomUUID(), territoryId: null, planId: null, createdAt: new Date("2026-01-01") } as OpportunityRecord;
  pipeline.seed([deal, { ...deal, id: otherOpportunityId, opportunityNo: "OPP-2", name: "Separate service assistant" }], {
    stageDefinitions: DEFAULT_STAGE_DEFINITIONS.map(stage => ({ ...stage, id: randomUUID(), workspaceId, stageCode: stage.code })),
  });
  const session = { workspaceId, user: { sub: "owner" }, scope: { kind: "workspace" }, authz: { permissions: new Set(PERM_CODES) },
    entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: workspaceId, product: "yucer", tier: "enterprise" }, stores: { account: () => account, pipeline: () => pipeline } } as unknown as AppSession;
  const access = accessSource(session);
  const source = async (object: TaskObject): Promise<TaskSource | null> => {
    if (object.kind === "access") return access;
    const row = object.kind === "account" ? await account.getAccount(session.workspaceId, object.id) : object.kind === "opportunity" ? await pipeline.getOpportunity(session.workspaceId, object.id) : null;
    return row ? { ...object, version: JSON.stringify(row) } : null;
  };
  const bindings = businessBindings(session, source);
  return { session, account, pipeline, field, customer, deal, contact, foreign, opportunityId, otherOpportunityId, accountId, otherAccountId, access, source, bindings };
}

test("account editing uses actual baseline and updates only native basic fields", async () => {
  const f = fixture(), form = mergeForm(null, "account", f.accountId, { name: "Customer refined", employeeCount: 125 });
  const prepared = await f.bindings.prepare(form);
  assert.equal(prepared.baseline?.name, "Customer original"); assert.equal(prepared.baseline?.employeeCount, 120);
  assert.ok(prepared.baseVersion); assert.ok(prepared.sources.some(source => source.kind === "account" && source.id === f.accountId));
  assert.deepEqual(await writeBusinessForm(f.session, prepared, "save", randomUUID()), { kind: "account", id: f.accountId });
  const saved = await f.account.getAccount(f.session.workspaceId, f.accountId);
  assert.equal(saved?.name, "Customer refined"); assert.equal(saved?.employeeCount, 125);
  assert.equal(saved?.tier, "key"); assert.equal(saved?.ownerSub, "owner"); assert.equal(saved?.parentId, null);
  for (const fields of [{ tier: "strategic" }, { plan: {} }, { parentId: f.otherAccountId }, { childLinks: [] }])
    await assert.rejects(f.bindings.prepare(mergeForm(null, "account", f.accountId, fields)), /account_edit_field_not_registered/);
  assert.match(formHref(prepared, randomUUID(), "customer"), /^\/copilot\?task=.*&form=customer$/);
});

test("commercial edits preserve currency, attribution, forecast ownership and the other opportunity", async () => {
  const f = fixture(), prepared = await f.bindings.prepare(mergeForm(null, "opportunity", f.opportunityId,
    { action: "edit", name: "Reviewed equipment pilot", amount: 1200, customerBudget: 2400, expectedCloseAt: "2099-11-30" }));
  assert.equal(prepared.baseline?.amount, 900); assert.equal(prepared.baseline?.name, f.deal.name);
  const result = await writeBusinessForm(f.session, prepared, "save", randomUUID());
  assert.deepEqual(result, { kind: "opportunity", id: f.opportunityId });
  const saved = await f.pipeline.getOpportunity(f.session.workspaceId, f.opportunityId), untouched = await f.pipeline.getOpportunity(f.session.workspaceId, f.otherOpportunityId);
  assert.deepEqual(saved?.amount, { amount: 1200, currency: "USD" }); assert.equal(saved?.customerBudget, 2400);
  assert.equal(saved?.expectedCloseAt?.toISOString().slice(0, 10), "2099-11-30"); assert.equal(saved?.accountId, f.accountId);
  assert.equal(saved?.campaignId, f.deal.campaignId); assert.equal(saved?.ownerSub, "owner"); assert.equal(saved?.stage, "qualify");
  assert.equal(untouched?.amount?.amount, 900); assert.equal(untouched?.customerBudget, 1800);
  assert.match(formHref(prepared, randomUUID(), "price"), /^\/copilot\?task=.*&form=price$/);
  await assert.rejects(writeBusinessForm(f.session, prepared, "publish", randomUUID()), /operation_not_registered/);
});

test("opportunity action contracts reject mixed commands, attribution, invalid dates and switching the draft action", () => {
  for (const fields of [{ action: "edit", accountId: randomUUID() }, { action: "edit", forecastCategory: "commit" },
    { action: "advance", amount: 10, to: "discover" }, { action: "commitment", to: "discover" }, { action: "edit", amount: -1 },
    { action: "edit", customerBudget: Infinity }, { action: "edit", expectedCloseAt: "2026-02-30" }, { action: "commitment", dueAt: "2026-02-30" },
    { action: "edit", ownerSub: "other" }, { action: "edit", currency: "CNY" }]) assert.throws(() => fieldsFor("opportunity", fields));
  const form = mergeForm(null, "opportunity", randomUUID(), { action: "edit", name: "Human correction" }, true);
  assert.equal(mergeForm(form, "opportunity", form.targetId, { name: "Model overwrite" }).fields.name, "Human correction");
  assert.throws(() => mergeForm(form, "opportunity", form.targetId, { action: "advance", to: "discover" }), /form_action_changed/);
});

test("forward stage changes are always confirmed and append the native journal with current exit checks", async () => {
  const f = fixture(), form = await f.bindings.prepare(mergeForm(null, "opportunity", f.opportunityId, { action: "advance", to: "discover", reason: "Buyer agreed to investigate requirements" }));
  assert.equal(form.baseline?.to, "qualify"); assert.ok((form.baseline?.context as { exitCheck?: unknown }).exitCheck);
  assert.equal(executionRisk(form, "save"), "destructive");
  for (const mode of ["ask_always", "ask_high_risk", "autonomous"] as const) assert.equal(needsExecutionConfirmation(mode, executionRisk(form, "save")), true);
  await writeBusinessForm(f.session, form, "save", randomUUID());
  assert.equal((await f.pipeline.getOpportunity(f.session.workspaceId, f.opportunityId))?.stage, "discover");
  const events = await f.pipeline.listStageEvents(f.session.workspaceId, f.opportunityId);
  assert.equal(events.length, 1); assert.equal(events[0]?.actorSub, "owner"); assert.ok(events[0]?.exitCheck);
  for (const to of ["won", "lost", "qualify", "discover"])
    await assert.rejects(f.bindings.prepare(mergeForm(null, "opportunity", f.opportunityId, { action: "advance", to })), /stage_action_not_registered/);
});

test("commitments derive account/opportunity and owner, reject another customer's contacts, and never modify the other deal", async () => {
  const f = fixture(), prepared = await f.bindings.prepare(mergeForm(null, "opportunity", f.opportunityId,
    { action: "commitment", statement: "Send the equipment samples", direction: "we_owe", dueAt: "2099-12-01", counterpartContactId: f.contact.id }));
  await writeBusinessForm(f.session, prepared, "save", randomUUID());
  const rows = await f.field.listCommitments(f.session.workspaceId, { opportunityId: f.opportunityId });
  assert.equal(rows.length, 1); assert.equal(rows[0]?.accountId, f.accountId); assert.equal(rows[0]?.ownerSub, "owner");
  assert.equal(rows[0]?.createdBySub, "owner"); assert.equal(rows[0]?.counterpartContactId, f.contact.id);
  assert.equal((await f.field.listCommitments(f.session.workspaceId, { opportunityId: f.otherOpportunityId })).length, 0);
  await assert.rejects(f.bindings.prepare(mergeForm(null, "opportunity", f.opportunityId,
    { action: "commitment", statement: "Wrong person", direction: "they_owe", dueAt: "2099-12-01", counterpartContactId: f.foreign.id })), /invalid_form_relation/);
});

test("preparation is read-only, refuses stale/racing sources and rechecks permissions on native writes", async () => {
  const f = fixture();
  f.account.upsertIndustry = async () => { throw Error("must_not_seed_industry"); };
  f.account.upsertCustomerType = async () => { throw Error("must_not_seed_type"); };
  f.account.upsertCustomerSize = async () => { throw Error("must_not_seed_size"); };
  f.account.upsertCustomerNature = async () => { throw Error("must_not_seed_nature"); };
  f.pipeline.upsertStageDefinition = async () => { throw Error("must_not_seed_stage"); };
  f.pipeline.upsertContractType = async () => { throw Error("must_not_seed_contract_type"); };
  f.pipeline.upsertBusinessForm = async () => { throw Error("must_not_seed_business_form"); };
  await f.bindings.prepare(mergeForm(null, "account", f.accountId, { name: "No seeding" }));
  const prepared = await f.bindings.prepare(mergeForm(null, "opportunity", f.opportunityId, { action: "edit", amount: 1000 }));
  await f.bindings.prepare(mergeForm(null, "opportunity", f.opportunityId, { action: "advance", to: "discover" }));
  await assert.rejects(f.bindings.prepare({ ...prepared, baseVersion: "obsolete" }), /source_changed/);
  let calls = 0;
  await assert.rejects(prepareAccountOpportunityForm(f.session, mergeForm(null, "account", f.accountId, { name: "Racing snapshot" }),
    async object => { const ref = await f.source(object); return ref && object.kind === "account" && ++calls > 1 ? { ...ref, version: "changed" } : ref; }, f.access), /source_changed/);
  const denied = { ...f.session, authz: { ...f.session.authz, permissions: new Set<never>() } };
  await assert.rejects(writeBusinessForm(denied, prepared, "save", randomUUID()), /permission/);
  const other = { ...f.session, workspaceId: randomUUID() };
  await assert.rejects(writeBusinessForm(other, prepared, "save", randomUUID()), /not_found/);
});

test("name-only registration lookup examines the full authorized list and returns a compact existing-customer link",async()=>{
  const f=fixture();
  const fillers=Array.from({length:25},(_,i)=>({...f.customer,id:randomUUID(),name:`Other company ${i}`,accountNo:`ACC-${i+10}`}));
  f.account.seed({accounts:[...fillers,f.customer]});
  const lookup=await f.bindings.registration("  CUSTOMER ORIGINAL ");
  assert.equal(lookup.matchedCount,1);assert.equal(lookup.limited,false);
  assert.deepEqual(lookup.records,[{id:f.accountId,name:f.customer.name,accountNo:f.customer.accountNo,href:`/account/${f.accountId}`}]);
  assert.ok(lookup.sources.some(source=>source.kind==="account"&&source.id===f.accountId));
  assert.doesNotMatch(JSON.stringify(lookup),/Other company|employeeCount|creditCode|contacts/);
  assert.equal((await f.bindings.registration("Customer original subsidiary")).matchedCount,0,"a similar name is not the same company");
});

test("registration lookup remains scoped, permission checked and bounded when multiple records match",async()=>{
  const f=fixture();
  const {scopeAccountStore}=await import("../../authz/scoped-stores");
  const duplicates=Array.from({length:7},(_,i)=>({...f.customer,id:randomUUID(),ownerSub:"another-owner",accountNo:`ACC-DUP-${i}`}));
  f.account.seed({accounts:[f.customer,...duplicates,{...f.customer,id:randomUUID(),workspaceId:randomUUID(),name:"SECRET FOREIGN"}]});
  const all=await f.bindings.registration(f.customer.name);assert.equal(all.matchedCount,8);assert.equal(all.records.length,5);assert.equal(all.limited,true);
  f.session.scope={kind:"own",sub:"owner",accountIds:[f.accountId]};
  f.session.stores.account=()=>scopeAccountStore(f.account,f.session.scope);
  const own=await f.bindings.registration(f.customer.name);assert.equal(own.matchedCount,1);assert.equal(own.records[0]!.id,f.accountId);
  assert.equal((await f.bindings.registration("SECRET FOREIGN")).matchedCount,0);
  f.session.authz.permissions=new Set();await assert.rejects(f.bindings.registration(f.customer.name),/permission_denied/);
});

test("a changed customer cannot acquire a fresh lookup version while returning an obsolete name",async()=>{
  const f=fixture(),list=f.account.listAccounts.bind(f.account);
  f.account.listAccounts=async(...args)=>{
    const rows=await list(...args);
    await f.account.updateAccount(f.session.workspaceId,f.accountId,{name:"Changed after list"});
    return rows;
  };
  await assert.rejects(f.bindings.registration(f.customer.name),/source_changed/);
});

test("name-only registration leaves unknown facts empty without loading optional vocabularies",async()=>{
  const f=fixture();
  for(const key of ["listIndustries","listCustomerTypes","listCustomerSizes","listCustomerNatures","listMarketDivisions"] as const)
    f.account[key]=async()=>assert.fail("an empty optional field has no vocabulary dependency");
  assert.equal((await f.bindings.registration("Unregistered company")).matchedCount,0);
  const form=await f.bindings.prepare(mergeForm(null,"account",null,{name:"Unregistered company"}));
  assert.deepEqual(form.fields,{name:"Unregistered company"});assert.equal(form.targetId,null);assert.equal(form.baseVersion,null);
});


test("basic customer edits read only changed nonempty classification choices and still validate new selections",async()=>{
  const f=fixture();
  for(const key of ["listIndustries","listCustomerTypes","listCustomerSizes","listCustomerNatures"] as const)
    f.account[key]=async()=>assert.fail("unrelated optional classification should not be read");
  const prepared=await f.bindings.prepare(mergeForm(null,"account",f.accountId,{employeeCount:150}));
  await writeBusinessForm(f.session,prepared,"save",randomUUID());
  assert.equal((await f.account.getAccount(f.session.workspaceId,f.accountId))?.employeeCount,150);
  let sizes=0;const sizeId=randomUUID();f.account.listCustomerSizes=async()=>{sizes++;return [];};
  await assert.rejects(f.bindings.prepare(mergeForm(null,"account",f.accountId,{customerSizeId:sizeId})),/invalid_form_configuration/);
  assert.equal(sizes,1);
});
