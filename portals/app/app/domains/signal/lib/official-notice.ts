import type { SignalRecord } from "../store";
/** Official notice stage is evidence. Confirmation cannot make an award a new tender. */
export function officialPromotionBlock(signal: Pick<SignalRecord, "source" | "payload">, now = new Date()): "official_notice_not_actionable" | "official_notice_expired" | null {
  if (signal.source !== "ccgp" && signal.source !== "ggzy") return null;
  if (signal.payload.notice_kind !== "tender" && signal.payload.notice_kind !== "intention") return "official_notice_not_actionable";
  const deadline = typeof signal.payload.deadline === "string" ? Date.parse(signal.payload.deadline) : Number.NaN;
  return Number.isFinite(deadline) && deadline < now.getTime() ? "official_notice_expired" : null;
}

export const DISCOVERY_NOTICE_KINDS = ["tender", "intention", "correction", "award", "termination", "other"] as const;
export type DiscoveryNoticeKind = typeof DISCOVERY_NOTICE_KINDS[number];
export const DEFAULT_NOTICE_KINDS: readonly DiscoveryNoticeKind[] = ["tender"];
/** Apply the same scope to new acquisitions and retained official evidence. */
export function noticeInScope(kind: unknown, deadline: unknown, kinds = DEFAULT_NOTICE_KINDS, now = new Date()): boolean {
  if (!kinds.includes(kind as DiscoveryNoticeKind)) return false;
  const end = typeof deadline === "string" ? Date.parse(deadline) : Number.NaN;
  return kind !== "tender" || !Number.isFinite(end) || end > now.getTime();
}
