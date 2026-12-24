import { can } from "../../authz/decide";
import { fail, violation, type RuleResult } from "../shared/result";
import { upsertSolution, type CatalogContext } from "./service";
import type { SolutionRecord } from "./store";
export interface NativeSolutionInput { createId: string; name: string; summary: string | null; scenario: string | null; novelty: "existing" | "new" | null; items: readonly { productId: string; quantity: number; optional: boolean; note: string | null }[] }
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
export async function createNativeSolution(ctx: CatalogContext, input: NativeSolutionInput): Promise<RuleResult<SolutionRecord>> {
  if (ctx.workspaceId !== ctx.entitlement.workspace_id || !can(ctx.holder, ctx.entitlement, "catalog.solution.upsert", "data").allowed) return fail(violation("denied", "solution creation unavailable"));
  if (!input || typeof input.createId !== "string" || !uuid.test(input.createId) || typeof input.name !== "string" ||
    ![input.summary, input.scenario].every(v => v === null || typeof v === "string") || ![null, "existing", "new"].includes(input.novelty) ||
    !Array.isArray(input.items) || input.items.length > 100 || input.items.some(i => !i || typeof i.productId !== "string" || !uuid.test(i.productId) || typeof i.quantity !== "number" || typeof i.optional !== "boolean" || !(i.note === null || typeof i.note === "string"))) return fail(violation("invalid_form_fields", "invalid solution fields"));
  try { return await upsertSolution(ctx, { ...input, solutionCode: "" }, "create", input.createId); }
  catch (error) {
    if (error instanceof Error && error.message === "solution_creation_conflict") return fail(violation("not_found", "creation unavailable"));
    throw error;
  }
}
