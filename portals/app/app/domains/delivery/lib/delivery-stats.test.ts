import test from "node:test";
import assert from "node:assert/strict";
import { deliveryStats, deliveryStatsByCurrency, type DeliveryStatsRow } from "./delivery-stats";

function project(id: string, currency: string, amount: number | null, derived: DeliveryStatsRow["derived"] = "green") {
  return { id, name: id, currency, contractAmount: amount, derived, reported: "green" as const, status: "active", managerSub: null };
}

test("different currencies cannot contribute to the same delivery amount", () => {
  const groups = deliveryStatsByCurrency([
    project("cn-a", "CNY", 100),
    project("us-a", "USD", 20),
    project("cn-b", "CNY", null),
  ]);
  const cny = groups.find(group => group.currency === "CNY")!.stats;
  const usd = groups.find(group => group.currency === "USD")!.stats;
  assert.equal(cny.contractTotal, 100);
  assert.equal(cny.projectCount, 2);
  assert.equal(cny.unknownAmounts, 1);
  assert.equal(usd.contractTotal, 20);
  assert.equal(usd.projectCount, 1);
  assert.equal(usd.unknownAmounts, 0);
});

test("an unreadable project view is neither healthy nor a downgrade", () => {
  const stats = deliveryStats([
    project("unreadable", "CNY", 100, null),
    project("known-risk", "CNY", 40, "red"),
  ]);
  assert.equal(stats.unknownHealth, 1);
  assert.equal(stats.downgraded, 1);
  assert.deepEqual(stats.byHealth.map(bucket => [bucket.key, bucket.count, bucket.amount]), [["red", 1, 40]]);
  assert.equal(stats.byStage[0].count, 2, "its lifecycle remains known even when its health is unavailable");
});

test("missing amounts remain unknown while an explicit zero remains known", () => {
  const unknown = deliveryStats([project("missing", "CNY", null)]);
  assert.equal(unknown.contractTotal, null);
  assert.equal(unknown.knownAmounts, 0);
  assert.equal(unknown.byStage[0].knownAmounts, 0);
  assert.equal(unknown.byStage[0].unknownAmounts, 1);
  const zero = deliveryStats([project("zero", "CNY", 0)]);
  assert.equal(zero.contractTotal, 0);
  assert.equal(zero.knownAmounts, 1);
  assert.equal(zero.unknownAmounts, 0);
});

test("health unknown coverage applies to live work, not archived work", () => {
  const archived = { ...project("archived", "USD", null, null), status: "closed" };
  const stats = deliveryStats([archived]);
  assert.equal(stats.unknownHealth, 0);
  assert.equal(stats.unknownAmounts, 1);
  assert.deepEqual(deliveryStatsByCurrency([]), []);
});
