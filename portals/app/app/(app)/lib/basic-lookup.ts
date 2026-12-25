import type { LookupInput, LookupResult } from "../../domains/copilot/lib/basic-lookup";
import { nativeCreationHandoff } from "./native-creation-client";
const handoff = nativeCreationHandoff("/copilot");
export const stageBasicLookup = (scope: string, text: string) => handoff.stage(scope, text, { view: "lookup" });
export const readBasicLookupSeed = handoff.read;
export async function requestBasicLookup(input: LookupInput, signal?: AbortSignal): Promise<{ ok: true; result: LookupResult } | { ok: false; error: string }> {
  const response = await fetch("/api/copilot/lookup", { method: "POST", cache: "no-store", signal: AbortSignal.any([...(signal ? [signal] : []), AbortSignal.timeout(10000)]),
    headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) });
  return response.ok ? response.json() : { ok: false, error: response.status === 401 || response.status === 403 ? "denied" : "unavailable" };
}
