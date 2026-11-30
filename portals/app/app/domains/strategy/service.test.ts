import { test } from "node:test";
import assert from "node:assert/strict";
import { EMPTY_ENTITLEMENT, type Entitlement } from "../../entitlement/types";
import { permissionsForRoles, type RoleCode } from "../../authz/catalog";
import { money } from "../shared/money";
import { unwrap } from "../shared/result";
import { InMemoryCatalogStore } from "../catalog/store";
import { InMemoryStrategyStore, type CampaignRecord, type ExecutionRecord, type PlanRecord } from "./store";
import {
  campaignReturn,
  createPlan,
  editPlan,
  listSegments,
  strategyDiagnosticSnapshots,
  upsertSegment,
  removeSegment,
  createCampaign,
  editCampaign,
  removeExecution,
  upsertExecution,
  listPlans,
  transitionCampaign,
  transitionPlan,
  type StrategyContext,
} from "./service";

const WS = "ws_1";
const AT = new Date("2026-08-15T00:00:00Z");

function plan(over: Partial<PlanRecord> = {}): PlanRecord {
  return {
    id: "plan_1",
    workspaceId: WS,
    planNo: "PLAN-1",
    name: "2026 H2 GTM",
    period: "2026H2",
    objective: null,
    ownerSub: "usr_cro",
    solutionIds: [],
    status: "draft",
    approvedAt: null,
    ...over,
  };
}

function campaign(over: Partial<CampaignRecord> = {}): CampaignRecord {
  return {
    id: "camp_1",
    workspaceId: WS,
    campaignNo: "CAMP-1",
    name: "Q3 Outbound",
    planId: "plan_1",
    segmentId: null,
    channel: "outbound",
    budgetAmount: money(200_000),
    ownerSub: "usr_mkt",
    startsAt: AT,
    endsAt: null,
    status: "running",
    currency: "CNY",
    ...over,
  };
}

const exec = (status: ExecutionRecord["status"], id = "e1"): ExecutionRecord & { workspaceId: string } => ({
  id,
  campaignId: "camp_1",
  title: "outreach",
  actionType: "outreach",
  assigneeSub: null,
  dueAt: null,
  status,
  workspaceId: WS,
});

function ctx(role: RoleCode, tier: Entitlement["tier"], store = new InMemoryStrategyStore()): StrategyContext {
  return {
    workspaceId: WS,
    sub: "usr_me",
    holder: { permissions: new Set(permissionsForRoles([role])) },
    entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: WS, product: "yucer", tier },
    store,
    memberDirectory: { listMembers: async () => [{sub:"usr_cro",displayName:"Owner",status:"active"}] },
  };
}

// --- D1 plan lifecycle ------------------------------------------------------

test("strategy is a business-tier capability", async () => {
  const store = new InMemoryStrategyStore();
  store.seed({ plans: [plan()] });
  assert.equal((await listPlans(ctx("sales_leader", "pro", store))).ok, false);
  assert.equal(unwrap(await listPlans(ctx("sales_leader", "business", store))).length, 1);
});

test("approving stamps the moment, and later moves do not re-stamp it", async () => {
  const store = new InMemoryStrategyStore();
  store.seed({ plans: [plan()] });
  const c = ctx("sales_leader", "business", store);

  unwrap(await transitionPlan(c, "plan_1", "approved", { at: AT }));
  assert.equal((await store.getPlan(WS, "plan_1"))?.approvedAt?.getTime(), AT.getTime());

  unwrap(await transitionPlan(c, "plan_1", "active"));
  assert.equal(
    (await store.getPlan(WS, "plan_1"))?.approvedAt?.getTime(),
    AT.getTime(),
    "the original approval stamp survives",
  );
});

test("a running plan cannot be sent back to draft", async () => {
  const store = new InMemoryStrategyStore();
  store.seed({ plans: [plan({ status: "active", approvedAt: AT })] });
  const r = await transitionPlan(ctx("sales_leader", "business", store), "plan_1", "draft");
  assert.equal(r.ok === false && r.violations[0].code, "illegal_transition");
});

test("a marketing manager may EDIT a plan but not approve it", async () => {
  // strategy.approve (incr/0002) goes to sales_leader alone. A marketing
  // manager authors and revises the plan; committing the sales organisation to
  // it is not theirs to do.
  const store = new InMemoryStrategyStore();
  store.seed({ plans: [plan({ status: "approved" })] });
  assert.ok(
    (await transitionPlan(ctx("marketing_manager", "business", store), "plan_1", "active")).ok,
    "editing is still theirs",
  );

  const store2 = new InMemoryStrategyStore();
  store2.seed({ plans: [plan()] });
  const r = await transitionPlan(ctx("marketing_manager", "business", store2), "plan_1", "approved");
  assert.equal(r.ok === false && r.violations[0].code, "permission_denied");
  assert.equal((await store2.getPlan(WS, "plan_1"))?.status, "draft", "nothing was signed off");
});

test("a rep may not touch a plan at all", async () => {
  const store = new InMemoryStrategyStore();
  store.seed({ plans: [plan()] });
  const r = await transitionPlan(ctx("sales_rep", "business", store), "plan_1", "approved");
  assert.equal(r.ok === false && r.violations[0].code, "permission_denied");
});

// --- D3 campaign lifecycle --------------------------------------------------

test("a campaign with pending work cannot be completed", async () => {
  // Otherwise demand generation is marked done that never happened.
  const store = new InMemoryStrategyStore();
  store.seed({ campaigns: [campaign()], executions: [exec("done", "a"), exec("pending", "b")] });
  const r = await transitionCampaign(ctx("marketing_manager", "business", store), "camp_1", "completed");
  assert.equal(r.ok === false && r.violations[0].code, "executions_outstanding");
});

test("explicitly skipped work does not block completion", async () => {
  // Skipping is a decision; pending is an omission.
  const store = new InMemoryStrategyStore();
  store.seed({ campaigns: [campaign()], executions: [exec("done", "a"), exec("skipped", "b")] });
  assert.ok((await transitionCampaign(ctx("marketing_manager", "business", store), "camp_1", "completed")).ok);
});

