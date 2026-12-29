import { can } from "../../authz/decide";
import type { StrategyContext } from "./service";
import { denied } from "../pipeline/service";
import { SEGMENT_TEXT_LIMITS, type SegmentTextField } from "./lib/segment-text-limits";
import type { SegmentRecord } from "./store";
import { fail, ok, violation, type RuleResult } from "../shared/result";

/** Only a named text field changes. Matching dimensions, links, priority,
 * lifecycle and existing strategy snapshots retain their original values. */
export async function changeSegmentText(ctx: StrategyContext, input: { id: string; field: SegmentTextField; value: string }): Promise<RuleResult<{
  record: SegmentRecord; before: string; after: string;
}>> {
  if (ctx.entitlement.workspace_id !== ctx.workspaceId) return fail(violation("permission_denied", "workspace mismatch"));
  if (!input || typeof input !== "object" || typeof input.id !== "string" || typeof input.value !== "string" ||
    typeof input.field !== "string" || !Object.hasOwn(SEGMENT_TEXT_LIMITS, input.field) || Object.keys(input).some(key => !["id", "field", "value"].includes(key))) return fail(violation("invalid_text_change", "invalid text correction"));
  for (const action of ["strategy.segment.view", "strategy.segment.upsert"] as const) {
    const gate = can(ctx.holder, ctx.entitlement, action, "data");
    if (!gate.allowed) return denied(gate);
  }
  const value = input.value.trim();
  if (value.length > SEGMENT_TEXT_LIMITS[input.field] || input.field === "name" && !value) return fail(violation("text_invalid", "text is empty or too long", "value"));
  const row = (await ctx.store.listSegments(ctx.workspaceId, { id: input.id }))[0];
  if (!row) return fail(violation("not_found", "record not found", "targetId"));
  const before = input.field === "name" ? row.name : row.criteria[input.field] ?? "";
  if (before === value) return ok({ record: row, before, after: value });
  const record = await ctx.store.patchSegmentText(ctx.workspaceId, input.id, input.field, value);
  return record ? ok({ record, before, after: value }) : fail(violation("not_found", "record not found", "targetId"));
}
