import { test } from "node:test";
import assert from "node:assert/strict";
import { permissionsForRoles, type RoleCode } from "../../authz/catalog";
import { scopeAccountStore } from "../../authz/scoped-stores";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { unwrap } from "../shared/result";
import { InMemoryAccountStore, type AccountPlanRecord, type AccountPlanTarget, type AccountRecord } from "./store";
import { accountPlanState, accountPlanHistory, closeAccountPlan, reopenAccountPlan, designateAccount, type AccountContext } from "./service";

const WS = "ws_plan";
const NOW = new Date("2026-11-30T12:00:00Z");
function account(): AccountRecord {
  return { id: "acc_1", workspaceId: WS, accountNo: "ACC-1", name: "Acme", industryId: null, industry: null,
    customerTypeId: null, customerType: null, customerSizeId: null, customerSize: null, customerNatureId: null,
    customerNature: null, region: null, province: null, segmentId: null, ownerSub: "usr_me", healthScore: null,
    status: "active", tier: "strategic", creditCode: null, website: null, employeeCount: null, parentId: null };
}
function plan(over: Partial<AccountPlanRecord> = {}): AccountPlanRecord {
  return { id: "apl_1", workspaceId: WS, accountId: "acc_1", period: "2026Q4", targetAmount: 100, contactCadenceDays: 30,
    execCadenceDays: 90, ownerSub: "usr_me", presalesSub: null, deliverySub: null, status: "active", ...over };
}
function ctx(store: InMemoryAccountStore, role: RoleCode = "sales_leader"): AccountContext {
  return { workspaceId: WS, sub: "usr_me", now: NOW,
    holder: { permissions: new Set(permissionsForRoles([role])) },
    entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: WS, product: "yucer", tier: "enterprise" }, store };
}
const code = (r: { ok: boolean; violations?: { code: string }[] }) => r.ok ? null : r.violations![0]!.code;
const target = (row: AccountPlanRecord): AccountPlanTarget => ({ id: row.id, period: row.period, revision: row.revision! });
async function setup(plans = [plan()]) {
  const store = new InMemoryAccountStore(); store.seed({ accounts: [account()], plans });
  return { store, c: ctx(store), row: (await store.getAccountPlanForPeriod(WS, "acc_1", plans[0]?.period ?? ""))! };
}

test("current quarter beats annual spellings and future plans without rewriting any history", async () => {
  for (const period of ["2026Y", "Y2026", "2026"]) {
    const { store, c } = await setup([plan({ id: "annual", period, status: "closed", closeReason: "budget paused" }),
      plan(), plan({ id: "future", period: "2027Q1" }), plan({ id: "unknown", period: "legacy unknown" })]);
    assert.equal(unwrap(await accountPlanState(c, "acc_1"))?.period, "2026Q4");
    assert.equal((await store.getAccountPlan(WS, "acc_1", NOW))?.period, "2026Q4");
    const history = unwrap(await accountPlanHistory(c, "acc_1"));
    assert.equal(history.length, 4);
    assert.equal(history.find(p => p.id === "annual")?.period, period);
    assert.equal(history.find(p => p.id === "annual")?.closeReason, "budget paused");
    assert.equal(history.find(p => p.id === "future")?.status, "active");
  }
});

test("effective selection uses the half-open calendar range and the most specific active period", async () => {
  const { store, c } = await setup([plan({ id: "annual", period: "2026Y" }), plan(),
    plan({ id: "month", period: "2026-11" }), plan({ id: "future", period: "2027Q1" })]);
  assert.equal(unwrap(await accountPlanState(c, "acc_1"))?.period, "2026-11");
  assert.equal((await store.getAccountPlan(WS, "acc_1", new Date("2026-12-01T00:00:00Z")))?.period, "2026Q4");
  assert.equal((await store.getAccountPlan(WS, "acc_1", new Date("2027-01-01T00:00:00Z")))?.period, "2027Q1");
  assert.equal(await store.getAccountPlan(WS, "acc_1", new Date("2028-01-01T00:00:00Z")), null);
});

test("same-range active aliases are explicit conflicts; opaque and future periods stay historical", async () => {
  const { store, c } = await setup([plan({ id: "annual1", period: "2026Y" }), plan({ id: "annual2", period: "Y2026" }), plan()]);
  assert.equal(code(await accountPlanState(c, "acc_1")), "plan_conflict");
  assert.equal(await store.getAccountPlan(WS, "acc_1", NOW), null);
  assert.equal(unwrap(await accountPlanHistory(c, "acc_1")).length, 3);
  const onlyFuture = await setup([plan({ period: "2027Q1" }), plan({ id: "opaque", period: "local unknown" })]);
  assert.equal(unwrap(await accountPlanState(onlyFuture.c, "acc_1")), null);
});

