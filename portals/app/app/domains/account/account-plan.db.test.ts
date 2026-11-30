import { test } from "node:test";
import assert from "node:assert/strict";
import { Client } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { permissionsForRoles } from "../../authz/catalog";
import { scopeAccountStore } from "../../authz/scoped-stores";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { unwrap } from "../shared/result";
import { PrismaAccountStore } from "./prisma-store";
import { accountPlanState, accountPlanHistory, closeAccountPlan, reopenAccountPlan, designateAccount, type AccountContext } from "./service";
import type { AccountPlanRecord, AccountPlanTarget } from "./store";

const skip = process.env.DATABASE_URL ? false : "no DATABASE_URL - see ci.yml db-contract";
const WS = "7acc8020-0000-0000-0000-000000000001";
const NOW = new Date("2026-11-30T12:00:00Z");
const basics = { name: "Plan lifecycle regression", region: null, province: null, industryId: null, segmentId: null,
  customerTypeId: null, customerSizeId: null, customerNatureId: null, creditCode: null, website: null, employeeCount: null, ownerSub: "owner" };
const draft = { period: "2026Q4", targetAmount: 100000, contactCadenceDays: 14, execCadenceDays: 60,
  ownerSub: "plan_owner", presalesSub: "presales", deliverySub: "delivery", status: "active" as const };
const target = (row: AccountPlanRecord): AccountPlanTarget => ({ id: row.id, period: row.period, revision: row.revision! });
const code = (r: { ok: boolean; violations?: { code: string }[] }) => r.ok ? null : r.violations![0]!.code;
function context(store: PrismaAccountStore): AccountContext {
  return { workspaceId: WS, sub: "owner", now: NOW, store,
    holder: { permissions: new Set(permissionsForRoles(["sales_leader"])) },
    entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: WS, product: "yucer", tier: "enterprise" } };
}
async function database(run: (pg: Client, store: PrismaAccountStore, c: AccountContext) => Promise<void>) {
  const { PrismaClient } = await import("@prisma/client");
  const pg = new Client({ connectionString: process.env.DATABASE_URL }); await pg.connect();
  const url = new URL(process.env.DATABASE_URL!); url.searchParams.set("options", "-c role=yucer_svc");
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url.toString() }) });
  const clean = async () => {
    await pg.query("DELETE FROM yucer_core.account_plan WHERE workspace_id=$1", [WS]);
    await pg.query("DELETE FROM yucer_core.account WHERE workspace_id=$1", [WS]);
  };
  try { await clean(); const store = new PrismaAccountStore(async () => prisma); await run(pg, store, context(store)); }
  finally { await clean(); await prisma.$disconnect(); await pg.end(); }
}

test("service grants permit parent-account FOR UPDATE, and exact lifecycle writes retain reasons", { skip }, async () => {
  await database(async (pg, store, c) => {
    const account = await store.createAccount(WS, { ...basics, plan: draft });
    await pg.query("SET ROLE yucer_svc");
    try {
      assert.equal((await pg.query("SELECT current_user AS role")).rows[0].role, "yucer_svc");
      await pg.query("BEGIN");
      assert.equal((await pg.query("SELECT id FROM yucer_core.account WHERE workspace_id=$1 AND id=$2 FOR UPDATE", [WS, account.id])).rowCount, 1);
      await pg.query("ROLLBACK");
    } finally { await pg.query("RESET ROLE"); }
    const initial = unwrap(await accountPlanState(c, account.id))!;
    unwrap(await closeAccountPlan(c, account.id, "  paused  ", target(initial)));
    assert.equal(unwrap(await accountPlanState(c, account.id)), null);
    const closed = (await store.getAccountPlanForPeriod(WS, account.id, draft.period))!;
    assert.equal(closed.closeReason, "paused");
    assert.equal(code(await reopenAccountPlan(c, account.id, target(initial))), "plan_conflict");
    unwrap(await reopenAccountPlan(c, account.id, target(closed)));
    const raw = (await pg.query("SELECT status, close_reason FROM yucer_core.account_plan WHERE id=$1", [initial.id])).rows[0];
    assert.deepEqual(raw, { status: "active", close_reason: null });
  });
});

