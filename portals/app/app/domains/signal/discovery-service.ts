import { can } from "../../authz/decide";
import type { DataScope } from "../../authz/scope";
import { listAccounts, listAccountImportanceLevels } from "../account/service";
import { readGlobalFocusAccounts } from "../account/focus-service";
import type { AccountStore } from "../account/store";
import { listSegments } from "../strategy/service";
import type { StrategyStore } from "../strategy/store";
import type { SignalContext } from "./service";
import { getDiscoveryStore, type DiscoveryStore } from "./discovery-store";
import { initialDiscoveryProfile, parseDiscoveryProfile, type DiscoveryContext } from "./lib/discovery";
import { nameKey } from "./lib/scout";

export interface DiscoveryServiceContext extends SignalContext { accounts: AccountStore; strategy: StrategyStore; scope?: DataScope }
export async function readDiscoveryInputs(ctx: DiscoveryServiceContext, keywords: readonly string[], store: DiscoveryStore = getDiscoveryStore()) {
  if (!can(ctx.holder, ctx.entitlement, "signal.view", "data").allowed) throw new Error("permission_denied");
  const [accounts, markets, focus, levels, saved] = await Promise.allSettled([
    listAccounts({ ...ctx, store: ctx.accounts }), listSegments({ ...ctx, store: ctx.strategy }),
    readGlobalFocusAccounts({ ...ctx, store: ctx.accounts }), listAccountImportanceLevels({ ...ctx, store: ctx.accounts }), store.read(ctx.workspaceId),
  ]);
  const data: DiscoveryContext = {
    accounts: accounts.status === "fulfilled" && accounts.value.ok ? accounts.value.value : [],
    markets: markets.status === "fulfilled" && markets.value.ok ? markets.value.value : [],
    levels: levels.status === "fulfilled" && levels.value.ok ? levels.value.value : [],
    focusIds: new Set(focus.status === "fulfilled" && focus.value.ok ? focus.value.value.map(a => a.id) : []),
    inventoryComplete: ctx.scope?.kind === "workspace",
    accountsAvailable: accounts.status === "fulfilled" && accounts.value.ok,
    marketsAvailable: markets.status === "fulfilled" && markets.value.ok,
    keywords,
  };
  return { data, saved: saved.status === "fulfilled" ? saved.value : null, available: saved.status === "fulfilled",
    levelsAvailable: levels.status === "fulfilled" && levels.value.ok,
    focusAvailable: focus.status === "fulfilled" && focus.value.ok,
    profile: saved.status === "fulfilled" && saved.value ? saved.value.profile : initialDiscoveryProfile(data.markets) };
}
export async function saveDiscoveryProfile(ctx: DiscoveryServiceContext & { scope: DataScope }, raw: unknown, revision: number, store = getDiscoveryStore()) {
  if (ctx.scope.kind !== "workspace" || !can(ctx.holder, ctx.entitlement, "signal.triage", "data").allowed) return { ok: false, error: "permission_denied" };
  const profile = parseDiscoveryProfile(raw);
  if (!profile || !Number.isInteger(revision) || revision < 0) return { ok: false, error: "discovery_invalid" };
  const inputs = await readDiscoveryInputs(ctx, [], store);
  if (!inputs.available || !inputs.data.accountsAvailable || (profile.markets.enabled && !inputs.data.marketsAvailable) ||
      (profile.customers.enabled && profile.customers.preset === "priority" && (!inputs.focusAvailable || !inputs.levelsAvailable))) return { ok: false, error: "discovery_unavailable" };
  if (profile.markets.selections.some(s => !inputs.data.markets.some(m => m.id === s.id && m.status === "active"))) return { ok: false, error: "discovery_invalid" };
  // Customer identities/health stay local. Only deliberately chosen public market terms can leave.
  const customerNames = new Set(inputs.data.accounts.map(a => nameKey(a.name)));
  if (profile.markets.selections.some(s => s.keywords.some(k => customerNames.has(nameKey(k))))) return { ok: false, error: "discovery_private_keyword" };
  return await store.save(ctx.workspaceId, profile, revision) ? { ok: true } : { ok: false, error: "discovery_changed" };
}