test("close and reopen act on the exact reviewed plan, retaining then clearing its reason", async () => {
  const { store, c, row } = await setup([plan(), plan({ id: "annual", period: "Y2026", status: "closed", closeReason: "old" })]);
  unwrap(await closeAccountPlan(c, "acc_1", "  customer froze its budget  ", target(row)));
  assert.equal(unwrap(await accountPlanState(c, "acc_1")), null);
  const closed = (await store.getAccountPlanForPeriod(WS, "acc_1", row.period))!;
  assert.equal(closed.closeReason, "customer froze its budget");
  assert.notEqual(closed.revision, row.revision);
  unwrap(await reopenAccountPlan(c, "acc_1", target(closed)));
  assert.equal(unwrap(await accountPlanState(c, "acc_1"))?.closeReason, null);
  assert.equal((await store.getAccountPlanForPeriod(WS, "acc_1", "Y2026"))?.closeReason, "old");
});

test("missing, stale and mismatched targets never select another plan; rejected reasons change nothing", async () => {
  const { store, c, row } = await setup();
  for (const wrong of [undefined, {} as AccountPlanTarget, { ...target(row), period: undefined } as unknown as AccountPlanTarget, { ...target(row), id: "missing" }, { ...target(row), period: "Y2026" }, { ...target(row), revision: "stale" }]) {
    assert.equal(code(await closeAccountPlan(c, "acc_1", null, wrong)), "plan_conflict");
    assert.equal(code(await reopenAccountPlan(c, "acc_1", wrong)), "plan_conflict");
  }
  assert.equal(code(await closeAccountPlan(c, "acc_1", "x".repeat(501), target(row))), "plan_reason_too_long");
  assert.equal((await store.getAccountPlan(WS, "acc_1", NOW))?.revision, row.revision);
  unwrap(await closeAccountPlan(c, "acc_1", undefined, target(row)));
  const closed = (await store.getAccountPlanForPeriod(WS, "acc_1", row.period))!;
  assert.equal(closed.closeReason, null);
  assert.equal(code(await closeAccountPlan(c, "acc_1", null, target(closed))), "plan_already_closed");
  assert.equal(code(await reopenAccountPlan(c, "acc_1", target(row))), "plan_conflict");
});

test("editing a closed non-latest period preserves its state, reason and assignments", async () => {
  const { store, c, row } = await setup([plan({ status: "closed", closeReason: "paused", presalesSub: "specialist" }),
    plan({ id: "future", period: "2027Q1", ownerSub: "future-owner" })]);
  unwrap(await designateAccount(c, { accountId: "acc_1", tier: "strategic", plan: { ...row, targetAmount: 250, expectedTarget: target(row) } }));
  const edited = (await store.getAccountPlanForPeriod(WS, "acc_1", row.period))!;
  assert.equal(edited.status, "closed"); assert.equal(edited.closeReason, "paused");
  assert.equal(edited.presalesSub, "specialist"); assert.equal(edited.targetAmount, 250);
  assert.equal((await store.getAccountPlanForPeriod(WS, "acc_1", "2027Q1"))?.ownerSub, "future-owner");
  assert.equal(unwrap(await accountPlanState(c, "acc_1")), null);
});

test("new and changed periods use shared supported formats; unchanged unknown history stays editable", async () => {
  const { store, c, row } = await setup([plan({ period: "unknown fiscal", status: "closed", closeReason: "legacy" })]);
  unwrap(await designateAccount(c, { accountId: "acc_1", tier: "strategic", plan: { ...row, targetAmount: 300, expectedTarget: target(row) } }));
  assert.equal((await store.getAccountPlanForPeriod(WS, "acc_1", "unknown fiscal"))?.closeReason, "legacy");
  for (const period of ["2026Y", "nonsense", "2026Q5", "2026-13"]) {
    assert.equal(code(await designateAccount(c, { accountId: "acc_1", tier: "strategic", plan: { ...row, period } })), "plan_period_invalid");
  }
  unwrap(await designateAccount(c, { accountId: "acc_1", tier: "strategic", plan: { ...row, period: " 2026q4 " } }));
  assert.equal(unwrap(await accountPlanState(c, "acc_1"))?.period, "2026Q4");
  unwrap(await designateAccount(c, { accountId: "acc_1", tier: "strategic", plan: { ...row, period: "2027Q1" } }));
  assert.equal(unwrap(await accountPlanState(c, "acc_1"))?.period, "2026Q4");
});

