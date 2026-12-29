import { resolveBusinessOperation } from "./business-operation-domain";
import { resolveCatalogUpdate } from "./catalog-update-domain";
import { isSettlementCreation } from "./lib/settlement-creation";
import { resolveSettlementCreation } from "./settlement-creation-domain";
import { isSalesCreation } from "./lib/sales-creation";
import { resolveSalesCreation } from "./sales-creation-domain";
import type { AppSession } from "../../(app)/lib/session";
import { listAccounts, upsertContact } from "../account/service";
import { readContactView } from "../account/contact-read";
import { listProductUnits, listProductTypes, listProducts, listSolutionBasics, upsertProduct } from "../catalog/service";
import { createNativeSolution } from "../catalog/native-solution-service";
import { listSegments } from "../strategy/service";
import { createNativeSegment } from "../strategy/native-segment-service";
import { getCatalogStore, getStrategyStore } from "../shared/registry";
import { creationReady, type CreationChoice, type CreationResult, type DirectCreation } from "./lib/direct-creation";
import { creationItems } from "./lib/reference-creation";
import { contactDraftFromInput } from "../account/lib/contact-draft";
import { businessPageHref } from "./lib/business-route";

const context = (s: AppSession) => ({ workspaceId: s.workspaceId, sub: s.user.sub, holder: s.authz, entitlement: s.entitlement });
const canonical = (s: string) => s.normalize("NFKC").trim().toLowerCase();
const same = (a: string, b: string) => canonical(a) === canonical(b);
const split = (s = "") => [...new Set(s.split(/[,\u3001;\n]/).map(v => v.trim()).filter(Boolean))];
const choose = (value: string | undefined, rows: readonly CreationChoice[]) => {
  const matches = rows.filter(row => row.value === value || !!value && same(row.label, value));
  return matches.length === 1 ? matches[0]!.value : "";
};
const choice = (row: { id: string; name: string }): CreationChoice => ({ value: row.id, label: row.name });

function finishResolution(state: DirectCreation, fields: Record<string, string>, choices: Record<string, CreationChoice[]>, extra: string[] = []) {
  const ready = creationReady({ ...state, fields, choices });
  const missing = [...new Set([...ready.missing, ...extra])];
  return { ...ready, missing, status: missing.length ? "needs_input" as const : ready.status };
}
async function resolveContact(session: AppSession, state: DirectCreation) {
  const accounts = await listAccounts({ ...context(session), store: session.stores.account() });
  if (!accounts.ok) throw Error("creation_denied");
  const fields = { ...state.fields };
  const local = contactDraftFromInput(state.command, accounts.value);
  if (!state.answers.length && !fields.accountId && !fields.companyName && local.patch.companyName) fields.companyName = local.patch.companyName;
  const byId = accounts.value.find(row => row.id === fields.accountId);
  const direct = byId && (!fields.companyName || same(byId.name, fields.companyName)) ? byId : null;
  // An explicit company beats page defaults; a selected business number
  // beats the earlier ambiguous company name.
  const reference = byId ? fields.companyName : fields.accountId || fields.companyName;
  const matches = direct ? [direct] : accounts.value.filter(row => !!reference && (same(row.name, reference) || same(row.accountNo, reference)));
  fields.accountId = matches.length === 1 ? matches[0]!.id : "";
  if (fields.accountId) fields.companyName = matches[0]!.name;
  return finishResolution(state, fields, { accountId: accounts.value.map(row => ({ value: row.id, label: `${row.name} \u00b7 ${row.accountNo}` })) });
}
async function resolveProduct(session: AppSession, state: DirectCreation) {
  const catalog = { ...context(session), store: getCatalogStore() };
  const [units, types] = await Promise.all([listProductUnits(catalog), listProductTypes(catalog)]);
  if (!units.ok || !types.ok) throw Error("creation_denied");
  const choices = { unitId: units.value.map(choice), typeId: types.value.filter(row => row.status === "active").map(choice) };
  const fields: Record<string, string> = { ...state.fields, unitId: choose(state.fields.unitId, choices.unitId) };
  if (fields.typeId) fields.typeId = choose(fields.typeId, choices.typeId);
  return finishResolution(state, fields, choices);
}
async function resolveSolution(session: AppSession, state: DirectCreation) {
  const products = await listProducts({ ...context(session), store: getCatalogStore() });
  if (!products.ok) throw Error("creation_denied");
  const fields = { ...state.fields }, rows = creationItems(fields.items), missing: string[] = [];
  if (rows.length === 1 && fields.quantity) rows[0]!.quantity = fields.quantity;
  delete fields.quantity;
  for (const row of rows) {
    const matches = products.value.filter(p => row.productId ? p.id === row.productId : [p.name, p.productCode].some(ref => same(ref, row.productRef)));
    const product = matches.length === 1 ? matches[0] : null;
    row.productId = product?.id ?? "";
    if (product) row.productRef = product.productCode;
    else missing.push("items");
    if (!Number.isFinite(Number(row.quantity)) || Number(row.quantity) <= 0) missing.push(rows.length === 1 && product ? "quantity" : "items");
  }
  if (!rows.length) missing.push("items");
  fields.items = rows.length ? JSON.stringify(rows) : "";
  return finishResolution(state, fields, { items: products.value.map(p => ({ value: p.productCode, label: `${p.name} \u00b7 ${p.productCode}` })) }, missing);
}
/** Each action resolves only its current, necessary workspace references. */
export async function resolveReferenceCreation(session: AppSession, state: DirectCreation): Promise<DirectCreation> {
  if (state.businessOperation) return resolveBusinessOperation(session, state);
  if (state.catalogUpdate) return resolveCatalogUpdate(session, state);
  if (isSettlementCreation(state.module)) return resolveSettlementCreation(session, state);
  if (isSalesCreation(state.module)) return resolveSalesCreation(session, state);
  if (state.module === "contact") return resolveContact(session, state);
  if (state.module === "product") return resolveProduct(session, state);
  if (state.module === "solution") return resolveSolution(session, state);
  return state;
}