test("annual spellings, expired, unknown and future periods retain identity while all readers select current quarter", { skip }, async () => {
  await database(async (_pg, store, c) => {
    for (const period of ["2026Y", "Y2026", "2026"]) {
      const account = await store.createAccount(WS, basics);
      await store.upsertAccountPlan(WS, { ...draft, accountId: account.id, period, status: "closed", closeReason: "annual paused" });
      await store.upsertAccountPlan(WS, { ...draft, accountId: account.id, period: "2026Q1" });
      const current = await store.upsertAccountPlan(WS, { ...draft, accountId: account.id });
      await store.upsertAccountPlan(WS, { ...draft, accountId: account.id, period: "2027Q1" });
      await store.upsertAccountPlan(WS, { ...draft, accountId: account.id, period: "unknown fiscal" });
      assert.equal(unwrap(await accountPlanState(c, account.id))?.id, current.id);
      assert.equal((await store.getAccountPlan(WS, account.id, NOW))?.id, current.id);
      assert.equal((await store.getAccountPlan(WS, account.id, new Date("2027-01-01T00:00:00Z")))?.period, "2027Q1");
      const history = unwrap(await accountPlanHistory(c, account.id));
      assert.equal(history.length, 5);
      assert.equal(history.find(p => p.period === period)?.closeReason, "annual paused");
    }
  });
});

test("same-range aliases are an explicit conflict and a new equivalent alias cannot overwrite history", { skip }, async () => {
  await database(async (_pg, store, c) => {
    const account = await store.createAccount(WS, basics);
    const legacy = await store.upsertAccountPlan(WS, { ...draft, accountId: account.id, period: "2026Y" });
    assert.equal(code(await designateAccount(c, { accountId: account.id, tier: "key", plan: { ...draft, period: "Y2026" } })), "plan_conflict");
    assert.equal((await store.getAccount(WS, account.id))?.tier, "standard");
    await store.upsertAccountPlan(WS, { ...draft, accountId: account.id, period: "Y2026" });
    await store.upsertAccountPlan(WS, { ...draft, accountId: account.id });
    assert.equal(code(await accountPlanState(c, account.id)), "plan_conflict");
    assert.equal(await store.getAccountPlan(WS, account.id, NOW), null);
    assert.equal((await store.getAccountPlanForPeriod(WS, account.id, legacy.period))?.id, legacy.id);
    assert.equal((await store.listAccountPlans(WS, account.id)).length, 3);
  });
});

test("editing an exact closed non-latest plan keeps its assignments, state and reason; unknown unchanged history stays editable", { skip }, async () => {
  await database(async (pg, store, c) => {
    const account = await store.createAccount(WS, basics);
    for (const period of ["2026Q4", "unknown fiscal"]) {
      const closed = await store.upsertAccountPlan(WS, { ...draft, accountId: account.id, period, status: "closed", closeReason: "paused" });
      await store.upsertAccountPlan(WS, { ...draft, accountId: account.id, period: "2027Q1", ownerSub: "future-owner" });
      unwrap(await designateAccount(c, { accountId: account.id, tier: "strategic", plan: {
        period, targetAmount: 250000, contactCadenceDays: 7, execCadenceDays: 30, expectedTarget: target(closed),
      } }));
      const raw = (await pg.query("SELECT status, close_reason, owner_sub, presales_sub, target_amount FROM yucer_core.account_plan WHERE id=$1", [closed.id])).rows[0];
      assert.equal(raw.status, "closed"); assert.equal(raw.close_reason, "paused");
      assert.equal(raw.owner_sub, "plan_owner"); assert.equal(raw.presales_sub, "presales"); assert.equal(Number(raw.target_amount), 250000);
    }
    assert.equal(unwrap(await accountPlanState(c, account.id)), null);
    for (const period of ["new unknown", "2026Y", "2026-13"]) {
      assert.equal(code(await designateAccount(c, { accountId: account.id, tier: "strategic", plan: { ...draft, period } })), "plan_period_invalid");
    }
  });
});

