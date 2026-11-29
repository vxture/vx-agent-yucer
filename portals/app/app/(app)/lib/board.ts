import { readBoardSource, boardSourceFailed, launcherCount, launcherRevenueTargets, launcherAttainment, pendingQuoteOpportunities } from "./launcher-metrics";
import type { DataScope } from "../../authz/scope";
import { readGlobalFocusAccounts } from "../../domains/account/focus-service";
import { ok } from "../../domains/shared/result";
import { liveStrategyPlans } from "../../domains/strategy/lib/current-plans";
import { cache } from "react";
import { can } from "../../authz/decide";
import { resolveNavigation } from "./navigation";
import {
  activeDomainFromPath,
  primaryHref,
  resolveFunctionalDomains,
} from "./functional-domains";
import type { Entitlement } from "../../entitlement/types";
import type { AuthzContext } from "../../authz/context";
import {
  getAccountStore,
  getCatalogStore,
  getCopilotStore,
  getDeliveryStore,
  getPipelineStore,
  getPlanningStore,
  getSignalStore,
  getStrategyStore,
  getSalesPlanStore,
} from "../../domains/shared/registry";
import { listAccounts } from "../../domains/account/service";
import {
  listPipeline,
  listPendingReviews,
  listRenewedProjectIds,
  previewCategories,
} from "../../domains/pipeline/service";
import { listPlans, listCampaigns, listSegments } from "../../domains/strategy/service";
import {
  listTargets,
  listTerritories,
} from "../../domains/planning/service";
import { listSignals, listLeads } from "../../domains/signal/service";
import { deliveryNavigation, listRenewals, collectionSummary } from "../../domains/delivery/service";
import { collectionLauncherCard, deliveryLauncherCard } from "./launcher-delivery-metrics";
import { resolveLocale } from "./i18n/locale";
import type { BusinessTooltipData } from "./business-tooltip";
import { opportunityAmountMetrics, withLauncherTooltips } from "./launcher-tooltips";
import { pendingStrategyPlans } from "./strategy-operations";
import { listProposals } from "../../domains/copilot/service";
import {
  listOpportunityLines,
  listProducts as listCatalogProducts,
  listProductStatuses,
  listSolutions,
} from "../../domains/catalog/service";
import { judgementFeed, type JudgementContext, type FeedOptions } from "../../domains/judgement/service";
import { rollUp } from "../../domains/pipeline/lib/forecast";
// NOT a static import of the Chinese constants. board.ts builds the section
// titles and metric labels the two flanks render, so it decides copy - and copy
// follows the request's locale. Both entry points await the dictionary; it is
// resolved once per render by next/headers, so two calls cost one resolution.
import { getMessages } from "./i18n/server";
import type { AppSession } from "./session";

// The numbers behind the navigation board.
//
// The sidebar stopped being a list of links and became a set of sections that
// state where things stand. That only works if the numbers are REAL: a
// navigation panel that reports counts is making claims, and an invented or
// stale figure there is worse than no figure, because it is read as fact
// without anyone opening anything.
//
// So every number here comes from the domain's own SERVICE, not its store -
// the same call the domain's page makes, through the same two gates. A section
// a member may not read returns no numbers rather than zeros: "0 accounts" and
// "you cannot see accounts" are different statements and must not look alike.

export interface BoardMetric {
  readonly label: string;
  /** Colour carries meaning here, so it is data rather than a style choice. */
  readonly tone?: "bad" | "warn" | "good" | "info";
  readonly total?: number;
  /** Pre-formatted, because a number's unit is part of what it means. */
  readonly value: string;
  /**
   * The raw magnitude behind `value`, for sections that draw their numbers.
   *
   * Separate from `value` because the two are for different readers: `value` is
   * the formatted string a person reads ("253 万"), `weight` is what a bar's
   * length is computed from. Parsing the string back into a number would make
   * the chart depend on the formatting - change 万 to 亿 and the bars silently
   * become wrong.
   */
  readonly weight?: number;
}

/** A gated module summary for the launcher. Empty metrics means no readable
 *  data, not a measured zero. Values retain their domain-specific units. */