test("a completed campaign is terminal", async () => {
  const store = new InMemoryStrategyStore();
  store.seed({ campaigns: [campaign({ status: "completed" })] });
  const r = await transitionCampaign(ctx("marketing_manager", "business", store), "camp_1", "running");
  assert.equal(r.ok === false && r.violations[0].code, "illegal_transition");
});

test("an inverted window is refused before the status even moves", async () => {
  const store = new InMemoryStrategyStore();
  store.seed({ campaigns: [campaign({ startsAt: AT, endsAt: new Date(AT.getTime() - 1) })] });
  const r = await transitionCampaign(ctx("marketing_manager", "business", store), "camp_1", "paused");
  assert.equal(r.ok === false && r.violations[0].code, "window_inverted");
});

// --- The join the whole product rests on ------------------------------------

test("campaign return is measured against WON revenue, not pipeline", async () => {
  // A campaign that generated unclosed pipeline has returned nothing yet, and
  // reporting it as if it had is how spend gets justified twice.
  const store = new InMemoryStrategyStore();
  store.seed({
    campaigns: [campaign({ budgetAmount: money(200_000) })],
    attributed: {
      [`${WS}|camp_1`]: [
        { id: "o1", amount: money(600_000), status: "won" },
        { id: "o2", amount: money(900_000), status: "open" },
        { id: "o3", amount: money(100_000), status: "lost" },
      ],
    },
  });
  const r = unwrap(await campaignReturn(ctx("marketing_manager", "business", store), "camp_1"));

  assert.equal(r.attributedCount, 3);
  assert.equal(r.wonCount, 1);
  assert.equal(r.attributedAmount?.amount, 1_600_000, "everything attributed");
  assert.equal(r.wonAmount?.amount, 600_000, "only the won subset");
  assert.equal(r.returnOnBudget, 3, "600k won against 200k budget");
});

test("no budget yields a null return rather than a divide by zero", async () => {
  const store = new InMemoryStrategyStore();
  store.seed({
    campaigns: [campaign({ budgetAmount: null })],
    attributed: { [`${WS}|camp_1`]: [{ id: "o1", amount: money(500_000), status: "won" }] },
  });
  const r = unwrap(await campaignReturn(ctx("marketing_manager", "business", store), "camp_1"));
  assert.equal(r.returnOnBudget, null);
  assert.equal(r.wonAmount?.amount, 500_000);
});

test("a campaign that produced nothing reports zeroes, not an error", async () => {
  const store = new InMemoryStrategyStore();
  store.seed({ campaigns: [campaign()] });
  const r = unwrap(await campaignReturn(ctx("marketing_manager", "business", store), "camp_1"));
  assert.equal(r.attributedCount, 0);
  assert.equal(r.wonAmount?.amount, 0);
  assert.equal(r.returnOnBudget, 0);
});

test("campaign execution reporting is business-tier", async () => {
  const store = new InMemoryStrategyStore();
  store.seed({ campaigns: [campaign()] });
  const r = await campaignReturn(ctx("marketing_manager", "starter", store), "camp_1");
  assert.equal(r.ok === false && r.violations[0].code, "feature_not_in_tier");
});

test("campaigns never cross a workspace boundary", async () => {
  const store = new InMemoryStrategyStore();
  store.seed({ campaigns: [campaign({ workspaceId: "ws_other" })] });
  const r = await campaignReturn(ctx("marketing_manager", "business", store), "camp_1");
  assert.equal(r.ok === false && r.violations[0].code, "not_found");
});

// --- Creating a plan, which nothing could do until now (TD-016) --------------

const newPlan = {
  planNo: "PLAN-2027H1",
  name: "Enterprise push",
  period: "2027H1",
  objective: null as string | null,
  ownerSub: null as string | null,
};

test("a viewer may read plans and may not create one", async () => {
  // viewer holds strategy.read and not strategy.write - the pair that pins this
  // to the WRITE action rather than to any strategy access.
  const c = ctx("viewer", "business");
  assert.equal((await listPlans(c)).ok, true, "reading is allowed");
  const r = await createPlan(c, newPlan);
  assert.equal(r.ok === false && r.violations[0]!.code, "permission_denied");
});

test("a created plan is a draft with no approval stamp", async () => {
  // The state and the timestamp move together, and only the transition writes
  // them. A plan that arrived already approved would have an approval nobody
  // performed.
  const store = new InMemoryStrategyStore();
  const made = unwrap(await createPlan(ctx("sales_leader", "business", store), newPlan));
  assert.equal(made.status, "draft");
  assert.equal(made.approvedAt, null);
});

test("a duplicate plan number is refused by name, not by a unique index", async () => {
  const store = new InMemoryStrategyStore();
  const c = ctx("sales_leader", "business", store);
  unwrap(await createPlan(c, newPlan));
  const again = await createPlan(c, newPlan);
  assert.equal(again.ok === false && again.violations[0]!.code, "plan_no_taken");
  assert.equal((await store.listPlans(WS)).length, 1, "and no second row");
});

test("the same number in ANOTHER workspace is free", async () => {
  // plan_no is unique per workspace, not globally. Refusing it across tenants
  // would leak one workspace's numbering into another's.
  const store = new InMemoryStrategyStore();
  unwrap(await createPlan(ctx("sales_leader", "business", store), newPlan));
  const other = { ...ctx("sales_leader", "business", store), workspaceId: "ws_other" };
  assert.equal((await createPlan(other, newPlan)).ok, true);
});

test("a created plan is immediately in the list the page reads", async () => {
  const store = new InMemoryStrategyStore();
  const c = ctx("sales_leader", "business", store);
  unwrap(await createPlan(c, newPlan));
  const listed = unwrap(await listPlans(c));
  assert.equal(listed.some((p) => p.planNo === "PLAN-2027H1"), true);
});

// --- The lock whose key did not exist (TD-016) -------------------------------

