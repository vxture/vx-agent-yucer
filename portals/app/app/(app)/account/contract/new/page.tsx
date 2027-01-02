import { redirect } from "next/navigation";
import { EmptyState } from "@vxture/design-ui";
import { FormPageTemplate } from "../../../../framework/page-templates";
import { ViewHeader } from "../../../components/business-controls";
import { PageCrumbs } from "../../../components/page-crumbs";
import { ContractCreationForm } from "../../../components/contract-creation-form";
import { resolveAppSession } from "../../../lib/session";
import { getMessages } from "../../../lib/i18n/server";
import { can } from "../../../../authz/decide";
import { listAccounts } from "../../../../domains/account/service";
import { listPipeline } from "../../../../domains/pipeline/service";
import { createContractAction } from "../../contract-actions";
export const dynamic = "force-dynamic";
export default async function NewContractPage({ searchParams }: { readonly searchParams: Promise<{ account?: string; opportunity?: string; start?: string }> }) {
  const session = await resolveAppSession(); if (!session) return null;
  const query = await searchParams, { CONTRACT_CREATION_TEXT: T, DOMAIN_LABEL } = await getMessages();
  if (!can(session.authz, session.entitlement, "delivery.contract.upsert", "ui").allowed) redirect("/account");
  const ctx = { workspaceId: session.workspaceId, sub: session.user.sub, holder: session.authz, entitlement: session.entitlement };
  const [accounts, deals] = await Promise.all([listAccounts({ ...ctx, store: session.stores.account() }), listPipeline({ ...ctx, store: session.stores.pipeline() }, { includeClosed: true })]);
  if (!accounts.ok) return <EmptyState title={T.unavailable} />;
  const allowed = new Set(accounts.value.map(a => a.id));
  const opportunities = deals.ok ? deals.value.filter(o => allowed.has(o.accountId)).map(o => ({ id: o.id, accountId: o.accountId, name: o.name })) : [];
  const opportunity = opportunities.find(o => o.id === query.opportunity && (!query.account || o.accountId === query.account));
  const account = accounts.value.find(a => a.id === (query.account ?? opportunity?.accountId));
  return <FormPageTemplate><PageCrumbs trail={[{ label: DOMAIN_LABEL.account, href: "/account" }]} current={T.title} /><ViewHeader title={T.title} help={T.hint} /><ContractCreationForm key={`${session.workspaceId}:${session.user.sub}:${query.start ?? account?.id ?? "new"}`} accounts={accounts.value.map(a => ({ id: a.id, name: a.name }))} opportunities={opportunities} initialAccountId={account?.id} initialOpportunityId={opportunity?.id} scope={`${session.workspaceId}:${session.user.sub}`} canAssist={can(session.authz, session.entitlement, "copilot.ask", "ui").allowed} onCreate={createContractAction} /></FormPageTemplate>;
}
