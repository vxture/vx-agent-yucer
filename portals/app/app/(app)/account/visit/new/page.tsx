import { redirect } from "next/navigation";
import { EmptyState } from "@vxture/design-ui";
import { FormPageTemplate } from "../../../../framework/page-templates";
import { ViewHeader } from "../../../components/business-controls";
import { PageCrumbs } from "../../../components/page-crumbs";
import { VisitCreationForm } from "../../../components/visit-creation-form";
import { resolveAppSession } from "../../../lib/session";
import { getMessages } from "../../../lib/i18n/server";
import { can } from "../../../../authz/decide";
import { listAccounts } from "../../../../domains/account/service";
import { VISIT_UUID } from "../../../../domains/account/lib/visit";
export const dynamic = "force-dynamic";
export default async function NewVisitPage({ searchParams }: { searchParams: Promise<{ account?: string; opportunity?: string; start?: string }> }) {
  const query = await searchParams, session = await resolveAppSession();
  if (!session) return null;
  const { VISIT_CREATION_TEXT: T, DOMAIN_LABEL } = await getMessages();
  if (!can(session.authz, session.entitlement, "account.interaction.record", "ui").allowed) redirect("/account");
  const result = await listAccounts({ workspaceId: session.workspaceId, sub: session.user.sub, holder: session.authz, entitlement: session.entitlement, store: session.stores.account() });
  if (!result.ok) return <EmptyState title={T.unavailable}/>;
  const accounts = result.value.map(a => ({ id: a.id, name: a.name }));
  // Only an explicit current opportunity is read. No histories, rosters or reports.
  const candidate = query.opportunity && VISIT_UUID.test(query.opportunity) && can(session.authz, session.entitlement, "pipeline.view", "data").allowed
    ? await session.stores.pipeline().getOpportunity(session.workspaceId, query.opportunity) : null;
  const opportunity = candidate && candidate.workspaceId === session.workspaceId && accounts.some(a => a.id === candidate.accountId) && (!query.account || candidate.accountId === query.account)
    ? { id: candidate.id, accountId: candidate.accountId, name: candidate.name } : undefined;
  const accountId = accounts.find(a => a.id === (query.account ?? opportunity?.accountId))?.id;
  return <FormPageTemplate><PageCrumbs trail={[{ label: DOMAIN_LABEL.account, href: "/account" }]} current={T.title}/><ViewHeader title={T.title} help={T.draftHint}/>
    <VisitCreationForm key={`${session.workspaceId}:${session.user.sub}:${query.start ?? accountId ?? "new"}`} accounts={accounts} initialAccountId={accountId} initialOpportunity={opportunity}
      draftScope={`${session.workspaceId}:${session.user.sub}`} canAssist={can(session.authz, session.entitlement, "copilot.ask", "ui").allowed}/>
  </FormPageTemplate>;
}
