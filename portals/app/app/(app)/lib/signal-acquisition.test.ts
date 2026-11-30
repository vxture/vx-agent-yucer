import { test } from "node:test";
import assert from "node:assert/strict";
import { acquisitionFingerprint, summarizeAcquisition } from "./signal-acquisition";
import type { SourceSummary } from "../../platform/official-feed/types";
import type { SignalRecord } from "../../domains/signal/store";

const source: SourceSummary = { source: "ccgp", keyword: "software", state: "unknown", recorded: 0,
  duplicates: 0, error: null, attemptedAt: null, succeededAt: null, checkpointAt: null, nextAttemptAt: null, page: null, pages: null };
const at = "2026-11-30T09:30:00Z";

test("completed progress replaces a queued receipt instead of keeping it indefinitely", () => {
  const initial = [source], request = { state: "queued" as const, baseline: acquisitionFingerprint(initial) };
  assert.equal(summarizeAcquisition(initial, [], undefined, request).state, "queued");
  const completed = [{ ...source, state: "empty" as const, succeededAt: at }];
  const result = summarizeAcquisition(completed, [], undefined, request);
  assert.equal(result.state, "idle");
  assert.equal(result.waiting, false);
  assert.equal(result.updatedAt, new Date(at).toISOString());
});
test("failed attempts never become the recent successful update", () => {
  const failed = { ...source, state: "failed" as const, error: "network" as const, attemptedAt: at };
  assert.equal(summarizeAcquisition([failed], []).updatedAt, null);
  assert.equal(summarizeAcquisition([failed], []).state, "retry");
  assert.equal(summarizeAcquisition([], [], { state: "failed", finishedAt: at, recorded: 0, duplicates: 0, unmapped: 0 }).updatedAt, null);
});
test("partial saved acquisitions count as updates without mistaking publication dates", () => {
  const signal: SignalRecord = { id: "notice", workspaceId: "workspace", source: "ggzy", sourceRef: "external-id",
    subject: "Procurement", signalType: "tender", status: "new", score: null, accountId: null, targeting: null,
    detectedAt: new Date("2026-11-01"), payload: { fetched_at: at } };
  assert.equal(summarizeAcquisition([source], [signal]).updatedAt, new Date(at).toISOString());
  assert.equal(summarizeAcquisition([source], [{ ...signal, payload: { fetched_at: "bad" } }]).updatedAt, null);
  assert.equal(summarizeAcquisition([source], [{ ...signal, source: "manual" }]).updatedAt, null);
});
test("one running source never hides another source waiting for retry", () => {
  const result = summarizeAcquisition([{ ...source, state: "running" }, { ...source, source: "ggzy", state: "failed" }], []);
  assert.equal(result.state, "partial");
  assert.equal(result.warning, true);
});
test("stale request failures and cooldown receipts yield to newer authoritative progress", () => {
  for (const state of ["failed", "deferred"] as const) {
    const request = { state, baseline: acquisitionFingerprint([source]), error: state === "failed" ? "failed request" : undefined };
    assert.equal(summarizeAcquisition([source], [], undefined, request).state, state === "failed" ? "requestFailed" : "deferred");
    assert.equal(summarizeAcquisition([{ ...source, state: "updated", succeededAt: at }], [], undefined, request).state, "idle");
    assert.equal(summarizeAcquisition([{ ...source, state: "updated", succeededAt: at }], [], undefined, request).requestError, undefined);
  }
});
