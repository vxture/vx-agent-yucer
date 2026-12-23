import { ViewHeader } from "../../components/business-controls";
import { EmptyState, ViewLayout } from "@vxture/design-ui";
import { PageCrumbs } from "../../components/page-crumbs";
import { redirect } from "next/navigation";
import { resolveAppSession } from "../../lib/session";
import { getMessages } from "../../lib/i18n/server";
import { can } from "../../../authz/decide";
import { getAccountDetail, listAccounts } from "../../../domains/account/service";
import { PersonForm } from "../../components/person-form";
import { saveContact } from "../../account/actions";

// 新建/编辑联系人 - a page since 2026-09-05 (the consolidation ruling; see
// /catalog/new for the shape and why the gate redirects). The roster on the
// account page is display-only now and points here with its account in the
// URL; the account resolves server-side through its own gate.

export const dynamic = "force-dynamic";

export default async function NewContactPage({
  searchParams,
}: {
  searchParams: Promise<{ account?: string; back?: string; edit?: string; start?: string }>;
}) {
  const { account: accountId, back, edit, start } = await searchParams;
  const { ACCOUNT_TEXT, DOMAIN_LABEL, CONTACT_CREATION_TEXT } = await getMessages();
  const session = await resolveAppSession();
  if (!session) return null;
  // Unreachable: (app)/layout.tsx already renders the shared SignIn
  // screen and never mounts this page when there is no session. Kept
  // only because TypeScript needs it to narrow `session` below.
  if (!can(session.authz, session.entitlement, "account.contact.upsert", "ui").allowed) {
    redirect(accountId ? `/account/${accountId}` : "/account");
  }

  const ctx = { workspaceId: session.workspaceId, sub: session.user.sub, holder: session.authz, entitlement: session.entitlement, store: session.stores.account() };
  const [detail, choices] = await Promise.all([
    accountId ? getAccountDetail(ctx, accountId) : Promise.resolve(null),
    edit ? Promise.resolve(null) : listAccounts(ctx),
  ]);
  if (edit && (!detail?.ok || !detail.value.contacts.some(person => person.id === edit))) return <EmptyState title={CONTACT_CREATION_TEXT.unavailable}/>;
  const selected = detail?.ok ? detail.value : null;
  const accounts = choices?.ok ? choices.value.map(account => ({ id: account.id, name: account.name })) : selected ? [{ id: selected.account.id, name: selected.account.name }] : [];
  const doneHref = back && back.startsWith("/") && !back.startsWith("//") && !back.includes("\\") ? back : undefined;

  return (
    <ViewLayout>
      <PageCrumbs
        trail={[
    { label: DOMAIN_LABEL.account, href: "/account" },
    ...(selected ? [{ label: selected.account.name, href: `/account/${selected.account.id}` }] : []),
  ]}
        current={ACCOUNT_TEXT.contactNew}
      />
      <ViewHeader
        title={edit ? ACCOUNT_TEXT.contactFormTitle(selected!.account.name) : ACCOUNT_TEXT.contactNew}
        help={ACCOUNT_TEXT.contactFormWhy}
      />
      <PersonForm
        key={edit ?? start ?? accountId ?? "new"}
        accountId={selected?.account.id}
        accounts={accounts}
        rows={selected?.contacts ?? []}
        canAssist={!edit && can(session.authz, session.entitlement, "copilot.ask", "ui").allowed}
        draftScope={`${session.workspaceId}:${session.user.sub}`}
        statusLabel={ACCOUNT_TEXT.contactStatusLabel}
        doneHref={doneHref}
        onSave={saveContact}
        initialId={edit}
      />
    </ViewLayout>
  );
}
