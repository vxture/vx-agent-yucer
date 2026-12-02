import assert from "node:assert/strict";
import { test } from "node:test";
import type { InteractionRecord } from "../../domains/account/field-store";
import { dealActivity } from "./deal-activity";

const now = new Date("2026-12-01T08:00:00Z");
function item(id: string, at: string, correctsInteractionId: string | null = null): InteractionRecord {
  return { id, occurredAt: new Date(at), correctsInteractionId, workspaceId: "w", accountId: "a", opportunityId: "o", projectId: null, actorSub: "u", channel: "call", direction: "outbound", rawNote: id, subject: null, summary: null, captureMode: "manual" };
}
test("future or invalid records cannot make a deal look recently contacted", () => {
  const result = dealActivity([item("actual", "2026-11-29T08:00:00Z"), item("future", "2026-12-02T08:00:00Z"), item("invalid", "invalid")], now);
  assert.equal(result.latest?.toISOString(), "2026-11-29T08:00:00.000Z");
  assert.equal(result.recentCount, 1);
});
test("correction chains count once and future corrections do not hide current evidence", () => {
  const original = item("original", "2026-11-29T08:00:00Z");
  const correction = item("correction", "2026-11-28T08:00:00Z", "original");
  const final = item("final", "2026-11-27T08:00:00Z", "correction");
  const rows = [original, correction, final, item("future", "2026-12-02T08:00:00Z", "final")];
  const result = dealActivity(rows, now);
  assert.deepEqual(result.effective.map(row => row.id), ["final"]);
  assert.equal(result.recentCount, 1);
  assert.equal(rows.length, 4);
});
test("thirty-day boundary is inclusive and full authorized histories are not truncated to fifty", () => {
  const result = dealActivity([item("edge", "2026-11-01T08:00:00Z"), item("old", "2026-11-01T07:59:59Z"), ...Array.from({ length: 60 }, (_, index) => item(String(index), "2026-11-30T08:00:00Z"))], now);
  assert.equal(result.recentCount, 61);
  assert.equal(dealActivity([], now).latest, null);
});
