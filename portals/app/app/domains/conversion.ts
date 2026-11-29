// Atomic lead-to-opportunity hand-off. Attribution is fixed at creation.

import { inDomainTransaction } from "../lib/db";
import type { Entitlement } from "../entitlement/types";
import { can, type PermissionHolder } from "../authz/decide";
import { fail, ok, violation, type RuleResult } from "./shared/result";
import { money, type Money } from "./shared/money";
import { denied } from "./pipeline/service";
import { completeConversion, convertLead } from "./signal/service";
import type { SignalStore } from "./signal/store";
import { resolveAttribution, type Attribution } from "./pipeline/lib/attribution";
import type { OpportunityRecord, PipelineStore } from "./pipeline/store";
import type { CatalogStore } from "./catalog/store";

export interface ConversionContext {
  workspaceId: string;
  sub: string;
  holder: PermissionHolder;
  entitlement: Entitlement;
  signalStore: SignalStore;
  pipelineStore: PipelineStore;
  /** For the currency a converted lead's deal is priced in (incr/0044). */
  catalogStore: CatalogStore;
}

export interface ConversionOutcome {
  opportunity: OpportunityRecord;
  attribution: Attribution;
  leadId: string;
}

export interface ConvertInput {
  leadId: string;
  /** Required when the lead was never matched to an account. */
  accountId?: string;
  /**
   * What the customer wants (incr/0034). REQUIRED, and it cannot be defaulted:
   * a lead carries a company, a contact and a score, none of which say what
   * they need. Converting is the moment somebody writes it down.
   */
  requirement: string;
  name?: string;
  amount?: Money;
  currency?: string;
  territoryId?: string | null;
  planId?: string | null;
  expectedCloseAt?: Date | null;
}

/**
 * Convert a qualified lead into an opportunity, in the order above.
 *
 * Both gates run inside convertLead(), which is gated as a PIPELINE write -
 * the receiving side owns the seam. A marketing manager who may triage signals
 * cannot create a deal.
 */
async function convertOnce(
  ctx: ConversionContext,
  input: ConvertInput,
): Promise<RuleResult<ConversionOutcome>> {
  const signalCtx = {
    workspaceId: ctx.workspaceId,
    sub: ctx.sub,
    holder: ctx.holder,
    entitlement: ctx.entitlement,
    store: ctx.signalStore,
  };

  const gate = can(ctx.holder, ctx.entitlement, "signal.lead.convert", "data");
  if (!gate.allowed) return denied(gate);
  const existing = await ctx.signalStore.getLead(ctx.workspaceId, input.leadId);
  if (!existing) return fail(violation("not_found", "lead was not found", "leadId"));
  if (existing.status === "converted") {
    if (!can(ctx.holder, ctx.entitlement, "pipeline.view", "data").allowed) return fail(violation("permission_denied", "opportunity is not visible"));
    const opportunity = existing.convertedOpportunityId ? await ctx.pipelineStore.getOpportunity(ctx.workspaceId, existing.convertedOpportunityId) : null;
    if (!opportunity) return fail(violation("not_found", "converted opportunity is not visible"));
    const signal = existing.signalId ? await ctx.signalStore.getSignal(ctx.workspaceId, existing.signalId) : null;
    return ok({ opportunity, attribution: resolveAttribution({ lead: existing, signal }), leadId: existing.id });
  }
  if (!input.requirement.trim()) return fail(violation("requirement_required", "customer requirement is required", "requirement"));

  // Gates and rules run again inside the lock before any write.
  const plan = await convertLead(signalCtx, input.leadId, {
    accountId: input.accountId,
    planId: input.planId,
  });
  if (!plan.ok) return plan as RuleResult<ConversionOutcome>;

  const lead = await ctx.signalStore.getLead(ctx.workspaceId, input.leadId);
  if (!lead) return fail(violation("not_found", `lead ${input.leadId} was not found`, "leadId"));

  const currency =
    input.currency
    ?? input.amount?.currency
    ?? (await ctx.catalogStore.getPricingPolicy(ctx.workspaceId)).defaultCurrency;

  // 2. D6 creates the opportunity, carrying the frozen attribution.
  const opportunity = await ctx.pipelineStore.createOpportunity(ctx.workspaceId, {
    name: input.name?.trim() || lead.companyName,
    accountId: plan.value.opportunity.accountId,
    campaignId: plan.value.opportunity.campaignId,
    planId: plan.value.opportunity.planId,
    territoryId: input.territoryId ?? null,
    // The lead's owner follows the deal. Reassigning is a later, deliberate act.
    //
    // A QUALIFIED LEAD ALWAYS HAS ONE since 2026-09-06 - an unowned lead
    // cannot be qualified, and only a qualified lead converts - so the
    // fallback is now unreachable rather than load-bearing. It stays as the
    // belt to the rule's braces.
    ownerSub: lead.ownerSub ?? ctx.sub,
    // WHAT THE CUSTOMER WANTS, and the caller has to supply it (incr/0034).
    //
    // IT CANNOT BE DERIVED FROM THE LEAD. A lead carries a company, a contact
    // and a score - nothing that says what they need - so converting is the
    // moment somebody writes it down. The alternative was to copy the company
    // name into the requirement, which would satisfy the column and teach
    // every reader afterwards that the field means nothing.
    requirement: input.requirement,
    amount: input.amount ?? null,
    currency,
    expectedCloseAt: input.expectedCloseAt ?? null,
  });

  // 3. Close the loop. An opportunity now exists for the lead to point at.
  const closed = await completeConversion(signalCtx, input.leadId, opportunity.id);
  if (!closed.ok) {
    // Throw to roll back both domains, including a rule-level refusal.
    throw new ConversionRollback(closed as RuleResult<ConversionOutcome>);
  }

  return ok({ opportunity, attribution: plan.value.attribution, leadId: input.leadId });
}

class ConversionRollback extends Error {
  constructor(readonly result: RuleResult<ConversionOutcome>) { super("conversion_rolled_back"); }
}

export async function convertLeadToOpportunity(ctx: ConversionContext, input: ConvertInput): Promise<RuleResult<ConversionOutcome>> {
  const gate = can(ctx.holder, ctx.entitlement, "signal.lead.convert", "data");
  if (!gate.allowed) return denied(gate);
  if (!ctx.signalStore.conversionTransaction || !ctx.pipelineStore.conversionTransaction) {
    return fail(violation("conversion_transaction_unavailable", "conversion cannot be committed safely"));
  }
  const nested = inDomainTransaction();
  try {
    return await ctx.signalStore.conversionTransaction(ctx.workspaceId, input.leadId,
      () => ctx.pipelineStore.conversionTransaction!(() => convertOnce(ctx, input)));
  } catch (error) {
    if (error instanceof ConversionRollback && !nested) return error.result;
    throw error;
  }
}

/** Convenience for a caller that has only a number and a currency string. */
export function amountOf(value: number | null | undefined, currency: string): Money | undefined {
  return value == null || Number.isNaN(value) ? undefined : money(value, currency);
}
