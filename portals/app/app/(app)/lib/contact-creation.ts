import { requestNativeDraft } from "./native-creation-client";
import type { ContactAssistInput, ContactAssistResult } from "../../domains/account/lib/contact-draft";

const seeds = new Map<string, { text: string; at: number }>();
export function isContactCreationPage(pathname: string, params: { has: (key: string) => boolean }): boolean {
  return pathname === "/contact/new" && !["edit", "xyTask", "xyForm"].some(key => params.has(key));
}
export function stageContactCreation(scope: string, text: string, accountId?: string, now = Date.now()): string {
  for (const [key, seed] of seeds) if (now - seed.at > 600000) seeds.delete(key);
  while (seeds.size >= 8) seeds.delete(seeds.keys().next().value!);
  const id = crypto.randomUUID();
  seeds.set(`${scope}:${id}`, { text, at: now });
  const query = new URLSearchParams({ start: id });
  if (accountId) query.set("account", accountId);
  return `/contact/new?${query}`;
}
export function readContactCreation(scope: string, id: string | null, now = Date.now()): { text: string; at: number } | null {
  const seed = id ? seeds.get(`${scope}:${id}`) : undefined;
  return seed && now - seed.at <= 600000 ? seed : null;
}
export function clearContactCreation(scope: string, id: string | null) { if (id) seeds.delete(`${scope}:${id}`); }

export const requestContactDraft = (input: ContactAssistInput, signal?: AbortSignal): Promise<ContactAssistResult> => requestNativeDraft<ContactAssistResult>("/api/contact/draft", input, signal);
