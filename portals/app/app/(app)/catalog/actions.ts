"use server";

import { revalidatePath } from "next/cache";
import { revalidateEquipmentConsumers } from "../lib/equipment-revalidation";
import { resolveAppSession } from "../lib/session";
import { getCatalogStore } from "../../domains/shared/registry";
import {
  moveProduct,
  moveProductStatus,
  removeProduct,
  removeProductStatus,
  removeProductType,
  moveProductUnit,
  removeProductUnit,
  upsertProductUnit,
  moveSolution,
  removePrice,
  removeSolution,
  saveProductStatus,
  setPrice,
  setSolutionStatus,
  setProductStatus,
  upsertProduct,
  saveProductTypes as saveProductTypesVerb,
  setProductTypeStatus,
  type TypeRowInput,
  upsertSolution,
} from "../../domains/catalog/service";
import type { MoveDirection } from "../../domains/shared/ordering";
import { createNativeSolution, type NativeSolutionInput } from "../../domains/catalog/native-solution-service";

// Catalogue writes.
//
// Three actions for three permissions, kept apart at this layer too. Folding
// them into one `saveCatalogue(kind, payload)` would have made the split a
// runtime branch instead of three call sites a reader can count - and the
// split is the whole design: whoever moves the floor approves every discount in
// the product without approving anything.

export interface CatalogResult {
  ok: boolean;
  error?: string;
}

async function context() {
  const session = await resolveAppSession();
  if (!session) return null;
  return {
    workspaceId: session.workspaceId,
    sub: session.user.sub,
    holder: session.authz,
    entitlement: session.entitlement,
    store: getCatalogStore(),
  };
}

export async function saveProduct(input: {
  novelty?:"existing"|"new"|null;
  editId?: string;
  productCode: string;
  name: string;
  typeId: string | null;
  unitId: string;
  /** A status row's uuid. Only the create form sends this; an edit omits it
   * and keeps the row's status - transitions belong to the row operations. */
  statusId?: string;
}): Promise<CatalogResult> {
  const ctx = await context();
  if (!ctx) return { ok: false, error: "not_authenticated" };
  const r = await upsertProduct(ctx, input, input.editId === undefined ? "create" : { editId: input.editId });
  // THE CODE, NOT THE PROSE. A violation's `message` is written for the rule
  // layer's own reader and is in English; passing it to the interface is
  // TD-010, and this file added a fresh instance of that debt before this line
  // existed - "a floor above list price would make every sale need approval"
  // rendered verbatim inside a Chinese page. The code is a key; the sentence
  // belongs to the dictionary.
  if (!r.ok) return { ok: false, error: r.violations[0]?.code ?? "denied" };
  revalidateEquipmentConsumers();
  return { ok: true };
}

export async function saveSolution(input: {
  novelty?:"existing"|"new"|null;
  editId?: string;
  name: string;
  summary: string | null;
  scenario?: string | null;
  status?: "active" | "retired";
  items: readonly {
    productId: string;
    quantity: number;
    optional?: boolean;
    note?: string | null;
  }[];
}): Promise<CatalogResult> {
  const ctx = await context();
  if (!ctx) return { ok: false, error: "not_authenticated" };
  const r = await upsertSolution(ctx, { ...input, solutionCode: "" }, input.editId === undefined ? "create" : { editId: input.editId });
  // THE CODE, NOT THE PROSE. A violation's `message` is written for the rule
  // layer's own reader and is in English; passing it to the interface is
  // TD-010, and this file added a fresh instance of that debt before this line
  // existed - "a floor above list price would make every sale need approval"
  // rendered verbatim inside a Chinese page. The code is a key; the sentence
  // belongs to the dictionary.
  if (!r.ok) return { ok: false, error: r.violations[0]?.code ?? "denied" };
  revalidateEquipmentConsumers();
  return { ok: true };
}

export async function createSolutionAction(input: NativeSolutionInput) {
  const ctx = await context();
  if (!ctx) return { ok: false as const, error: "not_authenticated" };
  const result = await createNativeSolution(ctx, input);
  if (!result.ok) return { ok: false as const, error: result.violations[0]?.code ?? "denied" };
  revalidateEquipmentConsumers();
  return { ok: true as const, solution: { id: result.value.id, name: result.value.name, solutionCode: result.value.solutionCode } };
}

