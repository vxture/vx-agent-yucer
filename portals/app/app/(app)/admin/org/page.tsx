import { BusinessTooltipContent as TooltipContent } from "../../components/business-tooltip";
import { PageActionButton } from "../../components/page-header-actions";
import { NewEntryLink } from "../../components/form-page";
import Link from "next/link";
import { ViewHeader } from "../../components/business-controls";
import { EmptyState, Tooltip, TooltipTrigger } from "@vxture/design-ui";
import { SettingsPageTemplate } from "../../../framework/page-templates";
import { PageCrumbs } from "../../components/page-crumbs";
import { resolveAppSession } from "../../lib/session";
import { getMessages } from "../../lib/i18n/server";
import { can } from "../../../authz/decide";
import { getAuthzStore } from "../../../authz/store";
import { listWorkspaceMembers } from "../../../authz/admin";
import { listRoles } from "../../../authz/roles";
import { getPlanningStore } from "../../../domains/shared/registry";
import { listOrgMembers, listOrgTemplates, listOrgUnits, listTerritories } from "../../../domains/planning/service";
import { REGION_AWARE_ORG_TEMPLATES, effectiveTerritoryIds, territoriesWorkedBy } from "../../../domains/planning/lib/org";
import { listCarves, listMarketDivisions } from "../../../domains/account/service";
import { OrgPanel, type OrgMemberSummary, type OrgUnitRow } from "../../components/org-panel";
import { OrgTemplateReset } from "../../components/org-template-reset";
import { Tag } from "../../components/tag";

// 组织结构 - the fourth axis (incr/0051; owner, 2026-09-10: 完全可以自定义；平台
// 预置模版，多套模版作基准；默认中规模全国公司，总部-大区-团队三级).
//
// HEADER: THREE BUTTONS (owner, 2026-09-11: 头部按钮保留三个，层级设置，应用
// 模版，三方接入（禁用）) - 层级设置 is the renamed 单位类型 button (same
// route, /admin/org/kinds; see ORG_KIND_TEXT.title), 应用模版 is unchanged,
// 三方接入 is a new, permanently-disabled placeholder. 新建单位 moved out of
// the header into OrgPanel's own toolbar, primary, beside the table it acts
// on - see OrgPanel for why.
//
// GATED ON admin.member.view to read - the organisation is what the member
// list is organised by - and admin.org.upsert to change.

export const dynamic = "force-dynamic";

