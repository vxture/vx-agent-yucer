import { can } from "../../authz/decide";
import { denied, listPipeline } from "../pipeline/service";
import type { PipelineStore, OpportunityRecord } from "../pipeline/store";
import { fail, ok, violation, type RuleResult } from "../shared/result";
import type { AccountContext } from "./service";

export type AccountOpportunityItem = Pick<OpportunityRecord,
  "id" | "opportunityNo" | "name" | "status" | "ownerSub" | "stage"> & { stageName: string | null };

/** Recheck both the customer and deal scopes when a summary is opened. */
export async function readAccountOpportunities(
  ctx: AccountContext & { pipeline: PipelineStore },
  accountId: string,
): Promise<RuleResult<{ accountName: string; items: AccountOpportunityItem[] }>> {
  const accountGate = can(ctx.holder, ctx.entitlement, "account.view", "data");
  if (!accountGate.allowed) return denied(accountGate);
  const pipelineGate = can(ctx.holder, ctx.entitlement, "pipeline.view", "data");
  if (!pipelineGate.allowed) return denied(pipelineGate);
  const account = await ctx.store.getAccount(ctx.workspaceId, accountId);
  if (!account) return fail(violation("not_found", "customer was not found", "accountId"));
  const result = await listPipeline({ ...ctx, store: ctx.pipeline }, { accountId, includeClosed: true });
  if (!result.ok) return result;
  // Stage names are optional context. A vocabulary failure must not turn a
  // readable deal list into an invented empty list or a failed customer read.
  const stages = await ctx.pipeline.listStageDefinitions(ctx.workspaceId).catch(() => []);
  return ok({
    accountName: account.name,
    items: result.value.filter(row => row.accountId === accountId).map(row => ({
      id: row.id, opportunityNo: row.opportunityNo, name: row.name,
      status: row.status, ownerSub: row.ownerSub, stage: row.stage,
      stageName: stages.find(stage => stage.stageCode === row.stage)?.name ?? null,
    })),
  });
}
