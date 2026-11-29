import { EmptyState, Section, StatusBadge, ViewLayout } from "@vxture/design-ui";
import { ModuleHeadline } from "../components/module-headline";
import { resolveAppSession } from "../lib/session";
import { formatMoney } from "../lib/view-model";
import {
  getStrategyStore,
  getCatalogStore,
} from "../../domains/shared/registry";
import {
  campaignReturn,
  listCampaigns,
  type CampaignReturn,
} from "../../domains/strategy/service";
import type { CampaignRecord } from "../../domains/strategy/store";
import { can } from "../../authz/decide";
import { CampaignTable, type CampaignRow } from "../components/campaign-table";
import { moveCampaign } from "./actions";
import {
  ExecutionPanel,
  type ExecutionRow,
} from "../components/execution-panel";

import { getMessages } from "../lib/i18n/server";
import { loadFailureText } from "../lib/load-failure";
import { totalsByCurrency } from "../../domains/shared/money";
import { pricingPolicy } from "../../domains/catalog/service";
import { DEFAULT_PRICING_POLICY } from "../../domains/catalog/lib/pricing-policy";
import { lockedPage } from "../components/locked-page";
export const dynamic = "force-dynamic";

// D3 market execution.
//
// The return column reads WON revenue, never pipeline. A campaign that generated
// a lot of unclosed pipeline has returned nothing yet, and showing pipeline as
// return is how the same spend gets justified twice.

function campaignRow(
  c: CampaignRecord,
  detail: CampaignReturn | null,
  detailError?: string,
): CampaignRow {
  return {
    id: c.id,
    name: c.name,
    campaignNo: c.campaignNo,
    channel: c.channel,
    budget: c.budgetAmount?.amount ?? null,
    currency: c.currency,
    status: c.status,
    done: detail?.progress.done ?? null,
    total: detail?.progress.total ?? null,
    skipped: detail?.progress.skipped ?? null,
    detailError,
    wonAmount: detail?.wonAmount?.amount ?? null,
    wonAmounts: detail?.wonAmounts ?? [],
    returnOnBudget: detail?.returnOnBudget ?? null,
  };
}

// Read off the SAME campaignReturn call the progress figure comes out of. It
// has always loaded these rows; until now nothing read them off it (TD-016).
// A second read would let the roster and the "N/M done" badge drift apart.
function executionRows(
  c: CampaignRecord,
  detail: CampaignReturn | null,
): ExecutionRow[] {
  return (detail?.executions ?? []).map((e) => ({
    id: e.id,
    campaignId: c.id,
    campaignName: c.name,
    campaignStatus: c.status,
    title: e.title,
    actionType: e.actionType,
    assigneeSub: e.assigneeSub,
    dueAt: e.dueAt ? e.dueAt.toISOString().slice(0, 10) : null,
    status: e.status,
  }));
}

