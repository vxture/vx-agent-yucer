import { currentStrategyPlans } from "../../../domains/strategy/store";
import { can, type PermissionHolder } from "../../../authz/decide";
import type { Entitlement } from "../../../entitlement/types";
import {
  getAccountStore,
  getCatalogStore,
  getFieldStore,
  getPipelineStore,
  getSignalStore,
  getDeliveryStore,
  getSalesPlanStore,
  getStrategyStore,
} from "../../../domains/shared/registry";
import { listCampaigns, listPlans, listSegments } from "../../../domains/strategy/service";
import { listPrices, listProducts, listProductStatuses, listSolutions } from "../../../domains/catalog/service";
import { listSignals, listLeads } from "../../../domains/signal/service";
import { listPendingReviews, listPipeline } from "../../../domains/pipeline/service";
import type { DataScope } from "../../../authz/scope";
import { readDeploymentOverview } from "./deployment-data";
import { listProjects, projectView, type ProjectView } from "../../../domains/delivery/service";
import { fail, violation } from "../../../domains/shared/result";
import { worseThan } from "../../../domains/delivery/lib/delivery-stats";
import { isOverdue } from "../../../domains/delivery/lib/revenue";
import { listCommitments } from "../../../domains/account/field-service";
import { accountStatuses, listAccounts } from "../../../domains/account/service";
import { accountMatchesCriteria } from "../../../domains/strategy/lib/lifecycle";
import { fact, visibleFacts, type DomainFact } from "../../lib/domain-facts";
import type { AppSession } from "../../lib/session";

// The cross-module reads behind each domain home. One function per domain
// because the facts are not uniform - what crosses /strategy and /catalog has
// nothing structurally in common with what crosses /account and /pipeline, and
// a generic "count things" abstraction over them would be a shape neither
// domain actually has.
//
// Everything goes through the same gated services the module pages use, and a
// refusal becomes a null the renderer drops (see domain-facts.ts).

export interface FactsContext {
  workspaceId: string;
  sub: string;
  holder: PermissionHolder;
  entitlement: Entitlement;
  /**
   * The scoped stores, from the session.
   *
   * Passed in rather than fetched here, and that is the point: this module has
   * no session, so reaching for `getAccountStore()` would silently give it an
   * UNSCOPED one - a domain summary that counted rows its reader may not see.
   */
  stores: AppSession["stores"];
  scope: DataScope;
}

const len = <T,>(r: { ok: boolean; value?: T[] }): number | null =>
  r.ok ? (r.value as T[]).length : null;

/** What we sell, and who we cut the market into. */
async function armoryFacts(ctx: FactsContext): Promise<DomainFact[]> {
  const [products, statuses, prices, solutions, segments, plans, accounts] = await Promise.all([
    listProducts({ ...ctx, store: getCatalogStore() }),
    listProductStatuses({ ...ctx, store: getCatalogStore() }),
    listPrices({ ...ctx, store: getCatalogStore() }),
    listSolutions({ ...ctx, store: getCatalogStore() }),
    listSegments({ ...ctx, store: getStrategyStore() }),
    listPlans({ ...ctx, store: getStrategyStore() }),
    listAccounts({ ...ctx, store: ctx.stores.account() }),
  ]);

  // THE FACT NEITHER PAGE HOLDS. /catalog lists products and it lists prices,
  // but a product with no entry in the price book is only visible by reading
  // one list against the other - and an unpriced product cannot be quoted, so
  // it is a hole in what we can actually sell rather than an untidy table.
  const onSaleId = statuses.ok
    ? (statuses.value.find((r) => r.statusCode === "active")?.id ?? null)
    : null;
  const unpriced =
    products.ok && prices.ok
      ? products.value.filter(
          (p) => p.statusId === onSaleId && !prices.value.some((e) => e.productId === p.id),
        ).length
      : null;

  // A cut of the market that matches nobody: the definition lives on
  // /strategy, the accounts live on /account, and only here are they compared.
  const emptySegments =
    segments.ok && accounts.ok
      ? segments.value.filter(
          (s) =>
            s.status === "active" &&
            !accounts.value.some((a) => accountMatchesCriteria(a, s.criteria)),
        ).length
      : null;

  return visibleFacts([
    fact("activePlans", plans.ok ? currentStrategyPlans(plans.value).filter((p) => p.status === "active").length : null, "/strategy"),
    fact("segments", len(segments), "/segment"),
    fact("emptySegments", emptySegments, "/segment", true),
    fact("products", products.ok ? products.value.filter((p) => p.statusId === onSaleId).length : null, "/catalog"),
    fact("solutions", len(solutions), "/solution"),
    fact("unpricedProducts", unpriced, "/catalog", true),
  ]);
}

/** What arrived, and what we aimed. */
async function reconFacts(ctx: FactsContext): Promise<DomainFact[]> {
  const [signals, leads, campaigns] = await Promise.all([
    listSignals({ ...ctx, store: ctx.stores.signal() }),
    listLeads({ ...ctx, store: ctx.stores.signal() }),
    listCampaigns({ ...ctx, store: getStrategyStore() }),
  ]);

  // The funnel's two stalls. A signal nobody has triaged and a lead qualified
  // but never converted are both "it arrived and stopped" - the question this
  // domain exists to answer, and neither page states it because each sees only
  // its own half of the journey.
  const untriaged = signals.ok
    ? signals.value.filter((s) => s.status === "new" || s.status === "scored").length
    : null;
  const stalledLeads = leads.ok
    ? leads.value.filter((l) => l.status === "qualified").length
    : null;

  return visibleFacts([
    fact("runningCampaigns", campaigns.ok ? campaigns.value.filter((c) => c.status === "running").length : null, "/campaign"),
    fact("untriagedSignals", untriaged, "/signal", true),
    fact("stalledLeads", stalledLeads, "/funnel?queue=qualified", true),
  ]);
}

