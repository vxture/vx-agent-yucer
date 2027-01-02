import { readDeliveryRecord } from "../../domains/copilot/delivery-lookup-service";
import { UUID } from "../../domains/copilot/lib/task-contract";
import { DeliveryRecordSource } from "../components/delivery-lookup-reading";
import { fail, violation } from "../../domains/shared/result";
import { Card, CardContent, EmptyState, StatusBadge } from "@vxture/design-ui";
import { ListPageTemplate } from "../../framework/page-templates";
import { resolveAppSession } from "../lib/session";
import {
  getDeliveryStore,
} from "../../domains/shared/registry";
import { listProjects, projectView, type ProjectView } from "../../domains/delivery/service";
import { listAccounts } from "../../domains/account/service";
import { DeliveryRoster, type DeliveryRow } from "../components/delivery-roster";
import { DeliveryAnalysis } from "../components/delivery-analysis";
import { ModuleHeadline } from "../components/module-headline";
import { deliveryStats, deliveryStatsByCurrency } from "../../domains/delivery/lib/delivery-stats";
import { milestoneSlippage } from "../../domains/delivery/lib/milestone";
import { reconcileHealth } from "./actions";
import { cancelProjectAction } from "./project/actions";
import { can } from "../../authz/decide";

import { getMessages } from "../lib/i18n/server";
import { loadFailureText } from "../lib/load-failure";
import { lockedPage } from "../components/locked-page";
export const dynamic = "force-dynamic";

// D7 delivery list.
//
// The health column shows the DERIVED value, and marks the row when it differs
// from what the delivery team reported. A list that showed the reported colour
// would hide exactly the projects worth looking at: the overdue-forbids-green
// rule exists because "we are fine" next to "they have not paid" is how a
// failing engagement stays green until it is a crisis.

