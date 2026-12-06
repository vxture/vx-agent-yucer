import { can } from "../../authz/decide";
import { getAccountDetail, type AccountContext } from "../../domains/account/service";
import { listProjects, projectView, type DeliveryContext } from "../../domains/delivery/service";
import type { ProjectRecord } from "../../domains/delivery/store";
import { denied } from "../../domains/pipeline/service";
import { fail, ok, violation, type RuleResult } from "../../domains/shared/result";
import { collectionStats, type CollectionStats } from "../../domains/delivery/lib/collection-stats";
import { isOverdue } from "../../domains/delivery/lib/revenue";
import type { CollectionRow } from "../components/collection-roster";

export interface CollectionScope {
  readonly account: { readonly id: string; readonly name: string } | null;
  readonly projects: readonly ProjectRecord[];
}

/** A supplied scope must resolve; an inaccessible id never widens to all rows. */
export async function readCollectionProjects(
  delivery: DeliveryContext,
  account: AccountContext,
  scope: { readonly account?: string; readonly project?: string },
): Promise<RuleResult<CollectionScope>> {
  try {
    let onlyAccount: CollectionScope["account"] = null;
    if (scope.account !== undefined) {
      const detail = await getAccountDetail(account, scope.account);
      if (!detail.ok) return detail;
      onlyAccount = { id: detail.value.account.id, name: detail.value.account.name };
    }
    const projects = await listProjects(delivery, onlyAccount ? { accountId: onlyAccount.id } : {});
    if (!projects.ok) return projects;
    const scoped = projects.value.filter(project =>
      (!onlyAccount || project.accountId === onlyAccount.id) &&
      (scope.project === undefined || project.id === scope.project));
    if (scope.project !== undefined && scoped.length === 0) {
      return fail(violation("not_found", "the scoped project was not found"));
    }
    return ok({ account: onlyAccount, projects: scoped });
  } catch {
    return fail(violation("read_failed", "collection scope could not be loaded"));
  }
}

/** Main content and the assistant read the same complete, authorized schedule. */
export async function readCollectionSchedule(
  delivery: DeliveryContext,
  account: AccountContext,
  scope: { readonly account?: string; readonly project?: string },
  now: Date,
): Promise<RuleResult<CollectionScope & { readonly rows: readonly CollectionRow[] }>> {
  const gate = can(delivery.holder, delivery.entitlement, "delivery.revenue.view", "data");
  if (!gate.allowed) return denied(gate);
  const projects = await readCollectionProjects(delivery, account, scope);
  if (!projects.ok) return projects;
  try {
    const rows: CollectionRow[] = [];
    for (const project of projects.value.projects) {
      const view = await projectView(delivery, project.id, { now });
      if (!view.ok) return view;
      for (const instalment of view.value.instalments) {
        rows.push({
          id: instalment.id,
          projectId: project.id,
          projectName: project.name,
          sequence: instalment.sequence,
          status: isOverdue(instalment, now) ? "overdue" : instalment.status,
          recordedStatus: instalment.status,
          plannedAmount: instalment.plannedAmount.amount,
          actualAmount: instalment.actualAmount?.amount ?? null,
          currency: instalment.plannedAmount.currency,
          dueAt: instalment.dueAt ? instalment.dueAt.toISOString().slice(0, 10) : null,
        });
      }
    }
    return ok({ ...projects.value, rows });
  } catch {
    return fail(violation("read_failed", "the complete collection schedule could not be loaded"));
  }
}

export interface CollectionCurrencyGroup {
  readonly currency: string;
  readonly stats: CollectionStats;
  readonly byStatus: readonly { readonly key: string; readonly value: number }[];
}

/** Partition first, then reuse the existing statistics without any FX assumption. */
export function collectionCurrencyGroups(
  rows: readonly CollectionRow[],
  now: Date,
  cutoffs?: readonly number[],
): readonly CollectionCurrencyGroup[] {
  const groups = new Map<string, CollectionRow[]>();
  for (const row of rows) {
    const at = groups.get(row.currency) ?? [];
    at.push(row);
    groups.set(row.currency, at);
  }
  const stages = ["settled", "overdue", "invoiced", "planned", "written_off"] as const;
  return [...groups].sort(([left], [right]) => left.localeCompare(right)).map(([currency, at]) => ({
    currency,
    stats: collectionStats(at, now, cutoffs),
    byStatus: stages.map(stage => ({
      key: stage,
      value: at.filter(row => row.status === stage).reduce((sum, row) =>
        sum + (stage === "settled" ? row.actualAmount ?? 0 : row.plannedAmount), 0),
    })).filter(cell => cell.value > 0),
  }));
}