export default async function CampaignPage() {
  const { CAMPAIGN_TEXT, SHELL_TEXT, LOAD_ERROR } = await getMessages();
  const session = await resolveAppSession();
  if (!session) return null;
  // Not bought: the upgrade template in place of the page (owner 2026-09-28).
  const locked = lockedPage(session, "campaign");
  if (locked) return locked;
  // Unreachable: (app)/layout.tsx already renders the shared SignIn
  // screen and never mounts this page when there is no session. Kept
  // only because TypeScript needs it to narrow `session` below.

  const ctx = {
    workspaceId: session.workspaceId,
    sub: session.user.sub,
    holder: session.authz,
    entitlement: session.entitlement,
    store: getStrategyStore(),
  };
  /* 计价规则 (incr/0044): the currency a total is in when no row carries one. */
  const policyRead = await pricingPolicy({ ...ctx, store: getCatalogStore() });
  const defaultCurrency = policyRead.ok
    ? policyRead.value.defaultCurrency
    : DEFAULT_PRICING_POLICY.defaultCurrency;


  const campaigns = await listCampaigns(ctx);
  if (!campaigns.ok) {
    return (
      <EmptyState
        title={SHELL_TEXT.loadFailed}
        description={loadFailureText(campaigns.violations, LOAD_ERROR)}
      />
    );
  }

  const executionAccess = can(session.authz, session.entitlement, "campaign.execution.view", "data");
  const rows: CampaignRow[] = [];
  const executions: ExecutionRow[] = [];
  for (const c of campaigns.value) {
    // campaignReturn is business-tier. When it is not bought the campaign still
    // lists - the row simply carries no return figures, rather than the whole
    // page refusing.
    const detail = await campaignReturn(ctx, c.id);
    const value = detail.ok ? detail.value : null;
    rows.push(campaignRow(c, value, detail.ok ? undefined : detail.violations[0]?.code));
    executions.push(...executionRows(c, value));
  }

  const canMove = can(
    session.authz,
    session.entitlement,
    "campaign.upsert",
    "ui",
  ).allowed;

  const budgetTotals = totalsByCurrency(rows.flatMap(r => r.budget === null ? [] : [{ amount: r.budget, currency: r.currency }]));
  const wonTotals = totalsByCurrency(rows.flatMap(r => r.wonAmounts ?? []));
  const amounts = (items: { amount: number; currency: string }[]) => items.map(m => formatMoney(m.amount, m.currency)).join(" / ");
  const budgetText = budgetTotals.length ? amounts(budgetTotals) : formatMoney(0, defaultCurrency);
  const wonText = rows.some(r => r.detailError) ? executionAccess.reason === "permission_denied" ? CAMPAIGN_TEXT.executionDenied : executionAccess.reason === "feature_not_in_tier" ? CAMPAIGN_TEXT.executionUpgrade : CAMPAIGN_TEXT.executionUnavailable : wonTotals.length ? amounts(wonTotals) : formatMoney(0, defaultCurrency);

  return (
    <ViewLayout>
      {/* Opens with what is true of the whole page. The RETURN RULE rides here
          rather than only in the section subtitle: it is the one caveat that
          makes the ROI column mean anything, and a reader who meets the number
          first has already drawn the wrong conclusion. */}
      {/* THE MODULE HEADER (design_yucer_100). The title was a COUNT again,
          and the money moved into badges beside it.

          NO FOLD: a campaign's money splits into budget and return, which is
          two numbers rather than a partition of 3-6 buckets - and the table
          below carries both per campaign. The proportion between them is the
          one reading worth the top of the page, so it is said in words. */}
      <ModuleHeadline
        moduleKey="campaign"
        create={can(session.authz, session.entitlement, "campaign.upsert", "ui").allowed
          ? { href: "/campaign/create", label: CAMPAIGN_TEXT.newCampaign } : undefined}
        tags={
          <>
            <StatusBadge tone="success">{CAMPAIGN_TEXT.tagCount(rows.length)}</StatusBadge>
            <StatusBadge tone="info">
              {CAMPAIGN_TEXT.tagSpend(
                budgetText,
                wonText,
              )}
            </StatusBadge>
          </>
        }
      />

      {/* No description here: the header above carries it, and the same
          sentence twice on one screen makes a reader check whether the two
          agree instead of reading either. */}
      <Section>
        <CampaignTable rows={rows} canMove={canMove} canEdit={canMove} canRegisterLead={can(session.authz, session.entitlement, "signal.lead.upsert", "ui").allowed} onMove={moveCampaign} />
      </Section>

      {/* BELOW the table, because the table is where a campaign is completed
          and this is what blocks that: a campaign with one outstanding item
          cannot be marked complete. The reader meets the refusal first and
          then what to do about it. */}
      {executionAccess.allowed ? <ExecutionPanel
        rows={executions}
        canEdit={can(session.authz, session.entitlement, "campaign.execution.upsert", "ui").allowed}
      /> : <p className="text-body-small text-muted-foreground">{executionAccess.reason === "permission_denied" ? CAMPAIGN_TEXT.executionDenied : CAMPAIGN_TEXT.executionUpgrade}</p>}
    </ViewLayout>
  );
}
