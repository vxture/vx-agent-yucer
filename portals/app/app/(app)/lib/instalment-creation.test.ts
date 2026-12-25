import { test } from "node:test";
import assert from "node:assert/strict";
import { stageInstalmentCreation, readInstalmentCreation, clearInstalmentCreation, isInstalmentCreationPage, instalmentCreationValidation, requestInstalmentDraft } from "./instalment-creation";
import { emptyInstalmentCreation } from "../../domains/delivery/lib/instalment-creation";
import { conversationRoute } from "./xiaoyu-conversation-route";
test("instalment seed is scoped and expires; edit/task keeps the original path", () => {
  const url = stageInstalmentCreation("ws:alice", "private", "project", undefined, 10), id = new URL(url, "https://app.test").searchParams.get("start");
  assert.ok(!url.includes("private")); assert.equal(readInstalmentCreation("ws:alice", id, 11)?.text, "private"); assert.equal(readInstalmentCreation("ws:bob", id, 11), null); assert.equal(readInstalmentCreation("ws:alice", id, 600011), null); clearInstalmentCreation("ws:alice", id); assert.equal(readInstalmentCreation("ws:alice", id, 11), null);
  assert.equal(isInstalmentCreationPage("/collection/instalment", new URLSearchParams()), true);
  for (const key of ["xyTask", "xyForm"]) assert.equal(isInstalmentCreationPage("/collection/instalment", new URLSearchParams(`${key}=value`)), false);
  assert.equal(conversationRoute("/collection/instalment").scope, "instalment:new:none:none");
});
test("required gaps together, date optional, amount positive and currency explicit", () => {
  assert.deepEqual(instalmentCreationValidation(emptyInstalmentCreation).missing, ["projectId", "milestoneId", "plannedAmount", "currency"]);
  const ready = { ...emptyInstalmentCreation, projectId: "p", milestoneId: "m", plannedAmount: "1.20", currency: "CNY" };
  assert.equal(instalmentCreationValidation(ready).ready, true);
  for (const patch of [{ plannedAmount: "" }, { plannedAmount: "0" }, { plannedAmount: "1.001" }, { currency: "invalid" }, { dueAt: "2027-02-30" }]) assert.equal(instalmentCreationValidation({ ...ready, ...patch }).ready, false);
});
test("slow extraction is cancelled without occupying the save path", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] }); let aborted = 0;
  t.mock.method(globalThis, "fetch", (_url: string, init: RequestInit) => new Promise((_resolve, reject) => init.signal!.addEventListener("abort", () => { aborted++; reject(new DOMException("stop", "AbortError")); }, { once: true })));
  const result = assert.rejects(requestInstalmentDraft({ text: "free", values: emptyInstalmentCreation }), { name: "AbortError" }); t.mock.timers.tick(8000); await result;
  const controller = new AbortController(), stopped = assert.rejects(requestInstalmentDraft({ text: "free", values: emptyInstalmentCreation }, controller.signal), { name: "AbortError" }); controller.abort(); await stopped; assert.equal(aborted, 2);
});
