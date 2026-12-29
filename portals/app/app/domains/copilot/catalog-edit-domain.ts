import type { AppSession } from "../../(app)/lib/session";
import { listPrices, listProducts, listSolutionBasics, readProductLookupVocabulary, upsertProduct, upsertSolution, setPrice, removePrice, removeProduct, removeSolution } from "../catalog/service";
import type { ProductRecord, SolutionRecord } from "../catalog/store";
import { changeSegmentDefinition, listSegments, removeSegment } from "../strategy/service";
import type { SegmentRecord } from "../strategy/store";
import { getAccountStore, getCatalogStore, getStrategyStore } from "../shared/registry";
import { fail, ok, violation, type RuleResult } from "../shared/result";
import { creationItems, creationItemsText } from "./lib/reference-creation";
import type { CatalogUpdateField, CatalogUpdateModule } from "./lib/catalog-update";

const base = (s: AppSession) => ({ workspaceId: s.workspaceId, sub: s.user.sub, holder: s.authz, entitlement: s.entitlement });
const split = (s: string) => [...new Set(s.split(/[,;\u3001\n]/).map(x => x.trim()).filter(Boolean))];
const same = (a: string, b: string) => a.normalize("NFKC").trim().toLowerCase() === b.normalize("NFKC").trim().toLowerCase();
type Change = { record: ProductRecord | SolutionRecord | SegmentRecord; before: string; after: string; removed?: true };
const invalid = () => fail<Change>(violation("definition_invalid", "complete the requested business facts", "value"));

export async function catalogEditChoices(session: AppSession, field: CatalogUpdateField, productId?: string) {
  if (field === "priceRemoval") {
    if (!productId) return [];
    const prices = await listPrices({ ...base(session), store: getCatalogStore() });
    if (!prices.ok) throw Error("creation_denied");
    return prices.value.filter(row => row.productId === productId).map(row => ({ value: row.id, label: `${row.currency} / ${row.effectiveAt.toISOString()} / ${row.listPrice}` }));
  }
  if (field !== "unit" && field !== "category") return undefined;
  const rows = await readProductLookupVocabulary({ ...base(session), store: getCatalogStore() });
  if (!rows.ok) throw Error("creation_denied");
  return (field === "unit" ? rows.value.units ?? [] : rows.value.types ?? []).map(row => ({ value: row.id, label: row.name }));
}

/** Each effect calls the owning domain verb with current untouched values. */
export async function writeCatalogEdit(session: AppSession, module: CatalogUpdateModule, id: string, field: CatalogUpdateField, value: string): Promise<RuleResult<Change>> {
  const ctx = base(session), catalog = { ...ctx, store: getCatalogStore() }, strategy = { ...ctx, store: getStrategyStore(), catalog: catalog.store };
  if (module === "product") {
    const rows = await listProducts(catalog, { id });
    if (!rows.ok) return rows;
    const record = rows.value[0]; if (!record) return invalid();
    if (field === "remove") { const saved = await removeProduct(catalog, { productId: id }); return saved.ok ? ok({ record, before: record.name, after: "", removed: true }) : saved; }
    if (field === "priceRemoval") return deleteProductPrice(session, record, value);
    if (field === "price") return changeProductPrice(session, record, value);
    if (field !== "unit" && field !== "category") return invalid();
    const options = await catalogEditChoices(session, field), matches = options?.filter(row => row.value === value || same(row.label, value)) ?? [];
    const clear = field === "category" && value === "";
    if (!clear && matches.length !== 1) return invalid();
    const selected = clear ? null : matches[0]!.value, previous = field === "unit" ? record.unitId : record.typeId;
    const before = options?.find(row => row.value === previous)?.label ?? "", after = clear ? "" : matches[0]!.label;
    if (selected === previous) return ok({ record, before, after });
    const saved = await upsertProduct(catalog, { ...record, unitId: field === "unit" ? selected! : record.unitId, typeId: field === "category" ? selected : record.typeId }, { editId: id });
    return saved.ok ? ok({ record: saved.value, before, after }) : saved;
  }
  if (module === "solution") {
    const rows = await listSolutionBasics(catalog, { id }); if (!rows.ok) return rows;
    const record = rows.value[0]; if (!record) return invalid();
    if (field === "remove") { const saved = await removeSolution(catalog, { solutionId: id }); return saved.ok ? ok({ record, before: record.name, after: "", removed: true }) : saved; }
    if (field !== "items") return invalid();
    const wanted = creationItems(value), products = await listProducts(catalog);
    if (!products.ok) return products;
    if (!wanted.length) return invalid();
    for (const item of wanted) {
      const matches = products.value.filter(row => same(row.name, item.productRef) || same(row.productCode, item.productRef));
      if (matches.length !== 1 || !item.quantity.trim() || !Number.isFinite(Number(item.quantity)) || Number(item.quantity) <= 0) return invalid();
      item.productId = matches[0]!.id;
    }
    const previous = await catalog.store.listSolutionItems(ctx.workspaceId, id);
    const formatted = (items: typeof previous) => creationItemsText(JSON.stringify(items.map(item => ({ ...item, productRef: products.value.find(p => p.id === item.productId)?.productCode ?? "", quantity: String(item.quantity), note: item.note ?? "" }))));
    const before = formatted(previous), after = creationItemsText(JSON.stringify(wanted));
    if (before === after) return ok({ record, before, after });
    const saved = await upsertSolution(catalog, { ...record, items: wanted.map(row => ({ productId: row.productId, quantity: Number(row.quantity), optional: row.optional, note: row.note || null })) }, { editId: id });
    return saved.ok ? ok({ record: saved.value, before, after }) : saved;
  }
  const rows = await listSegments(strategy, { id }); if (!rows.ok) return rows;
  const record = rows.value[0]; if (!record) return invalid();
  if (field === "remove") {
    const accounts = await getAccountStore().listAccounts(ctx.workspaceId);
    const saved = await removeSegment(strategy, { segmentId: id, accountsCarrying: accounts.filter(row => row.segmentId === id).length });
    return saved.ok ? ok({ record, before: record.name, after: "", removed: true }) : saved;
  }
  if (!["industries", "regions", "sizes", "products", "solutions"].includes(field)) return invalid();
  const entries = split(value), ids: string[] = [];
  if (field === "products" || field === "solutions") {
    const references = field === "products" ? await listProducts(catalog) : await listSolutionBasics(catalog);
    if (!references.ok) return references;
    for (const term of entries) {
      const matches = references.value.filter(row => same(row.name, term) || same("productCode" in row ? row.productCode : row.solutionCode, term));
      if (matches.length !== 1) return invalid();
      ids.push(matches[0]!.id);
    }
    const key = field === "products" ? "productIds" : "solutionIds", previous = record[key] ?? [];
    const display = (selected: readonly string[]) => references.value.filter(row => selected.includes(row.id)).map(row => "productCode" in row ? row.productCode : row.solutionCode).join(" / ");
    const saved = await changeSegmentDefinition(strategy, id, key, ids);
    return saved.ok ? ok({ record: saved.value, before: display(previous), after: display(ids) }) : saved;
  }
  if (field !== "industries" && field !== "regions" && field !== "sizes") return invalid();
  const saved = await changeSegmentDefinition(strategy, id, field, entries);
  return saved.ok ? ok({ record: saved.value, before: (record.criteria[field] ?? []).join(" / "), after: entries.join(" / ") }) : saved;
}

