import assert from "node:assert/strict";
import { test } from "node:test";
import { MemoryReadScope } from "./memory-read-scope";

const tick = () => new Promise<void>(resolve => setImmediate(resolve));
const deferred = () => { let resolve!: () => void; const promise = new Promise<void>(done => { resolve = done; }); return { promise, resolve }; };

test("four saturated roots recurse without waiting for a branch permit or starting extra forks", { timeout: 2000 }, async () => {
  const scope = new MemoryReadScope(), entered = deferred(); let roots = 0, children = 0;
  await scope.roots([0, 1, 2, 3], async () => {
    if (++roots === 4) entered.resolve(); await entered.promise;
    assert.equal(await scope.parents([0, 1, 2, 3], async () => { children++; await tick(); return true; }), true);
  });
  assert.equal(children, 16); assert.equal(scope.snapshot().branchPeak, 4);
  assert.equal(scope.snapshot().branches, 0); assert.equal(scope.snapshot().queuedBranches, 0);
});

test("earlier parent false drains later failures, preserves order and never starts the next batch", async () => {
  const scope = new MemoryReadScope(), release = deferred(), entered = deferred(), reads: number[] = [];
  let laterSettled = false, finished = false;
  const operation = scope.roots([0], async () => {
    assert.equal(await scope.parents([0, 1, 2, 3, 4], async index => {
      reads.push(index);
      if (index === 0) { entered.resolve(); await release.promise; return false; }
      if (index === 2) { laterSettled = true; throw Error("later private infrastructure error"); }
      await tick(); return true;
    }), false);
  }).finally(() => { finished = true; });
  await entered.promise; await tick();
  const beforeRelease = finished; release.resolve(); await operation;
  assert.equal(beforeRelease, false); assert.equal(laterSettled, true); assert.deepEqual(reads, [0, 1, 2, 3]);
  assert.equal(scope.snapshot().branches, 0);
});

test("earlier parent exception is the same error after all started siblings settle", async () => {
  const scope = new MemoryReadScope(), release = deferred(), entered = deferred(), original = Error("original infrastructure error");
  let running = 0, finished = false;
  const operation = scope.roots([0], async () => {
    await scope.parents([0, 1, 2, 3, 4], async index => {
      running++;
      try {
        if (index === 0) throw original;
        if (index === 1) { entered.resolve(); await release.promise; }
        return false;
      } finally { running--; }
    });
  }).finally(() => { finished = true; });
  await entered.promise; await tick(); const beforeRelease = finished;
  release.resolve(); await assert.rejects(operation, error => error === original);
  assert.equal(beforeRelease, false); assert.equal(running, 0); assert.equal(scope.snapshot().branches, 0);
});

test("a later independent invocation reexecutes every leaf and a scope cannot host overlapping root invocations", async () => {
  const scope = new MemoryReadScope(), release = deferred(), entered = deferred(); let reads = 0;
  const first = scope.roots([0], async () => { entered.resolve(); await release.promise; reads++; });
  await entered.promise;
  await assert.rejects(scope.roots([0], async () => { reads++; }), /memory_read_scope_in_use/);
  release.resolve(); await first;
  await new MemoryReadScope().roots([0], async () => { reads++; });
  assert.equal(reads, 2); assert.equal(scope.snapshot().branches, 0);
});
