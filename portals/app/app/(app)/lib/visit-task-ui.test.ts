import { ssrText } from "./ssr-text.test-helper";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MessagesProvider } from "./i18n/provider";
import { createRequire } from "node:module";
import type { BusinessForm } from "../../domains/copilot/lib/business-form";
import type { FormReviewCatalog } from "../../domains/copilot/lib/form-review";
import type { VisitTaskCatalog } from "../../domains/copilot/lib/visit-task-review";
import type { VisitPlanContent } from "../../domains/account/lib/visit";

// Node does not load CSS modules; retain their class names while exercising
// the actual React component tree and DS controls. No component is mocked.
const localRequire = createRequire(import.meta.url), priorCss = localRequire.extensions[".css"];
localRequire.extensions[".css"] = module => { module.exports = new Proxy({}, { get: (_target, key) => key === "__esModule" ? false : String(key) }); };
const { VisitTaskFields } = localRequire("../components/visit-task-fields") as typeof import("../components/visit-task-fields");
if (priorCss) localRequire.extensions[".css"] = priorCss; else delete localRequire.extensions[".css"];

function fixture() {
  const visit = randomUUID(), customer = randomUUID(), opportunity = randomUUID(), contact = randomUUID(), goal = randomUUID(), report = randomUUID();
  const plan: VisitPlanContent = { schemaVersion: 1, opportunityIds: [opportunity], goals: [{ id: goal, text: "Confirm sample ownership", opportunityId: opportunity, expectation: "mostly", expectedResult: "Name the sample owner" }], attendees: [{ contactId: contact, externalName: null, roleAtTime: "Evaluator" }], plannedAt: "2026-12-10T06:00:00Z", durationMinutes: 60, timeZone: "Asia/Shanghai", mode: "solo", partners: [], location: "Customer office" };
  const detail: VisitTaskCatalog = { account: { id: customer, name: "Authorized customer" }, contacts: [{ id: contact, name: "Alex", title: "Technical manager", department: "IT" }], opportunities: [{ id: opportunity, name: "Equipment pilot" }], members: [{ sub: "alice", name: "Alice" }], membersAvailable: true,
    currentPlan: { id: randomUUID(), content: plan }, confirmedPlan: { id: randomUUID(), content: plan }, latestFeedback: { id: randomUUID() }, actions: [{ id: randomUUID(), statement: "Bring the sample checklist", ownerSub: "alice", result: null }], reports: [{ id: report, capability: "account.visit.prepare", current: true, plan, createdAt: new Date().toISOString(), content: { schemaVersion: 1, capability: "account.visit.prepare", visitId: visit, accountId: customer, planRevision: 1, feedbackRevision: null, blocks: [{ id: `goal-preparation:${goal}`, type: "goal-preparation", schemaVersion: 1, goalId: goal, opportunityId: opportunity, attendeeIds: [contact], focus: ["Check the pilot data scope"], opening: "Who provides the sample?", questions: ["Who signs off the sample?"], prepare: ["Sample checklist"], fallback: "Record what remains unknown", sources: [] }] } }] };
  const catalog = { labels: { [visit]: "Customer visit", [opportunity]: "Equipment pilot", [contact]: "Alex" }, options: {}, visit: detail } as FormReviewCatalog & { visit: VisitTaskCatalog };
  const form = (fields: Record<string, unknown>): BusinessForm => ({ module: "visit", targetId: visit, fields, sources: [], baseVersion: "v1", manualFields: [] });
  const render = (f: BusinessForm, locale: "en-US" | "zh-CN") => renderToStaticMarkup(h(MessagesProvider, { locale, children: h(VisitTaskFields, { form: f, values: f.fields, catalog, disabled: false, onChange() {} }) }));
  return { visit, customer, opportunity, contact, goal, report, plan, detail, catalog, form, render };
}

test("visit plan task controls reuse goal cards, attendee avatars and standard date/time in both languages", () => {
  const f = fixture();
  for (const locale of ["en-US", "zh-CN"] as const) {
    const html = f.render(f.form({ action: "save_plan", plan: f.plan }), locale), visible = ssrText(html);
    assert.match(html, /data-visit-task-fields/); assert.match(html, /data-visit-goal=/); assert.match(html, /type="time"/);
    assert.match(html, /Confirm sample ownership/); assert.match(html, /Equipment pilot/); assert.match(html, /Alex/);
    assert.ok(!visible.includes(f.contact)); assert.ok(!visible.includes(f.opportunity)); assert.ok(!visible.includes('"schemaVersion"'));
    assert.match(html, locale === "en-US" ? /Expected result/ : /\u671f\u671b\u7ed3\u679c/);
  }
});

test("feedback, action results and publication render real action fields and readable report selections", () => {
  const f = fixture();
  const feedback = f.render(f.form({ action: "feedback", occurredAt: "2026-12-06T06:00:00Z", channel: "visit", rawNote: "Original customer words", attendees: f.plan.attendees, opportunityIds: [f.opportunity], memberSubs: ["alice"] }), "en-US");
  assert.match(feedback, /Original customer words/); assert.match(feedback, /Opportunities discussed/); assert.match(feedback, /Our participants/);
  const result = f.render(f.form({ action: "action_result", actionId: f.detail.actions![0]!.id, result: "Checklist reviewed", occurredAt: "2026-12-06T06:00:00Z" }), "en-US");
  assert.match(result, /Checklist reviewed/); assert.match(result, /Bring the sample checklist/);
  const publication = f.render(f.form({ action: "publish_report", reportId: f.report, targetOpportunityId: f.opportunity, blockIds: [`goal-preparation:${f.goal}`] }), "en-US");
  assert.match(publication, /Who signs off the sample/); assert.match(publication, /Sample checklist/); assert.match(publication, /Select this result/); assert.match(publication, /Private chat is not published/);
  const visible = ssrText(publication);
  for (const key of [f.visit, f.report, f.opportunity, f.goal]) assert.ok(!visible.includes(key));
  assert.ok(!visible.includes('"blocks"'));
});
