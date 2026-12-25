import { sameCooperation, type CooperationAssertion } from "./lib/cooperation";
import { randomUUID } from "node:crypto";
import { AccountHierarchyError, planAccountRegistrationHierarchy, planAccountParent } from "./lib/parent";
import type { ImportanceLevel, PriorityRule } from "./lib/importance";
import type { Prisma, PrismaClient } from "@prisma/client";
import type { HealthSnapshot } from "./lib/health-history";
import { getPrismaClient } from "../../lib/db";
import { accountPlanHistoryOrder, accountPlanWrite, matchesAccountPlan, sameAccountPlanRange, selectAccountPlan, versionedAccountPlan } from "./lib/account-plan-state";
import { assertWritable } from "../shared/column-locks";
import { isUniqueViolation, lockKey } from "../shared/allocate";
import type { ContactDraft } from "./lib/contact";
import type { IndustryDraft } from "./lib/industry-vocab";
import type { CustomerTypeDraft } from "./lib/customer-type";
import type { CustomerSizeDraft } from "./lib/customer-size";
import type { CustomerNatureDraft } from "./lib/customer-nature";
import type { ContactSummary } from "./contact-read";
import {
  DEFAULT_MARKET_SCOPE,
  frameMembers,
  isPseudoCity,
  provinceFrame,
  provinceMember,
  type DivisionTemplate,
  type MarketMember,
  type MarketScope,
} from "../shared/market-division";
import type { AccountStatus, DecisionRole, ProjectHealth, RelationEdge, RelationType, RenewalHealthInput, Stance } from "./lib/health";
import {
  nextAccountNo,
  type NewAccount,
  type AccountPlanWrite,
  type AccountPlanTarget,
  type AccountFilter,
  type AccountPlanRecord,
  type AccountRecord,
  type AccountStore,
  type AccountTier,
  type MarketDivisionRecord,
  type ContactRecord,
  type HealthInputs,
  type IndustryRecord,
  type CustomerTypeRecord,
  type CustomerSizeRecord,
  type CustomerNatureRecord,
  type OpportunityContactRecord,
} from "./store";

// Prisma-backed AccountStore over yucer_core.
//
// healthInputs() is the one method that reaches across schemas: it reads open
// opportunities from yucer_pipeline and project health plus overdue instalments
// from yucer_delivery. That is deliberate and does not violate the ownership
// rule - D4 owns the account and only READS the other domains, which is exactly
// what "one object, one owning domain; everyone else references it read-only"
// permits. Writing any of those rows from here would be the violation.

const PLAN_TABLE = "yucer_core.account_plan";
const ACCOUNT_TABLE = "yucer_core.account";
// incr/0026. The table was RENAMED, not replaced - so the id space, the
// evidence foreign keys and every row are the ones that were always there.
const PERSON_TABLE = "yucer_core.person";
const AFFILIATION_TABLE = "yucer_core.person_affiliation";
const OPPORTUNITY_CONTACT_TABLE = "yucer_pipeline.opportunity_contact";
// incr/0040. 行业, the workspace's own vocabulary.
const INDUSTRY_TABLE = "yucer_core.industry";
// incr/0071. 客户分类's other two vocabularies.
const CUSTOMER_TYPE_TABLE = "yucer_core.customer_type";
const CUSTOMER_SIZE_TABLE = "yucer_core.customer_size";
// incr/0072. The fourth.
const CUSTOMER_NATURE_TABLE = "yucer_core.customer_nature";
// incr/0043. 市场范围, one row per workspace.
const MARKET_SCOPE_TABLE = "yucer_core.market_scope";

/* A division's members come from two tables (incr/0036 provinces, incr/0045
   admin_division rows), and a row holds whichever its frame uses. Read both,
   print each in its own shape: `JS 江苏` for a province, `西安` for a city. */
/* The relation is by id (0045); everything the interface prints comes
   through it from admin_division, and the member's KEY - the adcode - is read
   there too, never stored twice. */
const PLACE = { select: { code: true, shortZh: true, nameZh: true, abbrEn: true } } as const;
const MEMBERS = {
  provinces: { select: { province: true } },
  members: { select: { place: PLACE } },
} as const;

type Place = { code: string; shortZh: string; nameZh: string; abbrEn: string | null };
const unitMember = (p: Place): MarketMember => ({
  key: p.code, label: p.shortZh, abbr: p.abbrEn, name: p.nameZh, adcode: p.code,
});

function membersOf(row: {
  provinces: { province: string }[];
  members: { place: Place }[];
}): MarketMember[] {
  return [
    ...row.provinces.map((x) => provinceMember(x.province)),
    ...row.members.map((x) => unitMember(x.place)),
  ];
}

export class PrismaAccountStore implements AccountStore {
  async listFocusAccountIds(workspaceId: string) {
    const p = await this.client();
    return (await p.account.findMany({ where: { workspaceId, isFocus: true, deletedAt: null }, select: { id: true } })).map(row=>row.id);
  }
  async setFocusAccounts(workspaceId: string, ids: readonly string[], active: boolean) {
    assertWritable(ACCOUNT_TABLE, {is_focus:active,updated_at:new Date()});
    const p = await this.client();
    await p.$transaction(async tx=>{
      const changed = await tx.account.updateMany({ where: { workspaceId, id: { in: [...new Set(ids)] }, deletedAt: null }, data: { isFocus: active, updatedAt: new Date() } });
      if (changed.count !== new Set(ids).size) throw new Error("account_unknown");
    });
  }
  /**
   * How this adapter reaches the database, injectable for tests.
   *
   * A CONSTRUCTOR PARAMETER, not a mutable global. The five Prisma adapters in
   * this repo have no tests at all - not unit, and not db either, since
   * adapters.db.test.ts drives raw `pg` rather than the stores - and the
   * coverage gate said so the first time it could (TD-015's own first catch was
   * the same shape). What lives here is real: the column-lock guard, the
   * workspace-AND-account predicate that stops an edit moving a person between
   * customers, and the null-versus-value mapping. All three are worth pinning,
   * and none of them needs a running Postgres to pin.
   *
   * Production constructs this with no argument and nothing changes.
   */
  constructor(private readonly client: () => Promise<PrismaClient> = getPrismaClient) {}

  async listCooperationHistory(
    workspaceId: string,
  ): Promise<CooperationAssertion[]> {
    const p = await this.client();
    const rows = await p.accountCooperationHistory.findMany({
      where: { workspaceId },
      orderBy: { sequence: "desc" },
      distinct: ["accountId"],
    });
    return rows.map(
      ({ sequence: _sequence, workspaceId: _workspaceId, ...r }) => ({
        ...r,
        state: r.state as CooperationAssertion["state"],
        firstDate: r.firstDate?.toISOString().slice(0, 10) ?? null,
        recordedAt: r.recordedAt.toISOString(),
      }),
    );
  }
  async appendCooperationHistory(
    workspaceId: string,
    row: CooperationAssertion,
  ): Promise<CooperationAssertion> {
    const p = await this.client();
    const data = {
      ...row,
      workspaceId,
      firstDate: row.firstDate ? new Date(row.firstDate) : null,
      recordedAt: new Date(row.recordedAt),
    };
    let saved;
    try {
      saved = await p.accountCooperationHistory.create({ data });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      saved = await p.accountCooperationHistory.findUniqueOrThrow({
        where: {
          workspaceId_requestKey: { workspaceId, requestKey: row.requestKey },
        },
      });
    }
    const mapped = {
      id: saved.id,
      accountId: saved.accountId,
      state: saved.state as CooperationAssertion["state"],
      firstDate: saved.firstDate?.toISOString().slice(0, 10) ?? null,
      beforeYear: saved.beforeYear,
      acquisitionOwnerSub: saved.acquisitionOwnerSub,
      acquisitionTerritoryId: saved.acquisitionTerritoryId,
      evidence: saved.evidence,
      recordedAt: saved.recordedAt.toISOString(),
      recordedBy: saved.recordedBy,
      requestKey: saved.requestKey,
    };
    if (!sameCooperation(mapped, row)) throw new Error("request_conflict");
    return mapped;
  }

  async upsertMarketDivision(
    workspaceId: string,
    input: { code: string; name: string; sortOrder?: number },
  ): Promise<MarketDivisionRecord> {
    const p = await this.client();
    /* KEYED ON THE CODE, which is the anchor: upserting an existing code
       renames it, a new one creates a division. 98/incr-0036 deliberately do
       NOT grant UPDATE on division_code - a division whose code changed is a
       new division wearing an old one's history.
       A NEW ROW IS CARVED IN THE CURRENT FRAME (incr/0043); the database then
       CHECKs that the code carries that frame's prefix. */
    const scope = await this.getMarketScope(workspaceId);
    const row = await p.marketDivision.upsert({
      where: {
        workspaceId_scope_scopeProvince_divisionCode: {
          workspaceId, scope: scope.kind, scopeProvince: scope.kind === "province" ? scope.code ?? "" : "",
          divisionCode: input.code,
        },
      },
      create: {
        workspaceId, divisionCode: input.code, name: input.name, scope: scope.kind,
        scopeProvince: scope.kind === "province" ? scope.code ?? "" : "",
        sortOrder: input.sortOrder ?? 0,
      },
      update: {
        name: input.name,
        ...(input.sortOrder === undefined ? {} : { sortOrder: input.sortOrder }),
        updatedAt: new Date(),
      },
      include: MEMBERS,
    });
    return {
      id: row.id, code: row.divisionCode, name: row.name, sortOrder: row.sortOrder,
      scope: row.scope as MarketScope["kind"],
      scopeProvince: row.scopeProvince || null,
      members: membersOf(row),
    };
  }

