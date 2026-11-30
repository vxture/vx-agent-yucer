import { DEFAULT_NOTICE_KINDS, type DiscoveryNoticeKind } from "../../domains/signal/lib/official-notice";
import type { DiscoveryProfile } from "../../domains/signal/lib/discovery";
import { createHash } from "node:crypto";
import { OFFICIAL_SOURCES, type OfficialSource } from "./types";

export interface OfficialFeedConfig { enabled: boolean; noticeKinds?: readonly DiscoveryNoticeKind[]; keywords: string[]; sources: readonly OfficialSource[] }
/** Operational bootstrap only. Business subscriptions and local sources are SF-02. */
export function getOfficialFeedConfig(env: Record<string, string | undefined> = process.env): OfficialFeedConfig {
  let keywords: string[] = [];
  try {
    const raw: unknown = JSON.parse(env.SIGNAL_OFFICIAL_KEYWORDS ?? "[]");
    if (Array.isArray(raw) && raw.length <= 5 && raw.every(k => typeof k === "string" && k.trim().length > 0 && k.trim().length <= 40 && !/[\u0000-\u001f\u007f]/.test(k))) {
      keywords = [...new Set((raw as string[]).map(k => k.trim()))];
    }
  } catch { /* Invalid configuration fails closed; never fall back to all notices. */ }
  return { enabled: env.SIGNAL_OFFICIAL_FEED === "on" && keywords.length > 0, keywords, sources: OFFICIAL_SOURCES };
}
export const queryKey = (keyword: string, kinds = DEFAULT_NOTICE_KINDS) => createHash("sha256").update(JSON.stringify(["official-v2", keyword, "national-procurement", [...kinds].sort((a, b) => a.localeCompare(b))])).digest("hex");
export const chinaDay = (value: Date | string) => new Date(new Date(value).getTime() + 8 * 3600_000).toISOString().slice(0, 10);
export function startCursor(checkpointAt: Date | null, now: Date) {
  const since = new Date((checkpointAt ?? now).getTime() - (checkpointAt ? 2 : 7) * 86400_000);
  const until = new Date(Math.min(now.getTime(), since.getTime() + 7 * 86400_000));
  return { since: since.toISOString(), until: until.toISOString(), page: 1, offset: 0, pending: [], pages: null, fingerprints: [] };
}

/** Public market terms augment the bootstrap pool; no customer names or health leave. */
export function discoveryFeedConfig(base: OfficialFeedConfig, profile: DiscoveryProfile | null, switchOn = process.env.SIGNAL_OFFICIAL_FEED === "on"): OfficialFeedConfig {
  if (!profile) return base;
  const active = profile.customers.enabled || profile.markets.enabled || profile.expansion.enabled;
  const terms = profile.markets.enabled ? profile.markets.selections.flatMap(m => m.keywords) : [];
  const keywords = [...new Set([...base.keywords, ...terms])];
  return { ...base, enabled: switchOn && active && keywords.length > 0 && (profile.noticeKinds ?? DEFAULT_NOTICE_KINDS).length > 0, keywords, noticeKinds: profile.noticeKinds ?? DEFAULT_NOTICE_KINDS };
}
