import { test } from "node:test";
import assert from "node:assert/strict";
import { stageProductCreation, readProductCreation, clearProductCreation, requestProductDraft, isProductCreationPage } from "./product-creation";
import { stageContactCreation, readContactCreation } from "./contact-creation";
import { emptyProductCreation } from "../../domains/catalog/lib/product-draft";
test("product handoff is opaque and scoped to member/workspace/route; existing editors and bound tasks retain their path", () => {
  const href = stageProductCreation("ws:alice", "private product input", 100), id = new URL(href, "https://app.test").searchParams.get("start");
  assert.equal(href.includes("private"), false); assert.equal(readProductCreation("ws:alice", id, 101)?.text, "private product input");
  assert.equal(readProductCreation("ws:bob", id, 101), null); assert.equal(readProductCreation("other:alice", id, 101), null); assert.equal(readContactCreation("ws:alice", id, 101), null);
  assert.equal(readProductCreation("ws:alice", id, 600101), null); clearProductCreation("ws:alice", id); assert.equal(readProductCreation("ws:alice", id, 101), null);
  const contactId = new URL(stageContactCreation("ws:alice", "other", undefined, 100), "https://app.test").searchParams.get("start"); assert.equal(readProductCreation("ws:alice", contactId, 101), null);
  assert.equal(isProductCreationPage("/catalog/new", new URLSearchParams()), true);
  for (const key of ["id", "code", "xyTask", "xyForm"]) assert.equal(isProductCreationPage("/catalog/new", new URLSearchParams(`${key}=x`)), false);
});
test("timeout and stop abort only product extraction fetch, leaving native saves independent", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] }); let aborted = 0;
  t.mock.method(globalThis, "fetch", (_url: string, init: RequestInit) => new Promise((_resolve, reject) => init.signal!.addEventListener("abort", () => { aborted++; reject(new DOMException("stop", "AbortError")); }, { once: true })));
  const waiting = assert.rejects(requestProductDraft({ text: "parse", values: emptyProductCreation }), { name: "AbortError" }); t.mock.timers.tick(8000); await waiting;
  const controller = new AbortController(), stopped = assert.rejects(requestProductDraft({ text: "parse", values: emptyProductCreation }, controller.signal), { name: "AbortError" }); controller.abort(); await stopped; assert.equal(aborted, 2);
});