  async removeMarketDivision(workspaceId: string, code: string): Promise<boolean> {
    const p = await this.client();
    /* The FK is ON DELETE RESTRICT, so a division still holding provinces
       cannot be removed - deleted here rather than letting Postgres raise,
       so the caller gets a countable answer instead of a constraint name. */
    const { count } = await p.marketDivision.deleteMany({
      where: { workspaceId, divisionCode: code, provinces: { none: {} }, members: { none: {} } },
    });
    return count > 0;
  }

  /* --- the frame's ground (incr/0045) -----------------------------------------
     中国市场 is the 34 the build knows. A province frame's cities are READ
     FROM yucer_ref.admin_division, which is the authority; the build's copy
     (PROVINCE_FRAMES) exists for the store with no database, and
     admin-division.db.test.ts proves the two agree. */

  async listFrameMembers(workspaceId: string): Promise<MarketMember[]> {
    const scope = await this.getMarketScope(workspaceId);
    if (scope.kind !== "province") return [...frameMembers(scope)];
    const frame = provinceFrame(scope.code);
    if (!frame) return [];
    const p = await this.client();
    const province = await p.adminDivision.findFirst({
      where: { level: 3, code: frame.adcode },
      select: { id: true, path: true },
    });
    if (!province) return [];
    /* A province's ground is its level-4 rows; a municipality's is its
       level-5 districts and counties under the filing rows (incr/0045). The
       filing rows themselves - 419000, 110100 - are not places: isPseudoCity. */
    const units = await p.adminDivision.findMany({
      where: frame.unit === "district"
        ? { level: 5, status: "active", path: { startsWith: `${province.path}/` } }
        : { level: 4, status: "active", parentId: province.id },
      orderBy: { sortOrder: "asc" },
      select: { code: true, shortZh: true, nameZh: true, abbrEn: true },
    });
    return units.filter((u) => !isPseudoCity(u.code)).map(unitMember);
  }

  /* --- 预置方案 (incr/0045) ------------------------------------------------
     THE TABLE, NOT THE CONSTANT (owner: 不容许代码写死). Three tables read as
     one carve each; the frame filter is the same pairing the service checks
     before adopting one. */
  async listCarves(workspaceId: string): Promise<DivisionTemplate[]> {
    const scope = await this.getMarketScope(workspaceId);
    const p = await this.client();
    const rows = await p.marketCarve.findMany({
      where: { scopeKind: scope.kind, scopeProvince: scope.kind === "province" ? scope.code : null },
      orderBy: { sortOrder: "asc" },
      include: {
        divisions: {
          orderBy: { sortOrder: "asc" },
          include: { members: { select: { place: { select: { level: true, code: true, nameZh: true } } } } },
        },
      },
    });
    /* The relation is by id (0045); the KEY the service speaks is read back
       through it - a province's name, a unit's adcode. */
    return rows.map((c) => ({
      key: c.carveKey,
      name: c.name,
      scope: c.scopeKind as MarketScope["kind"],
      province: c.scopeProvince,
      divisions: c.divisions.map((d) => ({ code: d.divisionCode, name: d.name, sortOrder: d.sortOrder })),
      members: Object.fromEntries(
        c.divisions.flatMap((d) =>
          d.members.map((m) => [m.place.level === 3 ? m.place.nameZh : m.place.code, d.divisionCode]),
        ),
      ),
    }));
  }

  async placeMember(
    workspaceId: string,
    memberKey: string,
    divisionCode: string | null,
  ): Promise<boolean> {
    const p = await this.client();
    /* TWO TABLES, ONE VERB, ONE RELATION (0045). The key the service speaks -
       a province's name under 中国市场, a unit's adcode under 省级市场 - is
       resolved to the admin_division ROW here, at the boundary, and the row's
       id is what both tables relate by. A key the reference table does not
       have is not a place and cannot be placed. */
    const scope = await this.getMarketScope(workspaceId);
    const level = scope.kind === "china" ? 3 : scope.kind === "global" ? 2 : provinceFrame(scope.code)?.unit === "district" ? 5 : 4;
    const place = await p.adminDivision.findFirst({
      where: scope.kind === "china" ? { level, nameZh: memberKey } : { level, code: memberKey },
      select: { id: true },
    });
    if (!place) return false;
    if (divisionCode === null) {
      // Out of every 大区. A DELETE, not a null division_id: the column is NOT
      // NULL, and "in no division" is the absence of a row rather than a row
      // pointing nowhere.
      if (scope.kind === "china") {
        await p.marketDivisionProvince.deleteMany({ where: { workspaceId, adminDivisionId: place.id } });
      } else {
        await p.marketDivisionMember.deleteMany({ where: { workspaceId, adminDivisionId: place.id } });
      }
      return true;
    }
    const division = await p.marketDivision.findFirst({
      where: { workspaceId, divisionCode },
      select: { id: true },
    });
    if (!division) return false;
    /* UPSERT ON THE PRIMARY KEY, because a member belongs to at most one
       division and both tables enforce that. An insert would collide; a plain
       update would silently do nothing for one nobody had placed. */
    if (scope.kind === "china") {
      await p.marketDivisionProvince.upsert({
        where: { workspaceId_province: { workspaceId, province: memberKey } },
        create: { workspaceId, province: memberKey, adminDivisionId: place.id, divisionId: division.id },
        update: { divisionId: division.id, updatedAt: new Date() },
      });
    } else {
      await p.marketDivisionMember.upsert({
        where: { workspaceId_adminDivisionId: { workspaceId, adminDivisionId: place.id } },
        create: { workspaceId, adminDivisionId: place.id, divisionId: division.id },
        update: { divisionId: division.id, updatedAt: new Date() },
      });
    }
    return true;
  }

  /* --- 市场范围 (incr/0043) --------------------------------------------------
     NO ROW READS AS CHINA: the increment seeds every workspace that carves,
     and one created afterwards has none until somebody changes the frame. */

  async getMarketScope(workspaceId: string): Promise<MarketScope> {
    const p = await this.client();
    const row = await p.marketScope.findUnique({ where: { workspaceId } });
    if (!row) return DEFAULT_MARKET_SCOPE;
    return { kind: row.scopeKind as MarketScope["kind"], code: row.scopeProvince ?? null };
  }

  async setMarketScope(workspaceId: string, scope: MarketScope): Promise<void> {
    const p = await this.client();
    const update = { scopeKind: scope.kind, scopeProvince: scope.code, updatedAt: new Date() };
    const guard = assertWritable(MARKET_SCOPE_TABLE, update);
    if (!guard.ok) {
      throw new Error(
        `refusing to write a locked market_scope column: ${guard.violations.map((v) => v.message).join("; ")}`,
      );
    }
    await p.marketScope.upsert({ where: { workspaceId }, update, create: { workspaceId, ...update } });
  }

  async listMarketDivisions(workspaceId: string): Promise<MarketDivisionRecord[]> {
    const p = await this.client();
    const scope = await this.getMarketScope(workspaceId);
    const rows = await p.marketDivision.findMany({
      // BY FRAME - a carve made under another frame stays out of this roster.
      // The province as well as the kind (0045): 陕西's carve and 广东's are
      // both `province`.
      where: { workspaceId, scope: scope.kind, scopeProvince: scope.kind === "province" ? scope.code ?? "" : "" },
      // The workspace's OWN order, then name - a tenant that re-orders its
      // divisions expects the menu and the breadcrumb to follow.
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: MEMBERS,
    });
    return rows.map((d) => ({
      id: d.id,
      code: d.divisionCode,
      name: d.name,
      scope: d.scope as MarketScope["kind"],
      scopeProvince: d.scopeProvince || null,
      sortOrder: d.sortOrder,
      members: membersOf(d),
    }));
  }