async function changeProductPrice(session: AppSession, record: ProductRecord, raw: string): Promise<RuleResult<Change>> {
  // This is the sales product price book, never platform fees or model costs.
  const parts = raw.normalize("NFKC").split(/[,;\n]/), fields: Record<string, string> = {};
  const aliases: Record<string, string> = { currency: "currency", "\u5e01\u79cd": "currency", list: "list", "\u76ee\u5f55\u4ef7": "list", "\u6807\u51c6\u4ef7": "list", floor: "floor", "\u5e95\u4ef7": "floor", minimum: "minimum", "\u6700\u4f4e\u4ef7": "minimum", date: "date", "\u751f\u6548\u65e5\u671f": "date" };
  for (const part of parts) {
    const match = /^\s*([^:=]+)\s*[:=]\s*(.*?)\s*$/.exec(part), key = match && aliases[match[1]!.trim().toLowerCase()];
    if (!match || !key || Object.hasOwn(fields, key)) return invalid();
    fields[key] = match[2]!;
  }
  if (!fields.currency || !/^[A-Z]{3}$/.test(fields.currency) || !fields.list || !fields.floor) return invalid();
  for (const key of ["list", "floor", "minimum"]) if (fields[key] && !/^\d+(?:\.\d+)?$/.test(fields[key]!)) return invalid();
  if (fields.date && (!/^\d{4}-\d{2}-\d{2}$/.test(fields.date) || !Number.isFinite(new Date(fields.date).getTime()) || new Date(fields.date).toISOString().slice(0, 10) !== fields.date)) return invalid();
  const ctx = { ...base(session), store: getCatalogStore() };
  const prices = await listPrices(ctx); if (!prices.ok) return prices;
  const old = prices.value.filter(row => row.productId === record.id && row.currency === fields.currency && row.effectiveAt <= new Date()).sort((a, b) => b.effectiveAt.getTime() - a.effectiveAt.getTime())[0];
  const saved = await setPrice(ctx, { productId: record.id, currency: fields.currency, listPrice: Number(fields.list), floorPrice: Number(fields.floor), minPrice: fields.minimum ? Number(fields.minimum) : null, ...(fields.date ? { effectiveAt: new Date(fields.date) } : {}) });
  const show = (row: { currency: string; listPrice: number; floorPrice: number; minPrice: number | null }) => `${row.currency} ${row.listPrice} / ${row.floorPrice} / ${row.minPrice ?? "-"}`;
  return saved.ok ? ok({ record, before: old ? show(old) : "", after: show(saved.value) }) : saved;
}

async function deleteProductPrice(session: AppSession, record: ProductRecord, value: string): Promise<RuleResult<Change>> {
  const ctx = { ...base(session), store: getCatalogStore() }, prices = await listPrices(ctx);
  if (!prices.ok) return prices;
  const match = /^([A-Z]{3})\s*[,;/ ]\s*(\d{4}-\d{2}-\d{2}(?:T[^ ]+)?)$/.exec(value.trim());
  const rows = prices.value.filter(row => row.productId === record.id && (row.id === value || !!match && row.currency === match[1] && row.effectiveAt.toISOString().startsWith(match[2]!)));
  if (rows.length !== 1) return invalid();
  const row = rows[0]!, saved = await removePrice(ctx, { priceId: row.id });
  return saved.ok ? ok({ record, before: `${row.currency} / ${row.effectiveAt.toISOString()} / ${row.listPrice}`, after: "" }) : saved;
}
