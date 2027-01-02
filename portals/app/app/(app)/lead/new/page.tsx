import { ViewHeader } from "../../components/business-controls";
import { EmptyState } from "@vxture/design-ui";
import { FormPageTemplate } from "../../../framework/page-templates";
import { PageCrumbs } from "../../components/page-crumbs";
import { redirect } from "next/navigation";
import { resolveAppSession } from "../../lib/session";
import { getMessages } from "../../lib/i18n/server";
import { can } from "../../../authz/decide";
import { listCampaigns } from "../../../domains/strategy/service";
import { getStrategyStore } from "../../../domains/shared/registry";
import { listAccounts } from "../../../domains/account/service";
import { LeadForm } from "../../components/lead-form";
import { listLeads } from "../../../domains/signal/service";
import { editLeadDetails } from "../../signal/lead-actions";
import { saveLead } from "../assign-actions";

// 添加线索 - a lead nobody's signal produced.
//
// 智探 IS ONE SOURCE, NOT THE ONLY ONE (owner, 2026-09-06). A lead from an
// exhibition, a phone call or a referral has no signal behind it, and until
// this page the only way a lead could exist was `promoteSignal` - so a real
// enquiry could not be written down unless the machine had found it first.

export const dynamic = "force-dynamic";

export default async function NewLeadPage({ searchParams }: { readonly searchParams: Promise<{ campaign?: string; id?: string; start?: string }> }) {
  const { DOMAIN_LABEL, LEAD_TEXT, LEAD_WORKSPACE_TEXT } = await getMessages();
  const session = await resolveAppSession();
  if (!session) return null;
  // Unreachable: (app)/layout.tsx already renders the shared SignIn
  // screen and never mounts this page when there is no session. Kept
  // only because TypeScript needs it to narrow `session` below.
  if (!can(session.authz, session.entitlement, "signal.lead.upsert", "ui").allowed) {
    redirect("/lead");
  }

  const { campaign: requestedCampaign, id, start } = await searchParams;
  const base={workspaceId:session.workspaceId,sub:session.user.sub,holder:session.authz,entitlement:session.entitlement};
  const leads = id ? await listLeads({...base,store:session.stores.signal()}) : null;
  const existing = leads?.ok ? leads.value.find(l=>l.id===id) : null;
  if (id && (!existing || ["converted","disqualified"].includes(existing.status))) return <EmptyState title={LEAD_TEXT.sourceUnavailable}/>;
  const campaignId = existing?.campaignId ?? requestedCampaign;
  const [campaignRows, accounts] = await Promise.all([
    listCampaigns({...base,store:getStrategyStore()}),
    listAccounts({...base,store:session.stores.account()}),
  ]);
  const campaigns=campaignRows.ok?campaignRows.value.filter(c=>c.status!=="draft" && c.status!=="cancelled").map(c=>({id:c.id,name:c.name})):[];
  let campaign: { id: string; name: string } | undefined;
  if (campaignId) {
    const found = campaignRows.ok ? campaignRows.value.find(c => c.id === campaignId && (existing || c.status !== "draft" && c.status !== "cancelled")) : null;
    if (!found) return <EmptyState title={LEAD_TEXT.sourceUnavailable} />;
    campaign = { id: found.id, name: found.name };
  }
  return (
    <FormPageTemplate>
      <PageCrumbs
        trail={[{ label: DOMAIN_LABEL.lead, href: "/lead" }]}
        current={existing?LEAD_WORKSPACE_TEXT.edit:LEAD_TEXT.addLead}
      />
      <ViewHeader title={existing?LEAD_WORKSPACE_TEXT.edit:LEAD_TEXT.addLead} help={LEAD_TEXT.addLeadWhy} />
      <LeadForm
        key={existing?.id ?? start ?? "new"}
        draftScope={`${session.workspaceId}:${session.user.sub}`}
        canAssist={can(session.authz, session.entitlement, "copilot.ask", "ui").allowed}
        initial={existing?{id:existing.id,companyName:existing.companyName,contactName:existing.contactName,subject:existing.subject??"",summary:existing.summary??"",accountId:existing.accountId,ownerSub:existing.ownerSub,contactId:existing.contactId??null,nextFollowUpOn:existing.nextFollowUpOn??null}:undefined}
        campaigns={campaigns}
        canCreateAccount={can(session.authz, session.entitlement, "account.upsert", "ui").allowed}
        campaign={campaign}
        accounts={(accounts.ok ? accounts.value : []).map((a) => ({ id: a.id, name: a.name }))}
        onSave={existing?editLeadDetails.bind(null,existing.id):saveLead}
      />
    </FormPageTemplate>
  );
}
