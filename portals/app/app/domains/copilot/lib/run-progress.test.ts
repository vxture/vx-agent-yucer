import { test } from "node:test";
import assert from "node:assert/strict";
import { runProgress } from "./run-progress";
import type { TaskRun } from "./task-run";

const run = (status: TaskRun["status"] = "running"): TaskRun => ({ requestId: "private-request", turnId: null,
  status, cancelRequestId: null, createdAt: "2026-12-30T00:00:00Z", finishedAt: null, sequence: 0, events: [] });
test("public progress keeps only known execution facts, never raw diagnostic values", () => {
  const value = run();
  value.events = ["preflight", "turn_started", "transport_started", "model", "tool", "verify", "persist", "complete"].map((phase, sequence) =>
    ({ phase, sequence, at: "now", transportAttemptId: "private-attempt" })) as TaskRun["events"];
  assert.deepEqual(runProgress(value), { status: "running", steps: ["preparing", "answering", "reading", "checking", "recording", "completed"] });
  assert.doesNotMatch(JSON.stringify(runProgress(value)), /private-|transport|preflight/);
});
test("a finished local request with upstream work still running stays pending verification", () => {
  const value = run("interrupted"); value.finishedAt = "now";
  value.upstream = { available: true, value: { state: "running", events: [], sequence: 1,
    transportAttemptId: "private-attempt", requestId: "private-model", taskId: "private-task", remoteStopAcknowledged: "unknown" } };
  assert.equal(runProgress(value).status, "checking");
  value.upstream.value!.state = "aborted";
  assert.equal(runProgress(value).status, "interrupted");
  assert.equal(runProgress(run("succeeded")).status, "succeeded");
});
