import { test } from "node:test";
import assert from "node:assert/strict";
import { stageOpportunityCreation, readOpportunityCreation, clearOpportunityCreation, requestOpportunityDraft, isOpportunityCreationPage } from "./opportunity-creation";
import { stageContactCreation, readContactCreation } from "./contact-creation";
import { emptyOpportunityCreation } from "../../domains/pipeline/lib/opportunity-draft";
test("opportunity handoff is opaque and scoped to member/workspace/route; existing editors and bound tasks retain their path", () => {
  const href = stageOpportunityCreation("ws:alice", "private opportunity input", undefined, 100), id = new URL(href, "https://app.test").searchParams.get("start");
  assert.equal(href.includes("private"), false); assert.equal(readOpportunityCreation("ws:alice", id, 101)?.text, "private opportunity input");
  assert.equal(readOpportunityCreation("ws:bob", id, 101), null); assert.equal(readOpportunityCreation("other:alice", id, 101), null); assert.equal(readContactCreation("ws:alice", id, 101), null);
  assert.equal(readOpportunityCreation("ws:alice", id, 600101), null); clearOpportunityCreation("ws:alice", id); assert.equal(readOpportunityCreation("ws:alice", id, 101), null);
  const contactId = new URL(stageContactCreation("ws:alice", "other", undefined, 100), "https://app.test").searchParams.get("start"); assert.equal(readOpportunityCreation("ws:alice", contactId, 101), null);
  assert.equal(isOpportunityCreationPage("/pipeline/new", new URLSearchParams()), true);
  for (const key of ["xyTask", "xyForm"]) assert.equal(isOpportunityCreationPage("/pipeline/new", new URLSearchParams(`${key}=x`)), false);
});
test("timeout and stop abort only opportunity extraction fetch, leaving native saves independent", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] }); let aborted = 0;
  t.mock.method(globalThis, "fetch", (_url: string, init: RequestInit) => new Promise((_resolve, reject) => init.signal!.addEventListener("abort", () => { aborted++; reject(new DOMException("stop", "AbortError")); }, { once: true })));
  const waiting = assert.rejects(requestOpportunityDraft({ text: "parse", values: emptyOpportunityCreation }), { name: "AbortError" }); t.mock.timers.tick(8000); await waiting;
  const controller = new AbortController(), stopped = assert.rejects(requestOpportunityDraft({ text: "parse", values: emptyOpportunityCreation }, controller.signal), { name: "AbortError" }); controller.abort(); await stopped; assert.equal(aborted, 2);
});