export async function changeSolutionStatus(
  solutionId: string,
  status: "active" | "retired",
): Promise<CatalogResult> {
  const ctx = await context();
  if (!ctx) return { ok: false, error: "not_authenticated" };
  const r = await setSolutionStatus(ctx, { solutionId, status });
  if (!r.ok) return { ok: false, error: r.violations[0]?.code ?? "denied" };
  revalidateEquipmentConsumers();
  return { ok: true };
}

export async function moveSolutionRow(
  solutionId: string,
  direction: MoveDirection,
): Promise<CatalogResult> {
  const ctx = await context();
  if (!ctx) return { ok: false, error: "not_authenticated" };
  const r = await moveSolution(ctx, { solutionId, direction });
  if (!r.ok) return { ok: false, error: r.violations[0]?.code ?? "denied" };
  revalidateEquipmentConsumers();
  return { ok: true };
}

export async function deleteSolution(solutionId: string): Promise<CatalogResult> {
  const ctx = await context();
  if (!ctx) return { ok: false, error: "not_authenticated" };
  const r = await removeSolution(ctx, { solutionId });
  if (!r.ok) return { ok: false, error: r.violations[0]?.code ?? "denied" };
  revalidateEquipmentConsumers();
  return { ok: true };
}

export async function savePrice(input: {
  productId: string;
  currency: string;
  listPrice: number;
  floorPrice: number;
  minPrice: number | null;
}): Promise<CatalogResult> {
  const ctx = await context();
  if (!ctx) return { ok: false, error: "not_authenticated" };
  const r = await setPrice(ctx, input);
  // THE CODE, NOT THE PROSE. A violation's `message` is written for the rule
  // layer's own reader and is in English; passing it to the interface is
  // TD-010, and this file added a fresh instance of that debt before this line
  // existed - "a floor above list price would make every sale need approval"
  // rendered verbatim inside a Chinese page. The code is a key; the sentence
  // belongs to the dictionary.
  if (!r.ok) return { ok: false, error: r.violations[0]?.code ?? "denied" };
  revalidateEquipmentConsumers();
  return { ok: true };
}

// --- the module page's row operations (owner ruling 2026-09-05) --------------

export async function changeProductStatus(
  productId: string,
  statusId: string,
): Promise<CatalogResult> {
  const ctx = await context();
  if (!ctx) return { ok: false, error: "not_authenticated" };
  const r = await setProductStatus(ctx, { productId, statusId });
  if (!r.ok) return { ok: false, error: r.violations[0]?.code ?? "denied" };
  revalidateEquipmentConsumers();
  return { ok: true };
}

export async function moveProductRow(
  productId: string,
  direction: MoveDirection,
): Promise<CatalogResult> {
  const ctx = await context();
  if (!ctx) return { ok: false, error: "not_authenticated" };
  const r = await moveProduct(ctx, { productId, direction });
  if (!r.ok) return { ok: false, error: r.violations[0]?.code ?? "denied" };
  revalidateEquipmentConsumers();
  revalidatePath("/catalog/new");
  return { ok: true };
}

export async function deleteProduct(productId: string): Promise<CatalogResult> {
  const ctx = await context();
  if (!ctx) return { ok: false, error: "not_authenticated" };
  const r = await removeProduct(ctx, { productId });
  if (!r.ok) return { ok: false, error: r.violations[0]?.code ?? "denied" };
  revalidateEquipmentConsumers();
  return { ok: true };
}

// --- the config page: the type vocabulary ------------------------------------

/** The type dialog: a 一级类 line and an optional 二级类 line (incr/0100). */
export async function saveProductTypes(input: {
  level1: TypeRowInput;
  level2?: TypeRowInput | null;
  typeCode: string;
  customizable?: boolean;
}): Promise<CatalogResult> {
  const ctx = await context();
  if (!ctx) return { ok: false, error: "not_authenticated" };
  const r = await saveProductTypesVerb(ctx, input);
  if (!r.ok) return { ok: false, error: r.violations[0]?.code ?? "denied" };
  revalidateEquipmentConsumers();
  revalidatePath("/admin/product");
  return { ok: true };
}

