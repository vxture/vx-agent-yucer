import { test } from "node:test";
import assert from "node:assert/strict";
import { stageVisitCreation, readVisitCreation, clearVisitCreation, isVisitCreationPage } from "./visit-creation";
import { conversationRoute } from "./xiaoyu-conversation-route";
test("opaque visit handoff is actor scoped, expiring and cleared after saving", () => {
  const route = stageVisitCreation("ws:alice", "private visit facts", "a", "o", 10), url = new URL(route, "https://app.test"), id = url.searchParams.get("start");
  assert.equal(url.pathname, "/account/visit/new"); assert.equal(url.searchParams.get("account"), "a"); assert.equal(url.searchParams.get("opportunity"), "o"); assert.ok(!route.includes("private"));
  assert.equal(readVisitCreation("ws:bob", id, 11), null); assert.equal(readVisitCreation("ws:alice", id, 11)?.text, "private visit facts"); assert.equal(readVisitCreation("ws:alice", id, 600011), null);
  clearVisitCreation("ws:alice", id); assert.equal(readVisitCreation("ws:alice", id, 11), null);
});
test("visit creation keeps the existing customer/opportunity conversation scope and owns its composer", () => {
  assert.equal(isVisitCreationPage("/account/visit/new", new URLSearchParams()), true); assert.equal(isVisitCreationPage("/account/visit/new", new URLSearchParams("xyTask=x")), false);
  const account = "aa000000-0000-4000-a000-000000000010", opportunity = "aa000000-0000-4000-a000-000000000011";
  assert.deepEqual(conversationRoute("/account/visit/new", `account=${account}&opportunity=${opportunity}`), conversationRoute("/copilot", `visit=new&account=${account}&opportunity=${opportunity}`));
  assert.notEqual(conversationRoute("/account/visit/new").scope, conversationRoute("/account").scope);
});
