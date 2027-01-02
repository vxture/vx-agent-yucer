import type { ReactNode } from "react";
import { ViewHeader } from "../../components/business-controls";
import { Card, CardContent, EmptyState } from "@vxture/design-ui";
import { DetailPageTemplate } from "../../../framework/page-templates";
import { PageCrumbs } from "../../components/page-crumbs";
import { redirect } from "next/navigation";
import { resolveAppSession } from "../../lib/session";
import { getMessages } from "../../lib/i18n/server";
import { can } from "../../../authz/decide";
import { getDeliveryStore } from "../../../domains/shared/registry";
import { projectView } from "../../../domains/delivery/service";
import { isInstalmentCreationPage } from "../../lib/instalment-creation";
import { instalmentCreationChoices } from "../../../domains/delivery/native-instalment-service";
import { LegacyInstalmentForm } from "../../components/legacy-instalment-form";
import { InstalmentForm } from "../../components/instalment-form";
import { readCollectionProjects } from "../../lib/collection-read";
import { loadFailureText } from "../../lib/load-failure";
import { createInstalmentAction, createNativeInstalmentAction } from "./actions";

export const dynamic = "force-dynamic";

export default async function NewInstalmentPage({ searchParams }: {
  readonly searchParams: Promise<{ project?: string; account?: string; start?: string; xyTask?: string; xyForm?: string }>;
}) {
  const scope = await searchParams;
  const { DOMAIN_LABEL, DELIVERY_TEXT, SHELL_TEXT, LOAD_ERROR } = await getMessages();
  const session = await resolveAppSession();
  if (!session) return null;
  const query = new URLSearchParams();
  if (scope.account !== undefined) query.set("account", scope.account);
  if (scope.project !== undefined) query.set("project", scope.project);
  const returnHref = `/collection${query.size ? `?${query}` : ""}`;
  if (!can(session.authz, session.entitlement, "delivery.revenue.upsert", "ui").allowed) redirect(returnHref);
  const ctx = {
    workspaceId: session.workspaceId, sub: session.user.sub, holder: session.authz,
    entitlement: session.entitlement, store: getDeliveryStore(),
  };

  const render = (body: ReactNode) => <DetailPageTemplate>
    <PageCrumbs trail={[{ label: DOMAIN_LABEL.collection, href: returnHref }]} current={DELIVERY_TEXT.newInstalment} />
    <ViewHeader title={DELIVERY_TEXT.newInstalment} help={DELIVERY_TEXT.instalmentWhy} />
    {body}
  </DetailPageTemplate>;
  const failure = (violations: readonly { code: string }[]) => render(
    <Card><CardContent><EmptyState title={SHELL_TEXT.loadFailed}
      description={loadFailureText(violations, LOAD_ERROR)} /></CardContent></Card>);
  if (isInstalmentCreationPage("/collection/instalment", { has: key => Object.hasOwn(scope, key) })) {
    const choices = await instalmentCreationChoices(ctx, { ...ctx, store: session.stores.account() }, scope);
    if (!choices.ok) return failure(choices.violations);
    return render(<InstalmentForm key={`${session.workspaceId}:${session.user.sub}:${scope.start ?? scope.project ?? "new"}`} choices={choices.value} initialProjectId={scope.project} scope={`${session.workspaceId}:${session.user.sub}`} accountId={scope.account} returnHref={returnHref} scopeLabel={choices.value.accountName ? DELIVERY_TEXT.collectOnlyAccount(choices.value.accountName) : undefined} canAssist={can(session.authz, session.entitlement, "copilot.ask", "ui").allowed} onCreate={createNativeInstalmentAction}/>);
  }
  const projects = await readCollectionProjects(ctx, { ...ctx, store: session.stores.account() }, scope);
  if (!projects.ok) return failure(projects.violations);
  const open = projects.value.projects.filter(project => project.status !== "closed" && project.status !== "cancelled");
  // An explicitly requested project cannot silently become an unrelated blank form.
  if (scope.project !== undefined && open.length === 0) return failure([{ code: "not_found" }]);
  const gates: { id: string; projectId: string; name: string; sequence: number }[] = [];
  try {
    for (const project of open) {
      const view = await projectView(ctx, project.id);
      if (!view.ok) return failure(view.violations);
      for (const gate of view.value.milestones) gates.push({
        id: gate.id, projectId: project.id, name: gate.name, sequence: gate.sequence,
      });
    }
  } catch { return failure([{ code: "read_failed" }]); }
  return render(<LegacyInstalmentForm
    projects={open.map(project => ({ id: project.id, name: project.name, currency: project.currency }))}
    milestones={gates} initialProjectId={scope.project} returnHref={returnHref}
    scopeLabel={projects.value.account ? DELIVERY_TEXT.collectOnlyAccount(projects.value.account.name) : undefined}
    onCreate={createInstalmentAction} />);
}
