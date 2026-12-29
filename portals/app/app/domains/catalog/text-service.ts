import { can } from "../../authz/decide";
import type { CatalogContext } from "./service";
import { denied } from "../pipeline/service";
import { CATALOG_TEXT_LIMITS } from "./lib/text-limits";
import type { CatalogTextPatch, ProductRecord, SolutionRecord } from "./store";
import { fail, ok, violation, type RuleResult } from "../shared/result";

/** A text correction cannot replace composition, initialise vocabulary or
 * alter sale availability, pricing, business identity or publication dates. */
export async function changeCatalogText(ctx: CatalogContext, input: CatalogTextPatch): Promise<RuleResult<{
  record: ProductRecord | SolutionRecord; before: string; after: string;
}>> {
  if (ctx.entitlement.workspace_id !== ctx.workspaceId) return fail(violation("permission_denied", "workspace mismatch"));
  if (!input || typeof input !== "object" || !["product", "solution"].includes(input.kind) ||
    typeof input.id !== "string" || typeof input.value !== "string" ||
    !["name", ...(input.kind === "solution" ? ["summary", "scenario"] : [])].includes(input.field) ||
    Object.keys(input).some(key => !["kind", "id", "field", "value"].includes(key))) return fail(violation("invalid_text_change", "invalid text correction"));
  const action = input.kind === "product" ? "catalog.product.upsert" : "catalog.solution.upsert";
  const read = input.kind === "product" ? "catalog.product.view" : "catalog.solution.view";
  for (const permission of [read, action] as const) {
    const gate = can(ctx.holder, ctx.entitlement, permission, "data");
    if (!gate.allowed) return denied(gate);
  }
  const value = input.value.trim(), limit = CATALOG_TEXT_LIMITS[input.field];
  if (value.length > limit || input.field === "name" && !value) return fail(violation("text_invalid", "text is empty or too long", "value"));
  const rows = input.kind === "product" ? await ctx.store.listProducts(ctx.workspaceId, { id: input.id }) : await ctx.store.listSolutions(ctx.workspaceId, { id: input.id });
  const row = rows[0];
  if (!row) return fail(violation("not_found", "record not found", "targetId"));
  let before = row.name;
  if (input.field !== "name" && "summary" in row) before = row[input.field] ?? "";
  if (before === value) return ok({ record: row, before, after: value });
  const record = await ctx.store.patchText(ctx.workspaceId, { ...input, value });
  return record ? ok({ record, before, after: value }) : fail(violation("not_found", "record not found", "targetId"));
}
