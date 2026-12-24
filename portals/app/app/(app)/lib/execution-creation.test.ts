import { test } from "node:test";
import assert from "node:assert/strict";
import { clearExecutionCreation, isExecutionCreationPage, readExecutionCreation, requestExecutionDraft, stageExecutionCreation } from "./execution-creation";
import { conversationRoute } from "./xiaoyu-conversation-route";
import { emptyExecutionCreation } from "../../domains/campaign/lib/execution-creation";
test("execution handoff is opaque, scoped, expires and separates ordinary creation from edits/tasks", () => {
  const url = stageExecutionCreation("ws:alice", "private item", "00000000-0000-4000-a000-000000000001", 10), params = new URL(url, "https://app.test").searchParams, id = params.get("start");
  assert.ok(!url.includes("private")); assert.equal(readExecutionCreation("ws:alice", id, 11)?.text, "private item"); assert.equal(readExecutionCreation("ws:bob", id, 11), null); assert.equal(readExecutionCreation("other:alice", id, 11), null); assert.equal(readExecutionCreation("ws:alice", id, 600011), null);
  clearExecutionCreation("ws:alice", id); assert.equal(readExecutionCreation("ws:alice", id, 11), null);
  assert.equal(isExecutionCreationPage("/campaign/new", params), true);
  for (const k of ["execution", "xyTask", "xyForm"]) assert.equal(isExecutionCreationPage("/campaign/new", new URLSearchParams(`${k}=x`)), false);
  assert.notEqual(conversationRoute("/campaign/new", params.toString()).scope, conversationRoute("/campaign").scope);
});
test("timeout and stop cancel extraction independently of the native business writer", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] }); let aborted = 0;
  t.mock.method(globalThis, "fetch", (_url: string, init: RequestInit) => new Promise((_resolve, reject) => init.signal!.addEventListener("abort", () => { aborted++; reject(new DOMException("stop", "AbortError")); }, { once: true })));
  const pending = assert.rejects(requestExecutionDraft({ text: "parse", values: emptyExecutionCreation }), { name: "AbortError" }); t.mock.timers.tick(8000); await pending;
  const controller = new AbortController(), stopped = assert.rejects(requestExecutionDraft({ text: "parse", values: emptyExecutionCreation }, controller.signal), { name: "AbortError" }); controller.abort(); await stopped; assert.equal(aborted, 2);
});
