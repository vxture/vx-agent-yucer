import { can } from "../../authz/decide";
import { listPipeline } from "../pipeline/service";
import type { PipelineStore } from "../pipeline/store";
import { listInteractions } from "./field-service";
import type { FieldStore } from "./field-store";
import type { ContactRecencyPolicy } from "./lib/contact-recency-policy";
import { listAccounts, type AccountContext } from "./service";

export type AccountRecencyBands = Pick<ContactRecencyPolicy, "quietDays" | "staleDays">;
export type AccountOverviewRecency = { state: "unavailable" } | { state: "ready"; at: string | null; bands: AccountRecencyBands | null };

/** Latest actual, authorized interaction. Planned visits and edited master data
 *  cannot masquerade as customer contact, and corrections supersede originals. */
export async function readAccountOverviewRecency(
  ctx: AccountContext & { pipeline: PipelineStore; field: FieldStore },
  accountIds: readonly string[],
  now: Date,
): Promise<Map<string, AccountOverviewRecency>> {
  const summaries = new Map<string, AccountOverviewRecency>();
  if (accountIds.length === 0) return summaries;
  const accounts = await listAccounts(ctx).catch(() => null);
  if (!accounts?.ok) return summaries;
  const readable = new Set(accounts.value.map(account => account.id));
  for (const id of new Set(accountIds)) {
    if (readable.has(id)) summaries.set(id, { state: "unavailable" });
  }
  if (summaries.size === 0) return summaries;

  const opportunityAccounts = new Map<string, string>();
  if (can(ctx.holder, ctx.entitlement, "pipeline.view", "data").allowed) {
    const opportunities = await listPipeline({ ...ctx, store: ctx.pipeline }, { includeClosed: true }).catch(() => null);
    if (!opportunities?.ok) return summaries;
    for (const row of opportunities.value) {
      if (row.workspaceId === ctx.workspaceId && summaries.has(row.accountId)) opportunityAccounts.set(row.id, row.accountId);
    }
  }
  const interactions = await listInteractions({ ...ctx, store: ctx.field, pipelineStore: ctx.pipeline }).catch(() => null);
  if (!interactions?.ok) return summaries;
  const accountRows = interactions.value.filter(row => row.workspaceId === ctx.workspaceId && summaries.has(row.accountId));
  // A correction invalidates its old assertion even when its replacement is
  // deal-restricted. Never revive a superseded date to fill the visible gap.
  const corrected = new Set(accountRows.flatMap(row => row.correctsInteractionId ? [`${row.accountId}:${row.correctsInteractionId}`] : []));
  const rows = accountRows.filter(row => !row.opportunityId || opportunityAccounts.get(row.opportunityId) === row.accountId);
  // Like chainRecency(), this consumer is already gated by account.view.
  // A policy read failure preserves the date but leaves its reminder tone unknown.
  const policy = await ctx.field.getContactRecencyPolicy(ctx.workspaceId).catch(() => null);
  const bands = policy ? { quietDays: policy.quietDays, staleDays: policy.staleDays } : null;
  const latest = new Map<string, Date>();
  for (const row of rows) {
    if (corrected.has(`${row.accountId}:${row.id}`) || row.occurredAt.getTime() > now.getTime() || !Number.isFinite(row.occurredAt.getTime())) continue;
    const previous = latest.get(row.accountId);
    if (!previous || row.occurredAt.getTime() > previous.getTime()) latest.set(row.accountId, row.occurredAt);
  }
  for (const id of summaries.keys()) summaries.set(id, { state: "ready", at: latest.get(id)?.toISOString() ?? null, bands });
  return summaries;
}
