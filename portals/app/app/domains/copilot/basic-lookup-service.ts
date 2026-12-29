import { readOpportunityComparison } from "./opportunity-compare-service";
import { isDeliveryLookupKind } from "./lib/delivery-lookup";
import { readDeliveryLookup, type DeliveryLookupContext } from "./delivery-lookup-service";
import { isPlanningLookupKind } from "./lib/planning-lookup";
import { readPlanningLookup, type PlanningLookupContext } from "./planning-lookup-service";
import { isMarketingLookupKind } from "./lib/marketing-lookup";
import { readMarketingLookup } from "./marketing-lookup-service";
import { isDemandLookupKind } from "./lib/demand-lookup";
import { readDemandLookup, type DemandLookupContext } from "./demand-lookup-service";
import { isCatalogLookupKind } from "./lib/catalog-lookup";
import { readCatalogLookup, type CatalogLookupContext } from "./catalog-lookup-service";
import { can } from "../../authz/decide";
import { listAccounts, type AccountContext } from "../account/service";
import { listPipeline, type PipelineContext } from "../pipeline/service";
import { readStageDefinitions } from "../pipeline/stage-read-service";
import { UUID } from "./lib/task-contract";
import type { LookupInput, LookupRecord, LookupResult } from "./lib/basic-lookup";
import { readRelatedLookup, validRelatedLookupInput, type RelatedLookupContext } from "./related-lookup-service";
import { readListLookup } from "./list-lookup-service";

type Context = Omit<AccountContext, "store"> & CatalogLookupContext & DemandLookupContext & PlanningLookupContext & DeliveryLookupContext & { accounts: AccountContext["store"]; pipeline: PipelineContext["store"]; field?: RelatedLookupContext["field"] };
export type LookupReply = { ok: true; result: LookupResult } | { ok: false; error: "invalid_input" | "denied" | "unavailable" };

/** Fresh standalone reads, never a task/analysis snapshot or a business write.
 * Exact selection is pushed to the store; scoped wrappers retain row access.
 * No limit may hide a visible duplicate before authorization has filtered it. */
export async function readBasicLookup(ctx: Context, value: unknown): Promise<LookupReply> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return { ok: false, error: "invalid_input" };
  const input = value as LookupInput;
  if (typeof input.kind !== "string") return { ok: false, error: "invalid_input" };
  if (input.mode === "compare") return readOpportunityComparison(ctx, value);
  if (isDeliveryLookupKind(input.kind)) return readDeliveryLookup(ctx, value);
  if (isPlanningLookupKind(input.kind)) return readPlanningLookup(ctx, value);
  if (isMarketingLookupKind(input.kind)) return readMarketingLookup(ctx, value);
  if (isDemandLookupKind(input.kind)) return readDemandLookup(ctx, value);
  if (isCatalogLookupKind(input.kind)) return readCatalogLookup(ctx, value);
  if (input.mode === "list") return readListLookup(ctx, value);
  if (!Object.keys(input).every(key => ["kind", "term", "id", "section", "offset", "recordId", "textOffset", "version"].includes(key)) ||
    !["account", "opportunity"].includes(input.kind) || typeof input.term !== "string" || !input.term.trim() || input.term.length > 200 ||
    input.id !== undefined && (typeof input.id !== "string" || !UUID.test(input.id)) || !validRelatedLookupInput(input)) return { ok: false, error: "invalid_input" };
  if (ctx.entitlement.workspace_id !== ctx.workspaceId || !can(ctx.holder, ctx.entitlement, "copilot.ask", "data").allowed) return { ok: false, error: "denied" };
  const term = input.term.trim(), kind = input.kind;
  const numbered = (kind === "account" ? /^ACC-\d{4,12}$/i : /^OPP-(?:\d{4}-)?\d{4,12}$/i).test(term);
  const filter = numbered ? kind === "account" ? { accountNo: term.toUpperCase() } : { opportunityNo: term.toUpperCase() } : { name: term };
  try {
    const selected = kind === "account"
      ? await listAccounts({ ...ctx, store: ctx.accounts }, { ...filter, ...(input.id ? { id: input.id } : {}) })
      : await listPipeline({ ...ctx, store: ctx.pipeline }, { ...filter, ...(input.id ? { id: input.id } : {}), includeClosed: true });
    if (!selected.ok) return { ok: false, error: "denied" };
    const identity = (row: typeof selected.value[number]): LookupRecord => ({ id: row.id, name: row.name,
      number: "accountNo" in row ? row.accountNo : row.opportunityNo, href: `/${kind === "account" ? "account" : "pipeline"}/${row.id}` });
    if (!selected.value.length) return { ok: true, result: { state: "missing", kind } };
    if (selected.value.length > 1) return { ok: true, result: { state: "choose", kind, candidates: selected.value.slice(0, 20).map(identity), more: selected.value.length > 20 } };
    const row = selected.value[0]!;
    if (input.section) return { ok: true, result: { state: "found", kind, record: identity(row), fields: [], readAt: new Date().toISOString(), related: await readRelatedLookup(ctx, input, row) } };
    let fields: Extract<LookupResult, { state: "found" }>["fields"];
    if ("accountNo" in row) {
      fields = (["tier", "industry", "employeeCount", "website", "province", "region"] as const).map(key => ({ key, value: row[key] ?? null }));
      if (row.industryId && !row.industry) fields.find(field => field.key === "industry")!.unavailable = true;
      fields.push({ key: "subindustry", value: null, unavailable: true });
    } else {
      // Failure in an optional catalog must not discard the known deal facts.
      const catalog = await readStageDefinitions({ ...ctx, store: ctx.pipeline }).catch(() => null);
      const stage = catalog?.ok ? catalog.value.find(item => item.stageCode === row.stage)?.name : null;
      fields = [
        { key: "stage", value: stage ?? null, unavailable: !stage },
        { key: "status", value: row.status },
        { key: "amount", value: row.amount?.amount ?? null, currency: row.amount?.currency ?? row.currency },
        { key: "expectedCloseAt", value: row.expectedCloseAt?.toISOString().slice(0, 10) ?? null },
        { key: "requirement", value: row.requirement || null },
        { key: "probability", value: row.probability },
      ];
    }
    return { ok: true, result: { state: "found", kind, record: identity(row), fields, readAt: new Date().toISOString() } };
  } catch { return { ok: false, error: "unavailable" }; }
}
