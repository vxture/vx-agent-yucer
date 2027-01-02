import { ViewHeader } from "../../components/business-controls";
import { EmptyState } from "@vxture/design-ui";
import { FormPageTemplate } from "../../../framework/page-templates";
import { PageCrumbs } from "../../components/page-crumbs";
import { redirect } from "next/navigation";
import { resolveAppSession } from "../../lib/session";
import { getMessages } from "../../lib/i18n/server";
import { can } from "../../../authz/decide";
import { getPlanningStore } from "../../../domains/shared/registry";
import { listAccounts } from "../../../domains/account/service";
import { listTerritories } from "../../../domains/planning/service";
import { OpportunityForm } from "../../components/opportunity-form";
import { createDeal } from "../stage-action";

// 新建商机 - a page since 2026-09-05 (owner ruling; see /catalog/new for the
// shape and why the gate redirects).
//
// Creation reads customer and territory choices only. Stage and attribution
// remain owned by the original business writer at the save boundary.

export const dynamic = "force-dynamic";

export default async function NewOpportunityPage({ searchParams }: { searchParams: Promise<{ account?: string; start?: string }> }) {
  const { account: initialAccountId, start } = await searchParams;
  const { DOMAIN_LABEL, PIPELINE_TEXT, OPPORTUNITY_CREATION_TEXT: P } = await getMessages();
  const session = await resolveAppSession();
  if (!session) return null;
  // Unreachable: (app)/layout.tsx already renders the shared SignIn
  // screen and never mounts this page when there is no session. Kept
  // only because TypeScript needs it to narrow `session` below.
  if (!can(session.authz, session.entitlement, "pipeline.opportunity.create", "ui").allowed) {
    redirect("/pipeline");
  }

  const ctx = {
    workspaceId: session.workspaceId,
    sub: session.user.sub,
    holder: session.authz,
    entitlement: session.entitlement,
    store: session.stores.pipeline(),
  };
  // Only the two choices this form needs; no pipeline, health or delivery reads.
  const [accounts, territories] = await Promise.all([
    listAccounts({ ...ctx, store: session.stores.account() }),
    listTerritories({ ...ctx, store: getPlanningStore() }),
  ]);
  if (!accounts.ok) return <EmptyState title={P.unavailable}/>;
  const authorizedInitialAccountId = accounts.ok && accounts.value.some(a => a.id === initialAccountId) ? initialAccountId : undefined;

  return (
    <FormPageTemplate>
      <PageCrumbs
        trail={[{ label: DOMAIN_LABEL.pipeline, href: "/pipeline" }]}
        current={PIPELINE_TEXT.newTitle}
      />
      <ViewHeader title={PIPELINE_TEXT.newTitle} help={PIPELINE_TEXT.newWhy} />
      <OpportunityForm
        key={start ?? authorizedInitialAccountId ?? "new"}
        initialAccountId={authorizedInitialAccountId}
        accounts={accounts.value.map(a => ({ id: a.id, name: a.name }))}
        canAssist={can(session.authz, session.entitlement, "copilot.ask", "ui").allowed}
        draftScope={`${session.workspaceId}:${session.user.sub}`}
        territories={
          territories.ok
            ? territories.value.map((t) => ({
                id: t.id,
                name: t.name,
                regions: t.regions,
                divisionIds: t.divisionIds,
                status: t.status,
              }))
            : []
        }
        onCreate={createDeal}
      />
    </FormPageTemplate>
  );
}