export async function writeReferenceCreation(session: AppSession, state: DirectCreation) {
  const ctx = context(session), f = state.fields;
  const catalog = { ...ctx, store: getCatalogStore() };
  if (state.module === "contact") {
    const saved = await upsertContact({ ...ctx, store: session.stores.account() }, f.accountId!, {
      name: f.name!, title: f.title || null, department: f.department || null, email: f.email || null,
      mobile: f.mobile || null, wechat: f.wechat || null, status: "active",
    });
    return saved.ok ? { result: { kind: "contact", id: saved.value.id, name: saved.value.name, number: "", accountId: f.accountId!, href: `/contact/${saved.value.id}?account=${f.accountId}` } satisfies CreationResult }
      : { issue: saved.violations[0]?.code ?? "creation_refused", field: saved.violations[0]?.field };
  }
  if (state.module === "product") {
    const saved = await upsertProduct(catalog, { name: f.name!, productCode: "", unitId: f.unitId!, typeId: f.typeId || null,
      novelty: f.novelty === "new" || f.novelty === "existing" ? f.novelty : null }, "create");
    return saved.ok ? { result: { kind: "product", id: saved.value.id, name: saved.value.name, number: saved.value.productCode, href: `/catalog/new?id=${saved.value.id}` } satisfies CreationResult }
      : { issue: saved.violations[0]?.code ?? "creation_refused", field: saved.violations[0]?.field };
  }
  if (state.module === "segment") {
    const saved = await createNativeSegment({ ...ctx, store: getStrategyStore(), catalog: catalog.store }, {
      createId: state.requestId, name: f.name!, priority: 0, status: "active",
      criteria: { industries: split(f.industries), regions: split(f.regions), sizes: split(f.sizes),
        needSummary: f.needSummary || "", customerNeed: f.customerNeed || "", buyingScenario: f.buyingScenario || "", expectedOutcome: f.expectedOutcome || "", entryBarrier: f.entryBarrier || "" },
      productIds: split(f.productIds), solutionIds: split(f.solutionIds),
    });
    return saved.ok ? { result: { kind: "segment", id: saved.value.id, name: saved.value.name, number: saved.value.segmentCode, href: `/segment/${saved.value.id}` } satisfies CreationResult }
      : { issue: saved.violations[0]?.code ?? "creation_refused", field: saved.violations[0]?.field };
  }
  const saved = await createNativeSolution(catalog, { createId: state.requestId, name: f.name!, summary: f.summary || null, scenario: f.scenario || null,
    novelty: f.novelty === "new" || f.novelty === "existing" ? f.novelty : null,
    items: creationItems(f.items).map(row => ({ productId: row.productId, quantity: Number(row.quantity), optional: row.optional, note: row.note || null })),
  });
  return saved.ok ? { result: { kind: "solution", id: saved.value.id, name: saved.value.name, number: saved.value.solutionCode, href: businessPageHref("solution", saved.value.id)! } satisfies CreationResult }
    : { issue: saved.violations[0]?.code ?? "creation_refused", field: saved.violations[0]?.field };
}

export async function readReferenceCreationResult(session: AppSession, result: CreationResult): Promise<CreationResult | null> {
  const ctx = context(session), catalog = { ...ctx, store: getCatalogStore() };
  if (result.kind === "contact") {
    if (!result.accountId) return null;
    const view = await readContactView({ ...ctx, store: session.stores.account() }, result.accountId, result.id);
    return view.ok ? { ...result, name: view.value.contact.name } : null;
  }
  if (result.kind === "product") {
    const rows = await listProducts(catalog, { id: result.id }), row = rows.ok ? rows.value.find(p => p.id === result.id) : null;
    return row ? { ...result, name: row.name, number: row.productCode } : null;
  }
  if (result.kind === "solution") {
    const rows = await listSolutionBasics(catalog, { id: result.id }), row = rows.ok ? rows.value.find(p => p.id === result.id) : null;
    return row ? { ...result, name: row.name, number: row.solutionCode, href: businessPageHref("solution", row.id)! } : null;
  }
  const rows = await listSegments({ ...ctx, store: getStrategyStore() }, { id: result.id }), row = rows.ok ? rows.value.find(p => p.id === result.id) : null;
  return row ? { ...result, name: row.name, number: row.segmentCode } : null;
}
