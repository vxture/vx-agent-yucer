import { can } from "../../authz/decide";
import { ok, type RuleResult } from "../shared/result";
import { denied, listPipeline } from "../pipeline/service";
import { listInteractions, type FieldContext } from "./field-service";
import type { InteractionFilter, InteractionRecord, ParticipantRecord } from "./field-store";
import type { ContactRecencyPolicy } from "./lib/contact-recency-policy";
import { getAccountDetail, accountRelations, decisionChainsByOpportunity, type AccountContext, type OpportunityChain } from "./service";
import { analyzeChain, type RelationEdge } from "./lib/health";

export type InteractionDetail = InteractionRecord & { participants: ParticipantRecord[] };

/** Resolve complete raw sources before attaching participants. Both ordinary
 * deal notes and formal multi-deal visit notes obey the current scoped store. */
export async function readInteractionDetails(ctx: FieldContext, filter: InteractionFilter): Promise<RuleResult<InteractionDetail[]>> {
  const result = await listInteractions(ctx, filter);
  if (!result.ok) return result;
  const visible = ctx.pipelineStore ? await listPipeline({ ...ctx, store: ctx.pipelineStore }, { includeClosed: true }) : null;
  const ids = new Set(visible?.ok ? visible.value.map(row => row.id) : []);
  const rows = result.value.filter(row => row.opportunityId === null || ids.has(row.opportunityId));
  const participants = await ctx.store.listParticipantsBulk(ctx.workspaceId, rows.map(row => row.id));
  return ok(rows.map(row => ({ ...row, participants: participants.filter(person => person.interactionId === row.id) })));
}

/** This policy already informs account.view via chainRecency; expose the same
 * authorized inputs without granting administration or leaking other accounts. */
export async function readAccountContactPolicy(ctx: FieldContext): Promise<RuleResult<ContactRecencyPolicy>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.view", "data");
  if (!gate.allowed) return denied(gate);
  return ok(await ctx.store.getContactRecencyPolicy(ctx.workspaceId));
}

/** A cross-customer edge is not authority to disclose its other endpoint.
 * Keep both endpoints inside the customer roster authorized by this read. */
export async function readAccountRelations(ctx: AccountContext, accountId: string): Promise<RuleResult<RelationEdge[]>> {
  const customer = await getAccountDetail(ctx, accountId);
  if (!customer.ok) return customer;
  const result = await accountRelations(ctx, accountId);
  if (!result.ok) return result;
  const people = new Set(customer.value.contacts.map(row => row.id));
  return ok(result.value.filter(row => people.has(row.fromContactId) && people.has(row.toContactId)));
}

export async function readAccountDecisionChains(ctx: AccountContext, accountId: string, deals: readonly { id: string; name: string }[]): Promise<RuleResult<OpportunityChain[]>> {
  const [chains, relations] = await Promise.all([decisionChainsByOpportunity(ctx, accountId, deals), readAccountRelations(ctx, accountId)]);
  if (!chains.ok) return chains;
  if (!relations.ok) return relations;
  return ok(chains.value.map(chain => ({ ...chain, coverage: analyzeChain(chain.people, relations.value) })));
}
