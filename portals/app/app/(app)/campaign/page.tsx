import { EmptyState } from "@vxture/design-ui";
import { ListPageTemplate } from "../../framework/page-templates";
import { resolveAppSession } from "../lib/session";
import { getStrategyStore } from "../../domains/shared/registry";
import { campaignReturn, listCampaigns, listPlans, listSegments } from "../../domains/strategy/service";
import { listLeads } from "../../domains/signal/service";
import { listPipeline } from "../../domains/pipeline/service";
import { can } from "../../authz/decide";
import { CampaignWorkspace } from "../components/campaign-workspace";
import { campaignWonOutcome, type CampaignWorkspaceRow } from "../lib/campaign-workspace";
import { moveCampaign } from "./actions";
import { getMessages } from "../lib/i18n/server";
import { loadFailureText } from "../lib/load-failure";
import { lockedPage } from "../components/locked-page";
export const dynamic = "force-dynamic";

export default async function CampaignPage({ searchParams }: { readonly searchParams: Promise<{ focus?: string; execution?: string }> }) {
  const { SHELL_TEXT, LOAD_ERROR } = await getMessages();
  const session = await resolveAppSession();
  if (!session) return null;
  const locked = lockedPage(session, "campaign");
  if (locked) return locked;
  const base = { workspaceId: session.workspaceId, sub: session.user.sub, holder: session.authz, entitlement: session.entitlement };
  const ctx = { ...base, store: getStrategyStore() };
  const campaigns = await listCampaigns(ctx);
  if (!campaigns.ok) return <EmptyState title={SHELL_TEXT.loadFailed} description={loadFailureText(campaigns.violations, LOAD_ERROR)}/>;
  const [plans, segments, leads, opportunities] = await Promise.allSettled([
    listPlans(ctx), listSegments(ctx), listLeads({ ...base, store: session.stores.signal() }),
    listPipeline({ ...base, store: session.stores.pipeline() }, { includeClosed: true }),
  ]);
  const planNames = new Map(plans.status === "fulfilled" && plans.value.ok ? plans.value.value.map(p => [p.id, p.name]) : []);
  const marketNames = new Map(segments.status === "fulfilled" && segments.value.ok ? segments.value.value.map(s => [s.id, s.name]) : []);
  const leadRows = leads.status === "fulfilled" && leads.value.ok ? leads.value.value : null;
  const dealRows = opportunities.status === "fulfilled" && opportunities.value.ok ? opportunities.value.value : null;
  const rows: CampaignWorkspaceRow[] = await Promise.all(campaigns.value.map(async c => {
    const detail = await campaignReturn(ctx, c.id).catch(() => null);
    const value = detail?.ok ? detail.value : null;
    return { id: c.id, name: c.name, campaignNo: c.campaignNo, channel: c.channel, status: c.status, ownerSub: c.ownerSub,
      startsAt: c.startsAt?.toISOString().slice(0, 10) ?? null, endsAt: c.endsAt?.toISOString().slice(0, 10) ?? null,
      planId: c.planId, planName: c.planId ? planNames.get(c.planId) ?? null : null, segmentId: c.segmentId, segmentName: c.segmentId ? marketNames.get(c.segmentId) ?? null : null,
      budget: c.budgetAmount?.amount ?? null, currency: c.currency, done: value?.progress.done ?? null, total: value?.progress.total ?? null,
      skipped: value?.progress.skipped ?? null, detailError: detail?.ok ? undefined : detail?.violations[0]?.code ?? "save_failed",
      ...campaignWonOutcome(c.id, c.budgetAmount, c.currency, dealRows),
      executions: (value?.executions ?? []).map(e => ({ id: e.id, campaignId: c.id, campaignName: c.name, campaignStatus: c.status, title: e.title, actionType: e.actionType, assigneeSub: e.assigneeSub, dueAt: e.dueAt?.toISOString().slice(0, 10) ?? null, status: e.status })),
      leads: leadRows?.filter(l => l.campaignId === c.id).map(l => ({ id: l.id, no: l.leadNo, name: l.companyName, status: l.status })) ?? null,
      opportunities: dealRows?.filter(o => o.campaignId === c.id).map(o => ({ id: o.id, no: o.opportunityNo, name: o.requirement, status: o.status, ownerSub: o.ownerSub })) ?? null,
    };
  }));
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  return <ListPageTemplate table={<div className="flex min-w-0 flex-col gap-xl"><CampaignWorkspace rows={rows} focusId={(await searchParams).focus} focusExecutionId={(await searchParams).execution} today={today}
    canEdit={can(session.authz, session.entitlement, "campaign.upsert", "ui").allowed}
    canExecute={can(session.authz, session.entitlement, "campaign.execution.upsert", "ui").allowed}
    canRegister={can(session.authz, session.entitlement, "signal.lead.upsert", "ui").allowed} onMove={moveCampaign}/></div>} />;
}
