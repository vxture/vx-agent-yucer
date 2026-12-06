import { ssrText } from "./ssr-text.test-helper";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { createRequire } from "node:module";
import { createElement as h, type ContextType, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { PathnameContext, SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import { MessagesProvider } from "./i18n/provider";
import { XiaoyuProvider } from "../components/xiaoyu-provider";
import { mergeForm, type BusinessForm } from "../../domains/copilot/lib/business-form";
import { reviewFieldsFor, type FormReviewCatalog } from "../../domains/copilot/lib/form-review";

const localRequire = createRequire(import.meta.url), priorCss = localRequire.extensions[".css"];
localRequire.extensions[".css"] = module => { module.exports = new Proxy({}, { get: (_target, key) => key === "__esModule" ? false : String(key) }); };
const { XiaoyuFormSupplement } = localRequire("../components/xiaoyu-form-supplement") as typeof import("../components/xiaoyu-form-supplement");
if (priorCss) localRequire.extensions[".css"] = priorCss; else delete localRequire.extensions[".css"];

const router = { push() {}, replace() {}, refresh() {}, back() {}, forward() {}, prefetch() {} } as unknown as NonNullable<ContextType<typeof AppRouterContext>>;
function render(child: ReactElement, locale: "en-US" | "zh-CN") {
  return renderToStaticMarkup(h(AppRouterContext.Provider, { value: router },
    h(PathnameContext.Provider, { value: "/copilot" }, h(SearchParamsContext.Provider, { value: new URLSearchParams("form=selected") },
      h(MessagesProvider, { locale, children: h(XiaoyuProvider, { workspaceId: "settlement-ui-workspace", actorSub: "alice", enabled: true, children: child }) })))));
}
function fixture() {
  const account = randomUUID(), opportunity = randomUUID(), contract = randomUUID(), project = randomUUID(), instalment = randomUUID(), milestone = randomUUID(), line = randomUUID(), product = randomUUID();
  const catalog: FormReviewCatalog = { labels: { [account]: "Equipment customer", [opportunity]: "Equipment opportunity", [contract]: "Signed equipment agreement", [project]: "Equipment project", [milestone]: "Acceptance gate", [line]: "Industrial sensor", [product]: "Industrial sensor", alice: "Alice customer manager" }, options: {
    accounts: [{ value: account, label: "Equipment customer" }], opportunities: [{ value: opportunity, label: "Equipment opportunity" }], contracts: [{ value: contract, label: "Signed equipment agreement" }], projects: [{ value: project, label: "Equipment project" }], milestones: [{ value: milestone, label: "Acceptance gate" }],
    lines: [{ value: line, label: "Industrial sensor" }], products: [{ value: product, label: "Industrial sensor" }], members: [{ value: "alice", label: "Alice customer manager" }], contractStatuses: [{ value: "active", label: "Active agreement" }], milestoneStatuses: [{ value: "pending", label: "Planned gate" }], engagementTypes: [{ value: "subscription", label: "Subscription" }], renewalEvents: [{ value: "lost", label: "Renewal lost" }], revenueStatuses: [{ value: "settled", label: "Received" }, { value: "overdue", label: "Overdue" }],
  } };
  const html = (form: BusinessForm, locale: "en-US" | "zh-CN") => render(h(XiaoyuFormSupplement, { taskId: randomUUID(), formKey: "selected", form, catalog, disabled: false }), locale);
  return { account, opportunity, contract, project, instalment, milestone, line, product, catalog, html };
}

test("settlement partial edit controls render real DS fields with body typography and omit frozen fields in both locales", () => {
  const f = fixture();
  const contract = { ...mergeForm(null, "contract", f.contract, { action: "edit", name: "Reviewed signed agreement" }), baseline: { name: "Original", contractNo: "CON-ORIGINAL", accountId: f.account, opportunityId: f.opportunity, totalAmount: 1000, currency: "CNY", noticeDays: 30, status: "active", termStart: "2026-01-01", termEnd: "2027-12-31", signedAt: "2026-01-02" } };
  const project = { ...mergeForm(null, "project", f.project, { action: "edit", name: "Reviewed delivery" }), baseline: { projectNo: "PRJ-ORIGINAL", accountId: f.account, opportunityId: f.opportunity, name: "Original delivery", currency: "CNY", managerSub: "alice", contractAmount: 1000, endsAt: "2027-12-31", engagementType: "subscription" } };
  for (const locale of ["en-US", "zh-CN"] as const) for (const form of [contract, project]) {
    const html = f.html(form, locale);
    assert.match(html, /data-form-supplement="true"/); assert.match(html, /font-size:var\(--body-font-size\);line-height:var\(--body-line-height\)/);
    assert.match(html, form.module === "contract" ? /Reviewed signed agreement/ : /Reviewed delivery/);
    for (const frozen of ["action", "accountId", "opportunityId", form.module === "contract" ? "contractNo" : "projectNo"])
      assert.doesNotMatch(html, new RegExp(`<(?:select|input|textarea)[^>]*id="[^"]*-${frozen}"`));
    if (form.module === "project") { assert.doesNotMatch(html, /<(?:select|input)[^>]*id="[^"]*-currency"/); assert.match(html, /Alice customer manager/); }
    const visible = ssrText(html);
    for (const id of [f.account, f.opportunity, f.contract, f.project]) assert.ok(!visible.includes(id));
  }
});

test("settlement action review uses named contract line and milestone choices without leaking identifiers", () => {
  const f = fixture();
  const line = mergeForm(null, "contract", f.contract, { action: "line", lineId: f.line, productId: f.product, quantity: 2, unitPrice: 120.5 });
  const milestone = mergeForm(null, "project", f.project, { action: "milestone", milestoneId: f.milestone, sequence: 1, name: "Review acceptance", status: "pending" });
  for (const locale of ["en-US", "zh-CN"] as const) {
    const lineHtml = f.html(line, locale), milestoneHtml = f.html(milestone, locale);
    assert.match(lineHtml, /<p id="[^"]*-lineId"[^>]*>Industrial sensor<\/p>/);
    assert.match(milestoneHtml, /<p id="[^"]*-milestoneId"[^>]*>Acceptance gate<\/p>/);
    assert.doesNotMatch(lineHtml, /<(?:select|input)[^>]*id="[^"]*-productId"/);
    assert.doesNotMatch(milestoneHtml, /<(?:select|input)[^>]*id="[^"]*-sequence"/);
    assert.ok(!ssrText(lineHtml).includes(f.product));
  }
});

test("settlement received-amount controls exist only for the selected settled transition and fixed action has no editable selector", () => {
  const f = fixture();
  for (const locale of ["en-US", "zh-CN"] as const) for (const to of ["settled", "overdue"]) {
    const form = mergeForm(null, "instalment", f.instalment, { action: "transition", to, ...(to === "settled" ? { actualAmount: 980, at: "2026-12-06" } : {}) });
    const html = f.html(form, locale), fields = reviewFieldsFor(form).map(item => item.path);
    assert.equal(fields.includes("actualAmount"), to === "settled"); assert.equal(fields.includes("at"), to === "settled");
    assert.doesNotMatch(html, /<(?:select|input)[^>]*id="[^"]*-action"/);
    if (to === "settled") { assert.match(html, /type="number"[^>]*value="980"/); assert.match(html, /type="date"[^>]*value="2026-12-06"/); }
    else assert.doesNotMatch(html, /id="[^"]*-(?:actualAmount|at)"/);
  }
});
