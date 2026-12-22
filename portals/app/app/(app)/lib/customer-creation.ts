import { customerNameFromInput } from "../../domains/account/lib/customer-draft";
import type { RegistrationAssistInput, RegistrationAssistResult } from "../../domains/account/registration-service";

interface CreationSeed { text: string; name: string; at: number; targetId?: string }
// Ephemeral per-tab handoff. No private prompt enters URLs or persistent browser
// storage; another workspace/member cannot consume the caller's form input.
const seeds = new Map<string, CreationSeed>();
export function stageCustomerCreation(scope: string, text: string, now = Date.now()): string {
  for (const [key, seed] of seeds) if (now - seed.at > 600000) seeds.delete(key);
  while (seeds.size >= 8) seeds.delete(seeds.keys().next().value!);
  const id = crypto.randomUUID();
  seeds.set(`${scope}:${id}`, { text, name: customerNameFromInput(text), at: now });
  return `/account/new?start=${id}`;
}
function readSeed(scope: string, id: string | null, now = Date.now()): CreationSeed | null {
  const value = id ? seeds.get(`${scope}:${id}`) : undefined;
  return value && now - value.at <= 600000 ? value : null;
}
export function readCustomerCreation(scope: string, id: string | null, now = Date.now()): CreationSeed | null {
  const value = readSeed(scope, id, now);
  return value && !value.targetId ? value : null;
}
export function clearCustomerCreation(scope: string, id: string | null) { if (id) seeds.delete(`${scope}:${id}`); }

export function stageCustomerEnrichment(scope: string, accountId: string, text: string): string {
  const href = stageCustomerCreation(scope, text);
  const id = new URL(href, "https://customer.invalid").searchParams.get("start")!;
  seeds.get(`${scope}:${id}`)!.targetId = accountId;
  return `/account/${accountId}?edit=basics&start=${id}`;
}
export function readCustomerEnrichment(scope: string, accountId: string, id: string | null): CreationSeed | null {
  const value = readSeed(scope, id);
  return value?.targetId === accountId ? value : null;
}

export async function requestCustomerDraft(input: RegistrationAssistInput, signal?: AbortSignal): Promise<RegistrationAssistResult> {
  const controller = new AbortController();
  const abort = () => controller.abort(signal?.reason);
  if (signal?.aborted) abort(); else signal?.addEventListener("abort", abort, { once: true });
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch("/api/account/registration", { method: "POST", signal: controller.signal, headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) });
    if (!response.ok) return { ok: false, error: response.status === 401 || response.status === 403 ? "not_authenticated" : "turn_failed" };
    return await response.json() as RegistrationAssistResult;
  } finally { clearTimeout(timer); signal?.removeEventListener("abort", abort); }
}
