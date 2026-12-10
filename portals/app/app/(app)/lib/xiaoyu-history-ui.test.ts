import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MessagesProvider } from "./i18n/provider";
import { getDictionary } from "./i18n/dictionary";
import { historyDisplayStatus, XiaoyuHistoryState } from "../components/xiaoyu-history-state";
import { ssrText } from "./ssr-text.test-helper";

const locales = ["en-US", "zh-CN"] as const;
function render(locale: typeof locales[number], status: Parameters<typeof XiaoyuHistoryState>[0]["status"], onRetry?: () => void, disabled = false) {
  return renderToStaticMarkup(h(MessagesProvider, { locale, children: h(XiaoyuHistoryState, { status, onRetry, disabled }) }));
}

test("history shows an accessible pending state and no empty result or retry while reading", () => {
  for (const locale of locales) {
    const T = getDictionary(locale).XIAOYU_TEXT;
    let retries = 0;
    const html = render(locale, "loading", () => { retries++; });
    assert.match(html, /role="status"/);
    assert.match(html, /aria-live="polite"/);
    assert.ok(ssrText(html).includes(T.historyLoading));
    assert.ok(!ssrText(html).includes(T.emptyTasks));
    assert.doesNotMatch(html, /<button\b/);
    assert.equal(retries, 0, "rendering does not retry the read");
  }
});

test("unread and failed history offer explicit DS read controls without claiming an empty history", () => {
  for (const locale of locales) for (const status of ["idle", "error"] as const) {
    const T = getDictionary(locale).XIAOYU_TEXT;
    let retries = 0;
    const html = render(locale, status, () => { retries++; }), visible = ssrText(html);
    assert.match(html, status === "error" ? /role="alert"/ : /role="status"/);
    assert.ok(visible.includes(status === "error" ? T.historyUnavailable : T.historyNotLoaded));
    assert.ok(visible.includes(T.retryHistory));
    assert.ok(!visible.includes(T.emptyTasks));
    assert.match(html, /<button\b[^>]*type="button"/);
    assert.equal(retries, 0);
    assert.match(render(locale, status, () => {}, true), /<button\b[^>]*disabled=""/);
    assert.doesNotMatch(render(locale, status), /<button\b/, "an unavailable controller has no read action");
  }
});

test("only a verified empty result uses empty copy, while task restoration masks a stale history status", () => {
  for (const locale of locales) {
    const T = getDictionary(locale).XIAOYU_TEXT, html = render(locale, "ready", () => {});
    assert.ok(ssrText(html).includes(T.emptyTasks));
    assert.doesNotMatch(html, /<button\b/);
  }
  assert.equal(historyDisplayStatus(null), "error");
  assert.equal(historyDisplayStatus({ historyStatus: "ready", loading: true, revalidating: false }), "loading");
  assert.equal(historyDisplayStatus({ historyStatus: "ready", loading: false, revalidating: true }), "loading");
  assert.equal(historyDisplayStatus({ historyStatus: "error", loading: false, revalidating: false }), "error");
  assert.equal(historyDisplayStatus({ historyStatus: "ready", loading: false, revalidating: false }), "ready");
});
