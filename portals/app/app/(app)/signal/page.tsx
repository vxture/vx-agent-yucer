import { EmptyState, ViewLayout } from "@vxture/design-ui";
import { listCampaigns, listSegments } from "../../domains/strategy/service";
import { listAccounts } from "../../domains/account/service";
import { readGlobalFocusAccounts } from "../../domains/account/focus-service";
import { resolveAppSession } from "../lib/session";
import { getMessages } from "../lib/i18n/server";
import { getStrategyStore } from "../../domains/shared/registry";
import { listLeads, listSignals } from "../../domains/signal/service";
import { can } from "../../authz/decide";
import { SignalQueue } from "../components/signal-queue";
import { enrichSignals, relateSignalFocus } from "../lib/signal-inbox";
import { actOnSignal, confirmSignalPromotion, dismissSignal, fetchSignalUpdates, matchSignal, saveSignalRegistration } from "./actions";
import { loadFailureText } from "../lib/load-failure";
import { lockedPage } from "../components/locked-page";
import { readArdaRun } from "../../platform/arda/run-status";
import { readOfficialFeed } from "../../platform/official-feed/service";
import { getOfficialFeedConfig } from "../../platform/official-feed/config";
import { getArdaConfig } from "../../platform/arda/source";

export const dynamic = "force-dynamic";

export default async function SignalPage({ searchParams }: {
  readonly searchParams: Promise<{ focus?: string }>;
}) {
  const { focus } = await searchParams;
  const { RECON_TEXT: R, SHELL_TEXT, SIGNAL_ACTION_ERROR, LOAD_ERROR } = await getMessages();
  const session = await resolveAppSession();
  if (!session) return null;
  const locked = lockedPage(session, "signal");
  if (locked) return locked;
  const ctx = { workspaceId: session.workspaceId, sub: session.user.sub,
    holder: session.authz, entitlement: session.entitlement, store: session.stores.signal() };
  // Never report an arbitrary first 100 records as the complete inbox. Failed
  // ancillary reads do not blank the evidence list or invent empty relations.
  const [signals, accounts, leads, campaigns, focusAccounts, segments] = await Promise.allSettled([
    listSignals(ctx),
    listAccounts({ ...ctx, store: session.stores.account() }),
    listLeads(ctx),
    listCampaigns({ ...ctx, store: getStrategyStore() }),
    readGlobalFocusAccounts({ ...ctx, store: session.stores.account() }),
    listSegments({ ...ctx, store: getStrategyStore() }),
  ]);
  if (signals.status === "rejected") return <EmptyState title={SHELL_TEXT.loadFailed} description={SHELL_TEXT.loadFailed} />;
  const signalResult = signals.value;
  if (!signalResult.ok) return <EmptyState title={SHELL_TEXT.loadFailed} description={loadFailureText(signalResult.violations, LOAD_ERROR)} />;
  const enriched = enrichSignals(signalResult.value);
  const visibleAccounts = accounts.status === "fulfilled" && accounts.value.ok ? accounts.value.value : [];
  const focusIds = new Set(focusAccounts.status === "fulfilled" && focusAccounts.value.ok ? focusAccounts.value.value.map(a => a.id) : []);
  const markets = new Map(segments.status === "fulfilled" && segments.value.ok ? segments.value.value.map(s => [s.id, s.name]) : []);
  const focusBySignal = relateSignalFocus(signalResult.value, visibleAccounts, focusIds, markets);
  const byScore = (a: typeof enriched[number], b: typeof enriched[number]) =>
    (b.recomputed ?? 0) - (a.recomputed ?? 0) || b.record.detectedAt.getTime() - a.record.detectedAt.getTime();
  const groups = [
    { key: "named", title: R.focusNamed, why: R.focusNamedBasis, items: enriched.filter(s => focusBySignal[s.record.id]?.kind === "named").sort(byScore) },
    { key: "domain", title: R.focusMarket, why: R.focusMarketBasis, items: enriched.filter(s => focusBySignal[s.record.id]?.kind === "domain").sort(byScore) },
    { key: "none", title: R.focusGeneral, why: R.focusNoRelation, items: enriched.filter(s => focusBySignal[s.record.id]?.kind === "none").sort(byScore) },
  ];
  const accountOptions = accounts.status === "fulfilled" && accounts.value.ok
    ? accounts.value.value.map(a => ({ id: a.id, name: a.name })) : [];
  const leadBySignal = Object.fromEntries((leads.status === "fulfilled" && leads.value.ok ? leads.value.value : [])
    .filter(l => l.signalId).map(l => [l.signalId!, { id: l.id, name: l.companyName, no: l.leadNo }]));
  const campaignNames = Object.fromEntries((campaigns.status === "fulfilled" && campaigns.value.ok ? campaigns.value.value : []).map(c => [c.id, c.name]));
  return <ViewLayout>
    <SignalQueue key={focus ?? "queue"} groups={groups} campaignNames={campaignNames} accounts={accountOptions} leadBySignal={leadBySignal}
      focusBySignal={focusBySignal} focusAvailable={[accounts, focusAccounts, segments].every(r => r.status === "fulfilled" && r.value.ok)}
      relatedReadFailed={[accounts, leads, campaigns].some(r => r.status === "rejected" || !r.value.ok)}
      focusId={typeof focus === "string" ? focus : undefined}
      canTriage={can(session.authz, session.entitlement, "signal.triage", "ui").allowed}
      canPromote={can(session.authz, session.entitlement, "signal.lead.upsert", "ui").allowed}
      canRescore={can(session.authz, session.entitlement, "signal.rescore", "ui").allowed}
      rescoreDenial={SIGNAL_ACTION_ERROR[can(session.authz, session.entitlement, "signal.rescore", "ui").reason ?? ""]}
      syncDenial={SIGNAL_ACTION_ERROR[can(session.authz, session.entitlement, "signal.feed.ingest", "ui").reason ?? ""]}
      canSync={can(session.authz, session.entitlement, "signal.feed.ingest", "ui").allowed}
      feedConfigured={getArdaConfig().enabled || getOfficialFeedConfig().enabled}
      officialSources={await readOfficialFeed(ctx)}
      sourceStatus={getArdaConfig().enabled && can(session.authz,session.entitlement,"signal.feed.ingest","ui").allowed ? await readArdaRun(session.workspaceId,getArdaConfig().enabled) : undefined}
      onAct={actOnSignal} onPromote={confirmSignalPromotion} onDismiss={dismissSignal}
      onRegister={saveSignalRegistration} onMatch={matchSignal} onSync={fetchSignalUpdates} />
  </ViewLayout>;
}
