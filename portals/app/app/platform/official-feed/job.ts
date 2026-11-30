import { can } from "../../authz/decide";
import { getEntitlementResolver } from "../../entitlement/resolver";
import { getSignalStore } from "../../domains/shared/registry";
import { listActiveWorkspaces } from "../../jobs/workspaces";
import { CcgpAdapter, GgzyAdapter } from "./adapters";
import { OfficialHttpClient } from "./http";
import { getDiscoveryStore } from "../../domains/signal/discovery-store";
import { getOfficialFeedConfig, discoveryFeedConfig } from "./config";
import { drainOfficialFeed } from "./service";

const http = new OfficialHttpClient();
const adapters = [new CcgpAdapter(http), new GgzyAdapter(http)];
/** Public queries need no tenant mapping. Never reuse the provisional Arda endpoint. */
export async function runOfficialFeedJob(workspaces?: readonly string[]) {
  const base = getOfficialFeedConfig();
  const ledger = { disabled: process.env.SIGNAL_OFFICIAL_FEED !== "on", workspaces: 0, skipped: 0, recorded: 0, duplicates: 0, failed: 0 };
  if (ledger.disabled) return ledger;
  for (const workspaceId of workspaces ?? await listActiveWorkspaces()) {
    try {
      const entitlement = await getEntitlementResolver().resolve(workspaceId);
      const holder = { permissions: new Set(["signal.triage" as const]) };
      if (!can(holder, entitlement, "signal.feed.ingest", "data").allowed) { ledger.skipped++; continue; }
      const config = discoveryFeedConfig(base, (await getDiscoveryStore().read(workspaceId))?.profile ?? null);
      if (!config.enabled) { ledger.skipped++; continue; }
      const result = await drainOfficialFeed({ workspaceId, sub: "svc:official-feed", holder, entitlement, store: getSignalStore() }, adapters, { config });
      ledger.workspaces++; ledger.recorded += result.recorded; ledger.duplicates += result.duplicates; ledger.failed += result.failed;
    } catch { ledger.failed++; }
  }
  return ledger;
}
