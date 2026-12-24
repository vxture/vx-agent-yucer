import { test } from "node:test";
import assert from "node:assert/strict";
import { clearCampaignCreation, isCampaignCreationPage, readCampaignCreation, requestCampaignDraft, stageCampaignCreation } from "./campaign-creation";
import { conversationRoute } from "./xiaoyu-conversation-route";
import { emptyCampaignCreation } from "../../domains/campaign/lib/creation";
test("campaign handoff is opaque, actor scoped, expiring and clears only its route", () => {
  const route = stageCampaignCreation("ws:alice", "private campaign", 10), id = new URL(route, "https://app.test").searchParams.get("start");
  assert.ok(!route.includes("private")); assert.equal(readCampaignCreation("ws:alice", id, 11)?.text, "private campaign"); assert.equal(readCampaignCreation("ws:bob", id, 11), null); assert.equal(readCampaignCreation("foreign:alice", id, 11), null); assert.equal(readCampaignCreation("ws:alice", id, 600011), null);
  clearCampaignCreation("ws:alice", id); assert.equal(readCampaignCreation("ws:alice", id, 11), null);
  assert.equal(isCampaignCreationPage("/campaign/create", new URLSearchParams()), true);
  for (const key of ["no", "id", "xyTask", "xyForm"]) assert.equal(isCampaignCreationPage("/campaign/create", new URLSearchParams(`${key}=x`)), false);
  assert.notEqual(conversationRoute("/campaign/create").scope, conversationRoute("/campaign").scope);
});
test("stop and timeout cancel only extraction, never the native campaign writer", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] }); let aborted = 0;
  t.mock.method(globalThis, "fetch", (_url: string, init: RequestInit) => new Promise((_resolve, reject) => init.signal!.addEventListener("abort", () => { aborted++; reject(new DOMException("stop", "AbortError")); }, { once: true })));
  const pending = assert.rejects(requestCampaignDraft({ text: "parse", values: emptyCampaignCreation }), { name: "AbortError" }); t.mock.timers.tick(8000); await pending;
  const controller = new AbortController(), stopped = assert.rejects(requestCampaignDraft({ text: "parse", values: emptyCampaignCreation }, controller.signal), { name: "AbortError" }); controller.abort(); await stopped; assert.equal(aborted, 2);
});
