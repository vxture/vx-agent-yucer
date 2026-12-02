import { test } from "node:test";
import assert from "node:assert/strict";
import { riskLanePreview } from "./risk-lane-preview";
import type { LaneJudgement, RiskFinding } from "../../domains/account/lib/risk-types";

test("a watch judgement cannot hide a serious relationship finding", () => {
  const watch = { id: "cadence:a", subjectType: "account", urgency: "watch" } as const;
  const serious = { code: "no_buyer", deal: "A" } as const;
  const preview = riskLanePreview([watch], [{ code: "roles_missing", deal: "A", count: 2 }, serious]);
  assert.equal(preview.judgement, watch);
  assert.equal(preview.finding, serious);
  assert.equal(preview.otherFindings.length, 1);
});

test("today stays visible with its original evidence, while other judgements retain their order", () => {
  const watch = { id: "watch:a", subjectType: "account", urgency: "watch" } as const;
  const week = { id: "week:a", subjectType: "account", urgency: "week" } as const;
  const today = { id: "today:a", subjectType: "account", urgency: "today", citations: [{ text: "original evidence" }] } as const;
  const preview = riskLanePreview([watch, week, today], []);
  assert.equal(preview.judgement, today);
  assert.equal(preview.judgement.citations, today.citations);
  assert.deepEqual(preview.otherJudgements, [watch, week]);
});

test("red delivery and high contract findings are visible ahead of earlier watch findings", () => {
  const red = { code: "project_red", project: "red", manual: true } as const;
  const delivery = riskLanePreview([], [{ code: "project_amber", project: "amber" }, red]);
  assert.equal(delivery.finding, red);
  const high = { code: "contract_risk", contractNo: "high", level: "high" } as const;
  const renewal = riskLanePreview([], [{ code: "renewal", reason: { code: "renewal_due_unopened", days: 30 } }, high]);
  assert.equal(renewal.finding, high);
  assert.equal(renewal.otherFindings.length, 1);
});

test("selection preserves ties, every original item, and empty sources", () => {
  const judgements: readonly LaneJudgement[] = [
    { id: "first", subjectType: "account", urgency: "today" },
    { id: "second", subjectType: "account", urgency: "today" },
  ];
  const findings: readonly RiskFinding[] = [
    { code: "revenue_overdue", project: "A", count: 1 },
    { code: "revenue_overdue", project: "B", count: 3 },
  ];
  const preview = riskLanePreview(judgements, findings);
  assert.equal(preview.judgement, judgements[0]);
  assert.equal(preview.finding, findings[0]);
  assert.deepEqual([preview.judgement, ...preview.otherJudgements], judgements);
  assert.deepEqual([preview.finding, ...preview.otherFindings], findings);
  assert.deepEqual(riskLanePreview([], []), { judgement: undefined, finding: undefined, otherJudgements: [], otherFindings: [] });
});