  async listAccounts(workspaceId: string, filter: AccountFilter = {}): Promise<AccountRecord[]> {
    const p = await this.client();
    const rows = await p.account.findMany({
      where: {
        workspaceId,
        deletedAt: null,
        ...(filter.id ? { id: filter.id } : {}),
        ...(filter.name ? { name: filter.name } : {}),
        ...(filter.accountNo ? { accountNo: filter.accountNo } : {}),
        ...(filter.status ? { status: filter.status } : {}),
        ...(filter.ownerSub ? { ownerSub: filter.ownerSub } : {}),
        ...(filter.segmentId ? { segmentId: filter.segmentId } : {}),
      },
      include: { salesRegion: { select: { name: true } } },
      // Sickest first. Postgres sorts NULLs last on ASC by default, which is
      // what we want: an unscored account is not the most urgent one.
      orderBy: [{ healthScore: "asc" }, { name: "asc" }],
      ...(filter.limit ? { take: filter.limit } : {}),
    });
    const [industryNames, customerTypeNames, customerSizeNames, customerNatureNames] = await Promise.all([
      this.industryNames(workspaceId),
      this.customerTypeNames(workspaceId),
      this.customerSizeNames(workspaceId),
      this.customerNatureNames(workspaceId),
    ]);
    return rows.map((r: Record<string, unknown>) =>
      toAccount(r, industryNames, customerTypeNames, customerSizeNames, customerNatureNames),
    );
  }

  async softDeleteAccount(workspaceId: string, id: string): Promise<boolean> {
    const patch = { deletedAt: new Date(), updatedAt: new Date() };
    const guard = assertWritable(ACCOUNT_TABLE, patch);
    if (!guard.ok) {
      throw new Error(`refusing to write locked columns: ${guard.violations.map((v) => v.message).join("; ")}`);
    }
    const p = await this.client();
    const r = await p.account.updateMany({ where: { id, workspaceId, deletedAt: null }, data: patch });
    return r.count > 0;
  }

