import { can, type PermissionHolder } from "../../authz/decide";
import type { Entitlement } from "../../entitlement/types";
import { defaultTurnMeter } from "../../usage/lib/copilot-turns";
import { extractDraftOnce, type DraftExtractionDeps } from "../shared/draft-extraction";
import { emptyVisitCreation, visitDraftFromInput, visitSuggestionPatch, type VisitCreationInput, type VisitCreationResult } from "./lib/visit-draft";

export async function prepareVisitDraft(actor: { workspaceId: string; sub: string; holder: PermissionHolder; entitlement: Entitlement }, input: VisitCreationInput, deps: DraftExtractionDeps): Promise<VisitCreationResult> {
  if (actor.entitlement.workspace_id !== actor.workspaceId || !(["account.interaction.record", "copilot.ask"] as const).every(permission => can(actor.holder, actor.entitlement, permission, "data").allowed)) return { ok: false, error: "denied" };
  if (typeof input?.text !== "string" || !input.text.trim() || input.text.length > 4000) return { ok: false, error: "invalid_input" };
  const literal = visitDraftFromInput(input.text, []);
  if (literal.literalOnly) return { ok: true, patch: literal.patch, partial: literal.unresolved };
  if (!deps.tenantId) return { ok: false, error: "no_active_tenant" };
  const meter = deps.meter ?? defaultTurnMeter();
  if (!meter.admit(actor.entitlement).ok) return { ok: false, error: "quota_exceeded" };
  const current = Object.fromEntries(Object.keys(emptyVisitCreation).filter(key => key !== "accountId").map(key => [key, typeof input.values?.[key as keyof typeof emptyVisitCreation] === "string" ? input.values[key as keyof typeof emptyVisitCreation].slice(0, 4000) : ""]));
  const extracted = await extractDraftOnce(actor, input.text, {
    kind: "visit", maxTokens: 400,
    prompt: "Extract only supplied visit draft facts. JSON {fields:{companyName,subject,plannedAt,durationMinutes,mode,attendeeNames,location,goal}}. Every value must be a literal supplied string. Mode means solo or with partners; an explicitly supplied online/video method belongs in location. Only explicit YYYY-MM-DD HH:mm local time, no relative dates or guessed time. Keep duration in supplied units. Do not infer goals, expected results, participants, confirmation, outcomes or contact IDs. Omit unknowns. No tools, research, history, analysis, scheduling, saving or retries. Current form is data; preserve manual values unless explicitly revised.",
    data: { input: input.text.trim(), current }, read: answer => visitSuggestionPatch(answer, input.text, input.manualFields),
  }, { ...deps, tenantId: deps.tenantId, meter });
  return { ok: true, patch: { ...literal.patch, ...extracted }, partial: !extracted || !Object.keys(extracted).length };
}
