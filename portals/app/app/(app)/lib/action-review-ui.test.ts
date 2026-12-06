import { ssrText } from "./ssr-text.test-helper";
import assert from "node:assert/strict";
import { test } from "node:test";
import { createRequire } from "node:module";
import React, { createElement as h, type ContextType, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { PathnameContext, SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import { MessagesProvider } from "./i18n/provider";
import { XiaoyuProvider } from "../components/xiaoyu-provider";
import { XiaoyuClient, type TaskView } from "./xiaoyu-client";
import { XiaoyuConversationSessions } from "./xiaoyu-conversation-sessions";
import { InMemoryTaskStore } from "../../domains/copilot/task-store";
import { TASK_RULE_VERSION } from "../../domains/copilot/lib/task-contract";
import { mergeForm, type BusinessForm } from "../../domains/copilot/lib/business-form";
import type { FormReviewCatalog } from "../../domains/copilot/lib/form-review";

// Shared visit controls include CSS modules. Keep their class names in Node
// while rendering the real React/DS components, without replacing controls.
const localRequire = createRequire(import.meta.url), priorCss = localRequire.extensions[".css"];
localRequire.extensions[".css"] = module => { module.exports = new Proxy({}, { get: (_target, key) => key === "__esModule" ? false : String(key) }); };
const { XiaoyuFormLinks } = localRequire("../components/xiaoyu-form-link") as typeof import("../components/xiaoyu-form-link");
const { XiaoyuFormSupplement } = localRequire("../components/xiaoyu-form-supplement") as typeof import("../components/xiaoyu-form-supplement");
if (priorCss) localRequire.extensions[".css"] = priorCss; else delete localRequire.extensions[".css"];

const router = { push() {}, replace() {}, refresh() {}, back() {}, forward() {}, prefetch() {} } as unknown as NonNullable<ContextType<typeof AppRouterContext>>;
function render(child: ReactElement, search: string, locale: "en-US" | "zh-CN" = "en-US"): string {
  return renderToStaticMarkup(h(AppRouterContext.Provider, { value: router },
    h(PathnameContext.Provider, { value: "/copilot" }, h(SearchParamsContext.Provider, { value: new URLSearchParams(search) },
      h(MessagesProvider, { locale, children: h(XiaoyuProvider, { workspaceId: "ui-review-workspace", actorSub: "alice", enabled: true, children: child }) })))));
}
async function loadedForm(form: BusinessForm) {
  const store = new InMemoryTaskStore(), scope = { workspaceId: "ui-review-workspace", actorSub: "alice" };
  const task = await store.create(scope, "Review a precise business action", TASK_RULE_VERSION, [], crypto.randomUUID());
  await store.mutate(scope, task.id, task.revision, { ruleVersion: TASK_RULE_VERSION, draft: { key: "selected", text: JSON.stringify(form), contractVersion: "business-form/1" } });
  const view = async (): Promise<TaskView> => ({ ...(await store.load(scope, task.id, true))!, currentRuleVersion: TASK_RULE_VERSION, ruleChanged: false, recovery: { interruptedRequests: [] } });
  const client = new XiaoyuClient(async url => Response.json(url.endsWith("/tasks") ? await store.list(scope) : await view()), () => {});
  await client.start(task.id);
  return { client, task };
}

test("selected customer edits and each opportunity action render real compact controls instead of a missing native editor", async () => {
  const target = crypto.randomUUID();
  for (const form of [mergeForm(null, "account", target, { name: "Human customer correction" }),
    mergeForm(null, "opportunity", target, { action: "edit", name: "Equipment pilot", requirement: "Check samples" }),
    mergeForm(null, "opportunity", target, { action: "advance", to: "discover", reason: "Scope agreed" }),
    mergeForm(null, "opportunity", target, { action: "commitment", statement: "Send samples", direction: "we_owe", dueAt: "2099-01-02" })]) {
    const f = await loadedForm(form), get = XiaoyuConversationSessions.prototype.get, subscribe = React.useSyncExternalStore;
    try {
      // Supply a genuinely loaded controller at the provider boundary. The
      // components, selected-form query and compact-control renderer are real.
      XiaoyuConversationSessions.prototype.get = () => ({ key: "review-fixture", client: f.client });
      // This is an already-hydrated view fixture. Real initial SSR deliberately
      // hides execution state; use its current authorized controller snapshot.
      React.useSyncExternalStore = (listen, read) => subscribe(listen, read, read);
      const html = render(h(XiaoyuFormLinks), `task=${f.task.id}&form=selected`);
      assert.match(html, /data-form-supplement="true"/);
      assert.match(html, /<(?:input|textarea|select)\b/);
      assert.doesNotMatch(html, /Review this item in the original form shown above/);
      if (form.module === "account") assert.doesNotMatch(html, /id="[^"]*-tier"/);
      else if (form.fields.action === "edit") assert.match(html, /Equipment pilot/);
      else if (form.fields.action === "advance") assert.match(html, /Scope agreed/);
      else assert.match(html, /type="date"[^>]*value="2099-01-02"/);
    } finally { React.useSyncExternalStore = subscribe; XiaoyuConversationSessions.prototype.get = get; f.client.suspend(); }
  }
});

test("opportunity commitments render the authorized contact catalog, fixed action and standard date control in both languages", () => {
  const target = crypto.randomUUID(), contact = crypto.randomUUID(), unavailable = crypto.randomUUID();
  const form = mergeForm(null, "opportunity", target, { action: "commitment", statement: "Provide a sample", direction: "they_owe", dueAt: "2099-02-03", counterpartContactId: unavailable });
  const catalog: FormReviewCatalog = { labels: { [target]: "Equipment pilot" }, options: {
    contacts: [{ value: contact, label: "Authorized buyer" }], directions: [{ value: "they_owe", label: "They owe" }],
  } };
  for (const locale of ["en-US", "zh-CN"] as const) {
    const html = render(h(XiaoyuFormSupplement, { taskId: crypto.randomUUID(), formKey: "selected", form, catalog, disabled: false }), "form=selected", locale);
    assert.match(html, new RegExp(`<option value="${contact}">Authorized buyer</option>`));
    assert.match(html, /type="date"[^>]*value="2099-02-03"/);
    assert.doesNotMatch(html, /<(?:select|input)[^>]*id="[^"]*-action"/);
    assert.match(html, locale === "en-US" ? /Add commitment/ : /\u65b0\u589e\u7ea6\u5b9a/);
    const visible = ssrText(html);
    assert.ok(!visible.includes(unavailable)); assert.ok(!visible.includes(contact));
    assert.match(visible, locale === "en-US" ? /Reference needs review/ : /\u5173\u8054\u4fe1\u606f\u5f85\u6838\u5bf9/);
  }
});


test("SSR readable text parses quoted attributes, entities and inert nodes without exposing markup values", () => {
  const html = '<div data-note="hidden > locator">Customer &amp; buyer<span aria-label="private-id"> visible</span><script>private-script-id</script><style>.private-style-id { color: red; }</style></div>';
  assert.equal(ssrText(html), "Customer & buyer visible");
});