export interface BoardModuleCard {
  readonly metrics: readonly BoardMetric[];
  readonly unavailable?: boolean;
  readonly hint?: string;
  readonly tooltip?: BusinessTooltipData;
  /** Same meaning as on a section - see the note there. */
  readonly chart?: "lede" | "bars";
}

export interface BoardSection {
  readonly key: string;
  readonly title: string;
  readonly href: string;
  /**
   * Which of the five this card belongs to, derived from its href - null means
   * it belongs to none and is shown everywhere.
   *
   * THE BOARD IS THE MENU, and before this it was one flat stack of every card
   * at once: the quota, four judgement cards and five domain blocks, on every
   * route, whatever you were doing. That is a menu for a product with no
   * domains. With five relatively independent sections the menu has to be the
   * section's own - you are in 阵地经营域, so the menu is 阵地经营域's.
   */
  readonly domain: string | null;
  /**
   * A MAP ENTRY rather than a card of this domain's own work: one row per
   * domain, shown only when you are not inside one. It is how you choose which
   * section to enter, so it must not appear once you have.
   */
  readonly isMap?: boolean;
  /** Empty when the member cannot read the domain, or nothing exists yet. */
  readonly metrics: readonly BoardMetric[];
  /** 0-100, only where a real denominator exists. */
  readonly progress?: number;
  /**
   * How this section's numbers should be DRAWN, decided here rather than in the
   * component, because it is a claim about what they mean:
   *
   *   "lede" - ONE of these figures is the reason to look, and the rest are
   *            context for it. The first metric is the lede; it is drawn large
   *            and in its own tone, the others compress onto a single muted
   *            line beneath. board.ts decides which comes first, because which
   *            number demands action is a business judgement, not a layout one.
   *   "bars" - the metrics are independent magnitudes on a common unit, so the
   *            comparison is between them (money per product line). Drawn as a
   *            row each.
   *
   * A "share" shape existed here and was removed. A stacked proportion bar
   * asserts that the SPLIT of a whole is the point, and for these numbers it
   * never was: nobody needs the ratio of today to this-week, they need "4
   * today". The encoding answered a question no one had asked, which is why it
   * read as decorative.
   *
   * Absent means the numbers do not relate to each other and drawing them would
   * assert a relationship that is not there.
   */
  readonly chart?: "lede" | "bars";
  /**
   * The two-row gauge: what the period asks for, and what is on hand to meet it.
   *
   * Its own shape rather than more metrics, because it is the one card that
   * states a RELATIONSHIP between two figures instead of listing figures. A
   * target and a pipeline printed side by side leave the reader to divide them;
   * this puts the division on screen.
   */
  readonly gauge?: {
    readonly label: string;
    readonly value: string;
    /** Coverage, or null when the target is already met. */
    readonly note: string | null;
    readonly thin: boolean;
    /**
     * The funnel, in descending confidence. Straight from rollUp() - the same
     * function the pipeline page and the snapshot writer use, so this card and
     * that page cannot report different money.
     */
    readonly funnel: readonly {
      readonly label: string;
      readonly value: string;
      readonly weight: number;
    }[];
    /**
     * The axis. Without one a bar of pipeline is just a coloured rectangle -
     * 881万 is only meaningful against what it has to cover.
     *
     * The axis is the RESOURCE TARGET - what the pool has to be, which is the
     * coverage multiple times what is still to close: 3 x (target - closed).
     * The track's full width is therefore "enough pipeline", and a track that
     * is not full IS the warning. No separate mark is needed inside it; the
     * shortfall the mark used to show is now the empty part of the track.
     */
    readonly scaleMax: number;
  };
}

export interface BoardContext {
  workspaceId: string;
  sub: string;
  holder: AuthzContext;
  entitlement: Entitlement;
  /**
   * The scoped stores, from the session.
   *
   * Passed in rather than fetched here. This module has no session, so reaching
   * for `getPipelineStore()` would silently give it an UNSCOPED one - and the
   * board is the worst place for that: it is the first screen, and it rolls the
   * numbers up.
   */
  stores: AppSession["stores"];
}

/**
 * The judgement feed, deduplicated within a request.
 *
 * The layout needs its counts for the board and the home page needs the whole
 * feed, and it is the most expensive read in the product - it walks every
 * account's notes, commitments and contacts. Without cache() the home screen
 * would compute it twice per request. React's cache() keys on the arguments,
 * so both callers share one computation and every other page pays for it once.
 */
