import { test } from "node:test";
import assert from "node:assert/strict";
import { stageMilestoneCreation, readMilestoneCreation, clearMilestoneCreation, isMilestoneCreationPage, milestoneCreationValidation, requestMilestoneDraft } from "./milestone-creation";
import { emptyMilestoneCreation } from "../../domains/delivery/lib/milestone-creation";
import { conversationRoute } from "./xiaoyu-conversation-route";
test("milestone seed is scoped and expires; edit/task keeps the original path", () => {
  const url = stageMilestoneCreation("ws:alice", "private", "project", 10), id = new URL(url, "https://app.test").searchParams.get("start");
  assert.ok(!url.includes("private")); assert.equal(readMilestoneCreation("ws:alice", id, 11)?.text, "private"); assert.equal(readMilestoneCreation("ws:bob", id, 11), null); assert.equal(readMilestoneCreation("ws:alice", id, 600011), null); clearMilestoneCreation("ws:alice", id); assert.equal(readMilestoneCreation("ws:alice", id, 11), null);
  assert.equal(isMilestoneCreationPage("/delivery/new", new URLSearchParams()), true);
  for (const key of ["edit", "xyTask", "xyForm"]) assert.equal(isMilestoneCreationPage("/delivery/new", new URLSearchParams(`${key}=value`)), false);
  assert.equal(conversationRoute("/delivery/new").scope, "milestone:new:none");
});
test("required gaps are combined, date is optional and int32 sequence is explicit", () => {
  assert.deepEqual(milestoneCreationValidation(emptyMilestoneCreation).missing, ["projectId", "name", "sequence"]);
  const ready = { ...emptyMilestoneCreation, projectId: "p", name: "Pilot", sequence: "1" };
  assert.equal(milestoneCreationValidation(ready).ready, true);
  for (const patch of [{ sequence: "-1" }, { sequence: "1.1" }, { sequence: "2147483648" }, { dueAt: "2027-02-30" }, { name: "x".repeat(256) }]) assert.equal(milestoneCreationValidation({ ...ready, ...patch }).ready, false);
});
test("slow extraction is cancelled without occupying the save path", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] }); let aborted = 0;
  t.mock.method(globalThis, "fetch", (_url: string, init: RequestInit) => new Promise((_resolve, reject) => init.signal!.addEventListener("abort", () => { aborted++; reject(new DOMException("stop", "AbortError")); }, { once: true })));
  const result = assert.rejects(requestMilestoneDraft({ text: "free", values: emptyMilestoneCreation }), { name: "AbortError" }); t.mock.timers.tick(8000); await result;
  const controller = new AbortController(), stopped = assert.rejects(requestMilestoneDraft({ text: "free", values: emptyMilestoneCreation }, controller.signal), { name: "AbortError" }); controller.abort(); await stopped; assert.equal(aborted, 2);
});