test("finishing the outstanding execution is what lets a campaign complete", async () => {
  // The whole point, end to end. Before this verb existed the second half was
  // unreachable: canCompleteCampaign refused while anything was outstanding and
  // nothing could settle an item, so a campaign with one pending row could
  // never be completed by anyone.
  const store = new InMemoryStrategyStore();
  store.seed({
    campaigns: [campaign({ id: "camp_1", status: "running" })],
    executions: [
      { id: "e1", workspaceId: WS, campaignId: "camp_1", title: "a", actionType: "outreach", assigneeSub: null, dueAt: null, status: "done" },
      { id: "e2", workspaceId: WS, campaignId: "camp_1", title: "b", actionType: "event", assigneeSub: null, dueAt: null, status: "pending" },
    ],
  });
  const c = ctx("marketing_manager", "business", store);

  const blocked = await transitionCampaign(c, "camp_1", "completed");
  assert.equal(blocked.ok === false && blocked.violations[0]!.code, "executions_outstanding");

  unwrap(await upsertExecution(c, "camp_1", {
    id: "e2",
    title: "b",
    actionType: "event",
    assigneeSub: null,
    dueAt: null,
    status: "skipped",
  }));

  assert.equal((await transitionCampaign(c, "camp_1", "completed")).ok, true);
});

test("execution deletion refuses another campaign and retains ended activity history", async () => {
  const store = new InMemoryStrategyStore();
  store.seed({
    campaigns: [
      campaign({ id: "camp_1", status: "running" }),
      campaign({ id: "camp_2", status: "running" }),
      campaign({ id: "camp_3", status: "completed" }),
      campaign({ id: "camp_4", status: "cancelled" }),
    ],
    executions: [
      { id: "e1", workspaceId: WS, campaignId: "camp_1", title: "a", actionType: "outreach", assigneeSub: null, dueAt: null, status: "pending" },
      { id: "e3", workspaceId: WS, campaignId: "camp_3", title: "c", actionType: "outreach", assigneeSub: null, dueAt: null, status: "done" },
      { id: "e4", workspaceId: WS, campaignId: "camp_4", title: "d", actionType: "outreach", assigneeSub: null, dueAt: null, status: "pending" },
    ],
  });
  const c = ctx("marketing_manager", "business", store);
  const wrong = await removeExecution(c, "camp_2", "e1");
  assert.equal(wrong.ok === false && wrong.violations[0]!.code, "not_found");
  assert.equal((await store.listExecutions(WS, "camp_1")).length, 1);
  const frozen = await removeExecution(c, "camp_3", "e3");
  assert.equal(frozen.ok === false && frozen.violations[0]!.code, "campaign_completed");
  const cancelled = await removeExecution(c, "camp_4", "e4");
  assert.equal(cancelled.ok === false && cancelled.violations[0]!.code, "campaign_completed");
  assert.equal((await store.listExecutions(WS, "camp_4")).length, 1);
  unwrap(await removeExecution(c, "camp_1", "e1"));
  assert.equal((await store.listExecutions(WS, "camp_1")).length, 0);
});

test("a viewer may read a campaign and may not write its executions", async () => {
  const store = new InMemoryStrategyStore();
  store.seed({ campaigns: [campaign({ id: "camp_1", status: "running" })] });
  const r = await upsertExecution(ctx("viewer", "business", store), "camp_1", {
    ...({ id: null, title: "x", actionType: "outreach", assigneeSub: null, dueAt: null, status: "pending" } as const),
  });
  assert.equal(r.ok === false && r.violations[0]!.code, "permission_denied");
});

test("an execution id from ANOTHER campaign is not found, and does not move", async () => {
  const store = new InMemoryStrategyStore();
  store.seed({
    campaigns: [campaign({ id: "camp_1", status: "running" }), campaign({ id: "camp_2", status: "running" })],
    executions: [
      { id: "e1", workspaceId: WS, campaignId: "camp_1", title: "a", actionType: "outreach", assigneeSub: null, dueAt: null, status: "pending" },
    ],
  });
  const c = ctx("marketing_manager", "business", store);
  const r = await upsertExecution(c, "camp_2", {
    id: "e1",
    title: "moved",
    actionType: "outreach",
    assigneeSub: null,
    dueAt: null,
    status: "done",
  });
  assert.equal(r.ok === false && r.violations[0]!.code, "not_found");
  const still = await store.listExecutions(WS, "camp_1");
  assert.equal(still[0]!.status, "pending", "and the item stays where it was, unchanged");
});

test("campaignReturn hands back the rows its progress is computed from", async () => {
  // They were always loaded and always discarded. The panel needs them, and
  // adding a second read would let the two answers drift.
  const store = new InMemoryStrategyStore();
  store.seed({
    campaigns: [campaign({ id: "camp_1", status: "running" })],
    executions: [
      { id: "e1", workspaceId: WS, campaignId: "camp_1", title: "a", actionType: "outreach", assigneeSub: null, dueAt: null, status: "done" },
    ],
  });
  const view = unwrap(await campaignReturn(ctx("marketing_manager", "business", store), "camp_1"));
  assert.equal(view.executions.length, 1);
  assert.equal(view.executions.length, view.progress.total);
});

// --- market segments -------------------------------------------------------

const SEG = {
  segmentCode: "ENTERPRISE",
  name: "Large enterprise",
  priority: 1,
  status: "active" as const,
  criteria: { industries: [], regions: [] },
};

test("a segment can be created, and then read back", async () => {
  const c = ctx("sales_leader", "business");
  assert.equal(unwrap(await upsertSegment(c, SEG)).segmentCode, "ENTERPRISE");
  const rows = unwrap(await listSegments(c));
  assert.deepEqual(rows.map((r) => r.segmentCode), ["ENTERPRISE"]);
});

test("size criteria survive the service boundary on create and edit", async () => {
  const c = ctx("sales_leader", "business");
  unwrap(await upsertSegment(c, { ...SEG, criteria: { industries: [], regions: [], sizes: [" large ", "large", ""] } }));
  assert.deepEqual(unwrap(await listSegments(c))[0].criteria.sizes, ["large"]);
  unwrap(await upsertSegment(c, { ...SEG, criteria: { industries: [], regions: [], sizes: ["small"] } }));
  assert.deepEqual(unwrap(await listSegments(c))[0].criteria.sizes, ["small"]);
});

