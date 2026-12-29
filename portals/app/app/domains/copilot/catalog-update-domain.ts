import { catalogEditChoices, writeCatalogEdit } from "./catalog-edit-domain";
import { catalogStatusChoices, writeCatalogStatus } from "./catalog-status-domain";
import type { AppSession } from "../../(app)/lib/session";
import { getPrismaClient, prismaEnabled } from "../../lib/db";
import { getCatalogStore, getStrategyStore } from "../shared/registry";
import { listProducts, listSolutionBasics } from "../catalog/service";
import { listSegments } from "../strategy/service";
import { changeCatalogText } from "../catalog/text-service";
import { changeSegmentText } from "../strategy/text-service";
import type { CatalogTextPatch } from "../catalog/store";
import type { SegmentTextField } from "../strategy/lib/segment-text-limits";
import { creationReady, type CreationResult, type DirectCreation } from "./lib/direct-creation";
import { catalogUpdateLimit } from "./lib/catalog-update";
import { UUID } from "./lib/task-contract";
import { businessPageHref } from "./lib/business-route";

const base = (session: AppSession) => ({ workspaceId: session.workspaceId, sub: session.user.sub, holder: session.authz, entitlement: session.entitlement });
async function targets(session: AppSession, state: DirectCreation) {
  if (!state.catalogUpdate || !["product", "solution", "segment"].includes(state.module)) throw Error("invalid_creation_state");
  const ref = state.fields.targetRef?.trim();
  if (!ref || ref.length > 200 || state.fields.targetId && !UUID.test(state.fields.targetId)) return [];
  const ctx = base(session), filter = { term: ref, ...(state.fields.targetId ? { id: state.fields.targetId } : {}) };
  if (state.module === "segment") {
    const result = await listSegments({ ...ctx, store: getStrategyStore() }, filter);
    if (!result.ok) throw Error("creation_denied");
    return result.value.map(row => ({ id: row.id, name: row.name, number: row.segmentCode }));
  }
  const catalog = { ...ctx, store: getCatalogStore() };
  const result = state.module === "product" ? await listProducts(catalog, filter) : await listSolutionBasics(catalog, filter);
  if (!result.ok) throw Error("creation_denied");
  return result.value.map(row => ({ id: row.id, name: row.name, number: "productCode" in row ? row.productCode : row.solutionCode }));
}

/** A choice identifies one current exact reference; a chosen id alone never
 * authorises another name, workspace or later replacement record. */
export async function resolveCatalogUpdate(session: AppSession, state: DirectCreation): Promise<DirectCreation> {
  const rows = await targets(session, state), fields = { ...state.fields };
  if (rows.length === 1) fields.targetId = rows[0]!.id;
  const statusChoices = state.catalogUpdate?.field === "status" ? await catalogStatusChoices(session, state.module) : state.catalogUpdate ? await catalogEditChoices(session, state.catalogUpdate.field, fields.targetId) : undefined;
  const next = creationReady({ ...state, fields, choices: { ...(statusChoices ? { value: statusChoices } : {}), targetId: rows.slice(0, 20).map(row => ({ value: row.id, label: `${row.name} \u00b7 ${row.number}` })) } });
  if (rows.length === 1) return next;
  const missing = Array.from(new Set(["targetId", ...next.missing]));
  let error: string | undefined;
  if (!rows.length) error = "update_target_missing";
  else if (rows.length > 20) error = "update_more_targets";
  return { ...next, status: "needs_input", missing, error };
}

async function lockTarget(module: "product" | "solution" | "segment", id: string, ws: string) {
  if (prismaEnabled()) {
    const db = await getPrismaClient();
    if (module === "product") await db.$queryRaw`SELECT id FROM yucer_catalog.product WHERE workspace_id=${ws}::uuid AND id=${id}::uuid FOR UPDATE`;
    else if (module === "solution") await db.$queryRaw`SELECT id FROM yucer_catalog.solution WHERE workspace_id=${ws}::uuid AND id=${id}::uuid FOR UPDATE`;
    else await db.$queryRaw`SELECT id FROM yucer_gtm.market_segment WHERE workspace_id=${ws}::uuid AND id=${id}::uuid FOR UPDATE`;
  }
}

/** Shares the request/result transaction. Lock only the exact business row;
 * the original domain writes only the specified text column/JSON member. */
export async function writeCatalogUpdate(session: AppSession, state: DirectCreation) {
  const update = state.catalogUpdate, id = state.fields.targetId;
  if (!update || !id || !UUID.test(id) || !["product", "solution", "segment"].includes(state.module)) throw Error("invalid_creation_state");
  const module = state.module as "product" | "solution" | "segment", limit = catalogUpdateLimit(module, update.field);
  if (limit === null || !Object.hasOwn(state.fields, "value") || state.fields.value!.length > limit || update.field === "name" && !state.fields.value!.trim()) return { issue: "text_invalid", field: "value" };
  await lockTarget(module, id, session.workspaceId);
  const current = await targets(session, state);
  if (current.length !== 1 || current[0]!.id !== id) return { issue: "update_target_missing", field: "targetId" };
  const ctx = base(session), value = state.fields.value!;
  const changed = update.field === "status" ? await writeCatalogStatus(session, module, id, value) : ["unit", "category", "items", "industries", "regions", "sizes", "products", "solutions", "price", "priceRemoval", "remove"].includes(update.field) ? await writeCatalogEdit(session, module, id, update.field, value) : module === "segment"
    ? await changeSegmentText({ ...ctx, store: getStrategyStore() }, { id, field: update.field as SegmentTextField, value })
    : await changeCatalogText({ ...ctx, store: getCatalogStore() }, { kind: module, id, field: update.field, value } as CatalogTextPatch);
  if (!changed.ok) return { issue: changed.violations[0]?.code ?? "creation_refused", field: changed.violations[0]?.field };
  const record = changed.value.record;
  let number: string, href: string;
  if ("productCode" in record) { number = record.productCode; href = `/catalog?product=${id}`; }
  else if ("solutionCode" in record) { number = record.solutionCode; href = businessPageHref("solution", id)!; }
  else { number = record.segmentCode; href = `/segment/${id}`; }
  const removed = "removed" in changed.value && changed.value.removed === true;
  if (["price", "priceRemoval"].includes(update.field)) href = "/pricebook";
  if (removed) href = module === "segment" ? "/segment" : module === "solution" ? "/solution" : "/catalog";
  return { result: { kind: module, id, name: record.name, number, href, ...(removed ? { removed: true as const } : {}),
    change: { field: update.field, before: changed.value.before, after: changed.value.after } } satisfies CreationResult };
}
