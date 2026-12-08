import { randomUUID } from "node:crypto";
import { ATLAS_ERROR_RETRYABLE } from "../../agent/atlas/contract";
import { AtlasError } from "../../agent/atlas/errors";
import { LoginStateUnavailableError } from "../../auth/lib/login-state";

export type VisitAdviceStage = "context" | "visit" | "reports" | "publications" | "generate" | "publish";
type ErrorKind = "authorization" | "model" | "database" | "type" | "syntax" | "range" | "unexpected" | "rule";
export interface VisitAdviceDiagnostic {
  stage: VisitAdviceStage; elapsedMs: number; correlation: string; errorKind: ErrorKind;
  prismaCode?: string; refusalCode?: string;
}
export type VisitAdviceDiagnosticSink = (label: "[visit-advice] refused", diagnostic: VisitAdviceDiagnostic) => void;
const REFUSAL_CODES = new Set([
  "permission_denied", "not_found", "no_product_access", "no_data_access", "feature_not_in_tier",
  "quota_exceeded", "member_token_required", "tenant_required", "advisor_not_admitted", "turn_failed",
  "visit_advice_session_refresh_required", "visit_advice_session_changed", "visit_advice_invalid_capability",
  "visit_advice_sources_changed", "visit_advice_source_unavailable", "visit_advice_invalid_selection",
  "visit_advice_invalid_scope", "visit_advice_request_conflict", "visit_advice_filter_required",
  "visit_advice_invalid_input", "visit_advice_input_too_large", "visit_advice_duplicate_input_id",
  "visit_advice_missing_feedback_revision", "visit_advice_goals_required", "visit_advice_feedback_required",
  "visit_advice_unrecorded_baseline", "visit_advice_invalid_json", "visit_advice_invalid_output",
  "visit_advice_stale_scope", "visit_advice_goal_coverage", "visit_advice_invalid_attendee",
  "visit_advice_invalid_citation", "visit_advice_unsupported_content", "visit_advice_insufficient_evidence",
  "visit_advice_invalid_exploration", "visit_advice_empty_review",
  ...Object.keys(ATLAS_ERROR_RETRYABLE).map(code => `atlas_${code}`),
]);

/** Never copy an exception, message, cause, metadata, business identity or URL. */
function classify(error: unknown): { errorKind: ErrorKind; prismaCode?: string } {
  try {
    if (error instanceof LoginStateUnavailableError) return { errorKind: "authorization" };
    if (error instanceof AtlasError) return { errorKind: "model" };
    const code: unknown = error && typeof error === "object" && "code" in error ? error.code : undefined;
    if (typeof code === "string" && /^P\d{4}$/.test(code)) return { errorKind: "database", prismaCode: code };
    if (error instanceof TypeError) return { errorKind: "type" };
    if (error instanceof SyntaxError) return { errorKind: "syntax" };
    if (error instanceof RangeError) return { errorKind: "range" };
  } catch { /* An untrusted getter or proxy is still only an unexpected error. */ }
  return { errorKind: "unexpected" };
}

export function visitAdviceDiagnostics(sink: VisitAdviceDiagnosticSink = (label, diagnostic) => console.warn(label, diagnostic)) {
  const correlation = randomUUID(), startedAt = Date.now();
  let stage: VisitAdviceStage = "context";
  const emit = (detail: Pick<VisitAdviceDiagnostic, "errorKind" | "prismaCode" | "refusalCode">) => {
    try { sink("[visit-advice] refused", { stage, elapsedMs: Math.max(0, Date.now() - startedAt), correlation, ...detail }); }
    catch { /* A diagnostic failure must not replace the original safe response. */ }
  };
  return {
    stage: (next: VisitAdviceStage) => { stage = next; },
    exception: (error: unknown) => emit(classify(error)),
    refused: (code: unknown) => emit({ errorKind: "rule", refusalCode: typeof code === "string" && REFUSAL_CODES.has(code) ? code : "other" }),
  };
}
