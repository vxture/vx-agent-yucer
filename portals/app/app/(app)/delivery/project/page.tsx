import { ViewHeader } from "../../components/business-controls";
import { Card, EmptyState } from "@vxture/design-ui";
import { DetailPageTemplate } from "../../../framework/page-templates";
import { PageCrumbs } from "../../components/page-crumbs";
import { redirect } from "next/navigation";
import { resolveAppSession } from "../../lib/session";
import { getMessages } from "../../lib/i18n/server";
import { resolveLocale } from "../../lib/i18n/locale";
import { loadFailureText } from "../../lib/load-failure";
import { can } from "../../../authz/decide";
import { getCatalogStore, getDeliveryStore } from "../../../domains/shared/registry";
import { listProjects } from "../../../domains/delivery/service";
import { listAccounts } from "../../../domains/account/service";
import { listPipeline } from "../../../domains/pipeline/service";
import { pricingPolicy } from "../../../domains/catalog/service";
import { ProjectCreationForm } from "../../components/project-creation-form";
import { isProjectCreationPage } from "../../lib/project-creation";
import { ProjectForm } from "../../components/project-form";
import { createNativeProjectAction, createProjectAction, saveProject } from "./actions";

// 新建 / 修改项目 - the project's own form. A project could not be created in
// the product, only read. ?id=X edits that project (number, customer and deal
// lock); a delivered, closed or cancelled one is a record and is not offered for
// edit. ?account=X presets the customer. One gate for both: delivery.project.upsert.

export const dynamic = "force-dynamic";

const dayOf = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);

