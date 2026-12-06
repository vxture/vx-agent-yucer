import { can } from "../../authz/decide";
import { ok, type RuleResult } from "../shared/result";
import { denied, type PipelineContext } from "./service";
import type { StageDefinitionRecord } from "./store";

/** A genuinely read-only catalog view: no first-contact seeding or reordering. */
export async function readStageDefinitions(ctx: PipelineContext): Promise<RuleResult<StageDefinitionRecord[]>> {
  const gate = can(ctx.holder, ctx.entitlement, "pipeline.stage.view", "data");
  if (!gate.allowed) return denied(gate);
  return ok(await ctx.store.listStageDefinitions(ctx.workspaceId));
}