test("concurrent close/edit and duplicate-period creation have one winner without a partial designation", { skip }, async () => {
  await database(async (_pg, store, c) => {
    const account = await store.createAccount(WS, { ...basics, tier: "strategic", plan: draft });
    const initial = unwrap(await accountPlanState(c, account.id))!;
    const results = await Promise.all([
      closeAccountPlan(c, account.id, "paused", target(initial)),
      designateAccount(c, { accountId: account.id, tier: "key", plan: { ...draft, targetAmount: 999, expectedTarget: target(initial) } }),
    ]);
    assert.equal(results.filter(r => r.ok).length, 1);
    assert.equal(code(results.find(r => !r.ok)!), "plan_conflict");
    const after = (await store.getAccountPlanForPeriod(WS, account.id, draft.period))!;
    assert.equal(after.targetAmount, after.status === "closed" ? 100000 : 999);
    assert.equal((await store.getAccount(WS, account.id))?.tier, after.status === "closed" ? "strategic" : "key");
    const creates = await Promise.all(["strategic", "key"].map(tier => designateAccount(c, {
      accountId: account.id, tier: tier as "strategic" | "key", plan: { ...draft, period: "2027Q1" },
    })));
    assert.equal(creates.filter(r => r.ok).length, 1);
    assert.equal(code(creates.find(r => !r.ok)!), "plan_conflict");
    assert.equal((await store.listAccountPlans(WS, account.id)).length, 2);
  });
});

test("external business edits invalidate fingerprints even without updated_at changes; scoped targets cannot mutate", { skip }, async () => {
  await database(async (pg, store, c) => {
    const account = await store.createAccount(WS, { ...basics, plan: draft });
    const changedColumns = ["owner_sub='other'", "presales_sub='other'", "delivery_sub='other'", "target_amount=200000",
      "contact_cadence_days=7", "exec_cadence_days=30", "close_reason='external reason'", "currency='USD'",
      "chain_goal='new goal'", "target_lines='new lines'", "status='closed'"];
    for (const change of changedColumns) {
      const before = (await store.getAccountPlanForPeriod(WS, account.id, draft.period))!;
      await pg.query(`UPDATE yucer_core.account_plan SET ${change} WHERE id=$1`, [before.id]);
      assert.equal(code(await closeAccountPlan(c, account.id, null, target(before))), "plan_conflict", change);
      assert.equal(code(await designateAccount(c, { accountId: account.id, tier: "key", plan: { ...draft, expectedTarget: target(before) } })), "plan_conflict", change);
    }
    await pg.query("UPDATE yucer_core.account_plan SET target_amount=9007199254740991.01 WHERE account_id=$1", [account.id]);
    const precise = (await store.getAccountPlanForPeriod(WS, account.id, draft.period))!;
    await pg.query("UPDATE yucer_core.account_plan SET target_amount=9007199254740991.02 WHERE account_id=$1", [account.id]);
    assert.equal(code(await closeAccountPlan(c, account.id, null, target(precise))), "plan_conflict", "decimal cents survive the fingerprint beyond JS integer precision");
    const current = (await store.getAccountPlanForPeriod(WS, account.id, draft.period))!;
    const hidden = { ...c, store: scopeAccountStore(store, { kind: "own" as const, sub: "not-owner", accountIds: [] }) };
    assert.equal(code(await accountPlanHistory(hidden, account.id)), "not_found");
    assert.equal(code(await closeAccountPlan(hidden, account.id, null, target(current))), "not_found");
    assert.equal(code(await closeAccountPlan({ ...c, workspaceId: "7acc8020-0000-0000-0000-000000000002" }, account.id, null, target(current))), "not_found");
  });
});
