import assert from "node:assert/strict";
import test from "node:test";
import { XiaoyuExecutionRead } from "./xiaoyu-execution-read";

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>(done => { resolve = done; });
  return { promise, resolve };
}
const tick = () => new Promise<void>(resolve => setImmediate(resolve));

test("passive refreshes share a slow versioned read and all await its result", async () => {
  const read = new XiaoyuExecutionRead(), response = deferred();
  let starts = 0, signal!: AbortSignal;
  const first = read.run("task:3", async current => { starts++; signal = current; await response.promise; });
  await tick();
  for (let refresh = 0; refresh < 20; refresh++) {
    assert.equal(read.run("task:3", async () => { starts++; }), first);
  }
  assert.equal(starts, 1);
  assert.equal(signal.aborted, false);
  assert.equal(read.pending, true);
  let finished = false;
  void first.then(() => { finished = true; });
  await tick();
  assert.equal(finished, false);
  response.resolve();
  await first;
  assert.equal(finished, true);
  assert.equal(read.pending, false);
});

test("a new revision or task cancels the old read without letting its late completion clear the new owner", async () => {
  for (const nextKey of ["task:4", "other-task:3"]) {
    const read = new XiaoyuExecutionRead(), oldResponse = deferred(), newResponse = deferred();
    let oldSignal!: AbortSignal, newSignal!: AbortSignal;
    const old = read.run("task:3", async signal => { oldSignal = signal; await oldResponse.promise; });
    await tick();
    const current = read.run(nextKey, async signal => { newSignal = signal; await newResponse.promise; });
    await tick();
    assert.equal(oldSignal.aborted, true);
    oldResponse.resolve();
    await old;
    assert.equal(read.pending, true);
    assert.equal(newSignal.aborted, false);
    assert.equal(read.run(nextKey, async () => assert.fail("duplicate read")), current);
    newResponse.resolve();
    await current;
    assert.equal(read.pending, false);
  }
});

test("an explicit check or business update replaces an in-flight read of the same version", async () => {
  const read = new XiaoyuExecutionRead(), oldResponse = deferred(), freshResponse = deferred();
  let oldSignal!: AbortSignal, freshSignal!: AbortSignal;
  const old = read.run("task:3", async signal => { oldSignal = signal; await oldResponse.promise; });
  await tick();
  const fresh = read.run("task:3", async signal => { freshSignal = signal; await freshResponse.promise; }, true);
  await tick();
  assert.notEqual(fresh, old);
  assert.equal(oldSignal.aborted, true);
  oldResponse.resolve();
  await old;
  assert.equal(read.pending, true);
  assert.equal(freshSignal.aborted, false);
  freshResponse.resolve();
  await fresh;
});

test("writes and scope invalidation can cancel before a scheduled read starts", async () => {
  const read = new XiaoyuExecutionRead();
  const cancelled = read.run("task:3", async () => assert.fail("cancelled read started"));
  read.abort();
  await cancelled;
  assert.equal(read.pending, false);
  let signal!: AbortSignal;
  const response = deferred();
  const started = read.run("task:3", async current => { signal = current; await response.promise; });
  await tick();
  read.abort();
  assert.equal(signal.aborted, true);
  assert.equal(read.pending, false);
  response.resolve();
  await started;
});

test("a failed read releases ownership so the next passive check can recover", async () => {
  const read = new XiaoyuExecutionRead();
  await assert.rejects(read.run("task:3", async () => { throw Error("unavailable"); }), /unavailable/);
  assert.equal(read.pending, false);
  let recovered = false;
  await read.run("task:3", async signal => { assert.equal(signal.aborted, false); recovered = true; });
  assert.equal(recovered, true);
  assert.equal(read.pending, false);
});