export default async function OrgPage() {
  const { ADMIN_TEXT, DOMAIN_LABEL, ORG_TEXT, SHELL_TEXT, PAGE_BRIEF } = await getMessages();
  const session = await resolveAppSession();
  if (!session) return null;
  // Unreachable: (app)/layout.tsx already renders the shared SignIn
  // screen and never mounts this page when there is no session. Kept
  // only because TypeScript needs it to narrow `session` below.
  if (!can(session.authz, session.entitlement, "admin.member.view", "ui").allowed) {
    return <EmptyState title={ADMIN_TEXT.emptyTitle} description={ADMIN_TEXT.emptyDescription} />;
  }
  const base = { workspaceId: session.workspaceId, orgId: session.user.activeOrg, sub: session.user.sub, holder: session.authz, entitlement: session.entitlement };
  const planning = { ...base, store: getPlanningStore() };
  const account = { ...base, store: session.stores.account() };
  const authz = { ...base, store: getAuthzStore() };
  const [units, templates, placements, memberRecords, roles, territories, carves, divisions] = await Promise.all([
    listOrgUnits(planning),
    listOrgTemplates(planning),
    listOrgMembers(planning),
    listWorkspaceMembers(authz),
    // 从组织视角展示用户角色 (owner, 2026-09-16): role CODES already ride on
    // MemberRecord.roles; this is only for their NAMES.
    listRoles(authz),
    // The other side of the joint (0052), behind planning.territory.view; a
    // reader without it sees the column say 无区域 rather than a wrong count.
    listTerritories(planning),
    // 应用模版 面板 (owner, 2026-09-11): 区域设置的预置划分, for the panel's
    // optional division-sync choice - a reader without account.view just
    // sees no such section, same silent-degrade as territories above.
    listCarves(account),
    listMarketDivisions(account),
  ]);
  if (!units.ok) {
    return <EmptyState title={SHELL_TEXT.loadFailed} description={ORG_TEXT.emptyWhy} />;
  }
  const editable = can(session.authz, session.entitlement, "admin.org.upsert", "ui").allowed;
  // The leader's NAME, off the member list - the unit stores a sub.
  const nameOf = new Map((memberRecords.ok ? memberRecords.value : []).map((m) => [m.sub, m.displayName ?? m.sub]));
  const childCount = new Map<string, number>();
  for (const u of units.value) if (u.parentId) childCount.set(u.parentId, (childCount.get(u.parentId) ?? 0) + 1);
  // 从业务视角需要实时数据 (owner, 2026-09-11: 可以关联失效，但是不能是错的
  // 关联) - a territory whose 大区 was removed by a division-template switch
  // has `regions: []` (territory.ts's own rule: empty covers NOTHING, the
  // same rule routing already lives by). EXCLUDED HERE, not just hidden in
  // the cell: it must not count toward any unit's own aggregate, the 全范围
  // denominator, or surface a stale name - 关联失效 is fine, a wrong
  // association is not. A unit whose only direct link just went invalid
  // falls through to 继承范围, exactly as it should.
  const worked = (territories.ok ? territories.value : []).filter((t) => t.regions.length > 0);
  // 区域 归属 (owner, 2026-09-11: 高层组织和领导角色需要跟"真正没有权限"区分
  // 开) - SUBTREE-aggregated, the same ground resolve-scope.ts's `unit`
  // branch gives a leader stationed here, not just what is directly linked
  // to this one row. A unit whose subtree reaches every territory that
  // exists gets 全范围 instead of a count that would read as "none".
  //
  // THE DENOMINATOR IS LIVE UNITS ONLY, not every territory row: 应用模版
  // upserts by territory CODE (AUTO-<大区代码>), so switching from 七分法 to
  // 五分法 leaves AUTO-CHINA-NORTHEAST etc. behind, still pointing at a unit
  // id that reset just deleted. Counting those against the total would make
  // 全范围 unreachable forever after the first template switch - counting
  // only territories some LIVE unit still works keeps the badge honest.
  const liveUnitIds = new Set(units.value.map((u) => u.id));
  const allTerritoryIds = new Set(territoriesWorkedBy(worked, liveUnitIds));
  const nameOfUnit = new Map(units.value.map((u) => [u.id, u.name]));
  const rows: OrgUnitRow[] = units.value.map((u) => {
    // 继承范围 (owner, 2026-09-11: 下级没有设置区域，应该显示/生效为继承上
    // 级) - a unit whose own subtree works nothing is not thereby
    // unauthorized, it works whatever its nearest ancestor already covers.
    // Same helper resolve-scope.ts's `unit` branch uses for the real data
    // scope, so the badge and the actual grant cannot read differently.
    const { territoryIds: reachIds, inheritedFrom } = effectiveTerritoryIds(units.value, worked, u.id);
    const reach = new Set(reachIds);
    const scope: OrgUnitRow["scope"] =
      reach.size === 0
        ? "none"
        : inheritedFrom !== null
          ? "inherited"
          : allTerritoryIds.size > 0 && reach.size === allTerritoryIds.size
            ? "full"
            : "partial";
    return {
      territories: worked
        .filter((t) => reach.has(t.id))
        .map((t) => ({ code: t.territoryCode, name: t.name, regions: t.regions })),
      scope,
      inheritedFromName: inheritedFrom !== null ? (nameOfUnit.get(inheritedFrom) ?? null) : null,
      id: u.id,
      unitCode: u.unitCode,
      name: u.name,
      parentId: u.parentId,
      kindName: u.kind?.name ?? null,
      leaderSub: u.leaderSub,
      leaderName: u.leaderSub ? (nameOf.get(u.leaderSub) ?? u.leaderSub) : null,
      members: u.members,
      totalMembers: u.totalMembers,
      depth: u.depth,
      children: childCount.get(u.id) ?? 0,
    };
  });
  const placed = rows.reduce((n, r) => n + r.members, 0);
  // 查看成员/添加成员 (owner, 2026-09-16): the roster both drawers need - who
  // somebody is, which unit id(s) they are placed in (0053: several, one, or
  // none), and which role(s) they hold, by name (auxiliary, shown on the
  // right - the same pairing role-panel.tsx shows org units on).
  const roleNameByCode = new Map((roles.ok ? roles.value : []).map((r) => [r.code, r.name]));
  const placementsOf = placements.ok ? placements.value : new Map<string, string[]>();
  const memberRoster: OrgMemberSummary[] = (memberRecords.ok ? memberRecords.value : []).map((m) => ({
    sub: m.sub,
    name: m.displayName ?? m.sub,
    unitIds: placementsOf.get(m.sub) ?? [],
    roleNames: m.roles.map((code) => roleNameByCode.get(code) ?? code),
  }));

  return (
    <SettingsPageTemplate>
      <PageCrumbs trail={[{ label: ADMIN_TEXT.title, href: "/admin" }]} current={DOMAIN_LABEL.orgUnit} />
      <ViewHeader
        divider
        icon="tree-structure"
        title={ORG_TEXT.title}
        help={PAGE_BRIEF.adminOrg}
        secondary={<Tag tone="info">{ORG_TEXT.count(rows.length, placed)}</Tag>}
        pageActions={{
          secondary: editable ? (
              <>
                <PageActionButton render={<Link href="/admin/org/kinds" />} nativeButton={false}>{ORG_TEXT.kindsButton}</PageActionButton>
                <OrgTemplateReset
                  templates={(templates.ok ? templates.value : []).map((t) => ({
                    key: t.key, name: t.name, description: t.description, isDefault: t.isDefault, units: t.units.length,
                  }))}
                  currentUnits={rows.length}
                  placed={placed}
                  divisionTemplates={(carves.ok ? carves.value : []).map((t) => ({
                    key: t.key, name: t.name, divisions: t.divisions.length,
                  }))}
                  currentDivisions={divisions.ok ? divisions.value.length : 0}
                  regionAwareOrgKeys={Object.keys(REGION_AWARE_ORG_TEMPLATES)}
                />
                <Tooltip>
                  <TooltipTrigger render={<span className="inline-flex" />} >

                      <PageActionButton disabled>{ORG_TEXT.thirdParty}</PageActionButton>

                  </TooltipTrigger>
                  <TooltipContent>{ORG_TEXT.thirdPartyHint}</TooltipContent>
                </Tooltip>
              </>
            ) : null,
          primary: editable ? <NewEntryLink href="/admin/org/new" label={ORG_TEXT.newUnit} /> : undefined,
        }}
      />
      <OrgPanel rows={rows} editable={editable} members={memberRoster} />
    </SettingsPageTemplate>
  );
}
