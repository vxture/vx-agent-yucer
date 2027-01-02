import { ViewHeader } from "../../components/business-controls";
import { EmptyState } from "@vxture/design-ui";
import { SettingsPageTemplate } from "../../../framework/page-templates";
import { PageCrumbs } from "../../components/page-crumbs";
import { resolveAppSession } from "../../lib/session";
import { getMessages } from "../../lib/i18n/server";
import { can } from "../../../authz/decide";
import { getAuthzStore } from "../../../authz/store";
import { memberIdLine } from "../../../authz/member-profile";
import { listWorkspaceMembers } from "../../../authz/admin";
import { ScopeTable } from "../../components/scope-table";
import { loadFailureText } from "../../lib/load-failure";
import { Tag } from "../../components/tag";

// 数据范围 - who sees which rows, across everyone at once.
//
// SPLIT OUT OF 成员与角色 on 2026-09-08 (owner: 一个条目一件事). That page
// answered four questions - who is in, what role they hold, what a role means,
// and what they may see - and the last two had no surface of their own, so
// "why can 张三 not see this deal" was answered by reading a column in a table
// about something else.

export const dynamic = "force-dynamic";

export default async function ScopePage() {
  const { ADMIN_PAGE_TEXT, ADMIN_TEXT, DOMAIN_LABEL, LOAD_ERROR, SHELL_TEXT, PAGE_BRIEF } = await getMessages();
  const session = await resolveAppSession();
  if (!session) return null;
  // Unreachable: (app)/layout.tsx already renders the shared SignIn
  // screen and never mounts this page when there is no session. Kept
  // only because TypeScript needs it to narrow `session` below.
  if (!can(session.authz, session.entitlement, "admin.member.view", "ui").allowed) {
    return (
      <EmptyState title={ADMIN_TEXT.emptyTitle} description={ADMIN_TEXT.emptyDescription} />
    );
  }

  const members = await listWorkspaceMembers({
    workspaceId: session.workspaceId, orgId: session.user.activeOrg,
    sub: session.user.sub,
    holder: session.authz,
    entitlement: session.entitlement,
    store: getAuthzStore(),
  });
  if (!members.ok) {
    return (
      <EmptyState
        title={SHELL_TEXT.loadFailed}
        description={loadFailureText(members.violations, LOAD_ERROR)}
      />
    );
  }

  const rows = members.value.map((m) => ({
    sub: m.sub,
    name: m.displayName ?? m.sub,
    idLine: memberIdLine(m),
    scope: m.scope,
    territories: m.territoryIds.length,
    active: m.status === "active",
  }));

  return (
    <SettingsPageTemplate>
      <PageCrumbs
        trail={[{ label: ADMIN_TEXT.title, href: "/admin" }]}
        current={DOMAIN_LABEL.scope}
      />
      <ViewHeader
        divider
        icon="eye"
        title={ADMIN_PAGE_TEXT.scopeTitle}
        help={PAGE_BRIEF.adminScope}
        secondary={
          <Tag tone="info">{ADMIN_PAGE_TEXT.scopeCount(rows.length)}</Tag>
        }
      />
      <ScopeTable rows={rows} />
    </SettingsPageTemplate>
  );
}
