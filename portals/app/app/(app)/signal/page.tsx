import { EmptyState } from "@vxture/design-ui";
import { ListPageTemplate } from "../../framework/page-templates";
import { listCampaigns } from "../../domains/strategy/service";
import { readDiscoveryInputs } from "../../domains/signal/discovery-service";
import { discoverSignals, groupDiscoveryEvents, selectedDiscoveryAccounts } from "../../domains/signal/lib/discovery";
import { discoveryFeedConfig, getOfficialFeedConfig } from "../../platform/official-feed/config";
import { resolveAppSession } from "../lib/session";
import { getMessages } from "../lib/i18n/server";
import { getStrategyStore } from "../../domains/shared/registry";
import { listLeads, listSignals } from "../../domains/signal/service";
import { can } from "../../authz/decide";
import { SignalQueue } from "../components/signal-queue";
import { enrichSignals } from "../lib/signal-inbox";
import { actOnSignal, confirmSignalPromotion, dismissSignal, fetchSignalUpdates, matchSignal, saveSignalRegistration, saveSignalDiscovery } from "./actions";
import { loadFailureText } from "../lib/load-failure";
import { lockedPage } from "../components/locked-page";
import { readArdaRun } from "../../platform/arda/run-status";
import { readOfficialFeed } from "../../platform/official-feed/service";
import { getArdaConfig } from "../../platform/arda/source";

export const dynamic = "force-dynamic";

