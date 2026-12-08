import assert from "node:assert/strict";
import { test } from "node:test";
import { conversationRoute, conversationSelectionHref, withoutConversationTask } from "./xiaoyu-conversation-route";
import { FUNCTIONAL_DOMAINS } from "./functional-domains";

const task = "a0000000-0000-4000-a000-000000000001";
const other = "b0000000-0000-4000-b000-000000000002";
const account = "c0000000-0000-4000-c000-000000000003";
const opportunity = "d0000000-0000-4000-d000-000000000004";
const plain = (scope: string) => ({ scope, taskId: null, explicit: false });

test("business modules inside one functional domain have independent conversation scopes", () => {
  assert.deepEqual(["/strategy", "/segment", "/solution", "/catalog"].map(path => conversationRoute(path).scope), ["strategy", "segment", "solution", "catalog"]);
});
test("one module retains its conversation across list, detail and native editing routes", () => {
  for (const path of ["/segment", `/segment/${other}`, "/segment/new"]) assert.deepEqual(conversationRoute(path), plain("segment"));
});
test("list filters and selected business objects do not create new scopes or select tasks", () => {
  assert.deepEqual(conversationRoute("/pipeline", `focus=${other}&stage=discover&q=GIS&scope=mine&task=${task}`), plain("pipeline"));
});
test("only validated functional domain homes receive distinct domain scopes", () => {
  for (const domain of FUNCTIONAL_DOMAINS) assert.deepEqual(conversationRoute(`/domain/${domain.key}`), plain(`domain:${domain.key}`));
  assert.deepEqual(conversationRoute("/domain/unregistered"), plain("domain"));
  assert.deepEqual(conversationRoute("/domain/armory/extra"), plain("domain"));
});
test("home, generic copilot and administration keep their ordinary module scopes", () => {
  assert.deepEqual(conversationRoute("/"), plain("home"));
  for (const path of ["/copilot", "/copilot/today", "/copilot/memory"]) assert.deepEqual(conversationRoute(path), plain("copilot"));
  for (const path of ["/admin", "/admin/roles", "/admin/org/new"]) assert.deepEqual(conversationRoute(path), plain("admin"));
  assert.deepEqual(conversationRoute("/not-registered"), plain("global"));
});
test("explicit collaboration links select their task without changing the ordinary scope", () => {
  assert.deepEqual(conversationRoute("/copilot", `task=${task}`), { scope: "copilot", taskId: task, explicit: true });
  assert.deepEqual(conversationRoute("/copilot/", `task=${task}&form=market_1`), { scope: "copilot", taskId: task, explicit: true });
  assert.deepEqual(conversationRoute("/copilot", `task=${other}`), { scope: "copilot", taskId: other, explicit: true });
});
test("nonworkspace task parameters and malformed or ambiguous task bindings are ignored", () => {
  for (const path of ["/account", `/account/${other}`, "/copilot/today", "/copilot/memory"]) assert.equal(conversationRoute(path, `task=${task}`).explicit, false);
  for (const search of ["task=invalid", `task=${task}&task=${other}`, `task=${task}&form=invalid/key`, `task=${task}&form=`, `task=${task}&form=one&form=two`]) assert.deepEqual(conversationRoute("/copilot", search), plain("copilot"));
});
test("registered native form links prefer their exact task while retaining each module scope", () => {
  for (const [path, scope] of [["/account/new", "account"], ["/lead/new", "lead"], ["/segment/new", "segment"], ["/solution/new", "solution"], ["/strategy/new", "strategy"], ["/campaign/create", "campaign"], ["/campaign/new", "campaign"], ["/planning", "planning"]]) {
    assert.deepEqual(conversationRoute(path!, `xyTask=${task}&xyForm=form_1`), { scope, taskId: task, explicit: true });
  }
});
test("native-looking parameters cannot bind unsupported pages or a different surface", () => {
  for (const path of ["/segment", `/segment/${other}`, "/segment/new/extra", "/catalog/new", "/planning/new", "/pipeline/new", "/admin/roles/new"]) assert.equal(conversationRoute(path, `xyTask=${task}&xyForm=form_1`).explicit, false, path);
});
test("native binding requires an unambiguous UUID and a bounded valid form key", () => {
  for (const search of [`xyTask=${task}`, "xyTask=invalid&xyForm=market", `xyTask=${task}&xyForm=bad/key`, `xyTask=${task}&xyForm=`, `xyTask=${task}&xyForm=${"x".repeat(65)}`, `xyTask=${task}&xyTask=${other}&xyForm=market`, `xyTask=${task}&xyForm=one&xyForm=two`]) assert.deepEqual(conversationRoute("/segment/new", search), plain("segment"));
  assert.equal(conversationRoute("/segment/new", `xyTask=${task}&xyForm=${"x".repeat(64)}`).explicit, true);
});
test("each persisted visit owns a separate conversation regardless of workflow phase", () => {
  const expected = plain(`visit:${other}`);
  for (const phase of ["prepare", "feedback", "review", "settle", "action"]) assert.deepEqual(conversationRoute("/copilot", `visit=${other}&phase=${phase}&account=${account}`), expected);
  assert.notEqual(conversationRoute("/copilot", `visit=${task}`).scope, expected.scope);
});
test("new visit scopes distinguish account and opportunity without using free text", () => {
  const single = conversationRoute("/copilot", `visit=new&account=${account}`);
  assert.deepEqual(single, plain(`visit:new:${account}:none`));
  const linked = conversationRoute("/copilot", `visit=new&account=${account}&opportunity=${opportunity}`);
  assert.deepEqual(linked, plain(`visit:new:${account}:${opportunity}`));
  assert.notEqual(linked.scope, single.scope);
  assert.notEqual(conversationRoute("/copilot", `visit=new&account=${other}&opportunity=${opportunity}`).scope, linked.scope);
  assert.deepEqual(conversationRoute("/copilot", "visit=new&account=private-name&opportunity=free-text"), plain("visit:new:none:none"));
});
test("visit and other rendered scenes take precedence over unrelated explicit task parameters", () => {
  assert.deepEqual(conversationRoute("/copilot", `visit=${other}&task=${task}`), plain(`visit:${other}`));
  assert.deepEqual(conversationRoute("/copilot", `visit=new&account=${account}&task=${task}`), plain(`visit:new:${account}:none`));
  assert.deepEqual(conversationRoute("/copilot", `visit=${other}&view=judgements&task=${task}`), plain("copilot"));
  assert.deepEqual(conversationRoute("/copilot", `view=proposals&task=${task}`), plain("copilot"));
});
test("UUID casing and query ordering do not create duplicate task or visit scopes", () => {
  assert.deepEqual(conversationRoute("/copilot", `task=${task.toUpperCase()}`), { scope: "copilot", taskId: task, explicit: true });
  assert.deepEqual(conversationRoute("/copilot", `phase=feedback&visit=${other.toUpperCase()}`), plain(`visit:${other}`));
  assert.deepEqual(conversationRoute("/copilot", `opportunity=${opportunity.toUpperCase()}&visit=new&account=${account.toUpperCase()}`), plain(`visit:new:${account}:${opportunity}`));
});
test("untrusted query metadata neither broadens the scope nor leaks into the route result", () => {
  const result = conversationRoute("/segment/new", `xyTask=${task}&xyForm=market&workspaceId=other&token=secret&scope=all&ask=run-this`);
  assert.deepEqual(result, { scope: "segment", taskId: task, explicit: true });
  assert.equal(JSON.stringify(result).includes("secret"), false);
});
test("arbitrary visit parameters on ordinary modules and malformed visits do not bind tasks", () => {
  assert.deepEqual(conversationRoute("/account", `visit=${other}&task=${task}`), plain("account"));
  assert.deepEqual(conversationRoute("/copilot", `visit=bad&task=${task}`), plain("copilot"));
  assert.deepEqual(conversationRoute("/copilot", `visit=${other}&visit=${task}`), plain("copilot"));
});
test("workspace selection replaces old task/form bindings and keeps unrelated focus and layout metadata",()=>{
  const href=conversationSelectionHref("/copilot",`task=${task}&form=old_form&xyTask=${task}&xyForm=old_native&focus=${account}&layout=wide`,other)!;
  const url=new URL(href,"https://yucer.invalid");
  assert.equal(url.searchParams.get("task"),other);assert.equal(url.searchParams.get("focus"),account);assert.equal(url.searchParams.get("layout"),"wide");
  for(const key of ["form","xyTask","xyForm"])assert.equal(url.searchParams.has(key),false);
  assert.equal(conversationRoute(url.pathname,url.search).taskId,other,"reload restores the selected task");
  assert.equal(conversationSelectionHref("/copilot",`task=${task}&form=kept_form`,task),null,"same-task reads keep the selected form");
  assert.equal(withoutConversationTask("/copilot",url.search),`/copilot?focus=${account}&layout=wide`);
});
test("URL synchronization does not widen module routing, change visit scenes or retarget a native form",()=>{
  assert.equal(conversationSelectionHref("/account",`focus=${account}&task=${task}`,other),null);
  assert.equal(conversationSelectionHref("/copilot",`visit=${account}&task=${task}`,other),null);
  assert.equal(conversationSelectionHref("/copilot",`view=proposals&task=${task}`,other),null);
  assert.equal(conversationSelectionHref("/account/new",`xyTask=${task}&xyForm=customer`,task),null);
  assert.equal(conversationSelectionHref("/account/new",`xyTask=${task}&xyForm=customer`,other),`/copilot?task=${other}`);
  assert.equal(withoutConversationTask("/account/new",`xyTask=${task}&xyForm=customer&tier=strategic`),"/account/new?tier=strategic");
  assert.equal(conversationSelectionHref("/copilot","","not-a-task"),null);
});
