import { EmptyState } from "@vxture/design-ui";
import { ListPageTemplate } from "../../framework/page-templates";
import { resolveAppSession } from "../lib/session";
import { getMessages } from "../lib/i18n/server";
import { can } from "../../authz/decide";
import { leadExitReasons, listLeads, listSignals, previewAttribution } from "../../domains/signal/service";
import { listPipeline } from "../../domains/pipeline/service";
import { listAccounts } from "../../domains/account/service";
import { LeadList } from "../components/lead-list";
import { listCampaigns } from "../../domains/strategy/service";
import { getStrategyStore } from "../../domains/shared/registry";
import { signalText } from "../../domains/signal/lib/intelligence";
import { orderLeadQueue, type LeadWorkspaceRow } from "../lib/lead-workspace";

import { loadFailureText } from "../lib/load-failure";
import { lockedPage } from "../components/locked-page";

// 线索管理 - its own module since 2026-09-06 (design_yucer_110).
//
// IT USED TO BE A SECOND LIST ON THE SIGNAL PAGE, which made 商机智探 manage
// two objects at once: signals, whose actions are 升级为线索 / 忽略 / 判重 /
// 重新评分, and leads, whose lifecycle runs new -> working -> qualified ->
// converted with a judgement at every step. One page, two lifecycles, and the
// reader had to work out which list a given action belonged to.
//
// 线索分派 IS A BUTTON HERE, not a module beside this one (owner, 2026-09-06:
// 无需过度拆分). Assigning writes one column on a lead and answers one
// question - who works this - and it was a whole page for one afternoon, which
// split the lead's own life in two: judge it here, hand it over there. The
// 智能分配 button sits in the title row and the proposals land in the dock.
//
// THE ATTRIBUTION PREVIEW COMES WITH IT. Attribution freezes at conversion and
// can never be corrected afterwards (ADR-016), so the one moment the answer is
// useful is the moment BEFORE the click - which is on this page now, because
// the convert button is.

export const dynamic = "force-dynamic";

