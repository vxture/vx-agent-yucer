import { test } from "node:test";
import assert from "node:assert/strict";
import { clearSegmentCreation, isSegmentCreationPage, readSegmentCreation, requestSegmentDraft, stageSegmentCreation } from "./segment-creation";
import { conversationRoute } from "./xiaoyu-conversation-route";
import { segmentFillValues } from "../../domains/strategy/lib/segment-draft";
const emptySegmentCreation=segmentFillValues("",{industries:[],regions:[]});
test("segment handoff is opaque, scoped, expires and separates ordinary creation from edits/tasks", () => {
  const url = stageSegmentCreation("ws:alice", "private item", 10), params = new URL(url, "https://app.test").searchParams, id = params.get("start");
  assert.ok(!url.includes("private")); assert.equal(readSegmentCreation("ws:alice", id, 11)?.text, "private item"); assert.equal(readSegmentCreation("ws:bob", id, 11), null); assert.equal(readSegmentCreation("other:alice", id, 11), null); assert.equal(readSegmentCreation("ws:alice", id, 600011), null);
  clearSegmentCreation("ws:alice", id); assert.equal(readSegmentCreation("ws:alice", id, 11), null);
  assert.equal(isSegmentCreationPage("/segment/new", params), true);
  for (const k of ["id", "code", "xyTask", "xyForm"]) assert.equal(isSegmentCreationPage("/segment/new", new URLSearchParams(`${k}=x`)), false);
  assert.equal(conversationRoute("/segment/new", params.toString()).scope, conversationRoute("/segment").scope);
});
test("timeout and stop cancel extraction independently of the native business writer", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] }); let aborted = 0;
  t.mock.method(globalThis, "fetch", (_url: string, init: RequestInit) => new Promise((_resolve, reject) => init.signal!.addEventListener("abort", () => { aborted++; reject(new DOMException("stop", "AbortError")); }, { once: true })));
  const pending = assert.rejects(requestSegmentDraft({ text: "parse", values: emptySegmentCreation }), { name: "AbortError" }); t.mock.timers.tick(8000); await pending;
  const controller = new AbortController(), stopped = assert.rejects(requestSegmentDraft({ text: "parse", values: emptySegmentCreation }, controller.signal), { name: "AbortError" }); controller.abort(); await stopped; assert.equal(aborted, 2);
});
