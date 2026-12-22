import { test } from "node:test";
import assert from "node:assert/strict";
import { stageCustomerCreation, readCustomerCreation, clearCustomerCreation, stageCustomerEnrichment, readCustomerEnrichment, requestCustomerDraft } from "./customer-creation";

test("a company request moves between the chat and form without placing its content in URLs or another member's scope", () => {
  const href = stageCustomerCreation("workspace:alice", "Add a customer Acme with private notes", 100);
  const id = new URL(href, "https://app.example").searchParams.get("start");
  assert.ok(id); assert.equal(href.includes("Acme"), false); assert.equal(href.includes("private"), false);
  assert.equal(readCustomerCreation("workspace:bob", id, 101), null);
  assert.equal(readCustomerCreation("other:alice", id, 101), null);
  assert.equal(readCustomerCreation("workspace:alice", id, 101)?.name, "Acme");
  assert.equal(readCustomerCreation("workspace:alice", id, 600101), null);
  clearCustomerCreation("workspace:alice", id); assert.equal(readCustomerCreation("workspace:alice", id, 102), null);
});

test("an enrichment handoff belongs only to its existing customer and cannot seed a new customer", () => {
  const href = stageCustomerEnrichment("workspace:alice", "account-1", "Complete the company details");
  const id = new URL(href, "https://app.example").searchParams.get("start");
  assert.equal(readCustomerCreation("workspace:alice", id), null);
  assert.equal(readCustomerEnrichment("workspace:alice", "account-2", id), null);
  assert.equal(readCustomerEnrichment("workspace:bob", "account-1", id), null);
  assert.equal(readCustomerEnrichment("workspace:alice", "account-1", id)?.text, "Complete the company details");
  clearCustomerCreation("workspace:alice", id);
});

test("a stalled draft HTTP request is actually cancelled after10s, independently of server authentication or storage", async context => {
  context.mock.timers.enable({ apis: ["setTimeout"] });
  let aborted = false;
  context.mock.method(globalThis, "fetch", (_url: string, init: RequestInit) => new Promise((_resolve, reject) => {
    init.signal!.addEventListener("abort", () => { aborted = true; reject(new DOMException("aborted", "AbortError")); }, { once: true });
  }));
  const pending = requestCustomerDraft({ text: "Acme", values: {} as import("../../domains/account/lib/registration-draft").RegistrationDraftValues });
  const rejected = assert.rejects(pending, { name: "AbortError" });
  context.mock.timers.tick(10000);
  await rejected; assert.equal(aborted, true);
});