test("editing finds the row by its CODE and leaves the code alone", async () => {
  // The anchor accounts point at. A second upsert with the same code must edit
  // the row rather than add a second one, or every account carrying that string
  // becomes ambiguous.
  const c = ctx("sales_leader", "business");
  await upsertSegment(c, SEG);
  await upsertSegment(c, { ...SEG, name: "Enterprise, renamed", priority: 5 });
  const rows = unwrap(await listSegments(c));
  assert.equal(rows.length, 1, "same code must not create a second segment");
  assert.equal(rows[0].name, "Enterprise, renamed");
  assert.equal(rows[0].segmentCode, "ENTERPRISE");
});

test("a viewer may read segments and may not write one", async () => {
  // The only pair that pins the gate. viewer holds strategy.read and not
  // strategy.write, so a read-yes/write-no result proves the write gate is the
  // write gate and not the read one.
  const store = new InMemoryStrategyStore();
  const reader = ctx("viewer", "business", store);
  assert.ok((await listSegments(reader)).ok, "viewer should read segments");
  const denied = await upsertSegment(reader, SEG);
  assert.equal(denied.ok, false);
  assert.equal(denied.ok ? "" : denied.violations[0].code, "permission_denied");
});

test("strategies in the same period can reuse one market with independent approaches", async () => {
  const c = ctx("sales_leader", "business");
  const definition = unwrap(await upsertSegment(c, { ...SEG, criteria: {
    industries: ["retail"], regions: [], customerNeed: "  Stock accuracy  ", expectedOutcome: "  Less manual reconciliation  ",
  } }));
  assert.equal(definition.criteria.expectedOutcome, "Less manual reconciliation");
  const originalName = definition.name;
  const focus = { segmentId: definition.id, intent: "focus" as const, approach: " Expand in retail " };
  const first = unwrap(await createPlan(c, { ...newPlan, targetMarkets: [focus] }));
  const second = unwrap(await createPlan(c, { ...newPlan, planNo: "SECOND", targetMarkets: [
    { ...focus, intent: "validate", approach: "Test with partners" },
  ] }));
  assert.equal(first.period, second.period);
  assert.notEqual(first.id, second.id);
  assert.equal(first.targetMarkets?.[0].approach, "Expand in retail");
  assert.equal(second.targetMarkets?.[0].intent, "validate");
  assert.equal(first.targetMarkets?.[0].criteria.customerNeed, "Stock accuracy");
  assert.equal(first.targetMarkets?.[0].criteria.expectedOutcome, "Less manual reconciliation");

  unwrap(await upsertSegment(c, { ...SEG, name: "New library name", criteria: { industries: ["logistics"], regions: [] } }));
  unwrap(await editPlan(c, first.id, { ...EDIT, targetMarkets: [{ ...focus, approach: "Visit retail" }] }));
  assert.equal((await c.store.getPlan(WS, first.id))?.targetMarkets?.[0].marketName, originalName);
  assert.deepEqual((await c.store.getPlan(WS, first.id))?.targetMarkets?.[0].criteria.industries, ["retail"]);
  assert.equal((await c.store.getPlan(WS, first.id))?.targetMarkets?.[0].criteria.expectedOutcome, "Less manual reconciliation");
  assert.equal((await c.store.listSegments(WS))[0].criteria.expectedOutcome, undefined);
  assert.equal((await c.store.getPlan(WS, second.id))?.targetMarkets?.[0].approach, "Test with partners");

  const remove = await removeSegment(c, { segmentId: definition.id, accountsCarrying: 0 });
  assert.equal(!remove.ok && remove.violations[0].code, "segment_in_use");
  unwrap(await editPlan(c, first.id, { ...EDIT, targetMarkets: [] }));
  assert.equal((await c.store.getPlan(WS, first.id))?.targetMarkets?.length, 0);
  assert.equal((await c.store.getPlan(WS, second.id))?.targetMarkets?.length, 1);
});

test("only active local markets can be added and only active catalogue solutions can be attached", async () => {
  const catalog = new InMemoryCatalogStore();
  const c = { ...ctx("sales_leader", "business"), catalog };
  const local = unwrap(await upsertSegment(c, SEG));
  const retired = unwrap(await upsertSegment(c, { ...SEG, segmentCode: "RETIRED", status: "retired" }));
  const foreign = await c.store.upsertSegment("other", SEG);
  const target = { segmentId: local.id, intent: "focus" as const, approach: null };
  for (const segmentId of [retired.id, foreign.id, "missing"]) {
    const result = await createPlan(c, { ...newPlan, targetMarkets: [{ ...target, segmentId }] });
    assert.equal(!result.ok && result.violations[0].code, "market_not_selectable");
  }
  const ref = { id: "target-sol", workspaceId: WS, solutionCode: "S2", name: "Retail", summary: null, scenario: null, status: "active" as const, sortOrder: 1 };
  catalog.seed({ solutions: [ref] });
  const first = unwrap(await createPlan(c, { ...newPlan, targetMarkets: [{ ...target, solutionIds: [ref.id, ref.id] }] }));
  catalog.seed({ solutions: [{ ...ref, status: "retired" }] });
  const result = await createPlan(c, { ...newPlan, planNo: "SECOND", targetMarkets: [{ ...target, solutionIds: [ref.id] }] });
  assert.equal(!result.ok && result.violations[0].code, "solution_not_selectable");
  const edited = unwrap(await editPlan(c, first.id, { ...EDIT, targetMarkets: [{ ...target, approach: "Follow up" }] }));
  assert.deepEqual(edited.targetMarkets?.[0].solutionIds, [ref.id]);
});