export default async function ProjectFormPage({
  searchParams,
}: {
  readonly searchParams: Promise<{ id?: string; account?: string; opportunity?: string; start?: string; xyTask?: string; xyForm?: string }>;
}) {
  const { DOMAIN_LABEL, DELIVERY_TEXT, LOAD_ERROR, SHELL_TEXT } = await getMessages();
  const zh = await resolveLocale() === "zh-CN";
  const session = await resolveAppSession();
  if (!session) return null;
  if (!can(session.authz, session.entitlement, "delivery.project.upsert", "ui").allowed) redirect("/delivery");

  const base = {
    workspaceId: session.workspaceId,
    sub: session.user.sub,
    holder: session.authz,
    entitlement: session.entitlement,
  };
  const query = await searchParams;
  if (isProjectCreationPage("/delivery/project", { has: key => Object.hasOwn(query, key) })) {
    const { PROJECT_CREATION_TEXT: T } = await getMessages();
    const [accounts, deals, policy] = await Promise.all([
      listAccounts({ ...base, store: session.stores.account() }),
      listPipeline({ ...base, store: session.stores.pipeline() }, { includeClosed: true }),
      pricingPolicy({ ...base, store: getCatalogStore() }),
    ]);
    if (!accounts.ok) return <EmptyState title={T.unavailable}/>;
    const allowed = new Set(accounts.value.map(a => a.id));
    const opportunities = deals.ok ? deals.value.filter(d => allowed.has(d.accountId)).map(d => ({ id:d.id, name:d.name, accountId:d.accountId })) : [];
    const opportunity = opportunities.find(d => d.id === query.opportunity && (!query.account || d.accountId === query.account));
    const account = accounts.value.find(a => a.id === (query.account ?? opportunity?.accountId));
    return <DetailPageTemplate><PageCrumbs trail={[{label:DOMAIN_LABEL.delivery,href:"/delivery"}]} current={DELIVERY_TEXT.newProjectTitle}/><ViewHeader title={DELIVERY_TEXT.newProjectTitle} help={T.hint}/>
      <ProjectCreationForm key={`${session.workspaceId}:${session.user.sub}:${query.start ?? account?.id ?? "new"}`} accounts={accounts.value.map(a=>({id:a.id,name:a.name}))} opportunities={opportunities} defaultCurrency={policy.ok?policy.value.defaultCurrency:"CNY"} initialAccountId={account?.id} initialOpportunityId={opportunity?.id} scope={`${session.workspaceId}:${session.user.sub}`} canAssist={can(session.authz,session.entitlement,"copilot.ask","ui").allowed} onCreate={createNativeProjectAction}/></DetailPageTemplate>;
  }
  const [projects, accounts, deals, policy] = await Promise.all([
    listProjects({ ...base, store: getDeliveryStore() }, {}),
    listAccounts({ ...base, store: session.stores.account() }),
    listPipeline({ ...base, store: session.stores.pipeline() }, {}),
    pricingPolicy({ ...base, store: getCatalogStore() }),
  ]);
  const rows = projects.ok ? projects.value : [];
  const accountRows = accounts.ok ? accounts.value : [];
  const { id, account } = await searchParams;
  const editRequested = id !== undefined;
  const found = editRequested ? rows.find((p) => p.id === id) : undefined;
  const editable = found && !["delivered", "closed", "cancelled"].includes(found.status) ? found : undefined;
  const title = editRequested ? DELIVERY_TEXT.editProjectTitle : DELIVERY_TEXT.newProjectTitle;
  const issue = !projects.ok
    ? { title: SHELL_TEXT.loadFailed, description: loadFailureText(projects.violations, LOAD_ERROR) }
    : editRequested && !found
      ? { title: zh ? "\u9879\u76ee\u4e0d\u53ef\u7528" : "Project unavailable", description: zh ? "\u672a\u627e\u5230\u53ef\u7f16\u8f91\u7684\u9879\u76ee\uff0c\u8bf7\u8fd4\u56de\u4ea4\u4ed8\u6e05\u5355\u91cd\u65b0\u9009\u62e9\u3002" : "No editable project was found. Return to the delivery list and select a project." }
      : editRequested && !editable
        ? { title: zh ? "\u9879\u76ee\u5df2\u7ed3\u675f" : "Project has ended", description: zh ? "\u5df2\u4ea4\u4ed8\u3001\u5173\u95ed\u6216\u53d6\u6d88\u7684\u9879\u76ee\u4e0d\u80fd\u5728\u6b64\u4fee\u6539\u3002" : "Delivered, closed and cancelled projects cannot be edited here." }
        : undefined;

  return (
    <DetailPageTemplate>
      <PageCrumbs
        trail={[{ label: DOMAIN_LABEL.delivery, href: "/delivery" }]}
        current={title}
      />
      <ViewHeader
        title={title}
        help={editRequested ? DELIVERY_TEXT.editProjectWhy : DELIVERY_TEXT.newProjectWhy}
      />
      <Card className="min-w-0 p-lg">
      {issue ? <EmptyState title={issue.title} description={issue.description} /> : <ProjectForm
        key={editable ? editable.id : "new"}
        existingNos={rows.map((p) => p.projectNo)}
        accounts={accountRows.map((a) => ({ id: a.id, name: a.name }))}
        deals={(deals.ok ? deals.value : []).map((d) => ({ id: d.id, name: d.name, accountId: d.accountId }))}
        defaultCurrency={policy.ok ? policy.value.defaultCurrency : "CNY"}
        presetAccountId={account && accountRows.some((a) => a.id === account) ? account : undefined}
        initial={
          editable
            ? {
                id: editable.id,
                projectNo: editable.projectNo,
                name: editable.name,
                accountName: accountRows.find((a) => a.id === editable.accountId)?.name ?? "",
                managerSub: editable.managerSub,
                contractAmount: editable.contractAmount?.amount ?? null,
                currency: editable.currency,
                endsAt: dayOf(editable.endsAt),
                engagementType: editable.engagementType,
              }
            : undefined
        }
        onCreate={createProjectAction}
        onSave={saveProject}
      />}
      </Card>
    </DetailPageTemplate>
  );
}
