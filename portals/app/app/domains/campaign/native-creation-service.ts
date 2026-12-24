import { can } from "../../authz/decide";
import { createCampaign, type StrategyContext } from "../strategy/service";
import { fail, violation, type RuleResult } from "../shared/result";
import type { CampaignRecord } from "../strategy/store";
import { validCampaignDay } from "./lib/creation";
export interface NativeCampaignInput {
  campaignNo: string; name: string; currency: string; channel: string | null; budgetAmount: number | null;
  planId: string | null; segmentId: string | null; ownerSub: string | null; startsAt: string | null; endsAt: string | null;
}
/** Validate only supplied fields and references; the original service owns the write. */
export async function createNativeCampaign(ctx: StrategyContext, input: NativeCampaignInput): Promise<RuleResult<CampaignRecord>> {
  if (ctx.entitlement.workspace_id !== ctx.workspaceId || !can(ctx.holder, ctx.entitlement, "campaign.upsert", "data").allowed) return fail(violation("denied", "campaign creation unavailable"));
  if (typeof input?.name !== "string" || !input.name.trim()) return fail(violation("name_required", "campaign name required"));
  if (typeof input.campaignNo !== "string" || !input.campaignNo.trim()) return fail(violation("campaign_no_required", "campaign number required"));
  if (typeof input.currency !== "string" || !/^[a-z]{3}$/i.test(input.currency.trim())) return fail(violation("currency_required", "currency required"));
  if (input.name.length > 255 || input.campaignNo.length > 64 || input.channel !== null && (typeof input.channel !== "string" || input.channel.length > 64) || input.ownerSub !== null && (typeof input.ownerSub !== "string" || input.ownerSub.length > 128)) return fail(violation("invalid_form_fields", "campaign fields invalid"));
  for (const v of [input.planId, input.segmentId]) if (v !== null && (typeof v !== "string" || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v))) return fail(violation("invalid_form_fields", "campaign reference invalid"));
  for (const date of [input.startsAt, input.endsAt]) if (date !== null && (typeof date !== "string" || !validCampaignDay(date))) return fail(violation("invalid_date", "actual calendar date required"));
  if (input.budgetAmount !== null && (typeof input.budgetAmount !== "number" || !Number.isFinite(input.budgetAmount) || input.budgetAmount < 0 || input.budgetAmount > 999999999999.99)) return fail(violation("budget_negative", "valid nonnegative budget required"));
  if (input.ownerSub) {
    try { if (!(await ctx.memberDirectory?.listMembers(ctx.workspaceId))?.some(m => m.sub === input.ownerSub && m.status === "active")) return fail(violation("invalid_form_owner", "choose an active member")); }
    catch { return fail(violation("invalid_form_owner", "owner unavailable")); }
  }
  return createCampaign(ctx, { ...input, startsAt: input.startsAt ? new Date(`${input.startsAt}T00:00:00Z`) : null, endsAt: input.endsAt ? new Date(`${input.endsAt}T00:00:00Z`) : null });
}
