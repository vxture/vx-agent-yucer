import { can } from "../../authz/decide";
import { getEntitlementResolver } from "../../entitlement/resolver";
import { getSignalStore } from "../../domains/shared/registry";
import { listActiveWorkspaces } from "../../jobs/workspaces";
import { CcgpAdapter, GgzyAdapter } from "./adapters";
import { OfficialHttpClient } from "./http";
import { getOfficialFeedConfig } from "./config";
import { drainOfficialFeed } from "./service";

const http = new OfficialHttpClient();
const adapters = [new CcgpAdapter(http), new GgzyAdapter(http)];
/** Public queries need no tenant mapping. Never reuse the provisional Arda endpoint. */
export async function runOfficialFeedJob(workspaces?: readonly string[]) {
  const config = getOfficialFeedConfig();
  const ledger = { disabled: !config.enabled, workspaces: 0, skipped: 0, recorded: 0, duplicates: 0, failed: 0 };
  if (!config.enabled) return ledger;
  for (const workspaceId of workspaces ?? await listActiveWorkspaces()) {
    try {
      const entitlement = await getEntitlementResolver().resolve(workspaceId);
      const holder = { permissions: new Set(["signal.triage" as const]) };
      if (!can(holder, entitlement, "signal.feed.ingest", "data").allowed) { ledger.skipped++; continue; }
      const result = await drainOfficialFeed({ workspaceId, sub: "svc:official-feed", holder, entitlement, store: getSignalStore() }, adapters, { config });
      ledger.workspaces++; ledger.recorded += result.recorded; ledger.duplicates += result.duplicates; ledger.failed += result.failed;
    } catch { ledger.failed++; }
  }
  return ledger;
}
