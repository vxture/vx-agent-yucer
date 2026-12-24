import { test } from "node:test";
import assert from "node:assert/strict";
import { clearSolutionCreation, isSolutionCreationPage, readSolutionCreation, requestSolutionDraft, stageSolutionCreation } from "./solution-creation";
import { conversationRoute } from "./xiaoyu-conversation-route";

const emptySolutionCreation={name:"",summary:"",scenario:"",novelty:null,items:[]};
test("solution handoff is opaque, scoped, expires and separates ordinary creation from edits/tasks", () => {
  const url = stageSolutionCreation("ws:alice", "private item", 10), params = new URL(url, "https://app.test").searchParams, id = params.get("start");
  assert.ok(!url.includes("private")); assert.equal(readSolutionCreation("ws:alice", id, 11)?.text, "private item"); assert.equal(readSolutionCreation("ws:bob", id, 11), null); assert.equal(readSolutionCreation("other:alice", id, 11), null); assert.equal(readSolutionCreation("ws:alice", id, 600011), null);
  clearSolutionCreation("ws:alice", id); assert.equal(readSolutionCreation("ws:alice", id, 11), null);
  assert.equal(isSolutionCreationPage("/solution/new", params), true);
  for (const k of ["id", "code", "xyTask", "xyForm"]) assert.equal(isSolutionCreationPage("/solution/new", new URLSearchParams(`${k}=x`)), false);
  assert.equal(conversationRoute("/solution/new", params.toString()).scope, conversationRoute("/solution").scope);
});
test("timeout and stop cancel extraction independently of the native business writer", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] }); let aborted = 0;
  t.mock.method(globalThis, "fetch", (_url: string, init: RequestInit) => new Promise((_resolve, reject) => init.signal!.addEventListener("abort", () => { aborted++; reject(new DOMException("stop", "AbortError")); }, { once: true })));
  const pending = assert.rejects(requestSolutionDraft({ text: "parse", values: emptySolutionCreation }), { name: "AbortError" }); t.mock.timers.tick(8000); await pending;
  const controller = new AbortController(), stopped = assert.rejects(requestSolutionDraft({ text: "parse", values: emptySolutionCreation }, controller.signal), { name: "AbortError" }); controller.abort(); await stopped; assert.equal(aborted, 2);
});
