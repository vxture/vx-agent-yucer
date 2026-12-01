import { listPipeline } from "../pipeline/service";
import type { PipelineStore } from "../pipeline/store";
import { totalsByCurrency, type Money } from "../shared/money";
import { contactSummaries, type ContactRosterSummary } from "./contact-read";
import { listAccounts, type AccountContext } from "./service";

export type AccountOverviewSummary = {
  contacts: ContactRosterSummary;
  opportunities: { state: "unavailable" } | {
    state: "ready"; open: number; total: number; amounts: Money[]; missingAmount: number;
  };
};

/** Only authorized customers and lightweight summaries cross this read boundary.
 *  A failed or refused source stays unavailable independently of the other. */
export async function readAccountOverview(
  ctx: AccountContext & { pipeline: PipelineStore },
  accountIds: readonly string[],
): Promise<Map<string, AccountOverviewSummary>> {
  const summaries = new Map<string, AccountOverviewSummary>();
  if (accountIds.length === 0) return summaries;
  const accounts = await listAccounts(ctx).catch(() => null);
  if (!accounts?.ok) return summaries;
  const readable = new Set(accounts.value.map(account => account.id));
  const ids = [...new Set(accountIds)].filter(id => readable.has(id));
  for (const id of ids) {
    summaries.set(id, { contacts: { state: "unavailable" }, opportunities: { state: "unavailable" } });
  }
  if (ids.length === 0) return summaries;

  const [contacts, opportunities] = await Promise.allSettled([
    ctx.store.listContactSummaries(ctx.workspaceId, ids),
    listPipeline({ ...ctx, store: ctx.pipeline }, { includeClosed: true }),
  ]);
  if (contacts.status === "fulfilled") {
    for (const id of ids) {
      const rows = contacts.value.get(id);
      if (!rows) continue;
      const roster = contactSummaries(rows);
      summaries.get(id)!.contacts = { state: "ready", total: roster.length, first: roster[0] ?? null };
    }
  }
  if (opportunities.status === "fulfilled" && opportunities.value.ok) {
    const amounts = new Map<string, Money[]>(ids.map(id => [id, []]));
    for (const summary of summaries.values()) {
      summary.opportunities = { state: "ready", open: 0, total: 0, amounts: [], missingAmount: 0 };
    }
    for (const opportunity of opportunities.value.value) {
      if (opportunity.workspaceId !== ctx.workspaceId) continue;
      const summary = summaries.get(opportunity.accountId)?.opportunities;
      if (summary?.state !== "ready") continue;
      summary.total += 1;
      if (opportunity.status === "open") {
        summary.open += 1;
        if (opportunity.amount == null) summary.missingAmount += 1;
        else amounts.get(opportunity.accountId)!.push(opportunity.amount);
      }
    }
    for (const [id, values] of amounts) {
      const summary = summaries.get(id)!.opportunities;
      if (summary.state === "ready") summary.amounts = totalsByCurrency(values);
    }
  }
  return summaries;
}
