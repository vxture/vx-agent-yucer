import assert from "node:assert/strict";
import { test } from "node:test";
import { recordMemoryOriginChecks, taskVerificationObservation } from "./task-verification-observation";
import { validTaskVerification } from "./task-verification-contract";
import { readTaskArtifacts, turnFailureArtifacts } from "./task-artifacts";

test("inclusive phase timings retain failed operations and request-local counters without private values", async () => {
  let clock = 0; const first = taskVerificationObservation(() => clock), second = taskVerificationObservation(() => clock);
  const original = Error("private payload must not escape");
  await first.run(async () => {
    recordMemoryOriginChecks({ occurrences: 5, unique: 1, shared: 4, finalChecks: 5 });
    await assert.rejects(first.measure("model_tools", async () => {
      clock += 10;
      await first.measure("tool_before", async () => { clock += 7; throw original; });
    }), error => error === original);
    await second.run(async () => { recordMemoryOriginChecks({ occurrences: 2, unique: 2, shared: 0, finalChecks: 2 }); });
  });
  recordMemoryOriginChecks({ occurrences: 100, unique: 100, shared: 0, finalChecks: 100 });
  const observed = first.snapshot();
  assert.deepEqual(observed.phases, [{ phase: "model_tools", count: 1, sumMs: 17, maxMs: 17 }, { phase: "tool_before", count: 1, sumMs: 7, maxMs: 7 }]);
  assert.equal(observed.inclusive, true);
  assert.deepEqual(observed.memoryOrigins, { passes: 1, occurrences: 5, unique: 1, shared: 4, finalChecks: 5 });
  assert.equal(second.snapshot().memoryOrigins.occurrences, 2);
  assert.equal(validTaskVerification(observed), true);
  assert.doesNotMatch(JSON.stringify(observed), /private|payload/);
});

test("bad timing sources cannot alter work, numeric output is bounded and the artifact parser rejects injected fields", async () => {
  const observer = taskVerificationObservation(() => { throw Error("clock unavailable"); });
  const sentinel = {};
  assert.equal(await observer.measure("pre_begin", async () => sentinel), sentinel);
  await observer.run(async () => recordMemoryOriginChecks({ occurrences: Infinity, unique: -1, shared: 10000000, finalChecks: NaN }));
  const snapshot = observer.snapshot();
  assert.equal(snapshot.wallMs, 0); assert.equal(snapshot.memoryOrigins.shared, 1000000);
  const artifact = turnFailureArtifacts({ totalTokens: 0, toolRounds: 0 }, Date.now(), {
    stage: "tool", category: "rule", modelFinished: false, sourceCount: 0, formCount: 0, modelRequests: 1, toolCalls: 1,
  });
  artifact.verification = snapshot;
  assert.equal(readTaskArtifacts(artifact), artifact);
  for (const verification of [{ ...snapshot, privateText: "reject" }, { ...snapshot, wallMs: -1 },
    { ...snapshot, phases: [{ phase: "secret", count: 1, sumMs: 1, maxMs: 1 }] },
    { ...snapshot, memoryOrigins: { ...snapshot.memoryOrigins, taskId: "reject" } }]) {
    assert.equal(readTaskArtifacts({ ...artifact, verification }), undefined);
  }
  assert.equal(readTaskArtifacts({ ...artifact, verification: undefined })?.verification, undefined, "old artifacts stay valid");
});
