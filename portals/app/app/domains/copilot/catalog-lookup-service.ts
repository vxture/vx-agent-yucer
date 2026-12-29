import { can } from "../../authz/decide";
import { listProducts, listSolutionBasics, readProductLookupVocabulary, readSolutionComposition, type CatalogContext } from "../catalog/service";
import { listSegments, type StrategyContext } from "../strategy/service";
import type { ProductRecord, SolutionRecord } from "../catalog/store";
import type { SegmentRecord } from "../strategy/store";
import { UUID } from "./lib/task-contract";
import type { LookupReply } from "./basic-lookup-service";
import type { LookupInput, LookupRecord, LookupResult } from "./lib/basic-lookup";
import { isCatalogLookupKind, type CatalogLookupKind, type LookupComposition } from "./lib/catalog-lookup";

export interface CatalogLookupContext {
  catalogStore?: () => CatalogContext["store"];
  strategyStore?: () => StrategyContext["store"];
}
type Context = Omit<CatalogContext, "store"> & CatalogLookupContext;
type Fields = Extract<LookupResult, { state: "found" }>["fields"];
const productHref = (id: string) => `/catalog?product=${encodeURIComponent(id)}`;
function identity(kind: CatalogLookupKind, row: ProductRecord | SolutionRecord | SegmentRecord): LookupRecord {
  return { id: row.id, name: row.name,
    number: "productCode" in row ? row.productCode : "solutionCode" in row ? row.solutionCode : row.segmentCode,
    href: kind === "product" ? productHref(row.id) : kind === "solution" ? `/solution?solution=${encodeURIComponent(row.id)}` : `/segment/${encodeURIComponent(row.id)}` };
}

async function composition(ctx: CatalogContext, id: string): Promise<LookupComposition> {
  const result = await readSolutionComposition(ctx, id).catch(() => null);
  if (!result?.ok) return { unavailable: true, total: 0, items: [] };
  const items = result.value.slice(0, 10);
  // Product identity has its own original gate; no price book or full solution
  // roster is needed. A missing product catalogue retains the known item facts.
  const products = items.length ? await listProducts(ctx).catch(() => null) : null;
  const byId = new Map(products?.ok ? products.value.map(row => [row.id, row]) : []);
  return { total: result.value.length, items: items.map(item => {
    const product = byId.get(item.productId);
    return { name: product?.name ?? null, number: product?.productCode ?? null, href: product ? productHref(product.id) : null,
      quantity: item.quantity, optional: item.optional, note: item.note };
  }) };
}

/** Zero model/task/history/write. Original domain gates and workspace predicates
 * apply before candidate projection. Selection remains term AND id on retry. */
export async function readCatalogLookup(ctx: Context, value: unknown): Promise<LookupReply> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return { ok: false, error: "invalid_input" };
  const input = value as LookupInput;
  if (!isCatalogLookupKind(input.kind) || !Object.keys(input).every(key => ["kind", "term", "id"].includes(key)) ||
    typeof input.term !== "string" || !input.term.trim() || input.term.length > 200 ||
    input.id !== undefined && (typeof input.id !== "string" || !UUID.test(input.id))) return { ok: false, error: "invalid_input" };
  if (ctx.entitlement.workspace_id !== ctx.workspaceId || !can(ctx.holder, ctx.entitlement, "copilot.ask", "data").allowed) return { ok: false, error: "denied" };
  const kind = input.kind, filter = { term: input.term.trim(), ...(input.id ? { id: input.id } : {}) };
  try {
    const catalog = kind !== "segment" && ctx.catalogStore ? { ...ctx, store: ctx.catalogStore() } : null;
    const selected = kind === "product" && catalog ? await listProducts(catalog, filter)
      : kind === "solution" && catalog ? await listSolutionBasics(catalog, filter)
      : kind === "segment" && ctx.strategyStore ? await listSegments({ ...ctx, store: ctx.strategyStore() }, filter) : null;
    if (!selected) return { ok: false, error: "unavailable" };
    if (!selected.ok) return { ok: false, error: "denied" };
    if (!selected.value.length) return { ok: true, result: { state: "missing", kind } };
    if (selected.value.length > 1) return { ok: true, result: { state: "choose", kind, candidates: selected.value.slice(0, 20).map(row => identity(kind, row)), more: selected.value.length > 20 } };
    const row = selected.value[0]!;
    let fields: Fields, items: LookupComposition | undefined;
    if ("productCode" in row && catalog) {
      const result = await readProductLookupVocabulary(catalog).catch(() => null), vocab = result?.ok ? result.value : null;
      const type = vocab?.types?.find(item => item.id === row.typeId), parent = type?.parentId ? vocab?.types?.find(item => item.id === type.parentId) : null;
      const unit = vocab?.units?.find(item => item.id === row.unitId), status = vocab?.statuses?.find(item => item.id === row.statusId);
      fields = [
        { key: "productType", value: type ? parent ? `${parent.name} / ${type.name}` : type.name : null, unavailable: !!row.typeId && !type },
        { key: "unit", value: unit?.name ?? null, unavailable: !unit },
        { key: "catalogStatus", value: status?.name ?? null, unavailable: !status },
      ];
    } else if ("solutionCode" in row && catalog) {
      fields = [{ key: "status", value: row.status }, { key: "summary", value: row.summary }, { key: "scenario", value: row.scenario }];
      items = await composition(catalog, row.id);
    } else if ("segmentCode" in row) {
      fields = [{ key: "status", value: row.status }, { key: "priority", value: row.priority },
        ...(["industries", "regions", "sizes"] as const).map(key => ({ key, value: row.criteria[key]?.join(" / ") || null })),
        ...(["needSummary", "customerNeed", "buyingScenario", "expectedOutcome", "entryBarrier"] as const).map(key => ({ key, value: row.criteria[key] || null })),
      ];
    } else return { ok: false, error: "unavailable" };
    if ("firstPublishedAt" in row || "productCode" in row || "solutionCode" in row) fields.push(
      { key: "novelty", value: row.novelty ?? null }, { key: "firstPublishedAt", value: row.firstPublishedAt?.toISOString().slice(0, 10) ?? null });
    return { ok: true, result: { state: "found", kind, record: identity(kind, row), fields, ...(items ? { composition: items } : {}), readAt: new Date().toISOString() } };
  } catch { return { ok: false, error: "unavailable" }; }
}
