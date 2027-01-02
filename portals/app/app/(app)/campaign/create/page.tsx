import { ViewHeader } from "../../components/business-controls";
import { EmptyState } from "@vxture/design-ui";
import { DetailPageTemplate } from "../../../framework/page-templates";
import { PageCrumbs } from "../../components/page-crumbs";
import { redirect } from "next/navigation";
import { resolveAppSession } from "../../lib/session";
import { getMessages } from "../../lib/i18n/server";
import { can } from "../../../authz/decide";
import { getCatalogStore, getStrategyStore } from "../../../domains/shared/registry";
import { listCampaigns, listPlans, listSegments } from "../../../domains/strategy/service";
import { pricingPolicy } from "../../../domains/catalog/service";
import { planAcceptsNewWork } from "../../../domains/strategy/lib/lifecycle";
import { CampaignForm } from "../../components/campaign-form";
import { CampaignCreationForm } from "../../components/campaign-creation-form";
import { randomUUID } from "node:crypto";
import { createCampaignAction, saveCampaign } from "./actions";

// 新建 / 修改战役 - the campaign's own form (the header's 新建 used to open the
// EXECUTION form, so a campaign could not be created at all).
//
// ?no=X edits that campaign: the number locks and the fields arrive filled in.
// A completed or cancelled campaign is a record, so it is not offered for edit.
// An unknown number falls back to creation rather than an edit heading over an
// empty form. Both modes ride one gate: campaign.upsert.

export const dynamic = "force-dynamic";

const dayOf = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);

export default async function CreateCampaignPage({
  searchParams,
}: {
  readonly searchParams: Promise<{ no?: string; id?: string; plan?: string; market?: string; start?: string; xyTask?: string; xyForm?: string }>;
}) {
  const { DOMAIN_LABEL, CAMPAIGN_TEXT, RECON_TEXT } = await getMessages();
  const session = await resolveAppSession();
  if (!session) return null;
  if (!can(session.authz, session.entitlement, "campaign.upsert", "ui").allowed) redirect("/campaign");

  const ctx = {
    workspaceId: session.workspaceId,
    sub: session.user.sub,
    holder: session.authz,
    entitlement: session.entitlement,
    store: getStrategyStore(),
  };
  const query = await searchParams;
  const ordinary = query.no === undefined && query.id === undefined && query.xyTask === undefined && query.xyForm === undefined;
  const [campaigns, plans, segments, policy] = await Promise.all([
    ordinary ? null : listCampaigns(ctx),
    listPlans(ctx),
    listSegments(ctx),
    pricingPolicy({ ...ctx, store: getCatalogStore() }),
  ]);
  const rows = campaigns?.ok ? campaigns.value : [];
  const { no, id, plan, market } = query;
  const found = id ? rows.find(c=>c.id===id) : no ? rows.find((c) => c.campaignNo === no) : undefined;
  const editable = found && found.status !== "completed" && found.status !== "cancelled" ? found : undefined;
  if ((no || id) && !editable) return <EmptyState title={RECON_TEXT.activityUnavailable}/>;

  // A plan the campaign already hangs under stays selectable even after it moved on;
  // otherwise only a plan that takes new work is offered.
  const offeredPlans = (plans.ok ? plans.value : [])
    .filter((p) => planAcceptsNewWork(p.status) || p.id === editable?.planId)
    .map((p) => ({ id: p.id, name: p.name, targetIds: p.targetMarkets?.map(m => m.segmentId) ?? [] }));
  const seedPlan = !no ? offeredPlans.find(p => p.id === plan) : undefined;
  const seedMarket = seedPlan?.targetIds.includes(market ?? "") && segments.ok
    ? segments.value.find(s => s.id === market)?.id : undefined;

  return (
    <DetailPageTemplate>
      <PageCrumbs
        trail={[{ label: DOMAIN_LABEL.campaign, href: "/campaign" }]}
        current={editable ? CAMPAIGN_TEXT.editCampaign : CAMPAIGN_TEXT.newCampaignTitle}
      />
      <ViewHeader
        title={editable ? CAMPAIGN_TEXT.editCampaign : CAMPAIGN_TEXT.newCampaignTitle}
        help={editable ? CAMPAIGN_TEXT.editCampaignWhy : CAMPAIGN_TEXT.newCampaignWhy}
      />
      {ordinary ? <CampaignCreationForm
        key={`${session.workspaceId}:${session.user.sub}:${query.start ?? plan ?? "new"}`}
        initialNumber={`CAMP-${randomUUID().replaceAll("-", "").toUpperCase()}`}
        defaultCurrency={policy.ok ? policy.value.defaultCurrency : "CNY"}
        plans={offeredPlans} segments={(segments.ok ? segments.value : []).map(s => ({ id: s.id, name: s.name }))}
        initialPlanId={seedPlan?.id} initialSegmentId={seedMarket}
        draftScope={`${session.workspaceId}:${session.user.sub}`}
        canAssist={can(session.authz, session.entitlement, "copilot.ask", "ui").allowed}
        onCreate={createCampaignAction}/>
      : <CampaignForm
        key={editable ? editable.id : "new"}
        existingNos={rows.map((c) => c.campaignNo)}
        plans={offeredPlans}
        segments={(segments.ok ? segments.value : []).map((s) => ({ id: s.id, name: s.name }))}
        initialPlanId={seedPlan?.id}
        initialSegmentId={seedMarket}
        defaultCurrency={policy.ok ? policy.value.defaultCurrency : "CNY"}
        initial={
          editable
            ? {
                id: editable.id,
                campaignNo: editable.campaignNo,
                name: editable.name,
                planId: editable.planId,
                segmentId: editable.segmentId,
                channel: editable.channel,
                budgetAmount: editable.budgetAmount?.amount ?? null,
                currency: editable.currency,
                ownerSub: editable.ownerSub,
                startsAt: dayOf(editable.startsAt),
                endsAt: dayOf(editable.endsAt),
              }
            : undefined
        }
        onCreate={createCampaignAction}
        onSave={saveCampaign}
      />}
    </DetailPageTemplate>
  );
}