test("draft relation saves preserve basic fields, other markets, saved criteria and solution links", async () => {
  const catalog = new InMemoryCatalogStore();
  catalog.seed({ solutions: [{ id: "sol", workspaceId: WS, solutionCode: "S", name: "Retail", summary: null, scenario: null, status: "active", sortOrder: 1 }] });
  const c = { ...ctx("sales_leader", "business"), catalog };
  const first = unwrap(await upsertSegment(c, SEG));
  const second = unwrap(await upsertSegment(c, { ...SEG, segmentCode: "SECOND" }));
  const third = unwrap(await upsertSegment(c, { ...SEG, segmentCode: "THIRD" }));
  const p = unwrap(await createPlan(c, { ...newPlan, solutionIds: ["sol"], targetMarkets: [
    { segmentId: first.id, intent: "focus", approach: "First", solutionIds: ["sol"] },
    { segmentId: second.id, intent: "validate", approach: "Second" },
  ] }));
  unwrap(await editPlan(c, p.id, { ...EDIT, name: "Latest name", period: "2027", objective: "Latest direction" }));
  unwrap(await upsertSegment(c, { ...SEG, criteria: { industries: ["logistics"], regions: [] } }));
  const focusTarget = ({solutionIds: _ids, ...t}: NonNullable<PlanRecord["targetMarkets"]>[number]) => t;
  const fields = { ...EDIT, name: "Latest name", period: "2027", objective: "Latest direction" };
  unwrap(await editPlan(c, p.id, { ...fields, targetMarkets: [focusTarget(p.targetMarkets![0]), {segmentId:second.id,intent:"focus",approach:"New approach"}] }));
  const changed = (await c.store.getPlan(WS, p.id))!;
  assert.equal(changed.name, "Latest name");assert.equal(changed.period, "2027");assert.equal(changed.objective, "Latest direction");
  assert.deepEqual(changed.solutionIds, ["sol"]);
  assert.deepEqual(changed.targetMarkets?.[0], p.targetMarkets?.[0]);
  assert.equal(changed.targetMarkets?.[1].approach, "New approach");
  unwrap(await editPlan(c, p.id, { ...fields, targetMarkets: [focusTarget(p.targetMarkets![0]), {segmentId:second.id,intent:"focus",approach:"New approach",solutionIds:["sol"]}] }));
  assert.deepEqual((await c.store.getPlan(WS, p.id))?.targetMarkets?.[1].solutionIds, ["sol"]);
  unwrap(await editPlan(c, p.id, { ...fields, targetMarkets: [focusTarget(p.targetMarkets![0]), {segmentId:third.id,intent:"focus",approach:null}] }));
  const linked = (await c.store.getPlan(WS, p.id))!;
  assert.deepEqual(linked.targetMarkets?.map(t => t.segmentId), [first.id, third.id]);
  assert.deepEqual(linked.targetMarkets?.[0], p.targetMarkets?.[0]);
  unwrap(await editPlan(c, p.id, { ...fields, solutionIds: [] }));
  assert.deepEqual((await c.store.getPlan(WS, p.id))?.targetMarkets, linked.targetMarkets);
});

test("draft editor preserves hidden links, rejects foreign markets, and saves links with basics", async () => {
  const store = new InMemoryStrategyStore();
  const c = ctx("sales_leader", "business", store);
  const m = unwrap(await upsertSegment(c, SEG));
  store.seed({plans:[plan({targetMarkets:[{segmentId:m.id,marketName:m.name,criteria:m.criteria,intent:"focus",approach:null,solutionIds:["hidden"]}]})]});
  const deniedCatalog = {...c,holder:{permissions:new Set([...c.holder.permissions].filter(p=>p!=="catalog.read"))}};
  const target = {segmentId:m.id,intent:"validate" as const,approach:"Keep existing links"};
  const edited = unwrap(await editPlan(deniedCatalog,"plan_1",{...EDIT,targetMarkets:[target]}));
  assert.deepEqual(edited.targetMarkets?.[0].solutionIds,["hidden"]);
  assert.equal(edited.name,EDIT.name);
  assert.equal((await editPlan(deniedCatalog,"plan_1",{...EDIT,targetMarkets:[]})).ok,false);
  const foreign = await store.upsertSegment("other",SEG);
  assert.equal((await editPlan(c,"plan_1",{...EDIT,targetMarkets:[{...target,segmentId:foreign.id}]})).ok,false);
});


test("segments come back in priority order", async () => {
  const c = ctx("sales_leader", "business");
  await upsertSegment(c, { ...SEG, segmentCode: "SMB", priority: 9 });
  await upsertSegment(c, { ...SEG, segmentCode: "ENTERPRISE", priority: 1 });
  assert.deepEqual(
    unwrap(await listSegments(c)).map((r) => r.segmentCode),
    ["ENTERPRISE", "SMB"],
  );
});

test("market defaults copy once, deduplicate and remain independently editable", async () => {
  const catalog = new InMemoryCatalogStore();
  const c = { ...ctx("sales_leader", "business"), catalog };
  const ref = { id: "default-sol", workspaceId: WS, solutionCode: "DEF", name: "Retail", summary: null, scenario: null, status: "active" as const, sortOrder: 1 };
  catalog.seed({ solutions: [ref] });
  const market = unwrap(await upsertSegment(c, { ...SEG, solutionIds: [ref.id, ref.id] }));
  assert.deepEqual(market.solutionIds, [ref.id]);
  const target = { segmentId: market.id, intent: "focus" as const, approach: null };
  const first = unwrap(await createPlan(c, { ...newPlan, targetMarkets: [target] }));
  assert.deepEqual(first.targetMarkets?.[0].solutionIds, [ref.id]);
  assert.deepEqual(first.solutionIds, [], "market supply is not copied into shared supply");

  unwrap(await upsertSegment(c, { ...SEG, name: "Library revised" }));
  assert.deepEqual((await c.store.listSegments(WS))[0].solutionIds, [ref.id], "omission preserves library links");
  unwrap(await upsertSegment(c, { ...SEG, solutionIds: [] }));
  assert.deepEqual((await c.store.getPlan(WS, first.id))?.targetMarkets?.[0].solutionIds, [ref.id]);
  const second = unwrap(await createPlan(c, { ...newPlan, planNo: "NEW-DEFAULTS", targetMarkets: [target] }));
  assert.deepEqual(second.targetMarkets?.[0].solutionIds, []);

  unwrap(await upsertSegment(c, { ...SEG, solutionIds: [ref.id] }));
  unwrap(await editPlan(c, first.id, { ...EDIT, targetMarkets: [{ ...target, solutionIds: [] }] }));
  unwrap(await editPlan(c, first.id, { ...EDIT, targetMarkets: [target] }));
  assert.deepEqual((await c.store.getPlan(WS, first.id))?.targetMarkets?.[0].solutionIds, [], "cleared strategy links never re-inherit on edit");
  assert.deepEqual((await c.store.listSegments(WS))[0].solutionIds, [ref.id]);
});