export default async function DeliveryPage({ searchParams }: {
  readonly searchParams: Promise<{ project?: string; read?: string; record?: string }>;
}) {
  const { DELIVERY_TEXT, SHELL_TEXT, LOAD_ERROR } = await getMessages();
  const session = await resolveAppSession();
  if (!session) return null;
  const query = await searchParams;
  if (query.read !== undefined) {
    if (typeof query.read !== "string" || !["contract", "project", "instalment"].includes(query.read) || typeof query.record !== "string" || !UUID.test(query.record) ||
      query.read === "instalment" && (typeof query.project !== "string" || !UUID.test(query.project))) return <EmptyState title={SHELL_TEXT.loadFailed}/>;
    const result = await readDeliveryRecord({ workspaceId: session.workspaceId, sub: session.user.sub, holder: session.authz, entitlement: session.entitlement,
      accounts: session.stores.account(), pipeline: session.stores.pipeline(), deliveryStore: getDeliveryStore },
      { kind: query.read, term: query.record, ...(query.read === "instalment" ? { parentTerm: query.project } : {}) });
    if (!result.ok || result.result.state !== "found") return <EmptyState title={SHELL_TEXT.loadFailed}/>;
    return <ListPageTemplate table={<div className="flex min-w-0 flex-col gap-xl"><DeliveryRecordSource result={result.result}/></div>} />;
  }
  // Not bought: the upgrade template in place of the page (owner 2026-09-28).
  const locked = lockedPage(session, "delivery");
  if (locked) return locked;
  // Unreachable: (app)/layout.tsx already renders the shared SignIn
  // screen and never mounts this page when there is no session. Kept
  // only because TypeScript needs it to narrow `session` below.

  const ctx = {
    workspaceId: session.workspaceId,
    sub: session.user.sub,
    holder: session.authz,
    entitlement: session.entitlement,
    store: getDeliveryStore(),
  };
  const projects = await listProjects(ctx);
  if (!projects.ok) {
    return (
      <EmptyState
        title={SHELL_TEXT.loadFailed}
        description={loadFailureText(projects.violations, LOAD_ERROR)}
      />
    );
  }

  const { project } = await searchParams;
  if (project !== undefined && !projects.value.some(item => item.id === project)) return <ListPageTemplate table={<div className="flex min-w-0 flex-col gap-xl">
    <ModuleHeadline moduleKey="delivery" />
    <Card><CardContent><EmptyState title={SHELL_TEXT.loadFailed} description={loadFailureText([{ code: "not_found" }], LOAD_ERROR)} /></CardContent></Card>
  </div>} />;

  // Customer names, so the account column is a name and not an id fragment.
  //
  // Read through the SAME gated service the account page uses, which means a
  // member who may see delivery but not accounts simply gets no names - the
  // column falls back to the id rather than the page refusing. Borrowing a
  // store directly to dodge that gate would be reading another domain's rows
  // around its own rules.
  const accounts = await listAccounts({
    ...ctx,
    store: session.stores.account(),
  });
  const accountNames = new Map(
    accounts.ok ? accounts.value.map((a) => [a.id, a.name]) : [],
  );

  // Read the complete authorized list, matching the assistant's project set.
  // Unavailable project views stay unknown instead of borrowing reported health.
  const rows: DeliveryRow[] = [];
  for (const p of projects.value) {
    const view = await projectView(ctx, p.id).catch(() => fail<ProjectView>(violation("read_failed", "project detail could not be loaded")));
    rows.push({
      id: p.id,
      name: p.name,
      projectNo: p.projectNo,
      accountId: p.accountId,
      managerSub: p.managerSub,
      contractAmount: p.contractAmount?.amount ?? null,
      currency: p.currency,
      status: p.status,
      reported: p.health,
      derived: view.ok ? view.value.derivedHealth : null,
      readState: view.ok ? "ready" : "unavailable",
      readError: view.ok ? null : loadFailureText(view.violations, LOAD_ERROR),
      accountName: accountNames.get(p.accountId) ?? null,
      // THE PLAN TRAVELS WITH ITS PROJECT. It came off the same projectView
      // this loop already makes, and the row is where it belongs - the flat
      // cross-project table it replaced spent a column repeating the parent.
      milestones: view.ok
        ? view.value.milestones.map((m) => ({
            id: m.id,
            sequence: m.sequence,
            name: m.name,
            status: m.status,
            dueAt: m.dueAt ? m.dueAt.toISOString().slice(0, 10) : null,
            completedAt: m.completedAt ? m.completedAt.toISOString().slice(0, 10) : null,
            // COMPUTED HERE, not in the card. The card renders; the rule
            // decides - and milestoneSlippage is the one thing that knows null
            // is not zero (incr/0032).
            slippedDays: milestoneSlippage(m),
            acceptedBy: m.acceptance?.by ?? null,
            // The log arrives newest-first for the whole project, so the FIRST
            // hit is this gate's latest move - no second sort, and no second
            // query per card.
            changeCount: view.value.planChanges.filter((c) => c.milestoneId === m.id).length,
            lastChangeReason:
              view.value.planChanges.find((c) => c.milestoneId === m.id)?.reason ?? null,
          }))
        : [],
    });
  }

  const stats = deliveryStats(rows);
  const running = rows.filter(
    (r) => r.status !== "delivered" && r.status !== "closed" && r.status !== "cancelled",
  );
  const red = stats.byHealth.find((b) => b.key === "red")?.count ?? 0;

  return (
    <ListPageTemplate table={<div className="flex min-w-0 flex-col gap-xl">
      <ModuleHeadline
        moduleKey="delivery"
        create={can(session.authz, session.entitlement, "delivery.project.upsert", "ui").allowed
          ? { href: "/delivery/project", label: DELIVERY_TEXT.newProject } : undefined}
        tags={
          <>
            <StatusBadge tone="success">
              {DELIVERY_TEXT.tagDeliveryRunning(running.length)}
            </StatusBadge>
            {stats.downgraded > 0 ? (
              <StatusBadge tone="warning">
                {DELIVERY_TEXT.tagDeliveryDowngraded(stats.downgraded)}
              </StatusBadge>
            ) : null}
            {red > 0 ? (
              <StatusBadge tone="danger">{DELIVERY_TEXT.tagDeliveryRed(red)}</StatusBadge>
            ) : null}
          </>
        }
      />

      {/* 统计为主，列表为具体清单 (owner, 2026-09-06) - and both are computed
          from the SAME rows, so the block and the list cannot disagree. */}
      <DeliveryAnalysis groups={deliveryStatsByCurrency(rows)} />

      <DeliveryRoster
        key={project ?? "all"}
        rows={rows}
        initialProjectId={project}
        canWrite={
          can(session.authz, session.entitlement, "delivery.project.upsert", "ui").allowed
        }
        canPlan={
          can(session.authz, session.entitlement, "delivery.milestone.upsert", "ui").allowed
        }
        onReconcile={reconcileHealth}
        onCancel={cancelProjectAction}
      />

    </div>} />
  );
}
