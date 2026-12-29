import assert from "node:assert/strict";
import { test } from "node:test";
import { PERM_CODES } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { InMemoryAccountStore } from "../account/store";
import { InMemoryPipelineStore } from "../pipeline/store";
import { readBasicLookup } from "./basic-lookup-service";
import { readCatalogLookup } from "./catalog-lookup-service";
import { readDemandLookup } from "./demand-lookup-service";
import { readMarketingLookup } from "./marketing-lookup-service";
import { readPlanningLookup, readSalesTargetBasics } from "./planning-lookup-service";
import { readDeliveryLookup, readDeliveryRecord } from "./delivery-lookup-service";
import { readListLookup } from "./list-lookup-service";
import { readOpportunityComparison } from "./opportunity-compare-service";
import { isPlanningLookupKind } from "./lib/planning-lookup";
import { isDeliveryLookupKind } from "./lib/delivery-lookup";

const ws = "00000000-0000-4000-8000-000000000001";
function context() {
  const accounts = new InMemoryAccountStore(), pipeline = new InMemoryPipelineStore();
  accounts.listAccounts = async () => assert.fail("invalid before parent read"); pipeline.listOpportunities = async () => assert.fail("invalid before deal read");
  const source = () => assert.fail("invalid before store acquisition");
  return { workspaceId: ws, sub: "qa", scope: { kind: "workspace" as const }, holder: { permissions: new Set(PERM_CODES) }, entitlement: { ...EMPTY_ENTITLEMENT, product: "yucer", workspace_id: ws, tier: "enterprise" as const }, accounts, pipeline,
    catalogStore: source, signalStore: source, strategyStore: source, planningStore: source, salesPlanStore: source, deliveryStore: source, visitStore: source };
}
const readers = [readBasicLookup, readCatalogLookup, readDemandLookup, readMarketingLookup, readPlanningLookup, readDeliveryLookup, readDeliveryRecord, readListLookup, readOpportunityComparison];
for (const [index, read] of readers.entries()) test(`lookup family ${index}: malformed runtime kinds never coerce or acquire a source`, async () => {
  let coercions = 0;
  for (const kind of [null, undefined, 0, true, [], ["project"], ["strategy"], {}, { toString: "project" }, { toString() { coercions++; throw Error("must not coerce"); } }]) {
    const reply = await read(context(), { kind, term: "Known" }); assert.deepEqual(reply, { ok: false, error: "invalid_input" });
  }
  assert.equal(coercions, 0);
});
test("kind predicates accept only primitive known values, including direct calls", () => {
  for (const v of [Object.create(null), { toString: null }, ["strategy"], ["project"], null, 1]) { assert.equal(isPlanningLookupKind(v), false); assert.equal(isDeliveryLookupKind(v), false); }
  assert.equal(isPlanningLookupKind("strategy"), true); assert.equal(isDeliveryLookupKind("project"), true);
});
test("the native target source rejects malformed runtime terms and identifiers before trimming", async () => {
  for (const term of [null, undefined, 0, [], {}]) assert.deepEqual(await readSalesTargetBasics(context(), term as unknown as string), { ok: false, error: "invalid_input" });
  for (const id of [null, 1, [], {}]) assert.deepEqual(await readSalesTargetBasics(context(), "2027", id as unknown as string), { ok: false, error: "invalid_input" });
});
const inputs = [
  { kind: "account", term: "Acme" }, { kind: "opportunity", term: "OPP-00001" },
  ...["product", "solution", "segment", "lead", "signal", "campaign", "strategy", "sales_target", "visit", "contract", "project"].map(kind => ({ kind, term: "Known" })),
  { kind: "sales_plan", term: "2027" }, { kind: "execution", term: "Known", parentTerm: "Campaign" }, { kind: "instalment", term: "1", parentTerm: "Project" },
  { kind: "account", mode: "list", term: "" }, { kind: "opportunity", mode: "compare", term: "Acme" },
];
for (const input of inputs) test(`${input.kind}/${"mode" in input ? input.mode : "basic"}: invalid fields and entitlement mismatch precede source access`, async () => {
  for (const patch of [{ workspaceId: "foreign" }, { readableIds: [ws] }, { term: 5 }, { id: "bad" }]) assert.deepEqual(await readBasicLookup(context(), { ...input, ...patch }), { ok: false, error: "invalid_input" });
  const ctx = context(); ctx.entitlement.workspace_id = "other";
  assert.deepEqual(await readBasicLookup(ctx, input), { ok: false, error: "denied" });
});
