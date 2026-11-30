import type { NewSignal } from "../../domains/signal/store";

export const OFFICIAL_SOURCES = ["ccgp", "ggzy"] as const;
export type OfficialSource = typeof OFFICIAL_SOURCES[number];
export type NoticeKind = "tender" | "intention" | "correction" | "award" | "termination" | "other";
export type FeedState = "queued" | "running" | "updated" | "empty" | "failed" | "blocked";
export type FeedError = "robots_denied" | "policy_unavailable" | "captcha" | "rate_limited" | "forbidden" | "network" | "http_error" | "structure_changed" | "page_limit" | "lease_lost" | "internal_error";
export class SourceError extends Error {
  constructor(readonly code: FeedError, readonly retryAfterMs = 0) { super(code); }
}
export interface NoticeStub {
  ref: string; url: string; title: string; publishedAt: string;
  precision: "date" | "second"; kind: NoticeKind;
  buyer?: string; region?: string; publisher?: string; summary?: string;
}
export interface NoticePage { records: NoticeStub[]; total: number; pages: number }
export interface FeedCursor {
  since: string; until: string; page: number; offset: number;
  pending: NoticeStub[]; pages: number | null; fingerprints: string[];
}
export interface FeedKey { workspaceId: string; source: OfficialSource; queryKey: string }
export interface FeedRun extends FeedKey {
  state: FeedState; checkpointAt: Date | null; cursor: FeedCursor | null;
  attemptedAt: Date | null; succeededAt: Date | null; nextAttemptAt: Date;
  recorded: number; duplicates: number; failures: number; error: FeedError | null;
  leaseToken: string | null; leaseUntil: Date | null;
}
export interface FeedAdapter {
  readonly source: OfficialSource;
  list(keyword: string, cursor: FeedCursor): Promise<NoticePage>;
  detail(stub: NoticeStub, keyword: string): Promise<NewSignal>;
}
export interface SourceSummary {
  source: OfficialSource; keyword: string;
  state: FeedState | "disabled" | "unknown" | "unavailable";
  recorded: number; duplicates: number; error: FeedError | null;
  attemptedAt: string | null; succeededAt: string | null; checkpointAt: string | null; nextAttemptAt: string | null;
  page: number | null; pages: number | null;
}
