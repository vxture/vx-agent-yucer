import { can } from "../../authz/decide";
import type { AccountStore } from "../account/store";
import type { PlanningStore } from "../planning/store";
import type { CatalogStore } from "../catalog/store";
import { createOpportunity, denied, type PipelineContext } from "./service";
import { validCloseDate } from "./lib/opportunity-draft";
import { fail, violation, type RuleResult } from "../shared/result";
import { money } from "../shared/money";
import type { OpportunityRecord } from "./store";

export interface NativeOpportunityInput {
  name: string; accountId: string; territoryId: string | null; requirement: string;
  amount: number | null; expectedCloseAt: string | null;
}
/** Native form boundary: selected references are current authorized choices.
 * The existing createOpportunity service remains the sole business writer. */
export async function createNativeOpportunity(ctx: PipelineContext & { accounts: AccountStore; planning: PlanningStore; catalog: CatalogStore }, input: NativeOpportunityInput): Promise<RuleResult<OpportunityRecord>> {
  const gate = can(ctx.holder, ctx.entitlement, "pipeline.opportunity.create", "data");
  if (!gate.allowed) return denied(gate);
  if (typeof input?.name !== "string" || !input.name.trim()) return fail(violation("name_required", "a deal needs a name", "name"));
  if (input.name.length > 255) return fail(violation("details_too_long", "deal name is too long", "name"));
  if (typeof input.requirement !== "string" || !input.requirement.trim()) return fail(violation("requirement_required", "customer need is required", "requirement"));
  if (input.requirement.length > 4000) return fail(violation("requirement_too_long", "customer need is too long", "requirement"));
  if (!can(ctx.holder, ctx.entitlement, "account.view", "data").allowed || typeof input.accountId !== "string" || !await ctx.accounts.getAccount(ctx.workspaceId, input.accountId)) return fail(violation("account_unavailable", "select an available customer", "accountId"));
  if (input.territoryId) {
    const gate = can(ctx.holder, ctx.entitlement, "planning.territory.view", "data");
    if (!gate.allowed || !(await ctx.planning.listTerritories(ctx.workspaceId)).some(row => row.id === input.territoryId && row.status === "active")) return fail(violation("territory_unavailable", "select an active territory", "territoryId"));
  }
  if (input.amount !== null && (typeof input.amount !== "number" || !Number.isFinite(input.amount) || input.amount < 0 || input.amount >= 1e16)) return fail(violation("amount_invalid", "amount must be finite and nonnegative", "amount"));
  if (input.expectedCloseAt !== null && (typeof input.expectedCloseAt !== "string" || !validCloseDate(input.expectedCloseAt))) return fail(violation("invalid_date", "close date must be an actual calendar date", "expectedCloseAt"));
  return createOpportunity(ctx, {
    name: input.name, accountId: input.accountId, territoryId: input.territoryId || null,
    ownerSub: null, requirement: input.requirement, amount: input.amount === null ? null : money(input.amount),
    expectedCloseAt: input.expectedCloseAt ? new Date(`${input.expectedCloseAt}T00:00:00Z`) : null,
  });
}
