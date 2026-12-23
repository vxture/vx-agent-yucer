import assert from "node:assert/strict";
import { test } from "node:test";
import { stageLeadCreation, readLeadCreation, clearLeadCreation, isLeadCreationPage, requestLeadDraft } from "./lead-creation";
import type { LeadDraftInput } from "../../domains/signal/lib/lead-draft";

test("the handoff is private, member/workspace scoped and expires without persistent browser storage", () => {
  const href = stageLeadCreation("ws:alice", "Acme private demand", 100);
  const id = new URL(href, "https://example.test").searchParams.get("start");
  assert.ok(id); assert.equal(href.includes("Acme"), false);
  assert.equal(readLeadCreation("ws:alice", id, 101)?.text, "Acme private demand");
  assert.equal(readLeadCreation("ws:bob", id, 101), null); assert.equal(readLeadCreation("other:alice", id, 101), null);
  assert.equal(readLeadCreation("ws:alice", id, 600101), null);
  clearLeadCreation("ws:alice", id); assert.equal(readLeadCreation("ws:alice", id, 101), null);
  for (const query of ["id=existing", "xyTask=task", "xyForm=draft"]) assert.equal(isLeadCreationPage("/lead/new", new URLSearchParams(query)), false);
  assert.equal(isLeadCreationPage("/lead/new", new URLSearchParams()), true);
});
test("stalled extraction is cancelled after8s and an external cancellation stops it immediately", async context => {
  context.mock.timers.enable({ apis: ["setTimeout"] });
  let calls = 0, aborts = 0;
  context.mock.method(globalThis, "fetch", (_url: string, init: RequestInit) => {
    calls++;
    return new Promise((_resolve, reject) => {
      if (init.signal!.aborted) { aborts++; reject(new DOMException("aborted", "AbortError")); return; }
      init.signal!.addEventListener("abort", () => { aborts++; reject(new DOMException("aborted", "AbortError")); }, { once: true });
    });
  });
  const input = { text: "Acme needs upgrade", values: {} } as LeadDraftInput;
  const pending = assert.rejects(requestLeadDraft(input), { name: "AbortError" });
  context.mock.timers.tick(8000); await pending;
  const controller = new AbortController(); const cancelled = assert.rejects(requestLeadDraft(input, controller.signal), { name: "AbortError" });
  controller.abort(); await cancelled;
  assert.equal(calls, 2); assert.equal(aborts, 2);
});
