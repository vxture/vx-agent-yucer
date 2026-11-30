import type { SignalRecord } from "../../domains/signal/store";
import type { SourceSummary } from "../../platform/official-feed/types";
import type { ArdaSourceStatus } from "../../platform/arda/run-status";

export interface AcquisitionRequest {
  state: "requesting" | "queued" | "deferred" | "completed" | "failed";
  baseline: string;
  error?: string;
}

/** Changes only when authoritative progress changes, not on a plain page refresh. */
export function acquisitionFingerprint(sources: readonly SourceSummary[], arda?: ArdaSourceStatus): string {
  return JSON.stringify([sources.map(s => [s.source, s.keyword, s.state, s.attemptedAt, s.succeededAt,
    s.nextAttemptAt, s.page, s.pages, s.recorded, s.duplicates, s.error]), arda]);
}

export function summarizeAcquisition(sources: readonly SourceSummary[], signals: readonly SignalRecord[],
  arda?: ArdaSourceStatus, request?: AcquisitionRequest | null) {
  // Announcement and attempt dates are not successful acquisition timestamps.
  const times = [...sources.map(s => s.succeededAt), ...signals
    .filter(s => s.source === "ccgp" || s.source === "ggzy")
    .map(s => s.payload.fetched_at),
    ...(arda && "finishedAt" in arda && (arda.state === "updated" || arda.state === "empty" ||
      arda.state === "incomplete" && arda.recorded > 0) ? [arda.finishedAt] : [])]
    .filter((s): s is string => typeof s === "string" && Number.isFinite(Date.parse(s)));
  const updatedAt = times.length ? new Date(Math.max(...times.map(s => Date.parse(s)))).toISOString() : null;
  const fingerprint = acquisitionFingerprint(sources, arda);
  const waiting = request?.state === "queued" && request.baseline === fingerprint;
  const running = sources.some(s => s.state === "running"), queued = sources.some(s => s.state === "queued");
  const failed = sources.some(s => s.state === "failed") || arda?.state === "failed" || arda?.state === "incomplete";
  const blocked = sources.some(s => s.state === "blocked");
  const unavailable = sources.some(s => s.state === "unavailable") || arda?.state === "unavailable";
  const currentRequest = request?.baseline === fingerprint ? request : null;
  const state = request?.state === "requesting" ? "requesting"
    : running || queued ? failed || blocked || unavailable ? "partial" : running ? "running" : "queued"
    : waiting ? "queued" : failed ? "retry" : blocked ? "blocked" : unavailable ? "unavailable"
    : currentRequest?.state === "failed" ? "requestFailed" : currentRequest?.state === "deferred" ? "deferred" : "idle";
  return { state, updatedAt, waiting: !!waiting, requestError: currentRequest?.error,
    warning: failed || blocked || unavailable || state === "requestFailed" } as const;
}
