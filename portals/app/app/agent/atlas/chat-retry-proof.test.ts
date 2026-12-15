/** @package @yucer/app @layer Domain @category test @author AI-Generated @date 2026-12-13 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { refusedBeforeDispatch } from "./chat-retry-proof";
const expected = { taskId: "task", requestId: "a".repeat(64), transportAttemptId: "attempt" };
const valid = { ...expected, state: "failed", sequence: 1, finishedAt: "2026-12-13T20:00:00Z", events: [{ phase: "received", sequence: 1 }] };
test("only an exact terminal transport with its sole received event grants retry", () => {
  assert.equal(refusedBeforeDispatch(valid, expected), true);
  for (const key of ["taskId", "requestId", "transportAttemptId"] as const) {
    assert.equal(refusedBeforeDispatch({ ...valid, [key]: "other" }, expected), false, key);
  }
});
test("running, succeeded, unknown, trimmed and dispatched histories never grant another model POST", () => {
  for (const state of ["running", "succeeded", "aborted", "unknown"]) assert.equal(refusedBeforeDispatch({ ...valid, state }, expected), false, state);
  for (const change of [
    { sequence: 129 }, { events: [] }, { finishedAt: null }, { finishedAt: "invalid" },
    { events: [{ phase: "provider_dispatch", sequence: 1 }] },
    { events: [{ phase: "adapter_fetch_started", sequence: 1 }] },
    { events: [{ phase: "received", sequence: 1 }, { phase: "provider_dispatch", sequence: 2 }], sequence: 2 },
    { events: [{ phase: "received", sequence: 2 }] }, { events: [null] },
  ]) assert.equal(refusedBeforeDispatch({ ...valid, ...change }, expected), false, JSON.stringify(change));
  for (const malformed of [null, [], "failed", {}, { code: "RATE_LIMITED" }]) assert.equal(refusedBeforeDispatch(malformed, expected), false);
});
