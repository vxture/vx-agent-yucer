import { getPrismaClient, prismaEnabled } from "../../lib/db";
import { isDeployedStage } from "../../lib/deploy-stage";
import { parseDiscoveryProfile, type DiscoveryProfile } from "./lib/discovery";

export interface SavedDiscoveryProfile { profile: DiscoveryProfile; revision: number }
export interface DiscoveryStore {
  read(workspaceId: string): Promise<SavedDiscoveryProfile | null>;
  save(workspaceId: string, profile: DiscoveryProfile, revision: number): Promise<boolean>;
}
export class MemoryDiscoveryStore implements DiscoveryStore {
  private rows = new Map<string, SavedDiscoveryProfile>();
  async read(ws: string) { return structuredClone(this.rows.get(ws) ?? null); }
  async save(ws: string, profile: DiscoveryProfile, revision: number) {
    if ((this.rows.get(ws)?.revision ?? 0) !== revision) return false;
    this.rows.set(ws, { profile: structuredClone(profile), revision: revision + 1 }); return true;
  }
}
export class PrismaDiscoveryStore implements DiscoveryStore {
  async read(ws: string) {
    const db = await getPrismaClient();
    const rows = await db.$queryRaw<{ profile: unknown; revision: number }[]>`SELECT profile,revision FROM yucer_pipeline.signal_discovery_profile WHERE workspace_id=${ws}::uuid`;
    if (!rows[0]) return null;
    const profile = parseDiscoveryProfile(rows[0].profile);
    if (!profile) throw new Error("discovery_profile_invalid");
    return { profile, revision: rows[0].revision };
  }
  async save(ws: string, profile: DiscoveryProfile, revision: number) {
    const db = await getPrismaClient();
    if (revision === 0) return (await db.$executeRaw`INSERT INTO yucer_pipeline.signal_discovery_profile(workspace_id,profile) VALUES(${ws}::uuid,${JSON.stringify(profile)}::jsonb) ON CONFLICT(workspace_id) DO NOTHING`) === 1;
    return (await db.$executeRaw`UPDATE yucer_pipeline.signal_discovery_profile SET profile=${JSON.stringify(profile)}::jsonb,revision=revision+1,updated_at=now() WHERE workspace_id=${ws}::uuid AND revision=${revision}`) === 1;
  }
}
const SLOT = Symbol.for("yucer.signal.discovery");
export function getDiscoveryStore(): DiscoveryStore {
  if (prismaEnabled()) return new PrismaDiscoveryStore();
  if (isDeployedStage()) throw new Error("discovery_store_unavailable");
  const root = globalThis as unknown as Record<symbol, MemoryDiscoveryStore>;
  return root[SLOT] ??= new MemoryDiscoveryStore();
}