export async function setProductTypeStatusRow(
  typeId: string,
  status: "active" | "retired",
): Promise<CatalogResult> {
  const ctx = await context();
  if (!ctx) return { ok: false, error: "not_authenticated" };
  const r = await setProductTypeStatus(ctx, { typeId, status });
  if (!r.ok) return { ok: false, error: r.violations[0]?.code ?? "denied" };
  revalidateEquipmentConsumers();
  revalidatePath("/admin/product");
  return { ok: true };
}

export async function deleteProductType(typeId: string): Promise<CatalogResult> {
  const ctx = await context();
  if (!ctx) return { ok: false, error: "not_authenticated" };
  const r = await removeProductType(ctx, { typeId });
  if (!r.ok) return { ok: false, error: r.violations[0]?.code ?? "denied" };
  revalidateEquipmentConsumers();
  revalidatePath("/admin/product");
  return { ok: true };
}

// --- the config page: 计价单位 (incr/0037) ------------------------------------

export async function saveUnitRow(input: {
  unitCode: string;
  name: string;
}): Promise<CatalogResult> {
  const ctx = await context();
  if (!ctx) return { ok: false, error: "not_authenticated" };
  const r = await upsertProductUnit(ctx, input);
  if (!r.ok) return { ok: false, error: r.violations[0]?.code ?? "denied" };
  /* BOTH PAGES. The vocabulary is configured in 配置管理 and rendered on every
     product surface - the roster's 单位 column and the quote line's "12 套" -
     so a rename that only invalidated the page it was typed on would leave the
     catalogue showing the old word. */
  revalidateEquipmentConsumers();
  revalidatePath("/admin/product");
  return { ok: true };
}

export async function moveUnitRow(
  unitId: string,
  direction: MoveDirection,
): Promise<CatalogResult> {
  const ctx = await context();
  if (!ctx) return { ok: false, error: "not_authenticated" };
  const r = await moveProductUnit(ctx, { unitId, direction });
  if (!r.ok) return { ok: false, error: r.violations[0]?.code ?? "denied" };
  revalidateEquipmentConsumers();
  revalidatePath("/admin/product");
  return { ok: true };
}

export async function deleteUnitRow(unitId: string): Promise<CatalogResult> {
  const ctx = await context();
  if (!ctx) return { ok: false, error: "not_authenticated" };
  const r = await removeProductUnit(ctx, { unitId });
  if (!r.ok) return { ok: false, error: r.violations[0]?.code ?? "denied" };
  revalidateEquipmentConsumers();
  revalidatePath("/admin/product");
  return { ok: true };
}

// --- the config page: the status vocabulary ----------------------------------

export async function saveStatusRow(input: {
  statusCode: string;
  name: string;
  description?: string | null;
}): Promise<CatalogResult> {
  const ctx = await context();
  if (!ctx) return { ok: false, error: "not_authenticated" };
  const r = await saveProductStatus(ctx, input);
  if (!r.ok) return { ok: false, error: r.violations[0]?.code ?? "denied" };
  revalidateEquipmentConsumers();
  revalidatePath("/admin/product");
  revalidatePath("/catalog/new");
  return { ok: true };
}

export async function deleteStatusRow(statusId: string): Promise<CatalogResult> {
  const ctx = await context();
  if (!ctx) return { ok: false, error: "not_authenticated" };
  const r = await removeProductStatus(ctx, { statusId });
  if (!r.ok) return { ok: false, error: r.violations[0]?.code ?? "denied" };
  revalidateEquipmentConsumers();
  revalidatePath("/admin/product");
  revalidatePath("/catalog/new");
  return { ok: true };
}

export async function moveStatusRow(
  statusId: string,
  direction: MoveDirection,
): Promise<CatalogResult> {
  const ctx = await context();
  if (!ctx) return { ok: false, error: "not_authenticated" };
  const r = await moveProductStatus(ctx, { statusId, direction });
  if (!r.ok) return { ok: false, error: r.violations[0]?.code ?? "denied" };
  revalidateEquipmentConsumers();
  revalidatePath("/admin/product");
  return { ok: true };
}

export async function deletePriceEntry(priceId: string): Promise<CatalogResult> {
  const ctx = await context();
  if (!ctx) return { ok: false, error: "not_authenticated" };
  const r = await removePrice(ctx, { priceId });
  if (!r.ok) return { ok: false, error: r.violations[0]?.code ?? "denied" };
  revalidateEquipmentConsumers();
  return { ok: true };
}
