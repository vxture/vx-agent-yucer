import { createHash } from "node:crypto";
import Redis from "ioredis";
import { isDeployedStage } from "../../lib/deploy-stage";
import { getArdaConfig } from "./source";

export interface ArdaRunStatus {
  state: "updated" | "empty" | "failed" | "incomplete";
  finishedAt: string;
  recorded: number;
  duplicates: number;
  unmapped: number;
}
export type ArdaSourceStatus = ArdaRunStatus | { state: "disabled" | "unknown" | "unavailable" };
const RETENTION_SECONDS = 7 * 86400;
let redis: Redis | null = null;
const local = new Map<string, { value: ArdaRunStatus; expires: number }>();
const keyFor = (workspaceId: string) => "yucer:arda:run:1:" + createHash("sha256")
  .update(JSON.stringify([workspaceId, getArdaConfig().baseUrl])).digest("hex");
function client() {
  return redis ??= new Redis(process.env.REDIS_URL!, { protocol: 2, maxRetriesPerRequest: 1, connectTimeout: 2000 });
}
/** Recent operational metadata only, never a durable feed cursor or audit log. */
export async function recordArdaRun(workspaceId: string, value: ArdaRunStatus): Promise<void> {
  const key = keyFor(workspaceId);
  if (process.env.REDIS_URL) {
    await client().set(key, JSON.stringify(value), "EX", RETENTION_SECONDS);
  } else {
    if (isDeployedStage()) throw Error("arda_status_unavailable");
    if (local.size >= 1000) local.clear();
    local.set(key, { value, expires: Date.now() + RETENTION_SECONDS * 1000 });
  }
}
/** Caller must gate workspace ingestion metadata before reading this cache. */
export async function readArdaRun(workspaceId: string, configured: boolean): Promise<ArdaSourceStatus> {
  if (!configured) return { state: "disabled" };
  try {
    const key = keyFor(workspaceId);
    if (process.env.REDIS_URL) {
      const text = await client().get(key);
      if (!text) return { state: "unknown" };
      const row = JSON.parse(text) as ArdaRunStatus;
      if (!["updated", "empty", "failed", "incomplete"].includes(row.state) || !Number.isFinite(Date.parse(row.finishedAt))) throw Error();
      return row;
    }
    if (isDeployedStage()) return { state: "unavailable" };
    const row = local.get(key);
    return row && row.expires > Date.now() ? row.value : { state: "unknown" };
  } catch {
    return { state: "unavailable" };
  }
}