test("market defaults enforce catalogue access, local scope and active-only inheritance", async () => {
  const catalog = new InMemoryCatalogStore();
  const c = { ...ctx("sales_leader", "business"), catalog };
  const ref = { id: "local-sol", workspaceId: WS, solutionCode: "LOCAL", name: "Retail", summary: null, scenario: null, status: "active" as const, sortOrder: 1 };
  catalog.seed({ solutions: [ref, { ...ref, id: "foreign-sol", workspaceId: "other" }] });
  const market = unwrap(await upsertSegment(c, { ...SEG, solutionIds: [ref.id] }));
  const foreign = await upsertSegment(c, { ...SEG, name: "Must not save", solutionIds: ["foreign-sol"] });
  assert.equal(!foreign.ok && foreign.violations[0].code, "solution_not_selectable");
  assert.equal((await c.store.listSegments(WS))[0].name, SEG.name);
  const denied = { ...c, holder: { permissions: new Set([...c.holder.permissions].filter(p => p !== "catalog.read")) } };
  assert.equal((await upsertSegment(denied, { ...SEG, solutionIds: [] })).ok, false);
  assert.equal((await createPlan(denied, { ...newPlan, targetMarkets: [{ segmentId: market.id, intent: "focus", approach: null }] })).ok, false);
  catalog.seed({ solutions: [{ ...ref, status: "retired" }] });
  const next = unwrap(await createPlan(c, { ...newPlan, targetMarkets: [{ segmentId: market.id, intent: "focus", approach: null }] }));
  assert.deepEqual(next.targetMarkets?.[0].solutionIds, [], "new adoption skips retired defaults");
  assert.deepEqual((await c.store.listSegments(WS))[0].solutionIds, [ref.id], "historical default remains visible until deliberately removed");
});

// --- editing a plan ---------------------------------------------------------

const EDIT = {
  name: "2026 H2 GTM, revised",
  period: "2026Q4",
  objective: "win back the mid-market",
  ownerSub: "usr_cro",
};

test("strategy saves only selectable solutions and preserves a retired reference until it is removed", async () => {
  const catalog = new InMemoryCatalogStore();
  const solution = { id: "sol-1", workspaceId: WS, solutionCode: "S1", name: "Retail", summary: null, scenario: null, status: "active" as const, sortOrder: 1 };
  const other = { ...solution, id: "sol-other", workspaceId: "other" };
  const retired = { ...solution, id: "sol-retired", status: "retired" as const };
  catalog.seed({ solutions: [solution, other, retired] });
  const c = { ...ctx("sales_leader", "business"), catalog };
  for (const id of [other.id, retired.id]) {
    const refused = await createPlan(c, { ...newPlan, solutionIds: [id] });
    assert.equal(!refused.ok && refused.violations[0].code, "solution_not_selectable");
  }
  const p = unwrap(await createPlan(c, { ...newPlan, solutionIds: [solution.id, solution.id] }));
  assert.deepEqual((await c.store.getPlan(WS, p.id))?.solutionIds, [solution.id]);
  catalog.seed({ solutions: [{ ...solution, status: "retired" }] });
  unwrap(await editPlan(c, p.id, EDIT));
  unwrap(await editPlan(c, p.id, { ...EDIT, solutionIds: [solution.id] }));
  assert.deepEqual((await c.store.getPlan(WS, p.id))?.solutionIds, [solution.id]);
  unwrap(await editPlan(c, p.id, { ...EDIT, solutionIds: [] }));
  assert.deepEqual((await c.store.getPlan(WS, p.id))?.solutionIds, []);
});

test("strategy edit permission cannot read or alter links without catalog permission", async () => {
  const store = new InMemoryStrategyStore();
  store.seed({ plans: [plan({ solutionIds: ["hidden"] })] });
  const base = ctx("sales_leader", "business", store);
  const c = { ...base, holder: { permissions: new Set([...base.holder.permissions].filter(p => p !== "catalog.read")) } };
  unwrap(await editPlan(c, "plan_1", EDIT));
  const refused = await editPlan(c, "plan_1", { ...EDIT, solutionIds: [] });
  assert.equal(!refused.ok && refused.violations[0].code, "permission_denied");
  assert.deepEqual((await base.store.getPlan(WS, "plan_1"))?.solutionIds, ["hidden"]);
});

test("editing changes the four columns the DDL grants", async () => {
  const store = new InMemoryStrategyStore();
  store.seed({ plans: [plan()] });
  const c = ctx("sales_leader", "business", store);

  unwrap(await editPlan(c, "plan_1", EDIT));
  const after = await store.getPlan(WS, "plan_1");
  assert.equal(after?.name, "2026 H2 GTM, revised");
  assert.equal(after?.period, "2026Q4");
  assert.equal(after?.objective, "win back the mid-market");
});

// The anchor and the lifecycle are the two things an edit must not reach.
test("an edit cannot move the number or the status", async () => {
  const store = new InMemoryStrategyStore();
  store.seed({ plans: [plan()] });
  const c = ctx("sales_leader", "business", store);

  unwrap(await editPlan(c, "plan_1", EDIT));
  const after = await store.getPlan(WS, "plan_1");
  assert.equal(after?.planNo, "PLAN-1", "the number is the anchor and has no UPDATE grant");
  assert.equal(after?.status, "draft", "an edit is not a second door into the lifecycle");
  assert.equal(after?.approvedAt, null);
});

test("a settled plan is not rewritten - the lifecycle is the way out", async () => {
  for (const status of ["approved", "active", "closed", "archived"] as const) {
    const store = new InMemoryStrategyStore();
    store.seed({ plans: [plan({ status, approvedAt: AT })] });
    const r = await editPlan(ctx("sales_leader", "business", store), "plan_1", EDIT);
    assert.equal(r.ok === false && r.violations[0].code, "plan_settled", status);
  }
});

