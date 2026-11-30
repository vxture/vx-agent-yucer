import { sumMoney, totalsByCurrency, type Money } from "../../domains/shared/money";

export interface CampaignExecutionRow {
  readonly id: string;
  readonly campaignId: string;
  readonly campaignName: string;
  readonly campaignStatus: string;
  readonly title: string;
  readonly actionType: string;
  readonly assigneeSub: string | null;
  readonly dueAt: string | null;
  readonly status: string;
}

export interface CampaignWorkspaceRow {
  id: string; name: string; campaignNo: string; channel: string | null;
  status: string; ownerSub: string | null; startsAt: string | null; endsAt: string | null;
  planId: string | null; planName: string | null; segmentId: string | null; segmentName: string | null;
  budget: number | null; currency: string;
  done: number | null; total: number | null; skipped: number | null; detailError?: string;
  wonAmounts: { amount: number; currency: string }[]; returnOnBudget: number | null;
  missingWonAmounts?: number;
  executions: CampaignExecutionRow[];
  leads: { id: string; no: string; name: string; status: string }[] | null;
  opportunities: { id: string; no: string; name: string; status: string; ownerSub: string | null }[] | null;
}

/** Outcomes must use the same authorized rows as the visible deal list. */
export function campaignWonOutcome(
  campaignId: string, budget: Money | null, currency: string,
  visible: readonly { campaignId: string | null; status: string; amount: Money | null }[] | null,
) {
  const won = visible?.filter(o => o.campaignId === campaignId && o.status === "won") ?? [];
  const amounts = won.flatMap(o => o.amount ? [o.amount] : []);
  const missingWonAmounts = won.filter(o => !o.amount).length;
  const total = sumMoney(amounts, currency);
  return {
    wonAmounts: totalsByCurrency(amounts), missingWonAmounts,
    returnOnBudget: visible && !missingWonAmounts && budget && budget.amount > 0 && total.ok
      ? total.value.amount / budget.amount : null,
  };
}

export function campaignBacklog(row: CampaignWorkspaceRow): number | null {
  return row.total === null ? null : Math.max(0, row.total - (row.done ?? 0) - (row.skipped ?? 0));
}

export function filterCampaigns(rows: readonly CampaignWorkspaceRow[], scope: string, query: string) {
  const term = query.trim().toLocaleLowerCase();
  return rows.filter(row => {
    const matches = scope === "all" || (scope === "attention" ?
      row.status !== "completed" && row.status !== "cancelled" && (campaignBacklog(row) ?? 0) > 0 :
      scope === "upcoming" ? row.status === "draft" || row.status === "scheduled" :
      scope === "closed" ? row.status === "completed" || row.status === "cancelled" : row.status === scope);
    return matches && (!term || [row.name, row.campaignNo, row.planName, row.segmentName].some(s => s?.toLocaleLowerCase().includes(term)));
  });
}
