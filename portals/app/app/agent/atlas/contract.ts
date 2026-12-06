// The Atlas contract this repo was last checked against.
//
// GET /.well-known/vxture-contract returns the required fields per face and
// the error vocabulary, with a fingerprint that is a pure function of that
// content (Atlas v0.5.0). It moves only when a required field or an error
// code changes - and when it moves, a consumer that did not look is the next
// TD-044 (seven releases of 400 TASK_ID_REQUIRED, unnoticed). Atlas's own
// advice: pin it, diff it on every Atlas release, do not wait to be told.
//
// UPDATING THE PIN is a review, not a bump: pull the live contract, compare
// its `requests` and `errorCodes` with this client (types.ts, errors.ts,
// model-plane-error.ts), change what needs changing, then move the pin.

/** Reviewed 2026-12-06 against official Atlas v0.10.3, commit
 * 854e3fd9c40420ec4beeb1762e9cbfdd22b453d0. Required request rules are unchanged
 * from the old pin; seven non-retryable runtime/health codes were added.
 * The exact released artifact is retained in fixtures for compatibility tests. */
export const ATLAS_CONTRACT_FINGERPRINT = "c1-ccd1b2cb48f8";
export const ATLAS_CONTRACT_RELEASE = "v0.10.3";
export const ATLAS_CONTRACT_COMMIT = "854e3fd9c40420ec4beeb1762e9cbfdd22b453d0";

/** Reviewed fallback for older envelopes that omit retryable. Explicit far-side
 * verdicts still win; unknown codes retain the conservative status fallback. */
export const ATLAS_ERROR_RETRYABLE: Readonly<Record<string, boolean>> = Object.freeze({
  APPLICATION_ID_REQUIRED: false,
  APPLICATION_TYPE_INVALID: false,
  APPLICATION_TYPE_REQUIRED: false,
  AUTH_ISSUER_NOT_CONFIGURED: false,
  CANDIDATE_POOL_TOO_LARGE: false,
  CHAT_MESSAGES_INVALID: false,
  CHAT_MESSAGES_REQUIRED: false,
  CHAT_THINKING_INVALID: false,
  CHAT_TIMEOUT_INVALID: false,
  CLIENT_ABORTED: false,
  CONTEXT_LENGTH_EXCEEDED: false,
  DEADLINE_EXCEEDED: false,
  EMBED_TEXTS_INVALID: false,
  EMBED_TEXTS_REQUIRED: false,
  ENDPOINT_NOT_ROUTABLE: false,
  HEALTH_TOKEN_INVALID: false,
  HEALTH_TOKEN_INVALID_MODE: false,
  HEALTH_TOKEN_MISSING: false,
  HEALTH_TOKEN_MISSING_ACT: false,
  HEALTH_TOKEN_WRONG_SCOPE: false,
  INVALID_APPLICATION_ID: false,
  INVALID_TENANT_ID: false,
  INVALID_WINDOW: false,
  MODEL_NOT_IMPLEMENTED: false,
  MODEL_NOT_ROUTABLE: false,
  MODEL_RUNTIME_STREAM_FAILED: true,
  NOT_ENTITLED: false,
  OUTPUT_BUDGET_EXHAUSTED: false,
  PARSE_PAGES_INVALID: false,
  PARSE_PAGES_REQUIRED: false,
  PARSE_TASK_INVALID: false,
  PARSE_TASK_REQUIRED: false,
  PAYLOAD_TOO_LARGE: false,
  PROVIDER_UNAVAILABLE: true,
  QUOTA_EXCEEDED: false,
  RATE_LIMITED: true,
  REQUEST_BODY_MALFORMED: false,
  RERANK_CANDIDATES_INVALID: false,
  RERANK_CANDIDATES_REQUIRED: false,
  RERANK_QUERY_REQUIRED: false,
  S2S_TOKEN_INVALID: false,
  S2S_TOKEN_INVALID_MODE: false,
  S2S_TOKEN_MISSING: false,
  S2S_TOKEN_MISSING_ACT: false,
  S2S_TOKEN_WRONG_SCOPE: false,
  TARGET_SELECTOR_REQUIRED: false,
  TASK_ID_REQUIRED: false,
  TASK_PROFILE_NOT_ROUTABLE: false,
  TENANCY_SCOPE_INVALID: false,
  TENANCY_SCOPE_UNAVAILABLE: false,
  TENANT_ID_REQUIRED: false,
  THINKING_MODE_UNSUPPORTED: false,
  TOOL_CALLING_UNSUPPORTED: false,
  UNKNOWN_FILTER: false,
  UPSTREAM_ACCOUNT_REFUSED: false,
  UPSTREAM_FRAME_UNPARSEABLE: true,
  UPSTREAM_REJECTED_REQUEST: false,
  USAGE_TYPE_INVALID: false,
  WORKSPACE_ID_REQUIRED: false,
});

export function contractFingerprint(json: unknown): string | null {
  const f = (json as { fingerprint?: unknown } | null)?.fingerprint;
  return typeof f === "string" && f ? f : null;
}

export type ContractDrift =
  | { readonly kind: "same" }
  | { readonly kind: "moved"; readonly live: string }
  | { readonly kind: "unreadable" };

export function contractDrift(json: unknown, pinned: string = ATLAS_CONTRACT_FINGERPRINT): ContractDrift {
  const live = contractFingerprint(json);
  if (!live) return { kind: "unreadable" };
  return live === pinned ? { kind: "same" } : { kind: "moved", live };
}
