import type { LaneJudgement, RiskFinding } from "../../domains/account/lib/risk-types";

// Presentation priority only. The domain still owns each lane's risk level;
// this keeps an urgent judgement and a serious finding visible together.
function findingPriority(finding: RiskFinding): number {
  if (finding.code === "contract_risk") return finding.level === "high" ? 3 : 1;
  switch (finding.code) {
    case "buyer_unreachable":
    case "no_buyer":
    case "single_thread":
    case "deal_stalled":
    case "project_red":
    case "milestones_overdue":
    case "revenue_overdue":
    case "renewal":
      return 2;
    default:
      return 1;
  }
}

export function riskLanePreview<J extends LaneJudgement>(judgements: readonly J[], findings: readonly RiskFinding[]) {
  const urgency = { today: 0, week: 1, watch: 2 } as const;
  const judgementIndex = judgements.reduce((best, current, index) =>
    best < 0 || urgency[current.urgency] < urgency[judgements[best].urgency] ? index : best, -1);
  const findingIndex = findings.reduce((best, current, index) =>
    best < 0 || findingPriority(current) > findingPriority(findings[best]) ? index : best, -1);
  return {
    judgement: judgements[judgementIndex],
    finding: findings[findingIndex],
    otherJudgements: judgements.filter((_, index) => index !== judgementIndex),
    otherFindings: findings.filter((_, index) => index !== findingIndex),
  };
}
