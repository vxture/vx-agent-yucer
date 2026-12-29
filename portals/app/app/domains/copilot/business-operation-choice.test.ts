import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { randomUUID } from "node:crypto";
import { PERM_CODES } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import type { AppSession } from "../../(app)/lib/session";
import { BUSINESS_OPERATION_TEXT as zh } from "../../(app)/lib/messages";
import { en } from "../../(app)/lib/messages.en";
import { InMemoryCatalogStore } from "../catalog/store";
import { InMemoryStrategyStore, type PlanRecord } from "../strategy/store";
import { setCatalogStore, setStrategyStore, getAccountStore, getPipelineStore, getSignalStore } from "../shared/registry";
import { BUSINESS_OPERATIONS, type BusinessOperationKey } from "./lib/business-operation";
import { operationOptions } from "./lib/operation-options";
import { strategyOperationAnalysis } from "./strategy-analysis-operation";

afterEach(() => { setCatalogStore(null); setStrategyStore(null); });

test("every registered selectable business fact has usable localized choices rather than internal enum codes", () => {
  for (const [key, definition] of Object.entries(BUSINESS_OPERATIONS)) {
    for (const field of definition.fields) {
      const choices = operationOptions({ key: key as BusinessOperationKey, originalTarget: "sample" }, field);
      if (!choices) continue;
      assert.ok(choices.length, `${key}.${field}`);
      assert.equal(new Set(choices).size, choices.length, `${key}.${field}`);
      for (const value of choices) {
        for (const dictionary of [zh, en.BUSINESS_OPERATION_TEXT]) {
          const label = dictionary.values[value as keyof typeof dictionary.values];
          assert.equal(typeof label, "string", `${key}.${field}.${value}`);
          assert.ok(label.trim().length, `${key}.${field}.${value}`);
        }
      }
    }
  }
});

function fixture() {
  const workspaceId = randomUUID(), catalog = new InMemoryCatalogStore(), strategy = new InMemoryStrategyStore();
  setCatalogStore(catalog); setStrategyStore(strategy);
  const session = { workspaceId, user: { sub: "alice" }, authz: { permissions: new Set(PERM_CODES) },
    stores: { account: getAccountStore, pipeline: getPipelineStore, signal: getSignalStore },
    entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: workspaceId, product: "yucer", tier: "business" },
  } as unknown as AppSession;
  const plan: PlanRecord = { id: randomUUID(), workspaceId, name: "Current strategy", planNo: "STR-1", period: "2027",
    objective: "Grow retail", ownerSub: null, solutionIds: [], productIds: [], targetMarkets: [], status: "draft", approvedAt: null };
  return { workspaceId, catalog, strategy, session, plan };
}

test("strategy review retains known evidence when selected catalogue references are missing, bounded, or unavailable", async () => {
  const f = fixture(), productIds = Array.from({ length: 21 }, () => randomUUID()), solutionId = randomUUID(), marketId = randomUUID();
  f.catalog.seed({ products: [{ id: productIds[0]!, workspaceId: f.workspaceId, productCode: "PRD-1", name: "Known product", unitId: randomUUID(), typeId: null, statusId: randomUUID(), sortOrder: 0 }],
    solutions: [{ id: solutionId, workspaceId: f.workspaceId, solutionCode: "SOL-1", name: "Known solution", summary: null, scenario: null, status: "retired", sortOrder: 0 }] });
  const markets = [{ segmentId: marketId, marketName: "Retail", intent: null, approach: null, criteria: { industries: [], regions: [] }, productIds: [productIds[0]!], solutionIds: [solutionId] }];
  const plan = { ...f.plan, productIds, solutionIds: [solutionId], targetMarkets: markets };
  const before = structuredClone(plan);
  const details = await strategyOperationAnalysis(f.session, plan);
  assert.deepEqual(plan, before);
  assert.ok(details.some(row => row.key === "objective" && row.value === "Grow retail"));
  assert.ok(details.some(row => row.key === "selectedProducts" && row.value === 21));
  assert.ok(details.some(row => row.key === "uninspectedCount" && row.value === 1));
  assert.equal(details.filter(row => row.key === "productInspection").length, 20);
  assert.ok(details.some(row => row.key === "productInspection" && row.value === "unavailable"));
  assert.ok(details.some(row => row.key === "productInspection" && row.subject === "Known product"));
  assert.ok(details.some(row => row.key === "portfolioGap" && row.value === "no_scenario"));
  assert.ok(details.some(row => row.key === "marketSampleDate" && row.value === null));
  const denied = await strategyOperationAnalysis({ ...f.session, authz: { ...f.session.authz, permissions: new Set() } }, plan);
  assert.ok(denied.some(row => row.key === "objective" && row.value === "Grow retail"));
  assert.ok(denied.some(row => row.key === "solutionInspection" && row.value === "unavailable"));
});

test("strategy review uses only the latest trusted market sample and keeps unknown money distinct from zero", async () => {
  const f = fixture(), segmentId = randomUUID(), basis = { version: 2 as const, kind: "criteria" as const, comparisonKey: "a".repeat(64), assignedAccounts: 0, incompleteAccounts: 0, unpricedOpen: 1, unpricedWon: 0, undatedWon: 0, excludedCurrencyDeals: 0 };
  for (const [date, count, amount, trusted] of [["2027-01-01", 2, 100, true], ["2027-01-02", 3, null, true], ["2027-01-03", 99, 999, false]] as const) {
    await f.strategy.appendSegmentCoverageSnapshot(f.workspaceId, { segmentId, snapshotedAt: new Date(date), matchedAccountCount: count, openPipelineAmount: amount, wonAmount: 0, currency: "CNY", basis: trusted ? basis : null });
  }
  const details = await strategyOperationAnalysis(f.session, { ...f.plan, targetMarkets: [{ segmentId, marketName: "Retail", intent: null, approach: null, criteria: { industries: [], regions: [] }, solutionIds: [] }] });
  assert.ok(details.some(row => row.key === "matchedAccountCount" && row.value === 3));
  assert.ok(details.some(row => row.key === "openPipelineAmount" && row.value === null && row.currency === "CNY"));
  assert.ok(details.some(row => row.key === "wonAmount" && row.value === 0));
  assert.ok(details.some(row => row.key === "marketSampleDate" && row.value === "2027-01-02T00:00:00.000Z"));
});
