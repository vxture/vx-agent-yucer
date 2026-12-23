import assert from "node:assert/strict";
import { test } from "node:test";
import { stageContactCreation, readContactCreation, clearContactCreation, isContactCreationPage, requestContactDraft } from "./contact-creation";
import { blankContactDraft } from "../../domains/account/lib/contact-draft";

test("handoff keeps material out of URLs/storage and cannot cross workspace or member scopes", () => {
  const href = stageContactCreation("ws:alice", "Alex private signature", "account-a", 100);
  const query = new URL(href, "https://app.test").searchParams, id = query.get("start");
  assert.equal(query.get("account"), "account-a"); assert.equal(href.includes("Alex"), false);
  assert.equal(readContactCreation("ws:alice", id, 101)?.text, "Alex private signature");
  assert.equal(readContactCreation("ws:bob", id, 101), null); assert.equal(readContactCreation("other:alice", id, 101), null);
  assert.equal(readContactCreation("ws:alice", id, 600101), null); clearContactCreation("ws:alice", id); assert.equal(readContactCreation("ws:alice", id, 101), null);
  assert.equal(isContactCreationPage("/contact/new", new URLSearchParams("account=a")), true);
  for (const query of ["edit=person", "xyTask=task", "xyForm=draft"]) assert.equal(isContactCreationPage("/contact/new", new URLSearchParams(query)), false);
});
test("drafting timeout and explicit stop abort the fetch independently of native saving", async context => {
  context.mock.timers.enable({ apis: ["setTimeout"] }); let cancelled = 0;
  context.mock.method(globalThis, "fetch", (_url: string, init: RequestInit) => new Promise((_resolve, reject) => {
    init.signal!.addEventListener("abort", () => { cancelled++; reject(new DOMException("aborted", "AbortError")); }, { once: true });
  }));
  const input = { text: "Alex works at Acme", values: blankContactDraft };
  const timeout = assert.rejects(requestContactDraft(input), { name: "AbortError" }); context.mock.timers.tick(8000); await timeout;
  const controller = new AbortController(), stopped = assert.rejects(requestContactDraft(input, controller.signal), { name: "AbortError" }); controller.abort(); await stopped;
  assert.equal(cancelled, 2);
});
