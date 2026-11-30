import type { SignalRecord } from "../store";
/** Official notice stage is evidence. Confirmation cannot make an award a new tender. */
export function officialPromotionBlock(signal: Pick<SignalRecord, "source" | "payload">, now = new Date()): "official_notice_not_actionable" | "official_notice_expired" | null {
  if (signal.source !== "ccgp" && signal.source !== "ggzy") return null;
  if (signal.payload.notice_kind !== "tender" && signal.payload.notice_kind !== "intention") return "official_notice_not_actionable";
  const deadline = typeof signal.payload.deadline === "string" ? Date.parse(signal.payload.deadline) : NaN;
  return Number.isFinite(deadline) && deadline < now.getTime() ? "official_notice_expired" : null;
}
