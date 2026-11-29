import { ViewHeader } from "../../components/business-controls";
import { EmptyState, ViewLayout } from "@vxture/design-ui";
import { PageCrumbs } from "../../components/page-crumbs";
import { redirect } from "next/navigation";
import { resolveAppSession } from "../../lib/session";
import { getMessages } from "../../lib/i18n/server";
import { can } from "../../../authz/decide";
import { listCampaigns } from "../../../domains/strategy/service";
import { getStrategyStore } from "../../../domains/shared/registry";
import { listAccounts } from "../../../domains/account/service";
import { LeadForm } from "../../components/lead-form";
import { saveLead } from "../assign-actions";

// 添加线索 - a lead nobody's signal produced.
//
// 智探 IS ONE SOURCE, NOT THE ONLY ONE (owner, 2026-09-06). A lead from an
// exhibition, a phone call or a referral has no signal behind it, and until
// this page the only way a lead could exist was `promoteSignal` - so a real
// enquiry could not be written down unless the machine had found it first.

export const dynamic = "force-dynamic";

export default async function NewLeadPage({ searchParams }: { readonly searchParams: Promise<{ campaign?: string }> }) {
  const { DOMAIN_LABEL, LEAD_TEXT } = await getMessages();
  const session = await resolveAppSession();
  if (!session) return null;
  // Unreachable: (app)/layout.tsx already renders the shared SignIn
  // screen and never mounts this page when there is no session. Kept
  // only because TypeScript needs it to narrow `session` below.
  if (!can(session.authz, session.entitlement, "signal.lead.upsert", "ui").allowed) {
    redirect("/lead");
  }

  const { campaign: campaignId } = await searchParams;
  let campaign: { id: string; name: string } | undefined;
  if (campaignId) {
    const result = await listCampaigns({ workspaceId: session.workspaceId, sub: session.user.sub,
      holder: session.authz, entitlement: session.entitlement, store: getStrategyStore() });
    const found = result.ok ? result.value.find(c => c.id === campaignId && c.status !== "draft" && c.status !== "cancelled") : null;
    if (!found) return <EmptyState title={LEAD_TEXT.sourceUnavailable} />;
    campaign = { id: found.id, name: found.name };
  }
  const accounts = await listAccounts({
    workspaceId: session.workspaceId,
    sub: session.user.sub,
    holder: session.authz,
    entitlement: session.entitlement,
    store: session.stores.account(),
  });

  return (
    <ViewLayout>
      <PageCrumbs
        trail={[{ label: DOMAIN_LABEL.lead, href: "/lead" }]}
        current={LEAD_TEXT.addLead}
      />
      <ViewHeader title={LEAD_TEXT.addLead} help={LEAD_TEXT.addLeadWhy} />
      <LeadForm
        canCreateAccount={can(session.authz, session.entitlement, "account.upsert", "ui").allowed}
        campaign={campaign}
        accounts={(accounts.ok ? accounts.value : []).map((a) => ({ id: a.id, name: a.name }))}
        onSave={saveLead}
      />
    </ViewLayout>
  );
}