const requestFeed = cache((workspaceId: string, sub: string, holder: JudgementContext["holder"], entitlement: Entitlement, stores: JudgementContext["stores"], scope: FeedOptions["scope"], includeSnoozed: boolean | undefined, now: number | undefined) =>
  judgementFeed({ workspaceId, sub, holder, entitlement, stores }, { scope, includeSnoozed, ...(now === undefined ? {} : { now: new Date(now) }) }));
export function cachedFeed(ctx: JudgementContext, options: FeedOptions = {}) {
  return requestFeed(ctx.workspaceId, ctx.sub, ctx.holder, ctx.entitlement, ctx.stores, options.scope, options.includeSnoozed, options.now?.getTime());
}

/** A count, or nothing at all if the gate refused. */
function count(
  result: { ok: boolean; value?: unknown },
  label: string,
): BoardMetric[] {
  if (!result.ok || !Array.isArray(result.value)) return [];
  return [launcherCount(result.value.length, label)];
}

/**
 * Group the per-route archive cards under the five functional domains.
 *
 * The grouping is READ from FUNCTIONAL_DOMAINS rather than restated: a sixth
 * domain, or a module moving between two, must not need an edit here. Only
 * `built` modules appear - a section row is part of a page already listed, and
 * a planned one has no number to carry.
 *
 * A domain with no reachable module contributes nothing, so a permission gap
 * stays as silent here as it is in the launcher.
 */
/**
 * Which domain a card belongs to, READ FROM ITS href rather than hand-assigned.
 *
 * A card links to the page its numbers came from, and that page already sits
 * in exactly one domain - so the href IS the answer, and a card moving to a
 * different page moves menus automatically. Hand-assigning would let the two
 * drift, and a card filed under a domain it does not link into is a menu
 * entry that leaves the section when clicked.
 *
 * "/" belongs to no domain: the home stream is where you land before choosing
 * one, so its card is shown in every menu.
 */
function domainOfHref(href: string): string | null {
  return activeDomainFromPath(href);
}

function archiveByDomain(
  cards: Record<string, { title: string; href: string; metrics: BoardMetric[] }>,
  ctx: BoardContext,
  groupLabel: Record<string, string>,
): BoardSection[] {
  const nav = resolveNavigation(ctx.holder, ctx.entitlement);
  const out: BoardSection[] = [];
  for (const domain of resolveFunctionalDomains(nav)) {
    const rows = domain.modules
      .filter((m): m is Extract<typeof m, { kind: "built" }> => m.kind === "built")
      .map((m) => cards[m.key])
      .filter(Boolean);
    if (rows.length === 0) continue;
    out.push({
      key: `domain-${domain.key}`,
      title: groupLabel[domain.key] ?? domain.key,
      domain: domain.key,
      isMap: true,
      // The same destination the domain name has everywhere else: its home
      // where it has one, its single page where it is that page.
      href: primaryHref(domain) ?? rows[0].href,
      metrics: rows.flatMap((r) => r.metrics),
    });
  }
  return out;
}

export interface Board {
  readonly sections: readonly BoardSection[];
  /** Keyed by module key, the same keys FUNCTIONAL_DOMAINS uses. */
  readonly modules: Record<string, BoardModuleCard>;
}

