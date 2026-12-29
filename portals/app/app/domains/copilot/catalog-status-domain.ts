import type { AppSession } from "../../(app)/lib/session";
import { listProducts, listSolutionBasics, readProductLookupVocabulary, setProductStatus, setSolutionStatus } from "../catalog/service";
import { listSegments, setSegmentStatus } from "../strategy/service";
import { getCatalogStore, getStrategyStore } from "../shared/registry";
import { fail, ok, violation } from "../shared/result";
import type { CatalogUpdateModule } from "./lib/catalog-update";

const base = (s: AppSession) => ({ workspaceId: s.workspaceId, sub: s.user.sub, holder: s.authz, entitlement: s.entitlement });
const aliases: Record<string, string> = { "\u542f\u7528": "active", "\u6062\u590d": "active", "\u505c\u7528": "retired", "\u9000\u5f79": "retired", "\u6682\u505c": "paused" };

export async function catalogStatusChoices(session: AppSession, module: string) {
  if (module !== "product") return (module === "segment" ? ["active", "paused", "retired"] : ["active", "retired"]).map(value => ({ value, label: value }));
  const rows = await readProductLookupVocabulary({ ...base(session), store: getCatalogStore() });
  if (!rows.ok) throw Error("creation_denied");
  return (rows.value.statuses ?? []).filter(row => row.statusCode !== "in_development").map(row => ({ value: row.statusCode, label: row.name }));
}

/** Uses each original status verb. No whole-form save or composition rewrite. */
export async function writeCatalogStatus(session: AppSession, module: CatalogUpdateModule, id: string, raw: string) {
  const ctx = base(session), catalog = { ...ctx, store: getCatalogStore() }, strategy = { ...ctx, store: getStrategyStore() };
  const unavailable = () => fail<never>(violation("update_target_missing", "current target unavailable", "targetId"));
  const invalid = () => fail<never>(violation("status_invalid", "choose an available status", "value"));
  const options = await catalogStatusChoices(session, module), value = aliases[raw] ?? raw;
  const matches = options.filter(row => row.value === value || row.label === raw);
  if (matches.length !== 1) return invalid();
  const after = matches[0]!.value;
  if (module === "product") {
    const rows = await listProducts(catalog, { id }), vocabulary = await readProductLookupVocabulary(catalog);
    if (!rows.ok || !vocabulary.ok) throw Error("creation_denied");
    const record = rows.value[0], status = vocabulary.value.statuses?.find(row => row.statusCode === after);
    if (!record) return unavailable();
    if (!status) return invalid();
    const before = vocabulary.value.statuses?.find(row => row.id === record.statusId)?.name ?? "";
    const saved = record.statusId === status.id ? ok(record) : await setProductStatus(catalog, { productId: id, statusId: status.id });
    return saved.ok ? ok({ record: saved.value, before, after: status.name }) : saved;
  }
  if (module === "solution") {
    const rows = await listSolutionBasics(catalog, { id });
    if (!rows.ok) throw Error("creation_denied");
    const record = rows.value[0]; if (!record) return unavailable();
    if (after !== "active" && after !== "retired") return invalid();
    const saved = record.status === after ? ok(record) : await setSolutionStatus(catalog, { solutionId: id, status: after });
    return saved.ok ? ok({ record: saved.value, before: record.status, after }) : saved;
  }
  const rows = await listSegments(strategy, { id });
  if (!rows.ok) throw Error("creation_denied");
  const record = rows.value[0]; if (!record) return unavailable();
  if (after !== "active" && after !== "paused" && after !== "retired") return invalid();
  const saved = record.status === after ? ok(record) : await setSegmentStatus(strategy, { segmentId: id, status: after });
  return saved.ok ? ok({ record: saved.value, before: record.status, after }) : saved;
}
