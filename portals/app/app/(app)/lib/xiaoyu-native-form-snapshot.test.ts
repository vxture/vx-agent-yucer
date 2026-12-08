import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { nativeFormValuesSnapshot } from "./xiaoyu-native-form-snapshot";
import { XiaoyuNativeSave, type NativeSaveSnapshot } from "./xiaoyu-native-save";

test("a complete page snapshot detects newly enabled, removed and changed native fields", () => {
  const page = { name: "Reviewed customer", tier: "standard", plan: undefined, childLinks: [] };
  const frozen = nativeFormValuesSnapshot(page);
  assert.equal(frozen, nativeFormValuesSnapshot({ childLinks: [], tier: "standard", name: page.name }));
  for (const edited of [
    { ...page, plan: { period: "2026", targetAmount: 200, contactCadenceDays: 30, execCadenceDays: 90 } },
    { ...page, name: "Changed customer" },
    { name: page.name, childLinks: [] },
    { ...page, plan: null },
  ]) assert.notEqual(nativeFormValuesSnapshot(edited), frozen);
});

test("nested object order is immaterial while relation order and null values remain exact", () => {
  const first = { content: { b: { x: 1, y: null }, a: 2 }, relations: [{ id: "a" }, { id: "b" }] };
  const reordered = { relations: [{ id: "a" }, { id: "b" }], content: { a: 2, b: { y: null, x: 1 } } };
  assert.equal(nativeFormValuesSnapshot(first), nativeFormValuesSnapshot(reordered));
  assert.notEqual(nativeFormValuesSnapshot(first), nativeFormValuesSnapshot({ ...first, relations: [...first.relations].reverse() }));
  assert.notEqual(nativeFormValuesSnapshot(first), nativeFormValuesSnapshot({ ...first, content: { b: { x: 1 }, a: 2 } }));
});

test("the page comparison follows JSON serialization without changing the frozen native request", async () => {
  const fields = { name: "Reviewed customer", plan: undefined, childLinks: [], tier: "standard" };
  const original: NativeSaveSnapshot = { taskId: randomUUID(), key: "account", draftId: randomUUID(), module: "account", targetId: null, fields };
  const frozenPage = nativeFormValuesSnapshot(fields), bodies: string[] = [];
  const receipt = { id: randomUUID(), result: { object: { kind: "account", id: randomUUID() }, version: "verified", operation: "save", href: "/account" } };
  const native = new XiaoyuNativeSave((async (_url, init) => {
    bodies.push(String(init?.body));
    return bodies.length === 1 ? new Response("unavailable", { status: 503 }) : Response.json(receipt);
  }) as typeof fetch);
  await assert.rejects(native.save(async () => original), /native_save_unknown/);
  const request = native.snapshot;
  assert.notEqual(nativeFormValuesSnapshot({ ...fields, plan: { period: "2026" } }), frozenPage);
  assert.deepEqual(native.snapshot, request);
  assert.equal(nativeFormValuesSnapshot({ tier: fields.tier, childLinks: [], name: fields.name }), frozenPage);
  assert.deepEqual(await native.save(async () => { throw Error("retry_must_not_prepare"); }), receipt);
  assert.equal(bodies.length, 2); assert.equal(bodies[0], bodies[1]);
  assert.equal(native.snapshot, null);
});