  async createAccount(workspaceId: string, input: NewAccount): Promise<AccountRecord> {
    const p = await this.client();
    let id: string;
    const { plan, tier = "standard", parentId = null, childLinks = [], ...basics } = input;
    try {
      // account_no is human-facing and unique per workspace; the advisory lock
      // serialises allocation (READ COMMITTED alone lets two creates read the
      // same highest number), released at commit - the opportunity_no pattern.
      id = await p.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(${lockKey("account_no")}::int, hashtext(${workspaceId})::int)`;
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(${lockKey("account_hierarchy")}::int, hashtext(${workspaceId})::int)`;
        const taken = await tx.account.findMany({ where: { workspaceId }, select: { accountNo: true } });
        const level = await tx.importanceLevel.findFirst({ where: { workspaceId, subject: "account", levelCode: tier } });
        const newId = randomUUID();
        const known = await tx.account.findMany({where:{workspaceId,deletedAt:null},select:{id:true,parentId:true}});
        const hierarchy = planAccountRegistrationHierarchy({parentId,childLinks}, known, newId);
        if (!hierarchy.ok) throw new AccountHierarchyError(hierarchy.violations[0]!.code);
        const row = await tx.account.create({
          data: {
            id:newId, parentId, workspaceId,
            accountNo: nextAccountNo(taken.map((r: { accountNo: string }) => r.accountNo)),
            ...basics,
            tier,
            ...(level ? { tierLevelId: level.id } : {}),
          },
          select: { id: true },
        });
        if (plan) await this.writeAccountPlan(tx, workspaceId, { ...plan, accountId: row.id });
        for (const child of childLinks) {
          const changed = await tx.account.updateMany({where:{workspaceId,id:child.accountId,parentId:child.expectedParentId,deletedAt:null},data:{parentId:row.id,updatedAt:new Date()}});
          if (changed.count !== 1) throw new AccountHierarchyError("hierarchy_changed");
        }
        return row.id as string;
      });
    } catch (e) {
      // The only other unique index on the table is the partial one on
      // (workspace_id, credit_code): the number is allocated under the lock.
      if (isUniqueViolation(e)) throw new Error("credit_code_taken");
      throw e;
    }
    return (await this.getAccount(workspaceId, id)) as AccountRecord;
  }

  async getAccount(workspaceId: string, id: string): Promise<AccountRecord | null> {
    const p = await this.client();
    const row = await p.account.findFirst({ where: { id, workspaceId, deletedAt: null }, include: { salesRegion: { select: { name: true } } } });
    if (!row) return null;
    const [industryNames, customerTypeNames, customerSizeNames, customerNatureNames] = await Promise.all([
      this.industryNames(workspaceId),
      this.customerTypeNames(workspaceId),
      this.customerSizeNames(workspaceId),
      this.customerNatureNames(workspaceId),
    ]);
    return toAccount(row as Record<string, unknown>, industryNames, customerTypeNames, customerSizeNames, customerNatureNames);
  }

  /**
   * industry_id -> the name it reads as.
   *
   * A SECOND QUERY rather than a Prisma relation, because this schema declares
   * none: the mirror carries columns and indexes, and every join in this
   * adapter is written by hand. One extra read per account listing, over a
   * table with at most a few dozen rows in it.
   */
  private async industryNames(workspaceId: string): Promise<Map<string, string>> {
    const p = await this.client();
    const rows = await p.industry.findMany({ where: { workspaceId } });
    return new Map(rows.map((r: { id: string; name: string }) => [r.id, r.name]));
  }

  /** customer_type_id -> the name it reads as. incr/0071, same shape as industryNames. */
  private async customerTypeNames(workspaceId: string): Promise<Map<string, string>> {
    const p = await this.client();
    const rows = await p.customerType.findMany({ where: { workspaceId } });
    return new Map(rows.map((r: { id: string; name: string }) => [r.id, r.name]));
  }

  /** customer_size_id -> the name it reads as. incr/0071, same shape again. */
  private async customerSizeNames(workspaceId: string): Promise<Map<string, string>> {
    const p = await this.client();
    const rows = await p.customerSize.findMany({ where: { workspaceId } });
    return new Map(rows.map((r: { id: string; name: string }) => [r.id, r.name]));
  }

  /** customer_nature_id -> the name it reads as. incr/0072, same shape again. */
  private async customerNatureNames(workspaceId: string): Promise<Map<string, string>> {
    const p = await this.client();
    const rows = await p.customerNature.findMany({ where: { workspaceId } });
    return new Map(rows.map((r: { id: string; name: string }) => [r.id, r.name]));
  }

  async updateAccount(
    workspaceId: string,
    id: string,
    patch: Partial<AccountRecord>,
  ): Promise<boolean> {
    const p = await this.client();
    const data: Record<string, unknown> = { ...patch, updatedAt: new Date() };

    const guard = assertWritable(ACCOUNT_TABLE, data);
    if (!guard.ok) {
      throw new Error(
        `refusing to write locked columns: ${guard.violations.map((v) => v.message).join("; ")}`,
      );
    }

    // 定级同事务写两列 (incr/0090): while account.tier and tier_level_id live
    // side by side, a tier change carries its level row with it.
    if (patch.tier !== undefined || patch.parentId !== undefined) {
      return p.$transaction(async (tx) => {
        if (patch.parentId !== undefined) {
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(${lockKey("account_hierarchy")}::int, hashtext(${workspaceId})::int)`;
          const known = await tx.account.findMany({where:{workspaceId,deletedAt:null},select:{id:true,parentId:true}});
          if (!known.some(a => a.id === id)) return false;
          const checked = planAccountParent({accountId:id,parentId:patch.parentId},known);
          if (!checked.ok) throw new AccountHierarchyError(checked.violations[0]!.code);
        }
        const level = patch.tier === undefined ? null : await tx.importanceLevel.findFirst({
          where: { workspaceId, subject: "account", levelCode: patch.tier },
        });
        const res = await tx.account.updateMany({
          where: { id, workspaceId },
          data: { ...data, ...(level ? { tierLevelId: level.id } : {}) },
        });
        return res.count > 0;
      });
    }
    const res = await p.account.updateMany({ where: { id, workspaceId }, data });
    return res.count > 0;
  }

  async listImportanceLevels(workspaceId: string): Promise<ImportanceLevel[]> {
    const p = await this.client();
    const rows = await p.importanceLevel.findMany({ where: { workspaceId } });
    return rows.map((r) => ({
      id: r.id,
      subject: r.subject as ImportanceLevel["subject"],
      levelCode: r.levelCode,
      name: r.name,
      description: r.description,
      rank: r.rank,
      isDefault: r.isDefault,
      sortOrder: r.sortOrder,
    }));
  }

  async createImportanceLevel(workspaceId: string, row: Omit<ImportanceLevel, "id">): Promise<ImportanceLevel> {
    const p = await this.client();
    const r = await p.importanceLevel.create({ data: { workspaceId, ...row } });
    return { ...row, id: r.id };
  }

  async listPriorityRules(workspaceId: string): Promise<PriorityRule[]> {
    const p = await this.client();
    const rows = await p.priorityRule.findMany({ where: { workspaceId } });
    return rows.map((r) => ({ accountLevelId: r.accountLevelId, opportunityLevelId: r.opportunityLevelId, priority: r.priority }));
  }

  async createPriorityRule(workspaceId: string, row: PriorityRule): Promise<void> {
    const p = await this.client();
    await p.priorityRule.create({ data: { workspaceId, ...row } });
  }

  /**
   * The people at one customer - a person JOINED to their employment there.
   *
   * THE READ MODEL DID NOT CHANGE, and that is deliberate. ContactRecord still
   * carries accountId, title and department, so the decision chain, the health
   * rules and every screen that reads them are untouched by batch C. What
   * changed is where those three come from: the affiliation row rather than the
   * person. Changing the storage and the read model in one batch would have
   * made every downstream failure ambiguous.
   *
   * CURRENT EMPLOYMENT ONLY (`endedAt: null`). Somebody who has left is not a
   * contact at this customer any more - they are history, which is exactly what
   * the old schema could not say. Their evidence rows still point at the same
   * person id, so the interactions they attended survive them leaving.
   */
  async listContacts(workspaceId: string, accountId: string): Promise<ContactRecord[]> {
    const p = await this.client();
    // sortOrder ASC, then id: a tie (every row fresh off the DDL default 0)
    // needs a deterministic tiebreaker, not "whatever Postgres felt like" -
    // planMove's dense renumbering on the first move is what actually orders
    // ties, this is only what the list looks like before that ever happens.
    const links = await p.personAffiliation.findMany({
      where: { workspaceId, accountId, endedAt: null },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }, { id: "asc" }],
    });
    if (links.length === 0) return [];
    const people = await p.person.findMany({
      where: { workspaceId, id: { in: links.map((l: { personId: string }) => l.personId) }, deletedAt: null },
    });
    const byId = new Map(people.map((r: Record<string, unknown>) => [String(r.id), r]));
    // Iterate LINKS, not people: this is what carries the persisted order
    // (incr/0073). Prisma's `findMany` on `person` gives no ordering
    // guarantee against an `id IN (...)` predicate.
    return links.flatMap((l: { personId: string }) => {
      const person = byId.get(l.personId);
      return person ? [toContact(person, l as unknown as Record<string, unknown>)] : [];
    });
  }

  async listContactSummaries(workspaceId: string, accountIds: readonly string[]): Promise<Map<string, ContactSummary[]>> {
    const grouped = new Map<string, ContactSummary[]>(accountIds.map(id => [id, []]));
    if (grouped.size === 0) return grouped;
    const p = await this.client();
    const links = await p.personAffiliation.findMany({
      where: { workspaceId, accountId: { in: [...grouped.keys()] }, endedAt: null },
      select: { personId: true, accountId: true, title: true, department: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }, { id: "asc" }],
    });
    if (links.length === 0) return grouped;
    const people = await p.person.findMany({
      where: { workspaceId, id: { in: [...new Set(links.map(link => link.personId))] }, deletedAt: null },
      select: { id: true, name: true, status: true },
    });
    const byId = new Map(people.map(person => [person.id, person]));
    for (const link of links) {
      const person = byId.get(link.personId);
      if (person) grouped.get(link.accountId)?.push({ id: person.id, name: person.name, status: person.status, title: link.title, department: link.department });
    }
    return grouped;
  }

  async upsertContact(
    workspaceId: string,
    accountId: string,
    input: ContactDraft,
  ): Promise<ContactRecord | null> {
    const p = await this.client();
    // title and department are NOT here any more - they are the employment, not
    // the person, and the person table has no such columns to grant.
    const writable = {
      name: input.name,
      email: input.email,
      mobile: input.mobile,
      wechat: input.wechat,
      status: input.status,
      updatedAt: new Date(),
    };
    // TWO ROWS, TWO LOCK CHECKS. The draft spans a person and an employment
    // now, and the split is not cosmetic: title and department are writable on
    // the affiliation and do not exist on the person, so one combined check
    // against either table would pass columns the other refuses.
    const link = {
      title: input.title,
      department: input.department,
      updatedAt: new Date(),
    };
    for (const [table, patch] of [
      [PERSON_TABLE, writable],
      [AFFILIATION_TABLE, link],
    ] as const) {
      const guard = assertWritable(table, patch);
      if (!guard.ok) {
        throw new Error(
          `refusing to write a locked ${table} column: ${guard.violations.map((v) => v.message).join("; ")}`,
        );
      }
    }

    // A person and their employment are one native save. If the relationship
    // write fails, never leave an invisible orphan to duplicate on retry.
    return p.$transaction(async tx => {
      if (input.id) {
        // The workspace AND the account stay in the predicate, but the account
        // now lives on the affiliation - so an id from another tenant, or a
        // person who does not work at this customer, updates nothing rather than
        // editing somebody else's record. count === 0 is the service's not_found.
        const held = await tx.personAffiliation.findFirst({
          where: { workspaceId, accountId, personId: input.id, endedAt: null },
        });
        if (!held) return null;
        const res = await tx.person.updateMany({
          where: { id: input.id, workspaceId, deletedAt: null },
          data: writable,
        });
        if (res.count === 0) return null;
        await tx.personAffiliation.updateMany({ where: { id: held.id }, data: link });
        const row = await tx.person.findFirst({ where: { id: input.id, workspaceId } });
        return row ? toContact(row as Record<string, unknown>, { ...held, ...link }) : null;
      }

      // Tail of THIS account's roster, same shape as upsertIndustry's own
      // `_max` read - a new contact goes to the end, not to sortOrder 0 where
      // it would tie with (and sort before, on id) every already-placed row.
      const tail = await tx.personAffiliation.aggregate({
        where: { workspaceId, accountId, endedAt: null },
        _max: { sortOrder: true },
      });
      const row = await tx.person.create({ data: { workspaceId, ...writable } });
      const made = await tx.personAffiliation.create({
        data: {
          workspaceId,
          personId: String(row.id),
          accountId,
          ...link,
          sortOrder: (tail._max?.sortOrder ?? 0) + 1,
        },
      });
      return toContact(row as Record<string, unknown>, made as Record<string, unknown>);
    });
  }

  async setContactOrder(
    workspaceId: string,
    accountId: string,
    orders: readonly { id: string; sortOrder: number }[],
  ): Promise<void> {
    const p = await this.client();
    for (const o of orders) {
      const patch = { sortOrder: o.sortOrder, updatedAt: new Date() };
      const guard = assertWritable(AFFILIATION_TABLE, patch);
      if (!guard.ok) {
        throw new Error(
          `refusing to write a locked ${AFFILIATION_TABLE} column: ${guard.violations.map((v) => v.message).join("; ")}`,
        );
      }
      // personId, not id: `orders` carries the contact ids the service layer
      // (and planMove) work with, which are person ids - same shape as
      // upsertContact's own `input.id`.
      await p.personAffiliation.updateMany({
        where: { workspaceId, accountId, personId: o.id, endedAt: null },
        data: patch,
      });
    }
  }

  // 关联联系人 (owner, 2026-09-20). Substring, case-insensitive, across the
  // whole workspace's people - not scoped to any one account, because the
  // whole point is finding someone who is NOT yet on this one.
  async searchPersons(
    workspaceId: string,
    query: string,
    excludeAccountId: string,
  ): Promise<
    Array<{
      id: string;
      name: string;
      mobile: string | null;
      email: string | null;
      affiliations: Array<{ accountId: string; accountName: string; title: string | null }>;
    }>
  > {
    const q = query.trim();
    if (!q) return [];
    const p = await this.client();
    const people = await p.person.findMany({
      where: {
        workspaceId,
        deletedAt: null,
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { mobile: { contains: q } },
          { email: { contains: q, mode: "insensitive" } },
        ],
      },
      take: 20,
    });
    if (people.length === 0) return [];
    const ids = people.map((r: Record<string, unknown>) => String(r.id));
    // Every CURRENT affiliation for every match, one query - not one per
    // person, the same reasoning listCollaborators/healthInputs already
    // apply elsewhere on this page.
    const links = await p.personAffiliation.findMany({
      where: { workspaceId, personId: { in: ids }, endedAt: null },
    });
    const excluded = new Set(
      links
        .filter((l: Record<string, unknown>) => String(l.accountId) === excludeAccountId)
        .map((l: Record<string, unknown>) => String(l.personId)),
    );
    const accountIds = [...new Set(links.map((l: Record<string, unknown>) => String(l.accountId)))];
    const accounts = accountIds.length
      ? await p.account.findMany({ where: { id: { in: accountIds } } })
      : [];
    const accountName = new Map(
      accounts.map((a: Record<string, unknown>) => [String(a.id), String(a.name)]),
    );
    const byPerson = new Map<string, Array<{ accountId: string; accountName: string; title: string | null }>>();
    for (const l of links as Record<string, unknown>[]) {
      const personId = String(l.personId);
      const arr = byPerson.get(personId) ?? [];
      arr.push({
        accountId: String(l.accountId),
        accountName: accountName.get(String(l.accountId)) ?? String(l.accountId),
        title: (l.title as string | null) ?? null,
      });
      byPerson.set(personId, arr);
    }
    return people
      .filter((r: Record<string, unknown>) => !excluded.has(String(r.id)))
      .map((r: Record<string, unknown>) => ({
        id: String(r.id),
        name: String(r.name),
        mobile: (r.mobile as string | null) ?? null,
        email: (r.email as string | null) ?? null,
        affiliations: byPerson.get(String(r.id)) ?? [],
      }));
  }

  async linkExistingPerson(
    workspaceId: string,
    accountId: string,
    personId: string,
  ): Promise<ContactRecord | null> {
    const p = await this.client();
    const person = await p.person.findFirst({ where: { id: personId, workspaceId, deletedAt: null } });
    if (!person) return null;
    // Tail of THIS account's roster, same as upsertContact's own create path.
    const tail = await p.personAffiliation.aggregate({
      where: { workspaceId, accountId, endedAt: null },
      _max: { sortOrder: true },
    });
    try {
      const made = await p.personAffiliation.create({
        data: {
          workspaceId,
          personId,
          accountId,
          sortOrder: (tail._max?.sortOrder ?? 0) + 1,
        },
      });
      return toContact(person as Record<string, unknown>, made as Record<string, unknown>);
    } catch {
      // uidx_person_affiliation_current: already affiliated here. Same shape
      // as addRelation's own try/catch - there is no UPDATE grant on this
      // table for anything else to do.
      return null;
    }
  }

  // 取消关联 (owner, 2026-09-20) - ends the CURRENT affiliation, never a
  // delete. The person, and every piece of evidence naming them, survives.
  async endContactAffiliation(
    workspaceId: string,
    accountId: string,
    personId: string,
  ): Promise<boolean> {
    const p = await this.client();
    const patch = { endedAt: new Date(), updatedAt: new Date() };
    const guard = assertWritable(AFFILIATION_TABLE, patch);
    if (!guard.ok) {
      throw new Error(
        `refusing to write a locked ${AFFILIATION_TABLE} column: ${guard.violations.map((v) => v.message).join("; ")}`,
      );
    }
    const res = await p.personAffiliation.updateMany({
      where: { workspaceId, accountId, personId, endedAt: null },
      data: patch,
    });
    return res.count > 0;
  }

  // 关联协作人 (incr/0074) - a plain roster, add/remove/list, no update.
  async listCollaborators(
    workspaceId: string,
    accountId: string,
  ): Promise<Array<{ memberSub: string; addedAt: Date }>> {
    const p = await this.client();
    const rows = await p.accountCollaborator.findMany({
      where: { workspaceId, accountId },
      orderBy: { createdAt: "asc" },
    });
    return rows.map((r: Record<string, unknown>) => ({
      memberSub: String(r.memberSub),
      addedAt: r.createdAt as Date,
    }));
  }

  async listCollaboratedAccountIds(workspaceId: string, memberSub: string): Promise<string[]> {
    const p = await this.client();
    const rows = await p.accountCollaborator.findMany({
      where: { workspaceId, memberSub },
      select: { accountId: true },
    });
    return rows.map((r: Record<string, unknown>) => String(r.accountId));
  }

  async addCollaborator(workspaceId: string, accountId: string, memberSub: string): Promise<void> {
    const p = await this.client();
    try {
      await p.accountCollaborator.create({ data: { workspaceId, accountId, memberSub } });
    } catch {
      // pk_account_collaborator: already on the roster. There is no UPDATE
      // grant on this table for anything else to do - same shape as
      // addRelation's own try/catch.
    }
  }

  async appendHealthSnapshot(workspaceId: string, accountId: string, snapshot: HealthSnapshot): Promise<void> {
    const p = await this.client();
    await p.accountHealthSnapshot.create({
      data: {
        workspaceId,
        accountId,
        score: snapshot.score,
        // JSON as deriveHealth returned it - attribution reads it back as-is.
        contributions: snapshot.contributions as unknown as object,
        source: snapshot.source,
        computedAt: snapshot.computedAt,
      },
    });
  }

  async listHealthSnapshots(
    workspaceId: string,
    accountId: string,
    opts: { limit?: number } = {},
  ): Promise<HealthSnapshot[]> {
    const p = await this.client();
    const rows = await p.accountHealthSnapshot.findMany({
      where: { workspaceId, accountId },
      orderBy: { computedAt: "desc" },
      take: opts.limit ?? 50,
    });
    return rows.map((r: Record<string, unknown>) => ({
      score: Number(r.score),
      contributions: (Array.isArray(r.contributions) ? r.contributions : []) as HealthSnapshot["contributions"],
      source: r.source === "recompute" ? "recompute" : "sweep",
      computedAt: r.computedAt as Date,
    }));
  }

  async removeCollaborator(workspaceId: string, accountId: string, memberSub: string): Promise<void> {
    const p = await this.client();
    await p.accountCollaborator.deleteMany({ where: { workspaceId, accountId, memberSub } });
  }

  async addRelation(workspaceId: string, edge: RelationEdge): Promise<void> {
    const p = await this.client();
    try {
      await p.accountRelation.create({
        data: {
          workspaceId,
          fromContactId: edge.fromContactId,
          toContactId: edge.toContactId,
          relationType: edge.relationType,
        },
      });
    } catch {
      // uidx_account_relation_edge - the same edge twice is one edge, and the
      // desired end state is already reached. There is no UPDATE grant on this
      // table, so there is nothing else that could be done here anyway.
    }
  }

  async removeRelation(workspaceId: string, edge: RelationEdge): Promise<void> {
    const p = await this.client();
    await p.accountRelation.deleteMany({
      where: {
        workspaceId,
        fromContactId: edge.fromContactId,
        toContactId: edge.toContactId,
        relationType: edge.relationType,
      },
    });
  }

  // --- incr/0027, the per-deal buying roles ---------------------------------

  async listOpportunityContacts(
    workspaceId: string,
    opportunityId: string,
  ): Promise<OpportunityContactRecord[]> {
    const p = await this.client();
    const rows = await p.opportunityContact.findMany({ where: { workspaceId, opportunityId } });
    return rows.map((r: Record<string, unknown>) => toOpportunityContact(r));
  }

  async listOpportunityContactsFor(
    workspaceId: string,
    opportunityIds: readonly string[],
  ): Promise<OpportunityContactRecord[]> {
    // The short-circuit is not an optimisation: `in: []` asks the database for
    // every row in the workspace and filters to none.
    if (opportunityIds.length === 0) return [];
    const p = await this.client();
    const rows = await p.opportunityContact.findMany({
      where: { workspaceId, opportunityId: { in: [...opportunityIds] } },
    });
    return rows.map((r: Record<string, unknown>) => toOpportunityContact(r));
  }

  async removeOpportunityContact(workspaceId: string, opportunityId: string, personId: string): Promise<boolean> {
    const p = await this.client();
    const res = await p.opportunityContact.deleteMany({ where: { workspaceId, opportunityId, personId } });
    return res.count > 0;
  }

  async setOpportunityContact(
    workspaceId: string,
    opportunityId: string,
    personId: string,
    patch: { buyingRole: DecisionRole; influence: number | null; isPrimary?: boolean; stance?: Stance | null },
  ): Promise<OpportunityContactRecord | null> {
    const p = await this.client();
    const writable: Record<string, unknown> = {
      buyingRole: patch.buyingRole,
      influence: patch.influence,
      updatedAt: new Date(),
    };
    if (patch.isPrimary !== undefined) writable.isPrimary = patch.isPrimary;
    if (patch.stance !== undefined) writable.stance = patch.stance;

    const guard = assertWritable(OPPORTUNITY_CONTACT_TABLE, writable);
    if (!guard.ok) {
      throw new Error(
        `refusing to write a locked column: ${guard.violations.map((v) => v.message).join("; ")}`,
      );
    }

    // The pair IS the identity (uidx_opportunity_contact_pair), so a second
    // statement about the same person on the same deal replaces the first.
    // upsert rather than update-then-create: the two-statement version races
    // itself under the unique index and fails on the second caller.
    const row = await p.opportunityContact.upsert({
      where: { opportunityId_personId: { opportunityId, personId } },
      update: writable,
      create: { workspaceId, opportunityId, personId, ...writable },
    });
    return toOpportunityContact(row as Record<string, unknown>);
  }

  async listRelations(workspaceId: string, accountId: string): Promise<RelationEdge[]> {
    const p = await this.client();
    // The edges are between PEOPLE, and which people belong to this customer is
    // now the affiliation's question rather than the person's. Not filtered on
    // endedAt: a relationship map that dropped everyone who left would silently
    // rewrite the chain that existed when those interactions happened, and
    // account_relation is evidence.
    const contacts = await p.personAffiliation.findMany({
      where: { workspaceId, accountId },
      select: { personId: true },
    });
    if (contacts.length === 0) return [];
    const ids = contacts.map((c: { personId: string }) => c.personId);

    // An edge belongs to this account if EITHER endpoint does. A relationship
    // that crosses accounts (a referral, a shared board member) is real and must
    // not be dropped just because one end sits elsewhere.
    const rows = await p.accountRelation.findMany({
      where: { workspaceId, OR: [{ fromContactId: { in: ids } }, { toContactId: { in: ids } }] },
    });
    return rows.map((r: Record<string, unknown>) => ({
      fromContactId: String(r.fromContactId),
      toContactId: String(r.toContactId),
      relationType: r.relationType as RelationType,
    }));
  }

  /* --- 行业 (incr/0040) -----------------------------------------------------
     The same five verbs the catalogue vocabularies have, and the same
     assertWritable guard on every write: `industry_code` is the anchor, so a
     patch that reached it would be refused by the grant at the database and is
     refused here first, where the message names the column. */

  async listIndustries(workspaceId: string): Promise<IndustryRecord[]> {
    const p = await this.client();
    const rows = await p.industry.findMany({
      where: { workspaceId },
      orderBy: [{ sortOrder: "asc" }, { industryCode: "asc" }],
    });
    return rows.map((r: IndustryRecord) => ({
      id: r.id,
      workspaceId: r.workspaceId,
      industryCode: r.industryCode,
      name: r.name,
      sortOrder: r.sortOrder,
    }));
  }

  async upsertIndustry(workspaceId: string, input: IndustryDraft): Promise<IndustryRecord> {
    const p = await this.client();
    const update = { name: input.name, updatedAt: new Date() };
    const guard = assertWritable(INDUSTRY_TABLE, update);
    if (!guard.ok) {
      throw new Error(
        `refusing to write a locked industry column: ${guard.violations.map((v) => v.message).join("; ")}`,
      );
    }
    const tail = await p.industry.aggregate({ where: { workspaceId }, _max: { sortOrder: true } });
    const row = await p.industry.upsert({
      where: { workspaceId_industryCode: { workspaceId, industryCode: input.industryCode } },
      update,
      create: {
        workspaceId,
        industryCode: input.industryCode,
        sortOrder: (tail._max?.sortOrder ?? 0) + 1,
        ...update,
      },
    });
    return {
      id: row.id,
      workspaceId: row.workspaceId,
      industryCode: row.industryCode,
      name: row.name,
      sortOrder: row.sortOrder,
    };
  }

  async setIndustryOrder(
    workspaceId: string,
    orders: readonly { id: string; sortOrder: number }[],
  ): Promise<void> {
    const p = await this.client();
    for (const o of orders) {
      const patch = { sortOrder: o.sortOrder, updatedAt: new Date() };
      const guard = assertWritable(INDUSTRY_TABLE, patch);
      if (!guard.ok) {
        throw new Error(
          `refusing to write a locked industry column: ${guard.violations.map((v) => v.message).join("; ")}`,
        );
      }
      await p.industry.updateMany({ where: { workspaceId, id: o.id }, data: patch });
    }
  }

  async removeIndustry(workspaceId: string, industryId: string): Promise<boolean> {
    const p = await this.client();
    // The service refused an industry in use; fk_account_industry RESTRICTs
    // underneath as the last line.
    const { count } = await p.industry.deleteMany({ where: { workspaceId, id: industryId } });
    return count > 0;
  }

  async countAccountsByIndustry(workspaceId: string, industryId: string): Promise<number> {
    const p = await this.client();
    // Soft-deleted customers do not count: an industry nothing live carries is
    // one the workspace may retire.
    return p.account.count({ where: { workspaceId, industryId, deletedAt: null } });
  }

  /* --- 客户类型 / 客户规模 (incr/0071) ---------------------------------------
     Same five verbs, same assertWritable guard, as 行业 above. */

  async listCustomerTypes(workspaceId: string): Promise<CustomerTypeRecord[]> {
    const p = await this.client();
    const rows = await p.customerType.findMany({
      where: { workspaceId },
      orderBy: [{ sortOrder: "asc" }, { customerTypeCode: "asc" }],
    });
    return rows.map((r: CustomerTypeRecord) => ({
      id: r.id,
      workspaceId: r.workspaceId,
      customerTypeCode: r.customerTypeCode,
      name: r.name,
      sortOrder: r.sortOrder,
    }));
  }

  async upsertCustomerType(workspaceId: string, input: CustomerTypeDraft): Promise<CustomerTypeRecord> {
    const p = await this.client();
    const update = { name: input.name, updatedAt: new Date() };
    const guard = assertWritable(CUSTOMER_TYPE_TABLE, update);
    if (!guard.ok) {
      throw new Error(
        `refusing to write a locked customer type column: ${guard.violations.map((v) => v.message).join("; ")}`,
      );
    }
    const tail = await p.customerType.aggregate({ where: { workspaceId }, _max: { sortOrder: true } });
    const row = await p.customerType.upsert({
      where: { workspaceId_customerTypeCode: { workspaceId, customerTypeCode: input.customerTypeCode } },
      update,
      create: {
        workspaceId,
        customerTypeCode: input.customerTypeCode,
        sortOrder: (tail._max?.sortOrder ?? 0) + 1,
        ...update,
      },
    });
    return {
      id: row.id,
      workspaceId: row.workspaceId,
      customerTypeCode: row.customerTypeCode,
      name: row.name,
      sortOrder: row.sortOrder,
    };
  }

  async setCustomerTypeOrder(
    workspaceId: string,
    orders: readonly { id: string; sortOrder: number }[],
  ): Promise<void> {
    const p = await this.client();
    for (const o of orders) {
      const patch = { sortOrder: o.sortOrder, updatedAt: new Date() };
      const guard = assertWritable(CUSTOMER_TYPE_TABLE, patch);
      if (!guard.ok) {
        throw new Error(
          `refusing to write a locked customer type column: ${guard.violations.map((v) => v.message).join("; ")}`,
        );
      }
      await p.customerType.updateMany({ where: { workspaceId, id: o.id }, data: patch });
    }
  }

  async removeCustomerType(workspaceId: string, customerTypeId: string): Promise<boolean> {
    const p = await this.client();
    const { count } = await p.customerType.deleteMany({ where: { workspaceId, id: customerTypeId } });
    return count > 0;
  }

  async countAccountsByCustomerType(workspaceId: string, customerTypeId: string): Promise<number> {
    const p = await this.client();
    return p.account.count({ where: { workspaceId, customerTypeId, deletedAt: null } });
  }

  async listCustomerSizes(workspaceId: string): Promise<CustomerSizeRecord[]> {
    const p = await this.client();
    const rows = await p.customerSize.findMany({
      where: { workspaceId },
      orderBy: [{ sortOrder: "asc" }, { customerSizeCode: "asc" }],
    });
    return rows.map((r: CustomerSizeRecord) => ({
      id: r.id,
      workspaceId: r.workspaceId,
      customerSizeCode: r.customerSizeCode,
      name: r.name,
      sortOrder: r.sortOrder,
    }));
  }

  async upsertCustomerSize(workspaceId: string, input: CustomerSizeDraft): Promise<CustomerSizeRecord> {
    const p = await this.client();
    const update = { name: input.name, updatedAt: new Date() };
    const guard = assertWritable(CUSTOMER_SIZE_TABLE, update);
    if (!guard.ok) {
      throw new Error(
        `refusing to write a locked customer size column: ${guard.violations.map((v) => v.message).join("; ")}`,
      );
    }
    const tail = await p.customerSize.aggregate({ where: { workspaceId }, _max: { sortOrder: true } });
    const row = await p.customerSize.upsert({
      where: { workspaceId_customerSizeCode: { workspaceId, customerSizeCode: input.customerSizeCode } },
      update,
      create: {
        workspaceId,
        customerSizeCode: input.customerSizeCode,
        sortOrder: (tail._max?.sortOrder ?? 0) + 1,
        ...update,
      },
    });
    return {
      id: row.id,
      workspaceId: row.workspaceId,
      customerSizeCode: row.customerSizeCode,
      name: row.name,
      sortOrder: row.sortOrder,
    };
  }

  async setCustomerSizeOrder(
    workspaceId: string,
    orders: readonly { id: string; sortOrder: number }[],
  ): Promise<void> {
    const p = await this.client();
    for (const o of orders) {
      const patch = { sortOrder: o.sortOrder, updatedAt: new Date() };
      const guard = assertWritable(CUSTOMER_SIZE_TABLE, patch);
      if (!guard.ok) {
        throw new Error(
          `refusing to write a locked customer size column: ${guard.violations.map((v) => v.message).join("; ")}`,
        );
      }
      await p.customerSize.updateMany({ where: { workspaceId, id: o.id }, data: patch });
    }
  }

  async removeCustomerSize(workspaceId: string, customerSizeId: string): Promise<boolean> {
    const p = await this.client();
    const { count } = await p.customerSize.deleteMany({ where: { workspaceId, id: customerSizeId } });
    return count > 0;
  }

  async countAccountsByCustomerSize(workspaceId: string, customerSizeId: string): Promise<number> {
    const p = await this.client();
    return p.account.count({ where: { workspaceId, customerSizeId, deletedAt: null } });
  }

  /* --- 客户性质 (incr/0072) --------------------------------------------------
     The fourth vocabulary, same five verbs again. */

  async listCustomerNatures(workspaceId: string): Promise<CustomerNatureRecord[]> {
    const p = await this.client();
    const rows = await p.customerNature.findMany({
      where: { workspaceId },
      orderBy: [{ sortOrder: "asc" }, { customerNatureCode: "asc" }],
    });
    return rows.map((r: CustomerNatureRecord) => ({
      id: r.id,
      workspaceId: r.workspaceId,
      customerNatureCode: r.customerNatureCode,
      name: r.name,
      sortOrder: r.sortOrder,
    }));
  }

  async upsertCustomerNature(workspaceId: string, input: CustomerNatureDraft): Promise<CustomerNatureRecord> {
    const p = await this.client();
    const update = { name: input.name, updatedAt: new Date() };
    const guard = assertWritable(CUSTOMER_NATURE_TABLE, update);
    if (!guard.ok) {
      throw new Error(
        `refusing to write a locked customer nature column: ${guard.violations.map((v) => v.message).join("; ")}`,
      );
    }
    const tail = await p.customerNature.aggregate({ where: { workspaceId }, _max: { sortOrder: true } });
    const row = await p.customerNature.upsert({
      where: { workspaceId_customerNatureCode: { workspaceId, customerNatureCode: input.customerNatureCode } },
      update,
      create: {
        workspaceId,
        customerNatureCode: input.customerNatureCode,
        sortOrder: (tail._max?.sortOrder ?? 0) + 1,
        ...update,
      },
    });
    return {
      id: row.id,
      workspaceId: row.workspaceId,
      customerNatureCode: row.customerNatureCode,
      name: row.name,
      sortOrder: row.sortOrder,
    };
  }

  async setCustomerNatureOrder(
    workspaceId: string,
    orders: readonly { id: string; sortOrder: number }[],
  ): Promise<void> {
    const p = await this.client();
    for (const o of orders) {
      const patch = { sortOrder: o.sortOrder, updatedAt: new Date() };
      const guard = assertWritable(CUSTOMER_NATURE_TABLE, patch);
      if (!guard.ok) {
        throw new Error(
          `refusing to write a locked customer nature column: ${guard.violations.map((v) => v.message).join("; ")}`,
        );
      }
      await p.customerNature.updateMany({ where: { workspaceId, id: o.id }, data: patch });
    }
  }

  async removeCustomerNature(workspaceId: string, customerNatureId: string): Promise<boolean> {
    const p = await this.client();
    const { count } = await p.customerNature.deleteMany({ where: { workspaceId, id: customerNatureId } });
    return count > 0;
  }

  async countAccountsByCustomerNature(workspaceId: string, customerNatureId: string): Promise<number> {
    const p = await this.client();
    return p.account.count({ where: { workspaceId, customerNatureId, deletedAt: null } });
  }

  async healthInputs(workspaceId: string, accountId: string): Promise<HealthInputs> {
    const p = await this.client();

    const [opportunities, projects] = await Promise.all([
      // Every opportunity, not only the open ones: the open set drives the
      // pipeline factor, while the full set is what the recency proxy reads.
      p.opportunity.findMany({
        where: { workspaceId, accountId, deletedAt: null },
        // sourceProjectId: incr/0019's renewal marker, read by the renewal
        // factor (L4 batch three) - a deal opened off a project IS a renewal.
        select: { id: true, stage: true, amount: true, status: true, sourceProjectId: true },
      }),
      p.project.findMany({
        where: { workspaceId, accountId, status: { in: ["planning", "active", "on_hold"] } },
        select: { id: true, health: true },
      }),
    ]);

    const projectIds = projects.map((x: { id: string }) => x.id);

    // "Last interaction" is now a REAL interaction (ADR-006, incr/0004).
    //
    // It used to be the most recent stage movement on the account's deals -
    // named honestly as an approximation, but an approximation that reported
    // three calls, two proposals and a site visit as NO CONTACT unless somebody
    // also dragged a card. The evidence plane exists so this can be the truth.
    //
    // Note this changes what the same constants MEASURE. Health scores move on
    // the deploy that lands this, and accounts that looked fresh because a card
    // moved will correctly go red. That is a correction, not a regression, and
    // ADR-006 records that it needs a release note rather than a silent ship.
    const lastContact = await p.interaction.findFirst({
      where: { workspaceId, accountId },
      orderBy: { occurredAt: "desc" },
      select: { occurredAt: true },
    });
    const overdueRevenueCount =
      projectIds.length === 0
        ? 0
        : await p.revenueSchedule.count({
            where: { workspaceId, projectId: { in: projectIds }, status: "overdue" },
          });

    return {
      openOpportunities: opportunities
        .filter((o: { status: string }) => o.status === "open")
        .map((o: { stage: string; amount: unknown }) => ({
          stage: o.stage,
          amount: o.amount == null ? null : Number(String(o.amount)),
        })),
      lastInteractionAt: (lastContact?.occurredAt as Date | undefined) ?? null,
      projectHealth: projects.map((x: { health: string }) => x.health as ProjectHealth),
      overdueRevenueCount,
      renewal: await this.renewalHealthInput(
        workspaceId,
        accountId,
        opportunities.some(
          (o: { status: string; sourceProjectId: string | null }) => o.status === "open" && o.sourceProjectId != null,
        ),
      ),
    };
  }

  /**
   * The fifth factor's sources (L4 batch three): the account's contracts, who
   * renewed which, their renewal outcomes, and the workspace's look-ahead.
   *
   * A THROW HERE IS DELIBERATE, not caught: §5 says a factor whose source
   * cannot be read means NO score at all, never a score that quietly left one
   * factor out. The page catches it and shows the card without a number.
   */
  private async renewalHealthInput(
    workspaceId: string,
    accountId: string,
    hasOpenRenewalDeal: boolean,
  ): Promise<RenewalHealthInput> {
    const p = await this.client();
    const [contracts, policy] = await Promise.all([
      p.contract.findMany({
        where: { workspaceId, accountId },
        select: { id: true, status: true, termEnd: true, noticeDays: true },
      }),
      p.renewalPolicy.findUnique({ where: { workspaceId }, select: { windowDays: true } }),
    ]);
    const ids = contracts.map((c: { id: string }) => c.id);
    const [successors, events] = ids.length === 0
      ? [[], []]
      : await Promise.all([
          p.contract.findMany({
            where: { workspaceId, renewedFromContractId: { in: ids } },
            select: { renewedFromContractId: true },
          }),
          p.renewalEvent.findMany({
            where: { workspaceId, contractId: { in: ids }, eventType: { in: ["lost", "downgraded"] } },
            select: { eventType: true, occurredAt: true },
          }),
        ]);
    const renewed = new Set((successors as Array<{ renewedFromContractId: string | null }>).map((s) => s.renewedFromContractId));
    return {
      // Same default the delivery store falls back to (incr/0066).
      windowDays: policy?.windowDays ?? 90,
      hasOpenRenewalDeal,
      contracts: contracts.map((c: { id: string; status: string; termEnd: Date | null; noticeDays: number }) => ({
        status: c.status,
        termEnd: c.termEnd,
        noticeDays: Number(c.noticeDays),
        renewed: renewed.has(c.id),
      })),
      events: (events as Array<{ eventType: string; occurredAt: Date }>).map((e) => ({
        eventType: e.eventType,
        occurredAt: e.occurredAt,
      })),
    };
  }

  async listAccountPlans(workspaceId: string, accountId: string): Promise<AccountPlanRecord[]> {
    const p = await this.client();
    const rows = await p.accountPlan.findMany({ where: { workspaceId, accountId } });
    return rows.map(r => toAccountPlan(r as unknown as Record<string, unknown>)).sort(accountPlanHistoryOrder);
  }

  async getAccountPlan(workspaceId: string, accountId: string, now = new Date()): Promise<AccountPlanRecord | null> {
    return selectAccountPlan(await this.listAccountPlans(workspaceId, accountId), now).plan;
  }

  async getAccountPlanForPeriod(workspaceId: string, accountId: string, period: string): Promise<AccountPlanRecord | null> {
    const p = await this.client();
    const row = await p.accountPlan.findUnique({ where: { workspaceId_accountId_period: { workspaceId, accountId, period } } });
    return row ? toAccountPlan(row as unknown as Record<string, unknown>) : null;
  }

  async latestAccountPlan(workspaceId: string, accountId: string): Promise<AccountPlanRecord | null> {
    return (await this.listAccountPlans(workspaceId, accountId))[0] ?? null;
  }

  private async lockPlanAccount(tx: Prisma.TransactionClient, workspaceId: string, accountId: string): Promise<boolean> {
    const rows = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM yucer_core.account
      WHERE workspace_id = ${workspaceId}::uuid AND id = ${accountId}::uuid AND deleted_at IS NULL
      FOR UPDATE`;
    return rows.length > 0;
  }

  async replaceAccountPlan(workspaceId: string, accountId: string, target: AccountPlanTarget,
    plan: AccountPlanWrite, reopenAt?: Date): Promise<boolean> {
    const p = await this.client();
    return p.$transaction(async tx => {
      if (!(await this.lockPlanAccount(tx, workspaceId, accountId))) return false;
      const row = await tx.accountPlan.findUnique({ where: { workspaceId_accountId_period: { workspaceId, accountId, period: target.period } } });
      if (!matchesAccountPlan(row ? toAccountPlan(row as unknown as Record<string, unknown>) : null, target) || plan.period !== target.period) return false;
      if (reopenAt) {
        const rows = await tx.accountPlan.findMany({ where: { workspaceId, accountId, id: { not: target.id } } });
        const active = selectAccountPlan(rows.map(r => toAccountPlan(r as unknown as Record<string, unknown>)), reopenAt);
        if (active.plan || active.conflict) return false;
      }
      await this.writeAccountPlan(tx, workspaceId, { ...plan, accountId });
      return true;
    });
  }

  async saveAccountDesignation(workspaceId: string, accountId: string, tier: AccountTier,
    plan?: AccountPlanWrite, expectedTarget?: AccountPlanTarget | null): Promise<boolean> {
    const p = await this.client();
    return p.$transaction(async tx => {
      if (!(await this.lockPlanAccount(tx, workspaceId, accountId))) return false;
      if (plan) {
        const rows = await tx.accountPlan.findMany({ where: { workspaceId, accountId } });
        const previous = rows.find(r => r.period === plan.period);
        if (expectedTarget ? !matchesAccountPlan(previous ? toAccountPlan(previous as unknown as Record<string, unknown>) : null, expectedTarget) : !!previous) return false;
        if (!previous && rows.some(r => sameAccountPlanRange(r.period, plan.period))) return false;
      }
      const level = await tx.importanceLevel.findFirst({ where: { workspaceId, subject: "account", levelCode: tier } });
      const data = { tier, tierLevelId: level?.id ?? null, updatedAt: new Date() };
      const guard = assertWritable(ACCOUNT_TABLE, data);
      if (!guard.ok) throw new Error("refusing to write locked account designation columns");
      const updated = await tx.account.updateMany({ where: { id: accountId, workspaceId, deletedAt: null }, data });
      if (updated.count === 0) return false;
      if (plan) await this.writeAccountPlan(tx, workspaceId, { ...plan, accountId });
      return true;
    });
  }

  async upsertAccountPlan(workspaceId: string, plan: AccountPlanWrite & { accountId: string }): Promise<AccountPlanRecord> {
    const p = await this.client();
    return p.$transaction(async tx => {
      if (!(await this.lockPlanAccount(tx, workspaceId, plan.accountId))) throw new Error("account was not found");
      return this.writeAccountPlan(tx, workspaceId, plan);
    });
  }

  private async writeAccountPlan(
    p: Pick<PrismaClient, "accountPlan">,
    workspaceId: string,
    plan: AccountPlanWrite & { accountId: string },
  ): Promise<AccountPlanRecord> {
    const previous = await p.accountPlan.findUnique({ where: {
      workspaceId_accountId_period: { workspaceId, accountId: plan.accountId, period: plan.period },
    } });
    const { period: _period, ...fields } = accountPlanWrite(plan);
    const data = { ...fields,
      updatedAt: new Date(Math.max(Date.now(), previous ? previous.updatedAt.getTime() + 1 : 0)),
    };
    // The update half only. account_id and period are the identity that was
    // matched on, so they are not among the columns a re-plan may move - which
    // is exactly what 98's whitelist says for this table.
    const guard = assertWritable(PLAN_TABLE, data);
    if (!guard.ok) {
      throw new Error(
        `refusing to write a locked account_plan column: ${guard.violations.map((v) => v.message).join("; ")}`,
      );
    }
    const row = (await p.accountPlan.upsert({
      where: {
        workspaceId_accountId_period: {
          workspaceId,
          accountId: plan.accountId,
          period: plan.period,
        },
      },
      update: data,
      create: { workspaceId, accountId: plan.accountId, period: plan.period, ...data },
    })) as Record<string, unknown>;
    return toAccountPlan(row);
  }
}

function toAccountPlan(r: Record<string, unknown>): AccountPlanRecord {
  const decimal = r.targetAmount as { toFixed: (places: number) => string } | number | null;
  return versionedAccountPlan({
    id: String(r.id), workspaceId: String(r.workspaceId), accountId: String(r.accountId),
    period: String(r.period), targetAmount: decimal == null ? null : Number(decimal),
    targetAmountExact: decimal == null ? null : decimal.toFixed(2),
    contactCadenceDays: Number(r.contactCadenceDays), execCadenceDays: Number(r.execCadenceDays),
    ownerSub: (r.ownerSub as string | null) ?? null, presalesSub: (r.presalesSub as string | null) ?? null,
    deliverySub: (r.deliverySub as string | null) ?? null, status: r.status as "active" | "closed",
    closeReason: (r.closeReason as string | null) ?? null,
    updatedAt: r.updatedAt as Date | undefined, currency: (r.currency as string) ?? "CNY",
    chainGoal: (r.chainGoal as string | null) ?? null, targetLines: (r.targetLines as string | null) ?? null,
  });
}

function toAccount(
  r: Record<string, unknown>,
  industryNames: Map<string, string>,
  customerTypeNames: Map<string, string>,
  customerSizeNames: Map<string, string>,
  customerNatureNames: Map<string, string>,
): AccountRecord {
  const industryId = (r.industryId as string | null) ?? null;
  const customerTypeId = (r.customerTypeId as string | null) ?? null;
  const customerSizeId = (r.customerSizeId as string | null) ?? null;
  const customerNatureId = (r.customerNatureId as string | null) ?? null;
  return {
    id: String(r.id),
    workspaceId: String(r.workspaceId),
    accountNo: String(r.accountNo),
    name: String(r.name),
    industryId,
    industry: industryId ? industryNames.get(industryId) ?? null : null,
    customerTypeId,
    customerType: customerTypeId ? customerTypeNames.get(customerTypeId) ?? null : null,
    customerSizeId,
    customerSize: customerSizeId ? customerSizeNames.get(customerSizeId) ?? null : null,
    customerNatureId,
    customerNature: customerNatureId ? customerNatureNames.get(customerNatureId) ?? null : null,
    regionId: (r.regionId as string | null) ?? null,
    region: (r.salesRegion as {name: string} | null)?.name ?? (r.region as string | null) ?? null,
    province: (r.province as string | null) ?? null,
    segmentId: (r.segmentId as string | null) ?? null,
    ownerSub: (r.ownerSub as string | null) ?? null,
    healthScore: (r.healthScore as number | null) ?? null,
    status: r.status as AccountStatus,
    tier: (r.tier as AccountTier | undefined) ?? "standard",
    tierLevelId: (r.tierLevelId as string | null | undefined) ?? null,
    creditCode: (r.creditCode as string | null) ?? null,
    website: (r.website as string | null) ?? null,
    employeeCount: (r.employeeCount as number | null) ?? null,
    parentId: (r.parentId as string | null) ?? null,
  };
}

/**
 * A person plus their employment, as the ContactRecord every reader still
 * expects. `link` is undefined only where the caller has no affiliation in
 * hand; the fields it supplies then read as absent rather than as wrong.
 */
function toContact(r: Record<string, unknown>, link?: Record<string, unknown>): ContactRecord {
  return {
    id: String(r.id),
    workspaceId: String(r.workspaceId),
    accountId: link ? String(link.accountId) : "",
    name: String(r.name),
    title: (link?.title as string | null) ?? null,
    department: (link?.department as string | null) ?? null,
    email: (r.email as string | null) ?? null,
    mobile: (r.mobile as string | null) ?? null,
    wechat: (r.wechat as string | null) ?? null,
    status: String(r.status),
    sortOrder: (link?.sortOrder as number | undefined) ?? 0,
  };
}

function toOpportunityContact(r: Record<string, unknown>): OpportunityContactRecord {
  return {
    id: String(r.id),
    workspaceId: String(r.workspaceId),
    opportunityId: String(r.opportunityId),
    personId: String(r.personId),
    buyingRole: r.buyingRole as OpportunityContactRecord["buyingRole"],
    influence: (r.influence as number | null) ?? null,
    isPrimary: Boolean(r.isPrimary),
    stance: (r.stance as OpportunityContactRecord["stance"]) ?? null,
  };
}