export default async function SignalPage({ searchParams }: {
  readonly searchParams: Promise<{ focus?: string }>;
}) {
  const { focus } = await searchParams;
  const { SIGNAL_DISCOVERY_TEXT: D, SHELL_TEXT, SIGNAL_ACTION_ERROR, LOAD_ERROR } = await getMessages();
  const session = await resolveAppSession();
  if (!session) return null;
  const locked = lockedPage(session, "signal");
  if (locked) return locked;
  const ctx = { workspaceId: session.workspaceId, sub: session.user.sub,
    holder: session.authz, entitlement: session.entitlement, store: session.stores.signal() };
  // Never report an arbitrary first 100 records as the complete inbox. Failed
  // ancillary reads do not blank the evidence list or invent empty relations.
  const [signals, leads, campaigns] = await Promise.allSettled([
    listSignals(ctx),
    listLeads(ctx),
    listCampaigns({ ...ctx, store: getStrategyStore() }),
  ]);
  if (signals.status === "rejected") return <EmptyState title={SHELL_TEXT.loadFailed} description={SHELL_TEXT.loadFailed} />;
  const signalResult = signals.value;
  if (!signalResult.ok) return <EmptyState title={SHELL_TEXT.loadFailed} description={loadFailureText(signalResult.violations, LOAD_ERROR)} />;
  const discovery = await readDiscoveryInputs({ ...ctx, accounts: session.stores.account(), strategy: getStrategyStore(), scope: session.scope }, getOfficialFeedConfig().keywords);
  const priorityAvailable = discovery.profile.customers.preset !== "priority" || !discovery.profile.customers.enabled || (discovery.focusAvailable && discovery.levelsAvailable);
  const discovered = discoverSignals(signalResult.value, discovery.profile, { ...discovery.data, accountsAvailable: discovery.available && discovery.data.accountsAvailable && priorityAvailable });
  const rawEvents = groupDiscoveryEvents(signalResult.value);
  const effectiveFocus = rawEvents.find(e => e.copies.some(c => c.id === focus))?.record.id ?? focus;
  const priorityIds = new Set(selectedDiscoveryAccounts({ ...discovery.profile, customers: { enabled: true, preset: "priority", minHealth: 0 } }, discovery.data).map(a => a.id));
  const enriched = enrichSignals(discovered.events.map(e => e.record));
  const focusBySignal = Object.fromEntries(discovered.events.map(e => [e.record.id, e.relation]));
  const copiesBySignal = Object.fromEntries(rawEvents.map(e => [e.record.id, e.copies]));
  const groups = (["account", "market", "expansion"] as const).map(key => ({ key, title: D.groups[key], why: D.basis[key],
    items: enriched.filter(s => focusBySignal[s.record.id]?.kind === key) }));
  const feedConfig = discoveryFeedConfig(getOfficialFeedConfig(), discovery.saved?.profile ?? null);
  const accountOptions = discovery.data.accounts.map(a => ({ id: a.id, name: a.name }));
  const leadBySignal = Object.fromEntries((leads.status === "fulfilled" && leads.value.ok ? leads.value.value : [])
    .filter(l => l.signalId).map(l => [l.signalId!, { id: l.id, name: l.companyName, no: l.leadNo }]));
  const campaignNames = Object.fromEntries((campaigns.status === "fulfilled" && campaigns.value.ok ? campaigns.value.value : []).map(c => [c.id, c.name]));
  return <ListPageTemplate table={<div className="flex min-w-0 flex-col gap-xl">
    <SignalQueue key={effectiveFocus ?? "queue"} rawItems={enrichSignals(rawEvents.map(e => e.record))} fetchAvailable={process.env.SIGNAL_OFFICIAL_FEED === "on" || getArdaConfig().enabled} groups={groups} campaignNames={campaignNames} accounts={accountOptions} leadBySignal={leadBySignal}
      focusBySignal={focusBySignal} copiesBySignal={copiesBySignal}
      discovery={{ profile: discovery.profile, revision: discovery.saved?.revision ?? 0, available: discovery.available,
        canEdit: session.scope.kind === "workspace" && can(session.authz, session.entitlement, "signal.triage", "ui").allowed,
        accountsAvailable: discovery.data.accountsAvailable, inventoryComplete: discovery.data.inventoryComplete, focusAvailable: discovery.focusAvailable, priorityCount: priorityIds.size, healthScores: discovery.data.accounts.map(a => a.healthScore), marketsAvailable: discovery.data.marketsAvailable,
        selectedCustomers: selectedDiscoveryAccounts(discovery.profile, discovery.data).length, customerTotal: discovery.data.accounts.length,
        priorityLabels: discovery.data.levels.filter(l => l.subject === "account" && l.rank <= 2).map(l => l.name),
        markets: discovery.data.markets.filter(m => m.status === "active"),
        merged: discovered.merged, outside: discovered.outside, expansionMore: discovered.expansionMore, rawCount: discovered.rawCount,
        publicKeywords: feedConfig.keywords }}
      onSaveDiscovery={saveSignalDiscovery}
      focusAvailable={discovery.data.accountsAvailable && discovery.data.marketsAvailable && discovery.data.inventoryComplete}
      relatedReadFailed={!priorityAvailable || !discovery.available || !discovery.data.accountsAvailable || [leads, campaigns].some(r => r.status === "rejected" || !r.value.ok)}
      focusId={typeof effectiveFocus === "string" ? effectiveFocus : undefined}
      canTriage={can(session.authz, session.entitlement, "signal.triage", "ui").allowed}
      canPromote={can(session.authz, session.entitlement, "signal.lead.upsert", "ui").allowed}
      canRescore={can(session.authz, session.entitlement, "signal.rescore", "ui").allowed}
      rescoreDenial={SIGNAL_ACTION_ERROR[can(session.authz, session.entitlement, "signal.rescore", "ui").reason ?? ""]}
      syncDenial={SIGNAL_ACTION_ERROR[can(session.authz, session.entitlement, "signal.feed.ingest", "ui").reason ?? ""]}
      canSync={can(session.authz, session.entitlement, "signal.feed.ingest", "ui").allowed}
      feedConfigured={getArdaConfig().enabled || feedConfig.enabled}
      officialSources={await readOfficialFeed(ctx, feedConfig)}
      sourceStatus={getArdaConfig().enabled && can(session.authz,session.entitlement,"signal.feed.ingest","ui").allowed ? await readArdaRun(session.workspaceId,getArdaConfig().enabled) : undefined}
      onAct={actOnSignal} onPromote={confirmSignalPromotion} onDismiss={dismissSignal}
      onRegister={saveSignalRegistration} onMatch={matchSignal} onSync={fetchSignalUpdates} />
  </div>} />;
}