test("an empty name or period is refused by name, not by the database", async () => {
  const store = new InMemoryStrategyStore();
  store.seed({ plans: [plan()] });
  const c = ctx("sales_leader", "business", store);
  const noName = await editPlan(c, "plan_1", { ...EDIT, name: "  " });
  assert.equal(noName.ok === false && noName.violations[0].code, "name_required");
  const noPeriod = await editPlan(c, "plan_1", { ...EDIT, period: "" });
  assert.equal(noPeriod.ok === false && noPeriod.violations[0].code, "period_required");
});

test("editing needs the write permission, and a rep does not have it", async () => {
  const store = new InMemoryStrategyStore();
  store.seed({ plans: [plan()] });
  assert.equal((await editPlan(ctx("sales_rep", "business", store), "plan_1", EDIT)).ok, false);
});

test("a plan in another workspace reads as not found", async () => {
  const store = new InMemoryStrategyStore();
  store.seed({ plans: [plan({ workspaceId: "ws_other" })] });
  const r = await editPlan(ctx("sales_leader", "business", store), "plan_1", EDIT);
  assert.equal(r.ok === false && r.violations[0].code, "not_found");
});

test("战略诊断 snapshots: read through the store, newest first, behind strategy.plan.view", async () => {
  const store = new InMemoryStrategyStore();
  const trusted = { version: 2 as const, kind: "criteria" as const, comparisonKey: "a".repeat(64), assignedAccounts: 1, incompleteAccounts: 0, unpricedOpen: 0, unpricedWon: 0, undatedWon: 0, excludedCurrencyDeals: 0 };
  const territoryBasis = { version: 2 as const, kind: "published_plan" as const, comparisonKey: "b".repeat(64), planId: "p", revisionId: "r", revisionVersion: 1, lineKey: "line", periodStart: "2026-07-01", periodEnd: "2026-10-01", incompleteDeals: 0, excludedCurrencyDeals: 0 };
  const at = (d: string) => new Date(d);
  await store.appendSegmentCoverageSnapshot(WS, { segmentId: "seg_1", snapshotedAt: at("2026-08-01"), matchedAccountCount: 3, openPipelineAmount: 100, wonAmount: 0, currency: "CNY", basis: trusted });
  await store.appendSegmentCoverageSnapshot(WS, { segmentId: "seg_1", snapshotedAt: at("2026-08-08"), matchedAccountCount: 4, openPipelineAmount: 150, wonAmount: 10, currency: "CNY", basis: trusted });
  await store.appendSegmentCoverageSnapshot("ws_other", { segmentId: "seg_x", snapshotedAt: at("2026-08-09"), matchedAccountCount: 9, openPipelineAmount: 1, wonAmount: 0, currency: "CNY", basis: trusted });
  await store.appendTerritoryAttainmentSnapshot(WS, { territoryId: "ter_1", period: "2026Q3", snapshotedAt: at("2026-08-08"), targetAmount: 1000, attainedAmount: 400, currency: "CNY", basis: territoryBasis });

  await store.appendSegmentCoverageSnapshot(WS, { segmentId: "legacy", snapshotedAt: at("2026-08-10"), matchedAccountCount: 999, openPipelineAmount: 999, wonAmount: 999, currency: "CNY" });
  const r = unwrap(await strategyDiagnosticSnapshots(ctx("sales_leader", "business", store), 10));
  assert.deepEqual(r.segments.map((s) => s.matchedAccountCount), [4, 3], "newest first, and another workspace's row stays out");
  assert.equal(r.territories.length, 1);
  assert.equal(unwrap(await strategyDiagnosticSnapshots(ctx("sales_leader", "business", store), 1)).segments.length, 1, "the limit holds");
  assert.equal(unwrap(await strategyDiagnosticSnapshots(ctx("sales_leader", "business", store), 10, at("2026-08-07"))).segments.length, 1, "window applies before pagination");
  assert.equal((await store.listSegmentCoverageSnapshots(WS, 10)).length, 3, "legacy remains available to raw audit reads");
  // The same two gates as the plan list: a tier without the feature is refused.
  assert.equal((await strategyDiagnosticSnapshots(ctx("sales_leader", "pro", store))).ok, false);
});

// --- Creating and editing a campaign -----------------------------------------

const DRAFT = {
  campaignNo: "CAMP-9",
  name: "Autumn webinar",
  planId: "plan_1",
  segmentId: null,
  channel: "webinar",
  budgetAmount: 30_000,
  currency: "CNY",
  ownerSub: "usr_mkt",
  startsAt: AT,
  endsAt: new Date("2026-10-15T00:00:00Z"),
} as const;

test("a campaign is created as a draft, under an active plan, with a number nobody holds", async () => {
  const store = new InMemoryStrategyStore();
  store.seed({ plans: [plan({ status: "active" })] });
  const c = ctx("marketing_manager", "business", store);

  const made = unwrap(await createCampaign(c, { ...DRAFT }));
  assert.equal(made.status, "draft", "the status is not an argument");
  assert.equal(made.budgetAmount?.amount, 30_000);

  const taken = await createCampaign(c, { ...DRAFT });
  assert.equal(taken.ok === false && taken.violations[0]!.code, "campaign_no_taken");
  const noName = await createCampaign(c, { ...DRAFT, campaignNo: "CAMP-10", name: "  " });
  assert.equal(noName.ok === false && noName.violations[0]!.code, "name_required");
  const inverted = await createCampaign(c, { ...DRAFT, campaignNo: "CAMP-11", endsAt: new Date("2026-07-01T00:00:00Z") });
  assert.equal(inverted.ok === false && inverted.violations[0]!.code, "window_inverted");
  const broke = await createCampaign(c, { ...DRAFT, campaignNo: "CAMP-12", budgetAmount: -1 });
  assert.equal(broke.ok === false && broke.violations[0]!.code, "budget_negative");
});

test("only an active plan takes a new campaign, and an id from nowhere is not a link", async () => {
  const store = new InMemoryStrategyStore();
  store.seed({ plans: [plan({ status: "draft" })] });
  const c = ctx("marketing_manager", "business", store);
  const early = await createCampaign(c, { ...DRAFT });
  assert.equal(early.ok === false && early.violations[0]!.code, "plan_not_accepting");
  const ghost = await createCampaign(c, { ...DRAFT, planId: "plan_x" });
  assert.equal(ghost.ok === false && ghost.violations[0]!.code, "plan_not_found");
  const seg = await createCampaign(c, { ...DRAFT, planId: null, segmentId: "seg_x" });
  assert.equal(seg.ok === false && seg.violations[0]!.code, "segment_not_found");
});

