import { can } from "../../authz/decide";
import { listPipeline } from "../pipeline/service";
import type { PipelineStore } from "../pipeline/store";
import { fail, ok, violation, type RuleResult } from "../shared/result";
import { listCommitments, listInteractions } from "./field-service";
import type { CommitmentRecord, FieldStore } from "./field-store";
import { isOverdue } from "./lib/commitment";
import { listAccounts, type AccountContext } from "./service";

const unavailable = (source: string): RuleResult<CommitmentRecord[]> =>
  fail(violation("source_unavailable", "a required authorized overview source is unavailable", source, true));

/** An overdue statement may reveal a deal or a multi-deal visit even when its
 *  customer is readable. Validate the whole origin before exposing its text. */
export async function readAccountOverviewCommitments(
  ctx: AccountContext & { pipeline: PipelineStore; field: FieldStore },
  now: Date,
): Promise<RuleResult<CommitmentRecord[]>> {
  let accounts;
  try { accounts = await listAccounts(ctx); }
  catch { return unavailable("accounts"); }
  if (!accounts.ok) return accounts;
  const accountIds = new Set(accounts.value.map(account => account.id));
  if (accountIds.size === 0) return ok([]);

  const fieldCtx = { ...ctx, store: ctx.field, pipelineStore: ctx.pipeline };
  let commitments;
  try { commitments = await listCommitments(fieldCtx, { overdueAt: now }); }
  catch { return unavailable("commitments"); }
  if (!commitments.ok) return commitments;
  let candidates = commitments.value.filter(row =>
    row.workspaceId === ctx.workspaceId && accountIds.has(row.accountId) && isOverdue(row, now),
  );
  if (candidates.length === 0) return ok([]);

  const opportunityAccounts = new Map<string, string>();
  if (can(ctx.holder, ctx.entitlement, "pipeline.view", "data").allowed) {
    let opportunities;
    try { opportunities = await listPipeline({ ...ctx, store: ctx.pipeline }, { includeClosed: true }); }
    catch { return unavailable("opportunities"); }
    if (!opportunities.ok) return opportunities;
    for (const row of opportunities.value) {
      if (row.workspaceId === ctx.workspaceId && accountIds.has(row.accountId)) opportunityAccounts.set(row.id, row.accountId);
    }
  }
  candidates = candidates.filter(row => !row.opportunityId || opportunityAccounts.get(row.opportunityId) === row.accountId);
  if (!candidates.some(row => row.originInteractionId)) return ok(candidates);

  let interactions;
  try { interactions = await listInteractions(fieldCtx); }
  catch { return unavailable("interactions"); }
  if (!interactions.ok) return interactions;
  const interactionAccounts = new Map(interactions.value
    .filter(row => row.workspaceId === ctx.workspaceId && accountIds.has(row.accountId)
      && (!row.opportunityId || opportunityAccounts.get(row.opportunityId) === row.accountId))
    .map(row => [row.id, row.accountId]));
  return ok(candidates.filter(row => !row.originInteractionId || interactionAccounts.get(row.originInteractionId) === row.accountId));
}
