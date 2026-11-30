import { DEFAULT_NOTICE_KINDS, noticeInScope } from "../../domains/signal/lib/official-notice";
import type { NewSignal } from "../../domains/signal/store";
import { ingestSignals, type SignalContext } from "../../domains/signal/service";
import { can } from "../../authz/decide";
import { getOfficialFeedConfig, queryKey, startCursor, type OfficialFeedConfig } from "./config";
import { getFeedStore, type FeedStore } from "./store";
import { SourceError, type FeedAdapter, type FeedRun, type SourceSummary } from "./types";
import { digest } from "./http";

const HOUR = 3600_000;
export async function prepareOfficialFeed(ctx: SignalContext, config = getOfficialFeedConfig(), store = getFeedStore(), now = new Date()) {
  if (!can(ctx.holder, ctx.entitlement, "signal.feed.ingest", "data").allowed) return { ok: false, error: "permission_denied" };
  if (!config.enabled || !(config.noticeKinds ?? DEFAULT_NOTICE_KINDS).length) return { ok: false, error: "signal_feed_disabled" };
  let queued = false;
  for (const source of config.sources) for (const keyword of config.keywords) {
    const key = { workspaceId: ctx.workspaceId, source, queryKey: queryKey(keyword, config.noticeKinds) };
    await store.ensure(key, now); await store.request(key, now);
    const row = await store.read(key);
    queued ||= row?.state === "queued" || row?.state === "running";
  }
  return { ok: true, queued };
}
export async function readOfficialFeed(ctx: SignalContext, config = getOfficialFeedConfig(), store = getFeedStore()): Promise<SourceSummary[]> {
  if (!can(ctx.holder, ctx.entitlement, "signal.feed.ingest", "data").allowed) return [];
  const summaries: SourceSummary[] = [];
  for (const source of config.sources) for (const keyword of config.keywords.length ? config.keywords : [""]) {
    const base = { source, keyword, recorded: 0, duplicates: 0, error: null, attemptedAt: null, succeededAt: null, checkpointAt: null, nextAttemptAt: null, page: null, pages: null };
    if (!config.enabled || !(config.noticeKinds ?? DEFAULT_NOTICE_KINDS).length) { summaries.push({ ...base, state: "disabled" }); continue; }
    try {
      const row = await store.read({ workspaceId: ctx.workspaceId, source, queryKey: queryKey(keyword, config.noticeKinds) });
      summaries.push(row ? { ...base, state: row.state, recorded: row.recorded, duplicates: row.duplicates, error: row.error,
        attemptedAt: row.attemptedAt?.toISOString() ?? null, succeededAt: row.succeededAt?.toISOString() ?? null,
        checkpointAt: row.checkpointAt?.toISOString() ?? null, nextAttemptAt: row.nextAttemptAt.toISOString(), page: row.cursor?.page ?? null, pages: row.cursor?.pages ?? null } : { ...base, state: "unknown" });
    } catch { summaries.push({ ...base, state: "unavailable" }); }
  }
  return summaries;
}
export interface DrainOptions {
  config?: OfficialFeedConfig; store?: FeedStore; now?: () => Date; batchSize?: number; maxChunks?: number;
}
/** One bounded chunk per source/query. No network inside a DB transaction. */
export async function drainOfficialFeed(ctx: SignalContext, adapters: readonly FeedAdapter[], options: DrainOptions = {}) {
  const config = options.config ?? getOfficialFeedConfig(), store = options.store ?? getFeedStore(), now = options.now ?? (() => new Date());
  const ledger = { disabled: !config.enabled || !(config.noticeKinds ?? DEFAULT_NOTICE_KINDS).length, skipped: 0, processed: 0, recorded: 0, duplicates: 0, failed: 0 };
  if (!config.enabled || !(config.noticeKinds ?? DEFAULT_NOTICE_KINDS).length) return ledger;
  if (!can(ctx.holder, ctx.entitlement, "signal.feed.ingest", "data").allowed) return { ...ledger, skipped: 1 };
  // A job never grants itself customer access, account resolution or promotion.
  const known = new Set((await ctx.store.listSignals(ctx.workspaceId)).filter(s => config.sources.includes(s.source as "ccgp" | "ggzy")).map(s => s.source + ":" + s.sourceRef));
  // Persisted oldest-attempt order prevents a growing keyword list from
  // monopolizing a worker. Interleave sources when attempts are equally old.
  const candidates = [];
  for (const keyword of config.keywords) for (const source of config.sources) {
    const key = { workspaceId: ctx.workspaceId, source, queryKey: queryKey(keyword, config.noticeKinds) };
    await store.ensure(key, now());
    const state = await store.read(key);
    candidates.push({ source, keyword, key, attemptedAt: state?.attemptedAt?.getTime() ?? 0 });
  }
  candidates.sort((a, b) => a.attemptedAt - b.attemptedAt);
  let chunks = 0;
  for (const { source, keyword, key } of candidates) {
    if (chunks >= Math.max(1, Math.min(4, options.maxChunks ?? 2))) break;
    const run = await store.claim(key, now());
    if (!run) continue;
    chunks++;
    const token = run.leaseToken!;
    const adapter = adapters.find(a => a.source === source);
    try {
      if (!adapter) throw new SourceError("structure_changed");
      if (!run.cursor) {
        run.cursor = startCursor(run.checkpointAt, now());
        run.recorded = 0; run.duplicates = 0;
      }
      const cursor = run.cursor;
      if (!cursor.pending.length) {
        if (cursor.page > 100) throw new SourceError("page_limit");
        const page = await adapter.list(keyword, cursor);
        if (page.records.length && page.records.length !== Math.min(20, Math.max(0, page.total - (cursor.page - 1) * 20))) throw new SourceError("structure_changed");
        const fingerprint = digest(JSON.stringify(page.records.map(r => r.ref)));
        if (page.records.length && cursor.fingerprints.includes(fingerprint)) throw new SourceError("structure_changed");
        cursor.fingerprints.push(fingerprint);
        cursor.pages = page.pages; cursor.pending = page.records; cursor.offset = 0;
      }
      const stop = Math.min(cursor.pending.length, cursor.offset + Math.max(1, Math.min(5, options.batchSize ?? 3)));
      const signals: NewSignal[] = []; let duplicates = 0;
      for (let i = cursor.offset; i < stop; i++) {
        const stub = cursor.pending[i];
        if (!noticeInScope(stub.kind, null, config.noticeKinds, now())) continue;
        if (known.has(source + ":" + stub.ref)) { duplicates++; continue; }
        const signal = await adapter.detail(stub, keyword);
        // Adapter output cannot acquire resolution columns or another source identity.
        if (signal.source !== source || signal.sourceRef !== stub.ref || signal.accountId || !signal.detectedAt || !Number.isFinite(signal.detectedAt.getTime())) throw new SourceError("structure_changed");
        if (noticeInScope(signal.payload?.notice_kind, signal.payload?.deadline, config.noticeKinds, now())) signals.push(signal);
      }
      cursor.offset = stop;
      if (cursor.offset >= cursor.pending.length) {
        cursor.page++; cursor.offset = 0; cursor.pending = [];
        if (cursor.page > (cursor.pages ?? 0)) {
          run.checkpointAt = new Date(cursor.until); run.succeededAt = now(); run.cursor = null;
        }
      }
      let recorded = 0, repeated = 0;
      const initialRecorded = run.recorded, initialDuplicates = run.duplicates;
      await store.atomic(async () => {
        const ingested = await ingestSignals(ctx, signals);
        if (!ingested.ok) throw new SourceError("lease_lost");
        run.recorded = initialRecorded + ingested.value.recorded.length; run.duplicates = initialDuplicates + ingested.value.duplicates + duplicates;
        run.error = null; run.failures = 0; run.leaseToken = null; run.leaseUntil = null;
        const behind = !!run.checkpointAt && now().getTime() - run.checkpointAt.getTime() > 86400_000;
        run.state = run.cursor || behind ? "queued" : run.recorded ? "updated" : "empty";
        run.nextAttemptAt = new Date(now().getTime() + (run.state === "queued" ? 5000 : 8 * HOUR));
        await store.save(run, token, now());
        recorded = ingested.value.recorded.length; repeated = ingested.value.duplicates + duplicates;
      });
      for (const signal of signals) known.add(source + ":" + signal.sourceRef);
      ledger.recorded += recorded; ledger.duplicates += repeated;
      ledger.processed++;
    } catch (error) {
      ledger.failed++;
      const failure = error instanceof SourceError ? error : new SourceError("internal_error");
      // On any failure reload the last committed cursor; never skip an uncommitted chunk.
      const persisted = await store.read(key);
      if (!persisted || persisted.leaseToken !== token) continue;
      const retry: FeedRun = { ...persisted, state: ["captcha", "robots_denied", "forbidden", "policy_unavailable", "structure_changed", "page_limit"].includes(failure.code) ? "blocked" : "failed",
        failures: persisted.failures + 1, error: failure.code, leaseToken: null, leaseUntil: null,
        nextAttemptAt: new Date(now().getTime() + Math.max(failure.retryAfterMs, Math.min(24 * HOUR, 15 * 60_000 * 2 ** Math.min(7, persisted.failures)))) };
      if (retry.state === "blocked") retry.nextAttemptAt = new Date(now().getTime() + 24 * HOUR);
      try { await store.save(retry, token, now()); } catch { /* Expired/stolen leases are recovered by the next worker. */ }
    }
  }
  return ledger;
}
