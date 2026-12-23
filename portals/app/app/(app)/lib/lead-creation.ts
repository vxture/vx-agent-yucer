import type { LeadDraftInput, LeadDraftResult } from "../../domains/signal/lib/lead-draft";

const seeds = new Map<string, { text: string; at: number }>();
export function isLeadCreationPage(pathname: string, params: { has: (key: string) => boolean }): boolean {
  return pathname === "/lead/new" && !["id", "xyTask", "xyForm"].some(key => params.has(key));
}
export function stageLeadCreation(scope: string, text: string, now = Date.now()): string {
  for (const [key, seed] of seeds) if (now - seed.at > 600000) seeds.delete(key);
  while (seeds.size >= 8) seeds.delete(seeds.keys().next().value!);
  const id = crypto.randomUUID();
  seeds.set(`${scope}:${id}`, { text, at: now });
  return `/lead/new?start=${id}`;
}
export function readLeadCreation(scope: string, id: string | null, now = Date.now()): { text: string; at: number } | null {
  const seed = id ? seeds.get(`${scope}:${id}`) : undefined;
  return seed && now - seed.at <= 600000 ? seed : null;
}
export function clearLeadCreation(scope: string, id: string | null) { if (id) seeds.delete(`${scope}:${id}`); }

/** Independent fetch: extraction never occupies the native save action queue. */
export async function requestLeadDraft(input: LeadDraftInput, signal?: AbortSignal): Promise<LeadDraftResult> {
  const controller = new AbortController();
  const abort = () => controller.abort(signal?.reason);
  if (signal?.aborted) abort(); else signal?.addEventListener("abort", abort, { once: true });
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch("/api/lead/draft", { method: "POST", signal: controller.signal, headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) });
    return response.ok ? await response.json() as LeadDraftResult : { ok: false, error: "unavailable" };
  } finally { clearTimeout(timer); signal?.removeEventListener("abort", abort); }
}
