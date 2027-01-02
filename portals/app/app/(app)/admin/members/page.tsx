import { NewEntryLink } from "../../components/form-page";
import { ViewHeader } from "../../components/business-controls";
import { EmptyState } from "@vxture/design-ui";
import { SettingsPageTemplate } from "../../../framework/page-templates";
import { PageCrumbs } from "../../components/page-crumbs";
import { resolveAppSession } from "../../lib/session";
import { can } from "../../../authz/decide";
import { getAuthzStore } from "../../../authz/store";
import { memberIdLine } from "../../../authz/member-profile";
import { listWorkspaceMembers } from "../../../authz/admin";
import { listRoles } from "../../../authz/roles";
import { MemberPanel, type MemberRow } from "../../components/member-panel";
import { listOrgMembers, listOrgUnits, listTerritories } from "../../../domains/planning/service";
import { getPlanningStore } from "../../../domains/shared/registry";
import { consoleMembersUrl } from "../../lib/console-url";
import { getMessages } from "../../lib/i18n/server";
import { loadFailureText } from "../../lib/load-failure";
import { Tag } from "../../components/tag";

// 成员管理 - the roster. DISPLAY ONLY (owner, 2026-09-10: 展示信息和编辑、新建
// 混合在一个页面，大bug): this page states who is here; 成员配置 in the row
// menu leads to /admin/members/[id], where roles, unit and scope are set;
// 停用 / 恢复在岗 / 转交客户 are row operations behind their confirmations.
//
// TWO VIEWS (owner, 2026-09-10: 提供清单视图、组织视图): the roster as a
// table, and the same people laid out under the organisation's units -
// names only. The panel switches; this page supplies both the rows and the
// unit tree they are placed in (several units per person since 0053).
//
// The platform product roster supplies current authorized people, including
// those who have not signed in yet. Product roles, units and data scopes remain
// local; inviting and application authorization remain platform operations.

export const dynamic = "force-dynamic";

export default async function MembersPage() {
  const { ADMIN_TEXT, DOMAIN_LABEL, LOAD_ERROR, MEMBER_TEXT, SHELL_TEXT, PAGE_BRIEF } = await getMessages();
  const session = await resolveAppSession();
  if (!session) return null;
  // Unreachable: (app)/layout.tsx already renders the shared SignIn
  // screen and never mounts this page when there is no session. Kept
  // only because TypeScript needs it to narrow `session` below.
  const base = { workspaceId: session.workspaceId, orgId: session.user.activeOrg, sub: session.user.sub, holder: session.authz, entitlement: session.entitlement };
  const authz = { ...base, store: getAuthzStore() };
  const planning = { ...base, store: getPlanningStore() };
  const [result, roles, units, placements, territories] = await Promise.all([
    listWorkspaceMembers(authz),
    listRoles(authz),
    listOrgUnits(planning),
    listOrgMembers(planning),
    listTerritories(planning),
  ]);
  if (!result.ok) {
    return <EmptyState title={SHELL_TEXT.loadFailed} description={loadFailureText(result.violations, LOAD_ERROR)} />;
  }
  // Names, in the workspace's own words (0046): a tenant who renamed 销售经理
  // sees their word.
  const roleOf = new Map((roles.ok ? roles.value : []).map((r) => [r.code, { code: r.code, name: r.name, admin: r.permissions.includes("admin.manage") }]));
  const unitName = new Map((units.ok ? units.value : []).map((u) => [u.id, u.name]));
  const worked = territories.ok ? territories.value : [];
  const territoryName = new Map(worked.map((t) => [t.id, t.name]));
  const placed = placements.ok ? placements.value : new Map<string, string[]>();
  const rows: MemberRow[] = result.value.map((m) => ({
    memberId: m.memberId,
    sub: m.sub,
    name: m.displayName ?? m.sub,
    idLine: memberIdLine(m),
    picture: m.pictureUrl,
    roles: m.roles.map((code) => roleOf.get(code) ?? { code, name: code, admin: false }),
    status: m.status,
    // Several since 0053, in tree order; a unit the tree no longer has keeps
    // its id on the row rather than vanishing (the FK CASCADEs, so it is rare).
    units: (placed.get(m.sub) ?? []).map((id) => ({ id, name: unitName.get(id) ?? id })),
    scope: m.scope,
    territories: m.territoryIds.map((id) => territoryName.get(id)).filter((x): x is string => Boolean(x)),
  }));
  // Viewing and changing are separate actions on purpose: the list is useful
  // to anyone who can see it, and only an administrator gets the controls.
  const canManage = can(session.authz, session.entitlement, "admin.member.role.assign", "ui").allowed;
  const inviteUrl = consoleMembersUrl();
  const active = rows.filter((r) => r.status === "active").length;

  return (
    <SettingsPageTemplate>
      <PageCrumbs trail={[{ label: ADMIN_TEXT.title, href: "/admin" }]} current={DOMAIN_LABEL.members} />
      <ViewHeader
        divider
        icon="users"
        title={DOMAIN_LABEL.members}
        help={PAGE_BRIEF.adminMembers}
        secondary={<Tag tone="info">{MEMBER_TEXT.count(active, rows.length - active)}</Tag>}
        pageActions={{ primary:
          canManage && inviteUrl ? (
            <NewEntryLink href={inviteUrl} label={MEMBER_TEXT.invite} newTab />
          ) : null
        }}
      />
      <MemberPanel
        rows={rows}
        canManage={canManage}
        orgUnits={(units.ok ? units.value : []).map((u) => ({
          id: u.id,
          name: u.name,
          code: u.unitCode,
          parentId: u.parentId,
          // 关联区域 (0052): the territories this unit works, by name.
          territories: worked.filter((t) => t.unitIds.includes(u.id)).map((t) => t.name),
        }))}
        roleOptions={[...roleOf.values()]}
      />
    </SettingsPageTemplate>
  );
}
