import assert from "node:assert/strict";
import { test } from "node:test";
import type { ContractRecord, ProjectRecord } from "../../domains/delivery/store";
import { buildDealHandoff } from "./deal-handoff";

const now = new Date("2026-12-01T08:00:00Z");
const scope = { workspaceId: "w", accountId: "a", opportunityId: "o", now };
function contract(id: string, patch: Partial<ContractRecord> = {}): ContractRecord {
  return { id, workspaceId: "w", accountId: "a", opportunityId: "o", contractNo: id, name: id,
    totalAmount: null, currency: "CNY", termStart: null, termEnd: null, noticeDays: 30, status: "draft",
    renewedFromContractId: null, renewedBy: null, signedAt: null, lines: [], events: [], ...patch };
}
function project(id: string, patch: Partial<ProjectRecord> = {}): ProjectRecord {
  return { id, workspaceId: "w", accountId: "a", opportunityId: "o", projectNo: id, name: id,
    managerSub: null, contractAmount: null, health: "green", status: "planning", currency: "CNY",
    endsAt: null, engagementType: "one_off", contractId: null, ...patch };
}

test("handoff projects only exact deal, customer and workspace associations", () => {
  const result = buildDealHandoff({ ...scope,
    contracts: { ok: true, value: [contract("this"), contract("other", { opportunityId: "other" }), contract("none", { opportunityId: null }), contract("account", { accountId: "other" }), contract("workspace", { workspaceId: "other" })] },
    projects: { ok: true, value: [project("this"), project("other", { opportunityId: "other" }), project("none", { opportunityId: null }), project("account", { accountId: "other" }), project("workspace", { workspaceId: "other" })] },
  });
  assert.deepEqual(result.contracts.kind === "ready" ? result.contracts.items.map(row => row.id) : [], ["this"]);
  assert.deepEqual(result.projects.kind === "ready" ? result.projects.items.map(row => row.id) : [], ["this"]);
});

test("authorization, failed reads and confirmed empty lists remain distinct per source", () => {
  const result = buildDealHandoff({ ...scope,
    contracts: { ok: false, violations: [{ code: "permission_denied", field: "authorization", message: "private detail" }] }, projects: null,
  });
  assert.deepEqual(result, { contracts: { kind: "refused" }, projects: { kind: "failed" } });
  const mixed = buildDealHandoff({ ...scope, contracts: { ok: true, value: [] }, projects: { ok: false, violations: [{ code: "timeout", message: "not empty" }] } });
  assert.deepEqual(mixed, { contracts: { kind: "ready", items: [] }, projects: { kind: "failed" } });
});

test("unknown money, dates and owners stay unknown while zero and currency remain real", () => {
  const result = buildDealHandoff({ ...scope, contracts: { ok: true, value: [contract("unknown"), contract("zero", { totalAmount: 0, currency: "USD" })] },
    projects: { ok: true, value: [project("unknown"), project("zero", { contractAmount: { amount: 0, currency: "EUR" } })] },
  });
  assert.equal(result.contracts.kind, "ready"); assert.equal(result.projects.kind, "ready");
  if (result.contracts.kind !== "ready" || result.projects.kind !== "ready") return;
  assert.equal(result.contracts.items[0]?.amount, null);
  assert.equal(result.contracts.items[0]?.signedAt, null);
  assert.equal(result.contracts.items[1]?.amount, 0);
  assert.equal(result.contracts.items[1]?.currency, "USD");
  assert.equal(result.projects.items[0]?.amount, null);
  assert.equal(result.projects.items[0]?.managerSub, null);
  assert.equal(result.projects.items[0]?.endsAt, null);
  assert.equal(result.projects.items[1]?.amount, 0);
  assert.equal(result.projects.items[1]?.currency, "EUR");
});

test("contract status follows real term and renewal facts, not the opportunity's win status", () => {
  const result = buildDealHandoff({ ...scope, contracts: { ok: true, value: [
    contract("lapsed", { status: "active", termStart: new Date("2025-01-01"), termEnd: new Date("2026-01-01") }),
    contract("renewed", { status: "active", termEnd: new Date("2026-01-01"), renewedBy: "next" }),
    contract("future", { status: "active", termStart: new Date("2027-01-01"), termEnd: new Date("2028-01-01") }),
  ] }, projects: { ok: true, value: [] } });
  assert.deepEqual(result.contracts.kind === "ready" ? result.contracts.items.map(row => row.phase) : [], ["lapsed", "renewed", "pending"]);
});
