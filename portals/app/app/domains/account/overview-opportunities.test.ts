import assert from "node:assert/strict";
import { test } from "node:test";
import { permissionsForRoles, type PermCode } from "../../authz/catalog";
import { scopeAccountStore, scopePipelineStore } from "../../authz/scoped-stores";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { InMemoryPipelineStore, type OpportunityRecord } from "../pipeline/store";
import { InMemoryAccountStore, type AccountRecord } from "./store";
import { readAccountOpportunities } from "./overview-opportunities";

function fixture() {
  const store = new InMemoryAccountStore();
  store.seed({ accounts: ["a", "b"].map(id => ({ id, workspaceId: "ws", name: id, ownerSub: id === "a" ? "rep" : "other" } as AccountRecord)) });
  const pipeline = new InMemoryPipelineStore();
  const opportunity = (id: string, accountId: string, status = "open", ownerSub = "rep", workspaceId = "ws") => ({
    id, accountId, status, ownerSub, workspaceId, name: id, opportunityNo: `OPP-${id}`,
    stage: "discover", expectedCloseAt: null, requirement: "private detailed need", createdAt: new Date(),
  } as OpportunityRecord);
  pipeline.seed([
    opportunity("open", "a"), opportunity("won", "a", "won"), opportunity("lost", "a", "lost"),
    opportunity("abandoned", "a", "abandoned"), opportunity("other-owner", "a", "open", "other"),
    opportunity("other-account", "b"), opportunity("other-workspace", "a", "open", "rep", "elsewhere"),
  ]);
  return {
    workspaceId: "ws", sub: "rep", holder: { permissions: new Set(permissionsForRoles(["sales_rep"])) },
    entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: "ws", product: "yucer", tier: "starter" as const }, store, pipeline,
  };
}

test("customer opportunity drawer includes readable history but omits private deal payloads", async () => {
  const result = await readAccountOpportunities(fixture(), "a");
  assert.ok(result.ok);
  assert.equal(result.value.accountName, "a");
  assert.deepEqual(new Set(result.value.items.map(row => row.id)), new Set(["open", "won", "lost", "abandoned", "other-owner"]));
  assert.equal(JSON.stringify(result.value).includes("private detailed need"), false);
});

test("drawer rechecks both customer and deal data scope on every read", async () => {
  const ctx = fixture();
  const scope = { kind: "own", sub: "rep", accountIds: [] } as const;
  const scoped = { ...ctx, store: scopeAccountStore(ctx.store, scope), pipeline: scopePipelineStore(ctx.pipeline, scope) };
  const result = await readAccountOpportunities(scoped, "a");
  assert.ok(result.ok);
  assert.equal(result.value.items.some(row => row.id === "other-owner"), false);
  assert.equal((await readAccountOpportunities(scoped, "b")).ok, false);
  assert.equal((await readAccountOpportunities({ ...ctx, workspaceId: "elsewhere" }, "a")).ok, false);
});

test("no customer or pipeline access refuses before reading either source", async () => {
  const ctx = fixture();
  ctx.store.getAccount = async () => { throw new Error("must not read"); };
  ctx.pipeline.listOpportunities = async () => { throw new Error("must not read"); };
  for (const permissions of [new Set<PermCode>() , new Set<PermCode>(["account.read"])]) {
    assert.equal((await readAccountOpportunities({ ...ctx, holder: { permissions } }, "a")).ok, false);
  }
  assert.equal((await readAccountOpportunities({ ...ctx, entitlement: { ...ctx.entitlement, tier: null } }, "a")).ok, false);
});

test("empty customer is success; stage vocabulary failure does not hide readable deals", async () => {
  const ctx = fixture();
  ctx.pipeline.listStageDefinitions = async () => { throw new Error("offline"); };
  const result = await readAccountOpportunities(ctx, "a");
  assert.ok(result.ok);
  assert.equal(result.value.items[0].stageName, null);
  const empty = await readAccountOpportunities({ ...ctx, pipeline: new InMemoryPipelineStore() }, "a");
  assert.ok(empty.ok);
  assert.deepEqual(empty.value.items, []);
});
