import { isDeployedStage } from "../../lib/deploy-stage";
import { randomUUID } from "node:crypto";
import { getPrismaClient, prismaEnabled, withDomainTransaction } from "../../lib/db";
import { SourceError, type FeedKey, type FeedRun } from "./types";

export interface FeedStore {
  read(key: FeedKey): Promise<FeedRun | null>;
  ensure(key: FeedKey, now: Date): Promise<void>;
  request(key: FeedKey, now: Date): Promise<void>;
  claim(key: FeedKey, now: Date): Promise<FeedRun | null>;
  save(run: FeedRun, token: string, now: Date): Promise<void>;
  atomic<T>(work: () => Promise<T>): Promise<T>;
}
const keyOf = (k: FeedKey) => JSON.stringify([k.workspaceId, k.source, k.queryKey]);
export class MemoryFeedStore implements FeedStore {
  private rows = new Map<string, FeedRun>();
  async atomic<T>(work: () => Promise<T>): Promise<T> { return work(); }
  async read(key: FeedKey) { return structuredClone(this.rows.get(keyOf(key)) ?? null); }
  async ensure(key: FeedKey, now: Date) {
    if (!this.rows.has(keyOf(key))) this.rows.set(keyOf(key), { ...key, state: "queued", checkpointAt: null, cursor: null, attemptedAt: null, succeededAt: null,
      nextAttemptAt: now, recorded: 0, duplicates: 0, failures: 0, error: null, leaseToken: null, leaseUntil: null });
  }
  async request(key: FeedKey, now: Date) {
    const row = this.rows.get(keyOf(key));
    if (row && ["updated", "empty"].includes(row.state) && (!row.attemptedAt || now.getTime() - row.attemptedAt.getTime() >= 30 * 60_000)) { row.state = "queued"; row.nextAttemptAt = now; }
  }
  async claim(key: FeedKey, now: Date) {
    const row = this.rows.get(keyOf(key));
    if (!row || row.nextAttemptAt > now || (row.leaseUntil && row.leaseUntil > now)) return null;
    row.leaseToken = randomUUID(); row.leaseUntil = new Date(now.getTime() + 15 * 60_000); row.attemptedAt = now; row.state = "running";
    return structuredClone(row);
  }
  async save(run: FeedRun, token: string, now: Date) {
    const current = this.rows.get(keyOf(run));
    if (!current || current.leaseToken !== token || !current.leaseUntil || current.leaseUntil <= now) throw new SourceError("lease_lost");
    this.rows.set(keyOf(run), structuredClone(run));
  }
}
type Raw = { workspace_id: string; source: FeedRun["source"]; query_key: string; state: FeedRun["state"]; checkpoint_at: Date | null; cursor: FeedRun["cursor"];
  attempted_at: Date | null; succeeded_at: Date | null; next_attempt_at: Date; recorded: number; duplicates: number; failures: number; error: FeedRun["error"]; lease_token: string | null; lease_until: Date | null };