/** Who we are working, and what is owed on both sides. */
async function positionFacts(ctx: FactsContext): Promise<DomainFact[]> {
  const [accounts, deals, overdue] = await Promise.all([
    listAccounts({ ...ctx, store: ctx.stores.account() }),
    listPipeline({ ...ctx, store: ctx.stores.pipeline() }),
    listCommitments({ ...ctx, store: getFieldStore() }, { overdueAt: new Date(), limit: 200 }),
  ]);

  const openDeals = deals.ok ? deals.value.filter((d) => d.status === "open").length : null;
  // Active by the DERIVED status (YC-021 L5), not the stored column nothing
  // writes after creation. Unreadable: no number, not a stale one.
  const statuses = accounts.ok
    ? await accountStatuses(
        { ...ctx, store: ctx.stores.account(), pipeline: ctx.stores.pipeline(), delivery: getDeliveryStore() },
        accounts.value.map((a) => a.id),
      ).catch(() => null)
    : null;
  const activeAccounts = statuses?.ok ? [...statuses.value.values()].filter((s) => s === "active").length : null;

  return visibleFacts([
    fact("activeAccounts", activeAccounts, "/account"),
    fact("openDeals", openDeals, "/pipeline"),
    fact("overdueCommitments", len(overdue), "/account", true),
  ]);
}

/** The same current publication and source gates as the planning workspace. */
async function deploymentFacts(ctx: FactsContext): Promise<DomainFact[]> {
  const now = new Date();
  const year = now.getUTCFullYear();
  const [summary, reviews] = await Promise.all([
    readDeploymentOverview({ ...ctx, store: getSalesPlanStore() }, year, now.toISOString()),
    listPendingReviews({ ...ctx, store: ctx.stores.pipeline() }),
  ]);
  const count = reviews.ok ? reviews.value.filter(r => r.closedAt?.getUTCFullYear() === year).length : null;
  return visibleFacts([...deploymentOverviewFacts(summary, year), fact("pendingReviews", count, `/winloss?period=Y${year}&status=pending`, true)]);
}

export function deploymentOverviewFacts(summary: Awaited<ReturnType<typeof readDeploymentOverview>>, year: number): DomainFact[] {
  if (summary.status !== "published" || summary.regionalVersion === null) return [];
  const href = `/planning?year=${year}&revision=${encodeURIComponent(summary.revisionId)}`;
  return [
    fact("deployedRegions", summary.regions, href),
    fact("plannedCustomers", summary.customers, href),
    fact("regionsWithoutOwner", summary.regionsWithoutOwner, href, true),
    fact("customersWithoutAction", summary.customersWithoutAction, href, true),
  ];
}

/** What was promised, and whether the money arrived. */
async function settlementFacts(ctx: FactsContext): Promise<DomainFact[]> {
  const projects = await listProjects({ ...ctx, store: getDeliveryStore() });
  if (!projects.ok) return [];

  // One view per project - the same read /delivery and /collection both use,
  // and the only place holding both halves at once: a project's health and the
  // instalments behind it.
  let overdue = 0;
  let downgraded = 0;
  let incomplete = false;
  let revenueReadable = can(ctx.holder, ctx.entitlement, "delivery.revenue.view", "data").allowed;
  const now = new Date();
  for (const p of projects.value) {
    const view = await projectView({ ...ctx, store: getDeliveryStore() }, p.id)
      .catch(() => fail<ProjectView>(violation("read_failed", "project detail could not be loaded")));
    if (!view.ok) { incomplete = true; continue; }
    const live = !["closed", "cancelled", "delivered"].includes(p.status);
    if (live && worseThan(view.value.derivedHealth, view.value.reportedHealth)) downgraded += 1;
    if (view.value.collections === null) revenueReadable = false;
    overdue += view.value.instalments.filter((i) => i.status === "overdue" || isOverdue(i, now)).length;
  }

  return visibleFacts([
    fact("liveProjects", projects.value.filter((p) => !["closed", "cancelled", "delivered"].includes(p.status)).length, "/delivery"),
    fact("overdueInstalments", incomplete || !revenueReadable ? null : overdue, "/collection", true),
    fact("downgradedProjects", incomplete ? null : downgraded, "/delivery", true),
  ]);
}

const BY_DOMAIN: Record<string, (ctx: FactsContext) => Promise<DomainFact[]>> = {
  armory: armoryFacts,
  recon: reconFacts,
  position: positionFacts,
  deployment: deploymentFacts,
  settlement: settlementFacts,
};

/** Empty for a domain with no home - the page never asks for one. */
export async function factsFor(key: string, ctx: FactsContext): Promise<DomainFact[]> {
  const fn = BY_DOMAIN[key];
  return fn ? fn(ctx) : [];
}

/** The keys this module can answer for, so a guard can hold it to the rule. */
export const FACT_DOMAINS: readonly string[] = Object.keys(BY_DOMAIN);