test("creating an equivalent annual alias is a conflict, preserving all existing identities", async () => {
  const { store, c, row } = await setup([plan({ period: "2026Y" })]);
  assert.equal(code(await designateAccount(c, { accountId: "acc_1", tier: "strategic", plan: { ...row, period: "Y2026" } })), "plan_conflict");
  assert.deepEqual((await store.listAccountPlans(WS, "acc_1")).map(p => p.period), ["2026Y"]);
});

test("concurrent close and edit have one winner and no partial tier or plan update", async () => {
  const { store, c, row } = await setup();
  const results = await Promise.all([
    closeAccountPlan(c, "acc_1", "paused", target(row)),
    designateAccount(c, { accountId: "acc_1", tier: "key", plan: { ...row, targetAmount: 999, expectedTarget: target(row) } }),
  ]);
  assert.equal(results.filter(r => r.ok).length, 1);
  assert.equal(code(results.find(r => !r.ok)!), "plan_conflict");
  const saved = (await store.getAccountPlanForPeriod(WS, "acc_1", row.period))!;
  assert.ok(saved.status === "closed" ? saved.targetAmount === 100 : saved.targetAmount === 999);
  assert.equal((await store.getAccount(WS, "acc_1"))?.tier, saved.status === "closed" ? "strategic" : "key");
});

test("fingerprints cover every plan business field, including staffing and external plan fields", async () => {
  const patches: Partial<AccountPlanRecord>[] = [ { targetAmount: 150 }, { ownerSub: "other" }, { presalesSub: "pre" },
    { deliverySub: "delivery" }, { contactCadenceDays: 7 }, { execCadenceDays: 60 }, { status: "closed" },
    { closeReason: "other" }, { currency: "USD" }, { chainGoal: "new goal" }, { targetLines: "new lines" },
    { updatedAt: new Date("2026-11-29T00:00:00Z") } ];
  for (const patch of patches) {
    const { store, c, row } = await setup(); store.setAccountPlan({ ...row, ...patch });
    assert.equal(code(await closeAccountPlan(c, "acc_1", null, target(row))), "plan_conflict", JSON.stringify(patch));
  }
});

test("reopen and all reads respect permissions, workspace and account scope", async () => {
  const { store, c, row } = await setup([plan(), plan({ id: "annual", period: "Y2026", status: "closed" })]);
  assert.equal(code(await reopenAccountPlan(c, "acc_1", target(row))), "plan_already_active");
  const annual = (await store.getAccountPlanForPeriod(WS, "acc_1", "Y2026"))!;
  assert.equal(code(await reopenAccountPlan(c, "acc_1", target(annual))), "plan_already_active");
  assert.equal(code(await closeAccountPlan(ctx(store, "viewer"), "acc_1", null, target(row))), "permission_denied");
  assert.equal(code(await closeAccountPlan(c, "unknown", null, target(row))), "not_found");
  const hidden = { ...c, store: scopeAccountStore(store, { kind: "own" as const, sub: "other", accountIds: [] }) };
  assert.equal(code(await accountPlanHistory(hidden, "acc_1")), "not_found");
  assert.equal(code(await accountPlanState({ ...c, workspaceId: "other" }, "acc_1")), "not_found");
  assert.equal(code(await closeAccountPlan(hidden, "acc_1", null, target(row))), "not_found");
});


test("same-period edits retain explicitly unassigned ownership and exact historical close prose", async () => {
  const { store, c, row } = await setup([plan({ ownerSub: null, presalesSub: null,
    status: "closed", closeReason: "  imported explanation  " })]);
  unwrap(await designateAccount(c, { accountId: "acc_1", tier: "strategic", plan: {
    period: row.period, targetAmount: 125, contactCadenceDays: 14, execCadenceDays: 60, expectedTarget: target(row),
  } }));
  const saved = (await store.getAccountPlanForPeriod(WS, "acc_1", row.period))!;
  assert.equal(saved.ownerSub, null);
  assert.equal(saved.closeReason, "  imported explanation  ");
});