export async function boardSections(ctx: BoardContext & { scope: DataScope }): Promise<Board> {
  const { BOARD_TEXT, FORECAST_LABEL, DOMAIN_GROUP_LABEL, LAUNCHER_DELIVERY_TEXT, LAUNCHER_TOOLTIP_TEXT: tooltipText } = await getMessages();
  const locale = await resolveLocale();
  const base = {
    workspaceId: ctx.workspaceId,
    sub: ctx.sub,
    holder: ctx.holder,
    entitlement: ctx.entitlement,
    stores: ctx.stores,
  };

  const [feed, deals, proposals, plans, campaigns, targets, territories, accounts,
    signals, leads, delivery, lineResult, catalogueResult, segments, solutions,
    unreviewed, renewedIds, categories, collections, focus] = await Promise.all([
    readBoardSource(() => cachedFeed(base)),
    readBoardSource(() => listPipeline({ ...base, store: ctx.stores.pipeline() }, { includeClosed: true })),
    readBoardSource(() => listProposals({ ...base, store: getCopilotStore() }, { status: "proposed" })),
    readBoardSource(() => listPlans({ ...base, store: getStrategyStore() })),
    readBoardSource(() => listCampaigns({ ...base, store: getStrategyStore() })),
    readBoardSource(() => listTargets({ ...base, store: getPlanningStore() })),
    readBoardSource(() => listTerritories({ ...base, store: getPlanningStore() })),
    readBoardSource(() => listAccounts({ ...base, store: ctx.stores.account() })),
    readBoardSource(() => listSignals({ ...base, store: ctx.stores.signal() })),
    readBoardSource(() => listLeads({ ...base, store: ctx.stores.signal() })),
    readBoardSource(() => deliveryNavigation({ ...base, store: getDeliveryStore() })),
    readBoardSource(() => listOpportunityLines({ ...base, store: getCatalogStore() })),
    readBoardSource(async () => {
      const catalog = { ...base, store: getCatalogStore() };
      const [products, statuses] = await Promise.all([listCatalogProducts(catalog), listProductStatuses(catalog)]);
      if (!products.ok) return products;
      if (!statuses.ok) return statuses;
      const current = new Set(statuses.value.filter(s=>s.statusCode !== "retired").map(s=>s.id));
      return ok(products.value.filter(p=>current.has(p.statusId)));
    }),
    readBoardSource(() => listSegments({ ...base, store: getStrategyStore() })),
    readBoardSource(() => listSolutions({ ...base, store: getCatalogStore() })),
    readBoardSource(() => listPendingReviews({ ...base, store: ctx.stores.pipeline() })),
    readBoardSource(() => listRenewedProjectIds({ ...base, store: ctx.stores.pipeline() })),
    readBoardSource(() => previewCategories({ ...base, store: ctx.stores.pipeline() })),
    readBoardSource(() => collectionSummary({ ...base, store: getDeliveryStore() })),
    readBoardSource(async () => {
      // The same global designation and account scope as the focus roster.
      const allowed = can(ctx.holder, ctx.entitlement, "planning.target.view", "data").allowed && can(ctx.holder, ctx.entitlement, "account.view", "data").allowed;
      if (!allowed) return { ok: false as const, violations: [{ code: "permission_denied", message: "focus denied" }] };
      return readGlobalFocusAccounts({ ...base, store: ctx.stores.account() });
    }),
  ]);
  const projects = delivery.ok ? ok(delivery.value.projects) : delivery;

  // Renewals need D6's answer first, so this one cannot join the round above.
  // It is the only sequential read on the board and it is one hop, not a
  // waterfall - the same composition /renewal does, for the same reason: D7 has
  // no read of D6, so the caller carries the fact across.
  const renewals = renewedIds.ok ? await readBoardSource(() => listRenewals(
    { ...base, store: getDeliveryStore() },
    renewedIds.value,
  )) : renewedIds;

  // Gate-aware now that these go through the service. A refused read degrades
  // to an empty card, which is what every other card on this board already
  // does - the board reports what you may see, and says nothing about the rest.
  const quoteResult = !lineResult.ok ? lineResult : !deals.ok ? deals : ok(pendingQuoteOpportunities(lineResult.value, deals.value.filter(d=>d.status === "open" && d.closedAt === null)));
  const pendingApproval = quoteResult.ok ? quoteResult.value : [];
  // Open deals only, and their value. "How many deals exist" is a database
  // fact; "what is still in play and what is it worth" is the question someone
  // opens this product with.
  const open = deals.ok ? deals.value.filter((d) => d.status === "open" && d.closedAt === null) : [];
  const worth = open.reduce((sum, d) => sum + (d.amount?.amount ?? 0), 0);
  const proposalCount = proposals.ok ? proposals.value.length : 0;

  const sections: BoardSection[] = [
    // ONE queue. These were two cards - "today's judgements" and "awaiting my
    // adjudication" - and both restated a panel already on screen: the first
    // reproduced the centre's own tier filter figure for figure, the second
    // reproduced the agent deck's pending list. Two restatements of two
    // neighbours is not a board, it is an echo.
    //
    // They also answer one question between them: what is waiting on ME. The
    // streams behind them differ - a judgement is a conclusion the agent
    // reached, a proposal is an action it wants to take and cannot without a
    // signature (ADR-003) - but that distinction belongs where the work is
    // done, not on a standing summary that has to survive on every route.
    //
    // Deliberately NOT summed into one total: agent_action carries
    // origin_assessment_id, so a proposal can descend from a judgement, and
    // adding them would report the same piece of work twice.
    {
      key: "queue",
      title: BOARD_TEXT.queue,
      href: "/",
      domain: domainOfHref("/"),
      chart: "lede",
      metrics: feed.ok
        ? [
            // The lede, and the only figure with a deadline attached.
            {
              label: BOARD_TEXT.ledeToday,
              value: String(feed.value.counts.today),
              tone: "bad",
            },
            {
              label: BOARD_TEXT.tierWeek,
              value: String(feed.value.counts.week),
              tone: "warn",
            },
            {
              label: BOARD_TEXT.tierWatch,
              value: String(feed.value.counts.watch),
            },
            ...(proposalCount > 0
              ? [
                  {
                    label: BOARD_TEXT.proposals,
                    value: String(proposalCount),
                    tone: "warn" as const,
                  },
                ]
              : []),
          ]
        : [],
    },
    // THE ARCHIVE, GROUPED BY THE FIVE FUNCTIONAL DOMAINS.
    //
    // It used to be six flat cards - one per route, in route order, with no
    // statement about how they relate. That was the navigation of a product
    // that had no domains. The launcher, the module strip and the domain homes
    // all speak in five groupings now, and a board that kept listing routes
    // was the one surface still describing the OLD shape: a reader who learned
    // "阵地经营域 holds accounts and deals" from the launcher found them in
    // this list separated by 商机智探, which belongs to a different domain.
    //
    // Each block names its domain and carries its modules' one-number
    // summaries. The domain title links where the domain name links anywhere
    // else - its home when it has one, its single page when it is that page -
    // so the same word goes to the same place in all four surfaces.
    //
    // Domains a member cannot reach at all disappear, which resolveArchive
    // gets for free: it reads the same resolved navigation everything else
    // does, so a permission gap is silent here exactly as it is in the
    // launcher.
    ...archiveByDomain(
      {
        strategy: { title: BOARD_TEXT.strategy, href: "/strategy", metrics: count(plans.ok ? {...plans,value:liveStrategyPlans(plans.value)} : plans, BOARD_TEXT.plans) },
        campaign: { title: BOARD_TEXT.campaign, href: "/campaign", metrics: count(campaigns, BOARD_TEXT.campaigns) },
        planning: {
          title: BOARD_TEXT.planning,
          href: "/planning",
          metrics: [...count(targets, BOARD_TEXT.targets), ...count(territories, BOARD_TEXT.territories)],
        },
        account: { title: BOARD_TEXT.account, href: "/account", metrics: count(accounts, BOARD_TEXT.accounts) },
        signal: {
          title: BOARD_TEXT.signal,
          href: "/signal",
          metrics: [...count(signals, BOARD_TEXT.signals), ...count(leads, BOARD_TEXT.leads)],
        },
        delivery: { title: BOARD_TEXT.delivery, href: "/delivery", metrics: count(projects, BOARD_TEXT.projects) },
        catalog: { title: BOARD_TEXT.catalog, href: "/catalog", metrics: count(catalogueResult, BOARD_TEXT.catalogProducts) },
        pipeline: { title: BOARD_TEXT.pipelineArchive, href: "/pipeline", metrics: count(deals, BOARD_TEXT.deals) },
      },
      ctx,
      DOMAIN_GROUP_LABEL,
    ),
  ];

  // THE QUOTA CARD IS GONE (2026-08-31), with the resource gauge, the product
  // composition and the allies count. All four were cards belonging to no
  // module, which is what made them homeless once the navigation became "the
  // queue, then this domain's modules". Three of them are now the /attainment
  // page - the owner's ruling was that they were never three readings but one
  // question asked three ways - and the fourth, the unreached decision-makers,
  // rides on the account module's card, since it was the only one of the four
  // with no other reading surface.

  // --- One card per module, for the navigation -------------------------------
  //
  // Ordered by nothing here: FUNCTIONAL_DOMAINS owns the order and the nav
  // reads it. This map only answers "what is this module's number".
  //
  // A metric is chosen for being a REASON TO OPEN the module, not for being
  // easy: 线索分派 carries how many leads are waiting on an owner, not how many
  // leads exist. Where the honest answer is a plain inventory count - how many
  // segments, how many products - that is what it says, because for those
  // modules the inventory IS the state.
  const openLeads = leads.ok ? leads.value.filter((l) => l.status !== "converted" && l.status !== "disqualified") : [];
  const disputed = categories.ok
    ? categories.value.filter((c) => c.verdict.kind === "suggested" && !c.verdict.agrees)
    : [];
  const dueRenewals = renewals.ok ? renewals.value.filter((r) => r.verdict.kind === "due") : [];
  const revenueTargets = targets.ok ? launcherRevenueTargets(targets.value, ctx.scope) : [];
  const attainmentAllowed = can(ctx.holder,ctx.entitlement,"planning.attainment.view","data").allowed;
  const attained = targets.ok && deals.ok && attainmentAllowed ? launcherAttainment(targets.value, deals.value, ctx.scope) : [];


  const modules: Record<string, BoardModuleCard> = {
    // 战略武备域
    strategy: { metrics: count(plans.ok ? {...plans,value:liveStrategyPlans(plans.value)} : plans, BOARD_TEXT.plans) },
    segment: { metrics: count(segments.ok ? { ...segments, value: segments.value.filter(s=>s.status === "active") } : segments, BOARD_TEXT.segments) },
    catalog: { metrics: count(catalogueResult, BOARD_TEXT.catalogProducts) },
    solution: { metrics: count(solutions.ok ? { ...solutions, value: solutions.value.filter(s=>s.solution.status === "active") } : solutions, BOARD_TEXT.solutions) },

    // 作战部署域
    territory: { metrics: count(territories, BOARD_TEXT.territories) },
    namedAccount: { metrics: focus.ok ? [launcherCount(focus.value.length, BOARD_TEXT.focusAccounts)] : [] },
    planning: { hint: targets.ok && !revenueTargets.length ? BOARD_TEXT.noRevenueTarget : undefined, metrics: targets.ok ? revenueTargets.map(t => ({
      tone: "info", label: `${t.period} ${BOARD_TEXT.revenueTarget} (${t.currency})`,
      value: t.currency === "CNY" ? BOARD_TEXT.wan(t.amount) : `${t.amount.toLocaleString()} ${t.currency}`,
    })) : [] },
    forecastRule: {
      // The DISAGREEMENTS, not the deal count. A forecast-rule page with
      // nothing to argue about needs no visit, and "12 deals" would send
      // somebody to look at agreement.
      metrics: categories.ok
        ? [
            {
              label: BOARD_TEXT.forecastDisagreements,
              value: String(disputed.length),
              ...(disputed.length > 0 ? { tone: "warn" as const } : {}),
            },
          ]
        : [],
    },

    // 战场侦察域
    campaign: { metrics: campaigns.ok ? [launcherCount(campaigns.value.filter(c=>c.status === "running").length, BOARD_TEXT.runningCampaigns, { total: campaigns.value.length, kind: "active" })] : [] },
    signal: { metrics: signals.ok ? [launcherCount(signals.value.filter(s => s.status === "new" || s.status === "scored").length, BOARD_TEXT.pendingSignals, {kind:"pending"})] : [] },
    lead: { metrics: leads.ok ? [launcherCount(openLeads.length, BOARD_TEXT.openLeadsRatio, {total:leads.value.length,kind:"active"}), { label: BOARD_TEXT.unrouted, value: String(openLeads.filter(l => !l.ownerSub).length) }] : [] },
    funnel: { metrics: leads.ok && leads.value.length ? [{ tone: "info", label: BOARD_TEXT.leadConversion, value: `${Math.round(leads.value.filter(l => l.status === "converted").length / leads.value.length * 100)}%` }] : [], hint: leads.ok && !leads.value.length ? BOARD_TEXT.noLeadSample : undefined },
    routing: {
      metrics: leads.ok
        ? [{ label: BOARD_TEXT.unrouted, value: String(openLeads.filter(l => !l.ownerSub).length) }]
        : [],
    },

    // 阵地经营域
    attainment: {
      metrics: attained.map(t => ({
        tone: t.ratio >= 1 ? "good" : "info", label: `${t.period} ${BOARD_TEXT.quotaOf} (${t.currency})`,
        value: `${Math.max(0, Math.round(t.ratio * 100))}%`,
      })),
    },
    account: {
      // The roster count, and beside it the decision-makers nobody has
      // reached. The second figure used to be a card of its own ("盟友") and
      // was the only one of the four homeless cards whose number had no other
      // reading surface - so it moved here rather than being deleted with
      // them.
      metrics: accounts.ok
        ? [
            launcherCount(accounts.value.length, BOARD_TEXT.accounts),
            ...(feed.ok
              ? [
                  {
                    label: BOARD_TEXT.alliesUnreachable,
                    value: String(feed.value.allies.unreachable),
                    ...(feed.value.allies.unreachable > 0 ? { tone: "warn" as const } : {}),
                  },
                ]
              : []),
          ]
        : [],
    },
    pipeline: {
      chart: "lede",
      metrics: deals.ok
        ? [
            launcherCount(open.length, BOARD_TEXT.openDealsRatio, {total:deals.value.length,kind:"active"}),
            ...opportunityAmountMetrics(open, tooltipText.pipelineAmount, locale),
          ]
        : [],
    },
    quote: {
      // Lines awaiting a signature. The count of quotes is a database fact;
      // what is waiting on a person is the reason to open it.
      metrics: quoteResult.ok
        ? [
            launcherCount(pendingApproval.length, BOARD_TEXT.quoteApprovals, {kind:"pending"}),
          ]
        : [],
    },
    winLossReview: {
      metrics: unreviewed.ok && deals.ok
        ? [launcherCount(unreviewed.value.length, BOARD_TEXT.unreviewedRatio, { total: deals.value.filter(d=>d.status !== "open").length, kind:"pending" })]
        : [],
    },

    // 战果沉淀域
    delivery: delivery.ok ? deliveryLauncherCard(delivery.value.summary, LAUNCHER_DELIVERY_TEXT, locale) : {metrics: []},
    collection: collections.ok ? collectionLauncherCard(collections.value, LAUNCHER_DELIVERY_TEXT, locale) : {metrics: []},
    renewal: {
      metrics: renewals.ok
        ? [
            launcherCount(dueRenewals.length, BOARD_TEXT.renewalsDue, {kind:"pending"}),
          ]
        : [],
    },
  };

  const sources = { strategy: plans, segment: segments, catalog: catalogueResult, solution: solutions,
    namedAccount: focus, planning: targets, attainment: !targets.ok ? targets : deals, winLossReview: !unreviewed.ok ? unreviewed : deals,
    campaign: campaigns, signal: signals, lead: leads, funnel: leads,
    account: accounts, pipeline: deals, quote: quoteResult, delivery: projects, collection: collections, renewal: renewals };
  for (const [key, result] of Object.entries(sources)) if (result && boardSourceFailed(result)) {
    modules[key] = { ...modules[key], metrics: [], unavailable: true };
  }
  const figure = (label: string, value: number, warning = false) => ({
    label, value: value.toLocaleString(locale), ...(warning && value > 0 ? {tone: "warn" as const, emphasis: true} : {}),
  });
  const unreadyMarkets = segments.ok ? segments.value.filter(s => s.status === "active" && !s.solutionIds?.length && !s.productIds?.length).length : 0;
  return { sections, modules: withLauncherTooltips(modules, tooltipText, {
    strategy: plans.ok ? [
      figure(tooltipText.activeStrategies, liveStrategyPlans(plans.value).filter(p => p.status === "active").length),
      figure(tooltipText.pendingStrategies, pendingStrategyPlans(plans.value).length, true),
    ] : [],
    segment: segments.ok ? [figure(tooltipText.unreadyMarkets, unreadyMarkets, true)] : [],
    solution: solutions.ok ? [figure(tooltipText.linkedProducts, new Set(solutions.value.filter(s => s.solution.status === "active").flatMap(s => s.items.map(i => i.productId))).size)] : [],
    signal: signals.ok ? [
      figure(tooltipText.newSignals, signals.value.filter(s => s.status === "new").length),
      figure(tooltipText.scoredSignals, signals.value.filter(s => s.status === "scored").length),
    ] : [],
    pipeline: deals.ok && open.some(d => d.amount === null) ? [figure(tooltipText.missingAmount, open.filter(d => d.amount === null).length, true)] : [],
  }) };
}