test("a new campaign-market pairing must use the selected strategy, while an existing pairing stays editable", async () => {
  const store = new InMemoryStrategyStore();
  const one = await store.upsertSegment(WS, SEG);
  const two = await store.upsertSegment(WS, { ...SEG, segmentCode: "OTHER" });
  store.seed({
    plans: [plan({ status: "active", targetMarkets: [{ segmentId: one.id, marketName: one.name,
      criteria: one.criteria, intent: "focus", approach: null, solutionIds: [] }] })],
    campaigns: [campaign({ id: "existing", status: "running", segmentId: two.id })],
  });
  const c = ctx("marketing_manager", "business", store);
  const refused = await createCampaign(c, { ...DRAFT, segmentId: two.id });
  assert.equal(!refused.ok && refused.violations[0].code, "segment_not_in_strategy");
  assert.equal(unwrap(await createCampaign(c, { ...DRAFT, segmentId: one.id })).segmentId, one.id);
  const { campaignNo: _number, ...fields } = DRAFT;
  unwrap(await editCampaign(c, "existing", { ...fields, segmentId: two.id }));
});

test("a campaign is edited while it lives - and not once it completed or was cancelled", async () => {
  const store = new InMemoryStrategyStore();
  store.seed({
    plans: [plan({ status: "closed" })],
    campaigns: [campaign({ id: "camp_a", status: "running" }), campaign({ id: "camp_b", campaignNo: "CAMP-2", status: "completed" })],
  });
  const c = ctx("marketing_manager", "business", store);
  const { campaignNo: _no, ...fields } = DRAFT;
  // It keeps the plan it already hangs under even though that plan has closed.
  unwrap(await editCampaign(c, "camp_a", { ...fields, name: "Renamed", planId: "plan_1" }));
  assert.equal((await store.getCampaign(WS, "camp_a"))?.name, "Renamed");
  assert.equal((await store.getCampaign(WS, "camp_a"))?.campaignNo, "CAMP-1", "the number never moves");
  const settled = await editCampaign(c, "camp_b", { ...fields });
  assert.equal(settled.ok === false && settled.violations[0]!.code, "campaign_settled");
  const missing = await editCampaign(c, "camp_zz", { ...fields });
  assert.equal(missing.ok === false && missing.violations[0]!.code, "not_found");
  const viewer = await editCampaign(ctx("viewer", "business", store), "camp_a", { ...fields });
  assert.equal(viewer.ok === false && viewer.violations[0]!.code, "permission_denied");
});


test("creator comes from the caller and cannot be changed through a content edit", async () => {
  const c = ctx("sales_leader", "business");
  const p = unwrap(await createPlan(c, {...newPlan, createdBySub: "spoofed"} as typeof newPlan));
  assert.equal(p.createdBySub, c.sub);
  unwrap(await editPlan(c, p.id, {...EDIT, createdBySub: "spoofed"} as typeof EDIT));
  assert.equal((await c.store.getPlan(WS, p.id))?.createdBySub, c.sub);
});

test("owner selection is scoped to active workspace members and directory failures retain the draft", async () => {
  const c = ctx("sales_leader", "business");
  c.memberDirectory = {listMembers: async ws => {assert.equal(ws, WS);return [{sub:"active",displayName:"A",status:"active"},{sub:"departed",displayName:"D",status:"inactive"}];}};
  for(const ownerSub of ["departed", "foreign", "arbitrary text"]) {
    const r = await createPlan(c, {...newPlan, ownerSub});
    assert.equal(!r.ok && r.violations[0].code, "owner_not_selectable");
  }
  const p = unwrap(await createPlan(c, {...newPlan, ownerSub:"active"}));
  c.memberDirectory = {listMembers: async () => {throw Error("offline");}};
  unwrap(await editPlan(c, p.id, {...EDIT, ownerSub:"active"}));
  const r = await editPlan(c, p.id, {...EDIT, ownerSub:"different"});
  assert.equal(!r.ok && r.violations[0].code, "member_directory_unavailable");
  assert.equal((await c.store.getPlan(WS,p.id))?.ownerSub,"active");
  c.memberDirectory = undefined;
  assert.equal((await editPlan(c,p.id,{...EDIT,ownerSub:"different"})).ok,false);
});

test("approval locks direct relation writes and a concurrent draft save is refused", async () => {
  const store = new InMemoryStrategyStore();
  store.seed({plans:[plan()]});
  const c = ctx("sales_leader","business",store);
  const draft = await store.getPlan(WS,"plan_1");
  unwrap(await transitionPlan(c,"plan_1","approved"));
  for(const patch of [{solutionIds:[]},{targetMarkets:[]}] as const) {
    const r = await editPlan(c,"plan_1",{...EDIT,...patch});
    assert.equal(!r.ok && r.violations[0].code,"plan_settled");
  }
  assert.equal(await store.updatePlan(WS,draft!.id,{solutionIds:[]}),false);
  assert.equal(await store.updatePlan(WS,draft!.id,{period:"2027"}),false);
  assert.equal((await transitionPlan(c,"plan_1","draft")).ok,false);
});


test("campaign revenue stays separate by currency without losing execution progress", async () => {
  const store = new InMemoryStrategyStore();
  store.seed({ campaigns: [campaign()], executions: [exec("done")], attributed: { [`${WS}|camp_1`]: [
    { id: "o1", status: "won", amount: money(100, "CNY") },
    { id: "o2", status: "won", amount: money(20, "USD") },
  ] } });
  const r = unwrap(await campaignReturn(ctx("marketing_manager", "business", store), "camp_1"));
  assert.equal(r.progress.done, 1);
  assert.equal(r.wonAmount, null);
  assert.equal(r.returnOnBudget, null);
  assert.deepEqual(r.wonAmounts, [money(100, "CNY"), money(20, "USD")]);
});
