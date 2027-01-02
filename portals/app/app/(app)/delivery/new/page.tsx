import { MilestoneCreationForm } from "../../components/milestone-creation-form";
import { isMilestoneCreationPage } from "../../lib/milestone-creation";
import { milestoneCreationChoices } from "../../../domains/delivery/native-milestone-service";
import { ViewHeader } from "../../components/business-controls";
import { EmptyState } from "@vxture/design-ui";
import { FormPageTemplate } from "../../../framework/page-templates";
import { PageCrumbs } from "../../components/page-crumbs";
import { redirect } from "next/navigation";
import { resolveAppSession } from "../../lib/session";
import { getMessages } from "../../lib/i18n/server";
import { can } from "../../../authz/decide";
import { getDeliveryStore } from "../../../domains/shared/registry";
import { listProjects, projectView } from "../../../domains/delivery/service";
import { MilestoneForm } from "../../components/milestone-form";
import { createNativeMilestoneAction, deleteMilestone, saveMilestone } from "../actions";

// 录入里程碑 - a page since 2026-09-05 (owner ruling; see /catalog/new for the
// shape and why the gate redirects). Milestones are read per project through
// projectView, the same gated path the list page uses.

export const dynamic = "force-dynamic";

export default async function NewMilestonePage({
  searchParams,
}: {
  readonly searchParams: Promise<{ project?: string; edit?: string; xyTask?: string; xyForm?: string; start?: string }>;
}) {
  const { DELIVERY_TEXT, DOMAIN_LABEL } = await getMessages();
  const session = await resolveAppSession();
  if (!session) return null;
  // Unreachable: (app)/layout.tsx already renders the shared SignIn
  // screen and never mounts this page when there is no session. Kept
  // only because TypeScript needs it to narrow `session` below.
  if (!can(session.authz, session.entitlement, "delivery.milestone.upsert", "ui").allowed) {
    redirect("/delivery");
  }

  const ctx = {
    workspaceId: session.workspaceId,
    sub: session.user.sub,
    holder: session.authz,
    entitlement: session.entitlement,
    store: getDeliveryStore(),
  };
  const query = await searchParams;
  if (isMilestoneCreationPage("/delivery/new", { has: key => Object.hasOwn(query, key) })) {
    const { MILESTONE_CREATION_TEXT: T } = await getMessages();
    const choices = await milestoneCreationChoices(ctx);
    if (!choices.ok) return <EmptyState title={T.unavailable}/>;
    const initialProjectId = choices.value.find(p => p.id === query.project)?.id;
    return <FormPageTemplate><PageCrumbs trail={[{ label: DOMAIN_LABEL.delivery, href: "/delivery" }]} current={T.title}/><ViewHeader title={T.title} help={T.hint}/>
      <MilestoneCreationForm key={`${session.workspaceId}:${session.user.sub}:${query.start ?? initialProjectId ?? "new"}`} projects={choices.value} initialProjectId={initialProjectId} scope={`${session.workspaceId}:${session.user.sub}`} canAssist={can(session.authz, session.entitlement, "copilot.ask", "ui").allowed} onCreate={createNativeMilestoneAction}/></FormPageTemplate>;
  }
  const projects = await listProjects(ctx, {});
  const rows = projects.ok ? projects.value : [];

  // NAME AND DATE COME TOO, not just the key. The form needs to know whether
  // the gate at this (project, sequence) already exists AND whether the values
  // being typed move it - moving a committed gate needs a reason, and asking
  // for one only when the plan actually differs is the difference between a
  // rule and a nuisance.
  const milestones: {
    projectId: string;
    sequence: number;
    name: string;
    dueAt: string | null;
    status: string;
    completedAt: string | null;
    acceptedBy: string | null;
    acceptedAt: string | null;
  }[] = [];
  for (const p of rows) {
    const view = await projectView(ctx, p.id);
    if (!view.ok) continue;
    for (const m of view.value.milestones) {
      milestones.push({
        projectId: p.id,
        sequence: m.sequence,
        name: m.name,
        // Same yyyy-mm-dd the date input speaks, so the comparison is between
        // two strings of one shape rather than a Date against a form value.
        dueAt: m.dueAt ? m.dueAt.toISOString().slice(0, 10) : null,
        // THE WHOLE GATE, not the half the reason field compares. An edit form
        // that loads only the fields it asks about writes DEFAULTS over the
        // rest - the first edit through this page reset a gate from 进行中 back
        // to 未开始 because the status select still held its initial value.
        status: m.status,
        completedAt: m.completedAt ? m.completedAt.toISOString().slice(0, 10) : null,
        acceptedBy: m.acceptance?.by ?? null,
        acceptedAt: m.acceptance ? m.acceptance.at.toISOString().slice(0, 10) : null,
      });
    }
  }

  return (
    <FormPageTemplate>
      <PageCrumbs
        trail={[{ label: DOMAIN_LABEL.delivery, href: "/delivery" }]}
        current={DELIVERY_TEXT.milestonesTitle}
      />
      <ViewHeader title={DELIVERY_TEXT.milestonesTitle} help={DELIVERY_TEXT.milestonesWhy} />
      <MilestoneForm
        initialProjectId={(await searchParams).project}
        milestones={milestones}
        projects={rows.map((p) => ({ id: p.id, name: p.name, status: p.status }))}
        onSave={saveMilestone}
        onDelete={deleteMilestone}
      />
    </FormPageTemplate>
  );
}