export default async function LeadPage({ searchParams }: { readonly searchParams: Promise<{ search?: string; focus?: string }> }) {
  const { search, focus } = await searchParams;
  const { LEAD_WORKSPACE_TEXT: T, LEAD_TEXT, EXIT_REASON_LABEL, SHELL_TEXT, LOAD_ERROR } = await getMessages();
  const session = await resolveAppSession();
  if (!session) return null;
  // Not bought: the upgrade template in place of the page (owner 2026-09-28).
  const locked = lockedPage(session, "lead");
  if (locked) return locked;
  // Unreachable: (app)/layout.tsx already renders the shared SignIn
  // screen and never mounts this page when there is no session. Kept
  // only because TypeScript needs it to narrow `session` below.

  const ctx = {
    workspaceId: session.workspaceId,
    sub: session.user.sub,
    holder: session.authz,
    entitlement: session.entitlement,
    store: session.stores.signal(),
  };

  const [leads, accounts, deals, signals, campaigns] = await Promise.all([
    listLeads(ctx),
    listAccounts({
      workspaceId: session.workspaceId,
      sub: session.user.sub,
      holder: session.authz,
      entitlement: session.entitlement,
      store: session.stores.account(),
    }),
    listPipeline({ ...ctx, store: session.stores.pipeline() }, { includeClosed: true }),
    listSignals(ctx),
    listCampaigns({ ...ctx, store: getStrategyStore() }),
  ]);
  if (!leads.ok) {
    return (
      <EmptyState
        title={SHELL_TEXT.loadFailed}
        description={loadFailureText(leads.violations, LOAD_ERROR)}
      />
    );
  }

  // What each convertible lead WOULD attribute to, before anyone converts.
  // Only qualified leads are asked: the others cannot be converted, and the
  // answer would decorate a door that does not open. Failures degrade to "no
  // preview" rather than failing the page.
  const attributionPreviews = new Map<string, { source: string; campaignId: string | null }>();
  await Promise.all(
    leads.value
      .filter((l) => l.status === "qualified")
      .map(async (l) => {
        const prev = await previewAttribution(ctx, l.id);
        if (prev.ok) {
          attributionPreviews.set(l.id, {
            source: prev.value.source,
            campaignId: prev.value.campaignId,
          });
        }
      }),
  );

  // WHY THE ENDED ONES ENDED (incr/0033). Asked only for leads that actually
  // stopped: a running lead has no exit row, and asking for one per row would
  // be a query per lead to learn nothing.
  //
  // RECORDING A REASON AND NEVER SHOWING IT would make the dialog feel like
  // paperwork. The row is where somebody meets it again.
  const exitReasons = new Map<string, { reasonCode: string; note: string | null }>();
  await Promise.all(
    leads.value
      .filter((l) => l.status === "disqualified")
      .map(async (l) => {
        const r = await leadExitReasons(ctx, l.id);
        // NEWEST FIRST from the port, and this table is append-only - so the
        // first row is the current account of what happened, and any earlier
        // one is a superseded correction.
        if (r.ok && r.value[0]) {
          exitReasons.set(l.id, { reasonCode: r.value[0].reasonCode, note: r.value[0].note });
        }
      }),
  );

  const accountMap = new Map((accounts.ok ? accounts.value : []).map(a => [a.id, a]));
  const signalMap = new Map((signals.ok ? signals.value : []).map(s => [s.id, s]));
  const campaignMap = new Map((campaigns.ok ? campaigns.value : []).map(c => [c.id, c]));
  const visibleDeals = new Set(deals.ok ? deals.value.map(d => d.id) : []);
  const sourceNames: Record<string, string> = { campaign: LEAD_TEXT.sourceCampaign, signal_campaign: LEAD_TEXT.sourceSignalCampaign, signal: LEAD_TEXT.sourceSignal, self_sourced: LEAD_TEXT.sourceSelf };
  const rows: LeadWorkspaceRow[] = leads.value.map(l => {
    const signal = l.signalId ? signalMap.get(l.signalId) : undefined;
    const campaign = l.campaignId ? campaignMap.get(l.campaignId) : undefined;
    const account = l.accountId ? accountMap.get(l.accountId) : undefined;
    const exit = exitReasons.get(l.id);
    const attribution = attributionPreviews.get(l.id);
    return { ...l, displaySubject: l.subject || signal?.subject || null,
      displaySummary: l.summary || (signal ? signalText(signal.payload, "summary", "abstract", "description", "brief") : null),
      sourceDerived: !l.subject && !!signal?.subject,
      accountName: account?.name ?? null, region: account?.region ?? null,
      sourceLabel: signal ? T.signal : l.signalId ? T.unavailable : campaign ? campaign.name : l.campaignId ? T.unavailable : T.manual,
      sourceHref: signal ? `/signal?focus=${encodeURIComponent(signal.id)}` : campaign ? `/campaign?focus=${encodeURIComponent(campaign.id)}` : null,
      opportunityVisible: !!l.convertedOpportunityId && visibleDeals.has(l.convertedOpportunityId),
      attribution: attribution ? sourceNames[attribution.source] ?? null : null,
      exitReason: exit ? `${EXIT_REASON_LABEL[exit.reasonCode as keyof typeof EXIT_REASON_LABEL] ?? T.ended}${exit.note ? ` - ${exit.note}` : ""}` : null,
    };
  });
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  return <ListPageTemplate table={<div className="flex min-w-0 flex-col gap-xl"><LeadList initialQuery={typeof search === "string" ? search : ""} focusId={focus} rows={orderLeadQueue(rows, today)}
    accounts={(accounts.ok ? accounts.value : []).map(a => ({ id: a.id, name: a.name }))}
    canTriage={can(session.authz, session.entitlement, "signal.lead.upsert", "ui").allowed}
    canConvert={can(session.authz, session.entitlement, "signal.lead.convert", "ui").allowed}
    canCreateAccount={can(session.authz, session.entitlement, "account.upsert", "ui").allowed}
    today={today}/></div>} />;
}
