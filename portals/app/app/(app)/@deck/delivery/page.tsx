import { fail, violation } from "../../../domains/shared/result";
import { resolveAppSession } from "../../lib/session";
import { getDeliveryStore } from "../../../domains/shared/registry";
import { listProjects, projectView, type ProjectView } from "../../../domains/delivery/service";
import { analyseDelivery } from "../../../domains/delivery/lib/delivery-advice";
import { worseThan } from "../../../domains/delivery/lib/delivery-stats";
import { can } from "../../../authz/decide";
import { AgentCapture } from "../../components/agent-capture";
import { DeliveryAdvicePanel } from "../../components/delivery-advice-panel";
import { reconcileHealth } from "../../delivery/actions";
import { deckBundle, recordAction } from "../deck-data";
import { Banner } from "@vxture/design-ui";
import { getMessages } from "../../lib/i18n/server";
import { resolveLocale } from "../../lib/i18n/locale";
import { loadFailureText } from "../../lib/load-failure";

// The delivery module's dock - the assistant, then the check that belongs to
// this page.
//
// IT READS THE SAME WAY THE PAGE DOES, one projectView per project, because
// the derived health and the milestones both live on the view rather than on
// the project row. A second read path could disagree with the table beside it.

export const dynamic = "force-dynamic";

export default async function DeliveryDeck({ searchParams }: { readonly searchParams: Promise<{ project?: string }> }) {
  const [bundle, session] = await Promise.all([deckBundle(), resolveAppSession()]);
  if (!bundle || !session) return null;

  const ctx = {
    workspaceId: session.workspaceId,
    sub: session.user.sub,
    holder: session.authz,
    entitlement: session.entitlement,
    store: getDeliveryStore(),
  };

  const capture = (
    <AgentCapture data={bundle.agent} canRecord={bundle.canRecord} canAsk={bundle.canAsk} onRecord={recordAction("")} />
  );

  const projects = await listProjects(ctx);
  const { project } = await searchParams;
  const { SHELL_TEXT, LOAD_ERROR } = await getMessages();
  if (!projects.ok) return <div className="flex flex-col gap-sm">{capture}<Banner tone="warning" title={SHELL_TEXT.loadFailed} description={loadFailureText(projects.violations, LOAD_ERROR)} /></div>;
  const selected = project !== undefined ? projects.value.filter(p => p.id === project) : projects.value;
  const chinese = (await resolveLocale()) === "zh-CN";
  if (project !== undefined && selected.length === 0) return <div className="flex flex-col gap-sm">{capture}<Banner tone="warning" title={SHELL_TEXT.loadFailed} description={chinese ? "\u65e0\u6cd5\u8bfb\u53d6\u6307\u5b9a\u9879\u76ee\u3002" : "The selected project could not be read."} /></div>;

  const today = new Date();
  const rows = [];
  let unreadable = 0;
  for (const p of selected) {
    const view = await projectView(ctx, p.id).catch(() => fail<ProjectView>(violation("read_failed", "project detail could not be loaded")));
    if (!view.ok) { unreadable += 1; continue; }
    const milestones = view.value.milestones;
    rows.push({
      id: p.id,
      name: p.name,
      status: p.status,
      reported: p.health,
      derived: view.value.derivedHealth,
      managerSub: p.managerSub,
      contractAmount: p.contractAmount?.amount ?? null,
      // LATE IS THE CALENDAR'S WORD, not a status: a milestone past its date
      // and not completed is late whether or not anybody moved it.
      lateMilestones: milestones.filter(
        (m) => m.status !== "done" && m.dueAt !== null && m.dueAt < today,
      ).length,
      milestoneCount: milestones.length,
    });
  }

  // The same live set the health chart reads - finished work has no report
  // left to be wrong about.
  const live = rows.filter(
    (r) => r.status !== "delivered" && r.status !== "closed" && r.status !== "cancelled",
  );

  return (
    <div className="flex flex-col gap-sm">
      {capture}
      {unreadable > 0 ? <Banner tone="warning" title={SHELL_TEXT.loadFailed} description={chinese ? `${unreadable} \u4e2a\u9879\u76ee\u660e\u7ec6\u672a\u8bfb\u53d6\uff0c\u672a\u53c2\u4e0e\u4ee5\u4e0b\u68c0\u67e5\u3002` : `${unreadable} project detail reads failed and are excluded from the checks below.`} /> : null}
      {rows.length > 0 || unreadable === 0 ? <DeliveryAdvicePanel
        advice={analyseDelivery(rows)}
        downgraded={live.filter((r) => worseThan(r.derived, r.reported)).length}
        liveCount={live.length}
        canWrite={
          can(session.authz, session.entitlement, "delivery.project.upsert", "ui").allowed
        }
        onReconcile={reconcileHealth}
      /> : null}
    </div>
  );
}
