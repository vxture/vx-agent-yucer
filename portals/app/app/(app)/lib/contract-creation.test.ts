import { test } from "node:test";
import assert from "node:assert/strict";
import { clearContractCreation, isContractCreationPage, readContractCreation, requestContractDraft, stageContractCreation } from "./contract-creation";
import { conversationRoute } from "./xiaoyu-conversation-route";

import { emptyContractCreation } from "../../domains/delivery/lib/contract-creation";
test("contract handoff is opaque, scoped, expires and separates ordinary creation from edits/tasks", () => {
  const url = stageContractCreation("ws:alice", "private item", undefined, undefined, 10), params = new URL(url, "https://app.test").searchParams, id = params.get("start");
  assert.ok(!url.includes("private")); assert.equal(readContractCreation("ws:alice", id, 11)?.text, "private item"); assert.equal(readContractCreation("ws:bob", id, 11), null); assert.equal(readContractCreation("other:alice", id, 11), null); assert.equal(readContractCreation("ws:alice", id, 600011), null);
  clearContractCreation("ws:alice", id); assert.equal(readContractCreation("ws:alice", id, 11), null);
  assert.equal(isContractCreationPage("/account/contract/new", params), true);
  for (const k of ["xyTask", "xyForm"]) assert.equal(isContractCreationPage("/account/contract/new", new URLSearchParams(`${k}=x`)), false);
  assert.equal(conversationRoute("/account/contract/new", params.toString()).scope, conversationRoute("/account/contract/new").scope);
});
test("timeout and stop cancel extraction independently of the native business writer", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] }); let aborted = 0;
  t.mock.method(globalThis, "fetch", (_url: string, init: RequestInit) => new Promise((_resolve, reject) => init.signal!.addEventListener("abort", () => { aborted++; reject(new DOMException("stop", "AbortError")); }, { once: true })));
  const pending = assert.rejects(requestContractDraft({ text: "parse", values: emptyContractCreation }), { name: "AbortError" }); t.mock.timers.tick(8000); await pending;
  const controller = new AbortController(), stopped = assert.rejects(requestContractDraft({ text: "parse", values: emptyContractCreation }, controller.signal), { name: "AbortError" }); controller.abort(); await stopped; assert.equal(aborted, 2);
});