function decode(r: Raw): FeedRun {
  return { workspaceId: r.workspace_id, source: r.source, queryKey: r.query_key, state: r.state, checkpointAt: r.checkpoint_at, cursor: r.cursor,
    attemptedAt: r.attempted_at, succeededAt: r.succeeded_at, nextAttemptAt: r.next_attempt_at, recorded: r.recorded, duplicates: r.duplicates,
    failures: r.failures, error: r.error, leaseToken: r.lease_token, leaseUntil: r.lease_until };
}
export class PrismaFeedStore implements FeedStore {
  atomic<T>(work: () => Promise<T>): Promise<T> { return withDomainTransaction(work); }
  async read(k: FeedKey): Promise<FeedRun | null> {
    const db = await getPrismaClient();
    const rows = await db.$queryRaw<Raw[]>`SELECT * FROM yucer_pipeline.official_feed_state WHERE workspace_id=${k.workspaceId}::uuid AND source=${k.source} AND query_key=${k.queryKey}`;
    return rows[0] ? decode(rows[0]) : null;
  }
  async ensure(k: FeedKey, now: Date) {
    const db = await getPrismaClient();
    await db.$executeRaw`INSERT INTO yucer_pipeline.official_feed_state(workspace_id,source,query_key,next_attempt_at)
      VALUES(${k.workspaceId}::uuid,${k.source},${k.queryKey},${now}) ON CONFLICT(workspace_id,source,query_key) DO NOTHING`;
  }
  async request(k: FeedKey, now: Date) {
    const db = await getPrismaClient(), cooldown = new Date(now.getTime() - 30 * 60_000);
    await db.$executeRaw`UPDATE yucer_pipeline.official_feed_state SET state='queued',next_attempt_at=${now},updated_at=${now}
      WHERE workspace_id=${k.workspaceId}::uuid AND source=${k.source} AND query_key=${k.queryKey} AND state IN ('updated','empty')
        AND (attempted_at IS NULL OR attempted_at<=${cooldown}) AND lease_token IS NULL`;
  }
  async claim(k: FeedKey, now: Date): Promise<FeedRun | null> {
    const db = await getPrismaClient(), token = randomUUID(), expiry = new Date(now.getTime() + 15 * 60_000);
    const rows = await db.$queryRaw<Raw[]>`UPDATE yucer_pipeline.official_feed_state SET state='running',lease_token=${token}::uuid,lease_until=${expiry},attempted_at=${now},updated_at=${now}
      WHERE workspace_id=${k.workspaceId}::uuid AND source=${k.source} AND query_key=${k.queryKey} AND next_attempt_at<=${now}
        AND (lease_until IS NULL OR lease_until<=${now}) RETURNING *`;
    return rows[0] ? decode(rows[0]) : null;
  }
  async save(r: FeedRun, token: string, now: Date) {
    const db = await getPrismaClient();
    const n = await db.$executeRaw`UPDATE yucer_pipeline.official_feed_state SET state=${r.state},checkpoint_at=${r.checkpointAt},cursor=${r.cursor ? JSON.stringify(r.cursor) : null}::jsonb,
      attempted_at=${r.attemptedAt},succeeded_at=${r.succeededAt},next_attempt_at=${r.nextAttemptAt},recorded=${r.recorded},duplicates=${r.duplicates},failures=${r.failures},error=${r.error},
      lease_token=${r.leaseToken}::uuid,lease_until=${r.leaseUntil},updated_at=${now}
      WHERE workspace_id=${r.workspaceId}::uuid AND source=${r.source} AND query_key=${r.queryKey} AND lease_token=${token}::uuid AND lease_until>${now}`;
    if (n !== 1) throw new SourceError("lease_lost");
  }
}
class UnavailableFeedStore implements FeedStore {
  private unavailable(): never { throw new SourceError("internal_error"); }
  async read(_key: FeedKey): Promise<FeedRun | null> { return this.unavailable(); }
  async ensure(_key: FeedKey, _now: Date): Promise<void> { this.unavailable(); }
  async request(_key: FeedKey, _now: Date): Promise<void> { this.unavailable(); }
  async claim(_key: FeedKey, _now: Date): Promise<FeedRun | null> { return this.unavailable(); }
  async save(_run: FeedRun, _token: string, _now: Date): Promise<void> { this.unavailable(); }
  async atomic<T>(_work: () => Promise<T>): Promise<T> { return this.unavailable(); }
}
const SLOT = Symbol.for("yucer.official-feed.memory");
export function getFeedStore(): FeedStore {
  if (prismaEnabled()) return new PrismaFeedStore();
  if (isDeployedStage()) return new UnavailableFeedStore();
  const root = globalThis as unknown as Record<symbol, MemoryFeedStore>;
  return root[SLOT] ??= new MemoryFeedStore();
}
