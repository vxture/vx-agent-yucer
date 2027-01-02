import { ViewHeader } from "../../components/business-controls";
import { EmptyState } from "@vxture/design-ui";
import { FormPageTemplate } from "../../../framework/page-templates";
import { PageCrumbs } from "../../components/page-crumbs";
import { redirect } from "next/navigation";
import { resolveAppSession } from "../../lib/session";
import { getMessages } from "../../lib/i18n/server";
import { can } from "../../../authz/decide";
import { getPlanningStore } from "../../../domains/shared/registry";
import { listTargets, listTerritories } from "../../../domains/planning/service";
import { listMarketDivisions } from "../../../domains/account/service";
import { loadFailureText } from "../../lib/load-failure";
import { salesRegionTerritories } from "../../lib/sales-regions";
import { currentPeriod } from "../../../domains/shared/period";
import { TargetForm } from "../../components/target-form";
import { createSalesTarget } from "../actions";

// 设定目标 - a page since 2026-09-05. The assistant names the scopes still
// owed an answer this period - the metrics with no workspace target, the
// territories with none at all - and NEVER suggests an amount: a quota is a
// commitment somebody carries, and pointing at the blanks is where the
// assistant's job ends (the same line ADR-019 draws for the floor).

export const dynamic = "force-dynamic";

export default async function NewTargetPage() {
  const { DOMAIN_LABEL, PLANNING_TEXT, SHELL_TEXT, LOAD_ERROR } = await getMessages();
  const session = await resolveAppSession();
  if (!session) return null;
  // Unreachable: (app)/layout.tsx already renders the shared SignIn
  // screen and never mounts this page when there is no session. Kept
  // only because TypeScript needs it to narrow `session` below.
  if (!can(session.authz, session.entitlement, "planning.target.create", "ui").allowed) {
    redirect("/planning");
  }

  const period = currentPeriod(new Date());
  const ctx = {
    workspaceId: session.workspaceId,
    sub: session.user.sub,
    holder: session.authz,
    entitlement: session.entitlement,
    store: getPlanningStore(),
  };
  const [territories, targets, divisions] = await Promise.all([
    listTerritories(ctx, { includeRetired: false }),
    listTargets(ctx, { period }),
    listMarketDivisions({ ...ctx, store: session.stores.account() }),
  ]);

  const failure = !divisions.ok ? divisions : !territories.ok ? territories : !targets.ok ? targets : null;
  if (failure) return <EmptyState title={SHELL_TEXT.loadFailed} description={loadFailureText(failure.violations, LOAD_ERROR)} />;

  return (
    <FormPageTemplate>
      <PageCrumbs
        trail={[{ label: DOMAIN_LABEL.planning, href: "/planning" }]}
        current={PLANNING_TEXT.setTarget}
      />
      <ViewHeader title={PLANNING_TEXT.setTarget} help={PLANNING_TEXT.setTargetWhy} />
      <TargetForm
        period={period}
        territories={territories.ok && divisions.ok ? salesRegionTerritories(divisions.value, territories.value) : []}
        existingTargets={targets.ok ? targets.value : []}
        metricLabel={{
          revenue: PLANNING_TEXT.metricRevenue,
          new_logo: PLANNING_TEXT.metricNewLogo,
          pipeline: PLANNING_TEXT.metricPipeline,
          margin: PLANNING_TEXT.metricMargin,
        }}
        onCreate={createSalesTarget}
      />
    </FormPageTemplate>
  );
}
