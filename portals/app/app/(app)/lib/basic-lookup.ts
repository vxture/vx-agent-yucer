import type { LookupInput, LookupResult } from "../../domains/copilot/lib/basic-lookup";
import { nativeCreationHandoff } from "./native-creation-client";
const handoff = nativeCreationHandoff("/copilot");
export const stageBasicLookup = (scope: string, text: string) => handoff.stage(scope, text, { view: "lookup" });
export const readBasicLookupSeed = handoff.read;
export async function requestBasicLookup(input: LookupInput, signal?: AbortSignal): Promise<{ ok: true; result: LookupResult } | { ok: false; error: string }> {
  const response = await fetch("/api/copilot/lookup", { method: "POST", cache: "no-store", signal: AbortSignal.any([...(signal ? [signal] : []), AbortSignal.timeout(10000)]),
    headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) });
  if (response.status === 401) return { ok: false, error: "login_required" };
  if (response.status === 403) return { ok: false, error: "denied" };
  if (!response.ok) return { ok: false, error: "unavailable" };
  const answer = await response.json();
  if (signal?.aborted) throw signal.reason;
  // A missing/mismatched result is a failed read, never a blank successful view.
  if (answer?.ok !== true || answer?.result?.kind !== input.kind ||
    !["found", "choose", "missing", "need_parent", "list", "comparison"].includes(answer.result.state)) return { ok: false, error: "unavailable" };
  return answer;
}

export const lookupSignInHref = () => typeof window === "undefined" ? "/auth/login" : `/auth/login?returnTo=${encodeURIComponent(window.location.pathname + window.location.search)}`;
