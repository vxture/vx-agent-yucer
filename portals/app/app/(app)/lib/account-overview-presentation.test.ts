import { test } from "node:test";
import assert from "node:assert/strict";
import { contactCalendarDays, contactRecencyTone } from "./account-overview-presentation";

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

test("contact reminder tones use the actual strict workspace bands and keep unknown neutral", () => {
  const bands = { quietDays: 7, staleDays: 14 };
  assert.equal(contactRecencyTone(0, bands), "success");
  assert.equal(contactRecencyTone(7, bands), "success");
  assert.equal(contactRecencyTone(8, bands), "warning");
  assert.equal(contactRecencyTone(14, bands), "warning");
  assert.equal(contactRecencyTone(15, bands), "danger");
  assert.equal(contactRecencyTone(null, bands), "neutral");
  assert.equal(contactRecencyTone(48, null), "neutral");
});