// ---------------------------------------------------------------------------
// The right panel.
//
// Capture, and the short list that proves capture is working: what the agent
// has put in front of a person. It lives in the SHELL rather than on the home
// page because it belongs to no single screen - a note is worth keeping
// whatever you were looking at.
//
// "最近记的" (recent notes) used to live here too - dropped (owner,
// 2026-09-21: 继续梳理智能助手板块) because it re-queried the exact same
// listInteractions() the account page's own 跟进记录 tab already shows in
// full, just truncated to three rows of 40 characters with no way to see
// more. One place reads what was recorded, not two.

export interface AgentPanelData {
  /** Present when the deck is scoped to one object; names it. */
  readonly scope?: { readonly name: string };
  readonly scanned: number;
  readonly pending: readonly {
    id: string;
    title: string;
    why: string;
    source: string;
  }[];
}

/**
 * What the deck is looking at, when it is looking at ONE thing.
 *
 * Absent on a first-level page, where the deck reports across the workspace.
 * Present on a detail page, where a deck listing OTHER objects is not clutter
 * but a wrong answer - it tells a reader that this is what needs deciding about
 * the thing in front of them, and it is not.
 */
export interface AgentScope {
  readonly type: "account" | "opportunity";
  readonly id: string;
  readonly name: string;
  /**
   * Where this object's judgements actually live, when that is not itself.
   *
   * EVERY RULE IN judgement.ts KEYS ITS OUTPUT TO AN ACCOUNT - six of them do,
   * and the seventh is the team reading. No rule produces an
   * opportunity-subject judgement, so filtering a deal's deck by the deal's own
   * id finds nothing, forever, silently.
   *
   * The truthful nearest thing is the deal's ACCOUNT: "this account has been
   * stalled in negotiate for 59 days" is a judgement about the deal in front of
   * you, filed under the account because that is where the rule filed it. So a
   * deal passes its account id here rather than showing an empty panel and
   * implying nothing is wrong.
   */
  readonly judgementSubjectId?: string;
}

