import assert from "node:assert/strict";
import { test } from "node:test";
import { readSourceBatches } from "./source-read-batches";

const deferred = () => {
  let release!: () => void;
  const promise = new Promise<void>(resolve => { release = resolve; });
  return { promise, release };
};

test("source reads overlap only within a bounded batch and retain input order", async () => {
  const gates = Array.from({ length: 9 }, deferred), started: number[] = [];
  let active = 0, peak = 0;
  const run = readSourceBatches(gates, async gate => {
    const index = gates.indexOf(gate); started.push(index); active++; peak = Math.max(peak, active);
    await gate.promise; active--; return index;
  });
  await Promise.resolve();
  assert.deepEqual(started, [0, 1, 2, 3]);
  for (const index of [3, 1, 0]) gates[index]!.release();
  await Promise.resolve(); assert.equal(started.length, 4);
  gates[2]!.release();
  for (const gate of gates) gate.release();
  assert.deepEqual(await run, [0, 1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(peak, 4); assert.equal(active, 0);
});

test("a refusal waits for started siblings and preserves the first input failure without starting another batch", async () => {
  const gates = Array.from({ length: 5 }, deferred), started: number[] = [];
  const first = Error("first"), later = Error("later");
  let returned = false;
  const run = readSourceBatches(gates, async gate => {
    const index = gates.indexOf(gate); started.push(index); await gate.promise;
    if (index === 0) throw first;
    if (index === 2) throw later;
    return index;
  });
  const rejection = assert.rejects(run, error => { returned = true; return error === first; });
  gates[2]!.release(); gates[0]!.release();
  await Promise.resolve(); assert.equal(returned, false);
  gates[3]!.release(); await Promise.resolve(); assert.equal(returned, false);
  gates[1]!.release(); await rejection;
  assert.deepEqual(started, [0, 1, 2, 3]);
});

test("synchronous read errors settle the bounded batch and later passes always read again", async () => {
  const error = Error("refused"), started: number[] = [];
  await assert.rejects(readSourceBatches([0, 1, 2, 3, 4], item => {
    started.push(item); if (item === 0) throw error; return Promise.resolve(item);
  }), value => value === error);
  assert.deepEqual(started, [0, 1, 2, 3]);
  let version = "v1", reads = 0;
  const read = async () => { reads++; return version; };
  assert.deepEqual(await readSourceBatches([1], read), ["v1"]); version = "v2";
  assert.deepEqual(await readSourceBatches([1], read), ["v2"]); assert.equal(reads, 2);
  assert.deepEqual(await readSourceBatches([], read), []); assert.equal(reads, 2);
});
