import { test } from "node:test";
import assert from "node:assert/strict";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { permissionsForRoles } from "../../authz/catalog";
import { money } from "../../domains/shared/money";
import { unwrap } from "../../domains/shared/result";
import { InMemoryAccountStore, type AccountRecord } from "../../domains/account/store";
import { InMemoryDeliveryStore, type InstalmentRecord, type ProjectRecord } from "../../domains/delivery/store";
import type { CollectionRow } from "../components/collection-roster";
import { collectionCurrencyGroups, readCollectionProjects, readCollectionSchedule } from "./collection-read";

const now = new Date("2026-12-01T12:00:00Z");
const workspaceId = "workspace";
const project = (id: string, accountId = "account"): ProjectRecord => ({
  id, accountId, workspaceId, name: id, projectNo: id, opportunityId: `opportunity-${id}`,
  managerSub: "member", contractAmount: money(1000), health: "green", status: "active",
  currency: "CNY", endsAt: null, engagementType: "one_off", contractId: null,
});
const instalment = (projectId: string): InstalmentRecord & { workspaceId: string } => ({
  id: `instalment-${projectId}`, workspaceId, projectId, milestoneId: "milestone", sequence: 1,
  status: "planned", plannedAmount: money(100), actualAmount: null, dueAt: new Date("2026-11-01T00:00:00Z"),
  settledAt: null,
});
const account = (id: string): AccountRecord => ({
  id, workspaceId, accountNo: id, name: id, industryId: null, industry: null,
  customerTypeId: null, customerType: null, customerSizeId: null, customerSize: null,
  customerNatureId: null, customerNature: null, region: null, province: null,
  segmentId: null, ownerSub: "member", healthScore: null, status: "active", tier: "standard",
  creditCode: null, website: null, employeeCount: null, parentId: null,
});
function fixture() {
  const store = new InMemoryDeliveryStore();
  store.seed({ projects: [project("first"), project("second", "other")],
    instalments: [instalment("first"), instalment("second")] });
  const accounts = new InMemoryAccountStore();
  accounts.seed({ accounts: [account("account"), account("other")] });
  const shared = { workspaceId, sub: "member",
    holder: { permissions: new Set(permissionsForRoles(["delivery_manager"])) },
    entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: workspaceId, product: "yucer", tier: "business" as const },
  };
  return { delivery: { ...shared, store }, account: { ...shared, store: accounts } };
}

test("account-scoped schedule excludes other customers and preserves persisted transitions", async () => {
  const contexts = fixture();
  const result = unwrap(await readCollectionSchedule(contexts.delivery, contexts.account, { account: "account" }, now));
  assert.equal(result.account?.name, "account");
  assert.deepEqual(result.projects.map(at => at.id), ["first"]);
  assert.deepEqual(result.rows.map(at => [at.projectId, at.status, at.recordedStatus]), [["first", "overdue", "planned"]]);
  assert.equal((await contexts.delivery.store.listInstalments(workspaceId, "first"))[0]?.status, "planned");
});

test("unknown or inaccessible account never falls back to the full workspace", async () => {
  const contexts = fixture();
  let reads = 0;
  contexts.delivery.store.listProjects = async () => { reads += 1; return [project("first")]; };
  const missing = await readCollectionSchedule(contexts.delivery, contexts.account, { account: "missing" }, now);
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.violations[0]?.code, "not_found");
  const denied = await readCollectionSchedule(contexts.delivery,
    { ...contexts.account, holder: { permissions: new Set() } }, { account: "account" }, now);
  assert.equal(denied.ok, false);
  if (!denied.ok) assert.equal(denied.violations[0]?.code, "permission_denied");
  assert.equal(reads, 0);
});

test("explicit project must exist within the selected account", async () => {
  const contexts = fixture();
  const mismatch = await readCollectionProjects(contexts.delivery, contexts.account, { account: "account", project: "second" });
  assert.equal(mismatch.ok, false);
  if (!mismatch.ok) assert.equal(mismatch.violations[0]?.code, "not_found");
  const missing = await readCollectionProjects(contexts.delivery, contexts.account, { project: "missing" });
  assert.equal(missing.ok, false);
  const selected = unwrap(await readCollectionProjects(contexts.delivery, contexts.account, { account: "account", project: "first" }));
  assert.deepEqual(selected.projects.map(at => at.id), ["first"]);
});

test("one failed project read invalidates the partial schedule instead of understating collections", async () => {
  const contexts = fixture();
  const get = contexts.delivery.store.getProject.bind(contexts.delivery.store);
  contexts.delivery.store.getProject = async (workspace, id) => id === "second" ? null : get(workspace, id);
  const result = await readCollectionSchedule(contexts.delivery, contexts.account, {}, now);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.violations[0]?.code, "not_found");
});

test("read exceptions and revenue gate denial remain distinct from a known empty schedule", async () => {
  const contexts = fixture();
  const denied = await readCollectionSchedule({ ...contexts.delivery,
    entitlement: { ...contexts.delivery.entitlement, tier: "pro" } }, contexts.account, {}, now);
  assert.equal(denied.ok, false);
  if (!denied.ok) assert.equal(denied.violations[0]?.code, "feature_not_in_tier");
  contexts.delivery.store.listProjects = async () => { throw new Error("unavailable"); };
  const failed = await readCollectionSchedule(contexts.delivery, contexts.account, {}, now);
  assert.equal(failed.ok, false);
  if (!failed.ok) assert.equal(failed.violations[0]?.code, "read_failed");
  contexts.delivery.store.listProjects = async () => [];
  const empty = unwrap(await readCollectionSchedule(contexts.delivery, contexts.account, {}, now));
  assert.deepEqual(empty.rows, []);
});

test("currency partition keeps status, ageing, project and collected values in their own currency", () => {
  const row = (currency: string, values: Partial<CollectionRow> = {}): CollectionRow => ({
    id: currency, projectId: "same-project", projectName: "Project", sequence: 1,
    status: "planned", plannedAmount: 100, actualAmount: null, currency, dueAt: "2026-11-01", ...values,
  });
  const rows = [row("USD", { plannedAmount: 700 }), row("CNY"),
    row("CNY", { id: "paid", status: "settled", plannedAmount: 50, actualAmount: 40 }),
    row("CNY", { id: "written", status: "written_off", plannedAmount: 900 })];
  const groups = collectionCurrencyGroups(rows, now, [45, 90]);
  assert.deepEqual(groups.map(group => group.currency), ["CNY", "USD"]);
  const [cny, usd] = groups;
  assert.equal(cny?.stats.promised, 150);
  assert.equal(cny?.stats.collected, 40);
  assert.deepEqual(cny?.byStatus, [{ key: "settled", value: 40 }, { key: "planned", value: 100 }, { key: "written_off", value: 900 }]);
  assert.deepEqual(cny?.stats.ageing.map(at => [at.band, at.amount]), [[{ kind: "late", from: 1, to: 45 }, 100]]);
  assert.equal(cny?.stats.byProject[0]?.amount, 100);
  assert.equal(usd?.stats.promised, 700);
  assert.equal(usd?.stats.collected, 0);
  assert.equal(usd?.stats.byProject[0]?.amount, 700);
  assert.equal(rows.length, 4);
  assert.deepEqual(collectionCurrencyGroups([], now), []);
});