export async function agentPanel(
  ctx: BoardContext,
  scope?: AgentScope,
): Promise<AgentPanelData> {
  const { BOARD_TEXT, FORECAST_LABEL } = await getMessages();
  const base = {
    workspaceId: ctx.workspaceId,
    sub: ctx.sub,
    holder: ctx.holder,
    entitlement: ctx.entitlement,
    stores: ctx.stores,
  };

  const feed = await readBoardSource(() => cachedFeed(base));

  return {
    scanned: feed.ok ? feed.value.scanned : 0,
    // Only what is owed a decision today. A panel that listed everything would
    // be a second copy of the queue rather than a reason to look right.
    scope: scope ? { name: scope.name } : undefined,
    pending: feed.ok
      ? feed.value.judgements
          // UNSCOPED: only what is owed a decision TODAY - a panel that listed
          // everything would be a second copy of the queue rather than a reason
          // to look right.
          //
          // SCOPED: everything about this one object, whatever its urgency. On
          // one thing the question is not "what is due today" but "what is
          // there", and a watch-tier item about the account you are reading is
          // exactly what you came to find out.
          .filter((j) =>
            scope
              ? j.subjectId === (scope.judgementSubjectId ?? scope.id)
              : j.urgency === "today",
          )
          .slice(0, 3)
          .map((j) => ({
            id: j.id,
            title: j.subjectName,
            // The claim, clipped. A queue of names says work exists without
            // saying what it is, so a reader has to open each one to find out
            // whether it is theirs to decide.
            why:
              j.claim.length > 24
                ? BOARD_TEXT.truncate(j.claim.slice(0, 24))
                : j.claim,
            // The marker travels with the row: a decision queue has to let a
            // person see whether an item was counted out or thought up before
            // they sign it.
            source:
              j.source === "rule"
                ? BOARD_TEXT.sourceRule
                : BOARD_TEXT.sourceModel,
          }))
      : [],
  };
}
