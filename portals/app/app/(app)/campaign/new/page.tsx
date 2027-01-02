import { ViewHeader } from "../../components/business-controls";
import { EmptyState } from "@vxture/design-ui";
import { FormPageTemplate } from "../../../framework/page-templates";
import { PageCrumbs } from "../../components/page-crumbs";
import { redirect } from "next/navigation";
import { resolveAppSession } from "../../lib/session";
import { getMessages } from "../../lib/i18n/server";
import { can } from "../../../authz/decide";
import { getStrategyStore } from "../../../domains/shared/registry";
import { campaignReturn, listCampaigns } from "../../../domains/strategy/service";
import { ExecutionForm, type ExecutionFormRow } from "../../components/execution-form";
import { createExecutionAction, deleteExecution, saveExecution } from "../actions";
import { ExecutionCreationForm } from "../../components/execution-creation-form";

// 新建/编辑执行项 - a page since 2026-09-05 (owner ruling; see /catalog/new for
// the shape and why the gate redirects).
//
// The executions are read the way the list page reads them: through
// campaignReturn, per campaign. That call is business-tier - under a lower
// tier the edit select is simply empty while creation still works, which is
// the same degradation the list page chose.

export const dynamic = "force-dynamic";

export default async function NewExecutionPage({
  searchParams,
}: {
  readonly searchParams: Promise<{ execution?: string; campaign?: string; start?: string; xyTask?: string; xyForm?: string }>;
}) {
  const query = await searchParams;
  const { execution, campaign } = query;
  const ordinary = query.execution === undefined && query.xyTask === undefined && query.xyForm === undefined;
  const { CAMPAIGN_TEXT, DOMAIN_LABEL, RECON_TEXT: T } = await getMessages();
  const session = await resolveAppSession();
  if (!session) return null;
  // Unreachable: (app)/layout.tsx already renders the shared SignIn
  // screen and never mounts this page when there is no session. Kept
  // only because TypeScript needs it to narrow `session` below.
  if (!can(session.authz, session.entitlement, "campaign.execution.upsert", "ui").allowed) {
    redirect("/campaign");
  }

  const ctx = {
    workspaceId: session.workspaceId,
    sub: session.user.sub,
    holder: session.authz,
    entitlement: session.entitlement,
    store: getStrategyStore(),
  };
  const campaigns = await listCampaigns(ctx);
  const rows = campaigns.ok ? campaigns.value : [];
  const editable = rows.filter(r => r.status !== "completed" && r.status !== "cancelled");
  if (!campaigns.ok || !ordinary && campaign && !editable.some(r => r.id === campaign)) return <EmptyState title={T.activityUnavailable}/>;

  const executions: ExecutionFormRow[] = [];
  for (const c of ordinary ? [] : rows) {
    const detail = await campaignReturn(ctx, c.id);
    if (!detail.ok) continue;
    for (const e of detail.value.executions) {
      executions.push({
        id: e.id,
        campaignId: c.id,
        campaignStatus: c.status,
        title: e.title,
        actionType: e.actionType,
        assigneeSub: e.assigneeSub,
        dueAt: e.dueAt ? e.dueAt.toISOString().slice(0, 10) : null,
        status: e.status,
      });
    }
  }

  if (execution && !executions.some(e => e.id === execution && editable.some(c => c.id === e.campaignId))) return <EmptyState title={T.executionUnavailable}/>;
  return (
    <FormPageTemplate>
      <PageCrumbs
        trail={[{ label: DOMAIN_LABEL.campaign, href: "/campaign" }]}
        current={execution ? T.editExecutionTitle : T.newExecution}
      />
      <ViewHeader title={execution ? T.editExecutionTitle : T.newExecution} help={T.executionBasis} />
      {ordinary ? <ExecutionCreationForm
        key={`${session.workspaceId}:${session.user.sub}:${query.start ?? campaign ?? "new"}`}
        campaigns={editable.map(c => ({ id: c.id, name: c.name, status: c.status }))}
        initialCampaignId={editable.find(c => c.id === campaign)?.id} draftScope={`${session.workspaceId}:${session.user.sub}`}
        canAssist={can(session.authz, session.entitlement, "copilot.ask", "ui").allowed} onCreate={createExecutionAction}/>
      : <ExecutionForm
        key={execution ?? campaign ?? "new"}
        initialId={execution}
        initialCampaignId={campaign}
        rows={executions}
        campaigns={editable
          .map((r) => ({ id: r.id, name: r.name, status: r.status }))}
        onSave={saveExecution}
        onDelete={deleteExecution}
      />}
    </FormPageTemplate>
  );
}
