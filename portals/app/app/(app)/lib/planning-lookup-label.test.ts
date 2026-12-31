import assert from "node:assert/strict";
import { test } from "node:test";
import { planningTargetChoiceText } from "./planning-lookup-label";
import { getDictionary } from "./i18n/dictionary";

for (const locale of ["zh-CN", "en-US"] as const) test(`${locale}: target choices use business facts and distinguish equal values without internal IDs`, () => {
  const messages = getDictionary(locale), target = { metric: "revenue", scopeType: "workspace", scopeName: null, status: "committed", amount: 0, currency: "EUR" };
  const first = planningTargetChoiceText(target, 1, messages), second = planningTargetChoiceText(target, 2, messages);
  assert.ok(first.includes(messages.TARGET_METRIC_LABEL.revenue));
  assert.ok(first.includes(messages.PLANNING_LOOKUP_TEXT.scope.workspace));
  assert.ok(first.includes(messages.TARGET_STATUS_LABEL.committed));
  assert.match(first, /EUR 0/); assert.notEqual(first, second);
  assert.doesNotMatch(first, /record.?id|记录标识|undefined|\b[a-f0-9]{8}\b/i);
  const count = planningTargetChoiceText({ ...target, metric: "new_logo", scopeType: "territory", scopeName: "QA region", currency: null, amount: 3 }, 3, messages);
  assert.ok(count.includes("QA region")); assert.ok(count.includes(messages.PLANNING_LOOKUP_TEXT.count(3)));
  assert.doesNotMatch(count, /EUR|null|undefined/);
  const unknown = planningTargetChoiceText({ ...target, metric: "not-registered", status: "not-registered", scopeType: "not-registered" }, 1, messages);
  assert.ok(unknown.includes(messages.BASIC_LOOKUP_TEXT.notReadable)); assert.doesNotMatch(unknown, /not-registered/);
});
