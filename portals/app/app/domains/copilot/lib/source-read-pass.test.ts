import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import type { TaskContext } from "../task-service";
import { sourceReadPass } from "./source-read-pass";
import type { TaskSource } from "./task-contract";

function fixture() {
  const object = { kind: "account" as const, id: randomUUID() };
  let version = "current", calls = 0;
  const context = { source: async () => { calls++; return { ...object, version }; } } as unknown as TaskContext;
  context.refresh = async () => context;
  return { object, context, change: () => { version = "corrected"; }, calls: () => calls };
}
const refuse = (): never => { throw Error("source_changed"); };

test("one provenance phase shares concurrent reads but rereads the source after all assembly", async () => {
  const f = fixture(), pass = sourceReadPass(f.context, refuse);
  const results = await Promise.all(Array.from({ length: 8 }, () => pass.context.source(f.object)));
  assert.ok(results.every(row => row?.version === "current")); assert.equal(f.calls(), 1);
  const refreshed = await pass.context.refresh();
  assert.equal((await refreshed!.source(f.object))?.version, "current"); assert.equal(f.calls(), 1);
  await pass.verify(); assert.equal(f.calls(), 2);
  const final = sourceReadPass(f.context, refuse);
  await final.context.source(f.object); await final.context.source(f.object); await final.verify(); assert.equal(f.calls(), 4);
});

test("a source changed during assembly cannot be delivered from a shared earlier read", async () => {
  const f = fixture(), pass = sourceReadPass(f.context, refuse);
  await pass.context.source(f.object); f.change();
  assert.equal((await pass.context.source(f.object))?.version, "current");
  await assert.rejects(pass.verify(), /source_changed/);
});

test("a fresh identity context never receives the previous context's source result", async () => {
  const f = fixture(), pass = sourceReadPass(f.context, refuse);
  await pass.context.source(f.object);
  const revoked = { ...f.context, source: async () => null };
  f.context.refresh = async () => revoked;
  const current = await pass.context.refresh();
  assert.equal(await current!.source(f.object), null);
  assert.equal(await current!.source(f.object), null);
  await assert.rejects(pass.verify(), /source_changed/);
});

test("final source reads refuse deletion, version changes and substituted object identities", async () => {
  for (const failure of ["missing", "kind", "id", "version"] as const) {
    const f = fixture(), pass = sourceReadPass(f.context, refuse);
    await pass.context.source(f.object); await pass.context.source(f.object);
    f.context.source = async () => failure === "missing" ? null : { ...f.object, version: "current",
      ...(failure === "kind" ? { kind: "opportunity" } : failure === "id" ? { id: randomUUID() } : { version: "changed" }) } as TaskSource;
    await assert.rejects(pass.verify(), /source_changed/);
  }
});

test("final verification drains a bounded started batch before propagating an infrastructure error", async () => {
  const f = fixture(), sources = Array.from({ length: 5 }, () => ({ ...f.object, id: randomUUID(), version: "current" }));
  let final = false, active = 0, peak = 0, reads = 0;
  const error = Error("backend_unavailable");
  f.context.source = async object => {
    if (!final) return sources.find(row => row.id === object.id)!;
    reads++; active++; peak = Math.max(peak, active);
    try { await new Promise<void>(resolve => setImmediate(resolve)); if (object.id === sources[0]!.id) throw error;
      return sources.find(row => row.id === object.id)!;
    } finally { active--; }
  };
  const pass = sourceReadPass(f.context, refuse);
  for (const source of sources) { await pass.context.source(source); await pass.context.source(source); }
  final = true;
  await assert.rejects(pass.verify(), value => value === error);
  assert.equal(active, 0); assert.equal(peak, 4); assert.equal(reads, 4);
});


test("independent sources with no reused result keep the original single read per phase", async () => {
  const f = fixture(), pass = sourceReadPass(f.context, refuse);
  await pass.context.source(f.object);
  await pass.verify(); assert.equal(f.calls(), 1);
});
