import { readSalesTargetBasics } from "../../domains/copilot/planning-lookup-service";
import { PlanningTargetSource } from "../components/planning-lookup-reading";
import { UUID } from "../../domains/copilot/lib/task-contract";
import { EmptyState } from "@vxture/design-ui";
import { ListPageTemplate } from "../../framework/page-templates";
import { resolveAppSession } from "../lib/session";
import { lockedPage } from "../components/locked-page";
import { getMessages } from "../lib/i18n/server";
import { can } from "../../authz/decide";
import { preferredPlanningYear } from "../../domains/planning/plan-years";
import { listSalesPlanYears, readSalesPlan } from "../../domains/planning/plan-service";
import { PlanError } from "../../domains/planning/plan-model";
import { planVersions } from "../../domains/planning/plan-state";
import { getPlanningStore } from "../../domains/shared/registry";
import {
  checkPlanRead,
  freshPlan,
  loadPlanSources,
  salesPlanContext,
} from "./plan-data";
import { PlanningVersionPanel } from "./version-panel";
import LegacyPlanningPage from "./legacy-planning";
export const dynamic = "force-dynamic";
export default async function PlanningPage({
  searchParams,
}: {
  searchParams: Promise<{
    year?: string | string[];
    region?: string | string[];
    revision?: string | string[];
    period?: string | string[];
    preview?: string | string[];
    target?: string | string[];
  }>;
}) {
  const session = await resolveAppSession();
  if (!session) return null;
  const locked = lockedPage(session, "planning");
  if (locked) return locked;
  const { year: suppliedYear, region, revision, period, preview, target } = await searchParams;
  const {
    PLAN_VERSION_ERROR: E,
    SHELL_TEXT,
    ATTAINMENT_PLAN_TEXT: AT,
  } = await getMessages();
  if (
    Array.isArray(suppliedYear) ||
    Array.isArray(region) ||
    Array.isArray(revision) ||
    Array.isArray(period) || Array.isArray(preview) || (preview !== undefined && preview !== "1")
  )
    return <EmptyState title={AT.contextMissing} />;
  if (target !== undefined) {
    if (typeof target !== "string" || !UUID.test(target)) return <EmptyState title={AT.contextMissing}/>;
    const result = await readSalesTargetBasics({ workspaceId: session.workspaceId, sub: session.user.sub, holder: session.authz, entitlement: session.entitlement,
      scope: session.scope, planningStore: getPlanningStore }, target);
    if (!result.ok || result.result.state !== "found") return <EmptyState title={AT.contextMissing}/>;
    return <ListPageTemplate table={<div className="flex min-w-0 flex-col gap-xl"><PlanningTargetSource result={result.result}/></div>} />;
  }
  if (session.scope.kind !== "workspace")
    return region || revision ? (
      <EmptyState title={AT.contextMissing} />
    ) : (
      <LegacyPlanningPage />
    );
  try {
    const availableYears = await listSalesPlanYears(salesPlanContext(session));
    const year = suppliedYear && /^\d{4}$/.test(suppliedYear) && Number(suppliedYear) >= 2000 && Number(suppliedYear) <= 2200
      ? Number(suppliedYear) : suppliedYear ? new Date().getUTCFullYear() : preferredPlanningYear(availableYears);
    const [plan, sources, legacy] = await Promise.all([
      readSalesPlan(salesPlanContext(session), year),
      loadPlanSources(session),
      getPlanningStore().listTargets(session.workspaceId),
    ]);
    for (const r of plan?.revisions ?? []) checkPlanRead(session, r.content);
    const selected = revision
      ? plan?.revisions.find((r) => r.id === revision && (r.state === "sealed" || (r.state === "draft" && can(session.authz, session.entitlement, "planning.target.update", "ui").allowed)))
      : null;
    if (revision && !selected) return <EmptyState title={AT.contextMissing} />;
    const previewContent = freshPlan(year, sources);
    if (!plan) {
      previewContent.releaseScope = "company";
      previewContent.regions = [];
      previewContent.targets = previewContent.targets.filter(
        (t) => t.scope === "workspace",
      );
    }
    const displayed =
      selected?.content ??
      (plan
        ? planVersions(plan, new Date().toISOString()).current?.content
        : null) ??
      previewContent;
    if (
      (region && !displayed.regions.some((r) => r.id === region)) ||
      (period && !displayed.periods.some((p) => p.key === period))
    )
      return <EmptyState title={AT.contextMissing} />;
    const legacyIds = legacy
      .filter(
        (t) =>
          !plan?.legacy.some((entry) => entry.targetId === t.id) &&
          !t.managedBySalesPlan &&
          t.status !== "closed" &&
          t.scopeType !== "owner" &&
          (t.period === `${year}` ||
            t.period === `Y${year}` ||
            new RegExp(`^${year}Q[1-4]$`).test(t.period)) &&
          (t.scopeType === "workspace" ||
            sources.regions.some((r) => r.id === t.territoryId)),
      )
      .map((t) => t.id);
    return (
      <ListPageTemplate table={<div className="flex min-w-0 flex-col gap-xl">
        <PlanningVersionPanel
          key={year}
          initialRevision={revision}
          initialPreview={preview === "1"}
          initialRegion={region}
          initialPeriod={period}
          initialPlan={plan}
          availableYears={availableYears}
          initialNow={new Date().toISOString()}
          previewContent={previewContent}
          year={year}
          sources={sources}
          legacyIds={legacyIds}
          legacyCompanyIds={legacy
            .filter(
              (t) => t.scopeType === "workspace" && legacyIds.includes(t.id),
            )
            .map((t) => t.id)}
          canEdit={
            can(
              session.authz,
              session.entitlement,
              "planning.target.update",
              "ui",
            ).allowed
          }
        />
      </div>} />
    );
  } catch (error) {
    return (
      <EmptyState
        title={SHELL_TEXT.loadFailed}
        description={
          E[error instanceof PlanError ? error.code : "source_read_failed"] ??
          E.plan_save_failed
        }
      />
    );
  }
}
