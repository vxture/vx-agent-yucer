import { can } from "../../authz/decide";
import { listCampaigns, readCampaignExecutions, type StrategyContext } from "../strategy/service";
import type { CampaignRecord, ExecutionRecord } from "../strategy/store";
import type { LookupInput, LookupRecord, LookupResult } from "./lib/basic-lookup";
import type { LookupReply } from "./basic-lookup-service";
import { MARKETING_LOOKUP_TERM_LIMIT, isMarketingLookupKind } from "./lib/marketing-lookup";
import { UUID } from "./lib/task-contract";

type Context = Omit<StrategyContext, "store"> & { strategyStore?: () => StrategyContext["store"] };
type Fields = Extract<LookupResult, { state: "found" }>["fields"];
const campaignIdentity = (row: CampaignRecord): LookupRecord => ({ id: row.id, name: row.name, number: row.campaignNo, href: `/campaign?focus=${encodeURIComponent(row.id)}` });
const executionIdentity = (parent: CampaignRecord, row: ExecutionRecord): LookupRecord => ({ id: row.id, name: row.title, number: "",
  execution: { actionType: row.actionType, status: row.status, dueAt: row.dueAt?.toISOString().slice(0, 10) ?? null },
  href: `/campaign?focus=${encodeURIComponent(parent.id)}&execution=${encodeURIComponent(row.id)}` });

/** Minimal original-domain reads: no campaignReturn, attribution, opportunity
 * roster, model/task/history/context, external lookup or business writes. */
export async function readMarketingLookup(ctx: Context, value: unknown): Promise<LookupReply> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return { ok: false, error: "invalid_input" };
  const input = value as LookupInput;
  if (!isMarketingLookupKind(input.kind) || Object.keys(input).some(key => !["kind", "term", "id", "parentTerm", "parentId"].includes(key)) ||
    typeof input.term !== "string" || !input.term.trim() || input.term.length > MARKETING_LOOKUP_TERM_LIMIT ||
    input.id !== undefined && (typeof input.id !== "string" || !UUID.test(input.id)) ||
    input.parentTerm !== undefined && (typeof input.parentTerm !== "string" || !input.parentTerm.trim() || input.parentTerm.length > MARKETING_LOOKUP_TERM_LIMIT) ||
    input.parentId !== undefined && (typeof input.parentId !== "string" || !UUID.test(input.parentId) || !input.parentTerm) ||
    input.kind === "campaign" && (input.parentTerm !== undefined || input.parentId !== undefined)) return { ok: false, error: "invalid_input" };
  if (ctx.entitlement.workspace_id !== ctx.workspaceId || !can(ctx.holder, ctx.entitlement, "copilot.ask", "data").allowed ||
    !can(ctx.holder, ctx.entitlement, "campaign.view", "data").allowed ||
    input.kind === "execution" && !can(ctx.holder, ctx.entitlement, "campaign.execution.view", "data").allowed) return { ok: false, error: "denied" };
  const kind = input.kind;
  if (kind === "execution" && !input.parentTerm) return { ok: true, result: { state: "need_parent", kind } };
  try {
    if (!ctx.strategyStore) return { ok: false, error: "unavailable" };
    const source = { ...ctx, store: ctx.strategyStore() };
    const parent = kind === "execution", term = (parent ? input.parentTerm! : input.term).trim(), id = parent ? input.parentId : input.id;
    const selected = await listCampaigns(source, { term, ...(id ? { id: id.toLowerCase() } : {}) });
    if (!selected.ok) return { ok: false, error: "denied" };
    if (!selected.value.length) return { ok: true, result: { state: "missing", kind, ...(parent ? { missingParent: true } : {}) } };
    if (selected.value.length > 1) return { ok: true, result: { state: "choose", kind, candidates: selected.value.slice(0, 20).map(campaignIdentity), more: selected.value.length > 20, ...(parent ? { selection: "parent" } : {}) } };
    const campaign = selected.value[0]!;
    if (!parent) {
      const fields: Fields = [{ key: "campaignStatus", value: campaign.status }, { key: "channel", value: campaign.channel },
        { key: "startsAt", value: campaign.startsAt?.toISOString().slice(0, 10) ?? null }, { key: "endsAt", value: campaign.endsAt?.toISOString().slice(0, 10) ?? null },
        { key: "budgetAmount", value: campaign.budgetAmount?.amount ?? null, currency: campaign.budgetAmount?.currency ?? campaign.currency },
        { key: "campaignOwner", value: null, unavailable: !!campaign.ownerSub }];
      return { ok: true, result: { state: "found", kind, record: campaignIdentity(campaign), fields, readAt: new Date().toISOString() } };
    }
    const raw = input.term.trim(), executionTerm = UUID.test(raw) ? raw.toLowerCase() : raw;
    const executions = await readCampaignExecutions(source, campaign.id, { term: executionTerm, ...(input.id ? { id: input.id.toLowerCase() } : {}) });
    if (!executions.ok) return executions.violations.some(v => v.code === "not_found") ? { ok: true, result: { state: "missing", kind, missingParent: true } } : { ok: false, error: "denied" };
    if (!executions.value.length) return { ok: true, result: { state: "missing", kind } };
    if (executions.value.length > 1) return { ok: true, result: { state: "choose", kind, candidates: executions.value.slice(0, 20).map(row => executionIdentity(campaign, row)), more: executions.value.length > 20 } };
    const row = executions.value[0]!;
    return { ok: true, result: { state: "found", kind, record: executionIdentity(campaign, row), parent: campaignIdentity(campaign),
      fields: [{ key: "campaignStatus", value: campaign.status }, { key: "executionStatus", value: row.status }, { key: "actionType", value: row.actionType },
        { key: "dueAt", value: row.dueAt?.toISOString().slice(0, 10) ?? null }, { key: "assignee", value: null, unavailable: !!row.assigneeSub }], readAt: new Date().toISOString() } };
  } catch { return { ok: false, error: "unavailable" }; }
}
