import assert from "node:assert/strict";
import { test } from "node:test";
import { readDealSource } from "./read-detail-source";
test("one failed supplementary deal source remains unknown while successful deal facts remain usable", async () => {
  const [main, secondary] = await Promise.all([readDealSource("record", async () => ({ ok: true, value: { name: "QA" } })), readDealSource("judgements", async () => { throw Error("private SQL and credentials must not escape"); })]);
  assert.deepEqual(main, { ok: true, value: { name: "QA" } });
  assert.equal(secondary.ok, false);
  assert.doesNotMatch(JSON.stringify(secondary), /private|SQL|credentials/);
  assert.deepEqual(await readDealSource("record", async () => ({ ok: false, violations: [{ code: "permission_denied", message: "refused" }] })), { ok: false, violations: [{ code: "permission_denied", message: "refused" }] });
});
