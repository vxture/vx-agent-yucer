import { can } from "../../authz/decide";
import { upsertExecution, type StrategyContext } from "../strategy/service";
import { fail, violation, type RuleResult } from "../shared/result";
import type { ExecutionRecord } from "../strategy/store";
import { EXECUTION_ACTION_TYPES, type ExecutionActionType } from "../strategy/lib/lifecycle";
import { validCampaignDay } from "./lib/creation";

export interface NativeExecutionInput { createId: string; campaignId: string; title: string; actionType: string; assigneeSub: string | null; dueAt: string | null }
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
/** Reuse the execution writer. One stable record identity also covers a lost reply. */
export async function createNativeExecution(ctx: StrategyContext, input: NativeExecutionInput): Promise<RuleResult<ExecutionRecord>> {
  if (ctx.workspaceId !== ctx.entitlement.workspace_id || !can(ctx.holder, ctx.entitlement, "campaign.execution.upsert", "data").allowed) return fail(violation("denied", "execution creation unavailable"));
  if (!input || typeof input.title !== "string" || !input.title.trim()) return fail(violation("title_required", "execution title required"));
  if (typeof input.campaignId !== "string" || !uuid.test(input.campaignId)) return fail(violation("not_found", "choose a campaign"));
  if (typeof input.createId !== "string" || !uuid.test(input.createId) || input.title.length > 255 || input.assigneeSub !== null && (typeof input.assigneeSub !== "string" || input.assigneeSub.length > 128)) return fail(violation("invalid_form_fields", "execution fields invalid"));
  if (!(EXECUTION_ACTION_TYPES as readonly string[]).includes(input.actionType)) return fail(violation("unknown_action_type", "choose an action type"));
  if (input.dueAt !== null && (typeof input.dueAt !== "string" || !validCampaignDay(input.dueAt))) return fail(violation("invalid_date", "actual calendar date required"));
  if (input.assigneeSub) {
    try { if (!(await ctx.memberDirectory?.listMembers(ctx.workspaceId))?.some(m => m.sub === input.assigneeSub && m.status === "active")) return fail(violation("invalid_form_owner", "choose an active member")); }
    catch { return fail(violation("invalid_form_owner", "assignee unavailable")); }
  }
  return upsertExecution(ctx, input.campaignId, { id: null, title: input.title.trim(), actionType: input.actionType as ExecutionActionType,
    assigneeSub: input.assigneeSub, dueAt: input.dueAt ? new Date(`${input.dueAt}T00:00:00Z`) : null, status: "pending" }, input.createId);
}
