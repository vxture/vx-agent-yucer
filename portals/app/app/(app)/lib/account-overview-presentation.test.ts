import { test } from "node:test";
import assert from "node:assert/strict";
import { contactCalendarDays } from "./account-overview-presentation";

test("contact recency changes at the business-calendar midnight, not after24 hours", () => {
  assert.equal(contactCalendarDays("2026-12-01T15:50:00Z", "2026-12-01T16:10:00Z"), 1);
  assert.equal(contactCalendarDays("2026-11-30T16:01:00Z", "2026-12-01T15:59:00Z"), 0);
  assert.equal(contactCalendarDays("2026-11-28T10:00:00Z", "2026-12-01T10:00:00Z"), 3);
});

test("missing, invalid and future activity cannot be labelled today", () => {
  const now = "2026-12-01T10:00:00Z";
  for (const at of [null, "invalid", "2026-12-01T10:01:00Z"]) assert.equal(contactCalendarDays(at, now), null);
  assert.equal(contactCalendarDays(now, "invalid"), null);
});
