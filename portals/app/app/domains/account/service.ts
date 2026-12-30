// D4 application service: gate -> rule -> persistence for accounts.
//
// The health recompute is the interesting one. health_score is a DERIVED value
// that exists only for sorting and alerting, and the spec is explicit that it is
// never the sole basis for a business decision. Two consequences implemented
// here rather than merely documented:
//
//   - recomputeHealth() reads source data and writes the number. It never reads
//     the stored score, so a wrong value can only be replaced, never compounded.
//   - It returns the CONTRIBUTIONS alongside the number. A red account whose
//     only explanation is "the model said so" is an account nobody acts on.

import { accountPlanWrite, isAccountPlanTarget, matchesAccountPlan, selectAccountPlan } from "./lib/account-plan-state";
import { accountPlanViolation } from "./lib/account-plan";
import type { ImportanceLevel, ImportanceScheme } from "./lib/importance";
import { DEFAULT_IMPORTANCE_LEVELS, DEFAULT_PRIORITY_MATRIX } from "./lib/importance-vocab";
import { recordHealthReading } from "./health-record";
import type { HealthSnapshot, SnapshotSource } from "./lib/health-history";
import { isProvince } from "../shared/provinces";
import {
  MARKET_SCOPES,
  provinceFrame,
  CODE_BODY,
  scopeOpen,
  scopePrefix,
  type DivisionTemplate,
  type MarketMember,
  type MarketScope,
} from "../shared/market-division";
import type { Entitlement } from "../../entitlement/types";
import { can, type PermissionHolder } from "../../authz/decide";
import {
  accountGaps,
  fillable,
  forModel,
  FILLABLE_FIELDS,
  type AccountGap,
} from "./lib/completeness";
import type { PipelineStore } from "../pipeline/store";
import type { DeliveryStore } from "../delivery/store";
import type { SignalStore } from "../signal/store";
import type { FieldStore } from "./field-store";
import { isEmptyShell, type Footprint } from "./lib/footprint";
import { planPlanClose, planPlanReopen } from "./lib/plan-lifecycle";
import { contractPhase } from "../delivery/lib/contract";
import { deriveAccountStatus, RUNNING_PROJECT_STATUSES, type AccountStatusFacts } from "./lib/status";
import type { PlanningStore } from "../planning/store";
import type { StrategyStore } from "../strategy/store";
import type { AuthzStore } from "../../authz/store";
import { fail, ok, violation, type RuleResult, type Violation } from "../shared/result";
import { AccountHierarchyError, planAccountRegistrationHierarchy, planAccountParent } from "./lib/parent";
import { chainForOpportunity } from "./lib/buying-role";
import { denied } from "../pipeline/service";
import {
  type ChainCoverage,
  type ContactNode,
  type AccountStatus,
  type DecisionRole,
  type HealthResult,
  type RelationEdge,
  type Stance,
  DECISION_ROLES,
  STANCES,
  analyzeChain,
  deriveHealth,
} from "./lib/health";
import type { Stage } from "../pipeline/lib/stage";
import {
  ACCOUNT_TIERS,
  type AccountFilter,
  type AccountPlanRecord,
  type AccountPlanDraft,
  type AccountPlanTarget,
  type AccountRecord,
  type IndustryRecord,
  type CustomerTypeRecord,
  type CustomerSizeRecord,
  type CustomerNatureRecord,
  type MarketDivisionRecord,
  type AccountStore,
  type AccountTier,
  type ContactRecord,
  type OpportunityContactRecord,
  type NewAccount,
} from "./store";
import { planContact, type ContactDraft } from "./lib/contact";
import {
  DEFAULT_INDUSTRIES,
  planIndustry,
  planIndustryRemoval,
  resolveIndustry,
  type IndustryDraft,
} from "./lib/industry-vocab";
import {
  DEFAULT_CUSTOMER_TYPES,
  planCustomerType,
  planCustomerTypeRemoval,
  type CustomerTypeDraft,
} from "./lib/customer-type";
import {
  DEFAULT_CUSTOMER_SIZES,
  planCustomerSize,
  planCustomerSizeRemoval,
  type CustomerSizeDraft,
} from "./lib/customer-size";
import {
  DEFAULT_CUSTOMER_NATURES,
  planCustomerNature,
  planCustomerNatureRemoval,
  type CustomerNatureDraft,
} from "./lib/customer-nature";
import { planMove, type MoveDirection } from "../catalog/lib/lifecycle";

export interface AccountContext {
  workspaceId: string;
  sub: string;
  holder: PermissionHolder;
  entitlement: Entitlement;
  store: AccountStore;
  strategy?: Pick<StrategyStore, "listSegments">;
  now?: Date;
}

/**
 * How this workspace divides its market: 大区 and the provinces in each.
 *
 * GATED ON account.view, not on a new action. Reading how the customer base is
 * grouped is part of reading the customer base - a member who may list accounts
 * may see which 大区 they fall in, and one who may not has no use for the
 * grouping. Feature keys are frozen at 19 and this is not separately sellable
 * (ADR-017), so it earns no key of its own either.
 *
 * "data", not "ui": this answers a read, and the caller decides what to draw.
 */
/**
 * Replace the workspace's whole carve with a shipped one.
 *
 * REPLACES, DELIBERATELY. Both the five-way and the seven-way place all 34
 * provinces, so importing one is a statement about the entire market, not an
 * addition to it - merging would leave divisions from the old carve holding
 * provinces the new one has claimed elsewhere, which is a shape neither
 * template describes and nobody asked for. The caller is told how many
 * divisions it is about to discard before it happens.
 *
 * Divisions the template does not have are removed only AFTER their provinces
 * have been re-placed, because the foreign key refuses to drop one that still
 * holds any (ON DELETE RESTRICT) - the order here is the constraint's, not a
 * preference.
 */
export async function importDivisionTemplate(
  ctx: AccountContext,
  key: string,
): Promise<RuleResult<{ key: string; divisions: number; replaced: number }>> {
  const gate = can(ctx.holder, ctx.entitlement, "planning.division.upsert", "data");
  if (!gate.allowed) return denied(gate);

  /* FROM THE TABLE (incr/0045): the store answers only the carves that cut
     this workspace's frame, so a key from another frame - 五分法 under 陕西,
     陕西三分法 under 中国市场 - is not found HERE, and that is the refusal:
     adopting it would land codes the database refuses there, and would be
     the wrong answer even if it did not. */
  const scope = await ctx.store.getMarketScope(ctx.workspaceId);
  const template = (await ctx.store.listCarves(ctx.workspaceId)).find((t) => t.key === key);
  if (!template) {
    return fail(violation(
      "template_unknown",
      `${key} is not a carve of this workspace's frame ${scope.kind}/${scope.code ?? "-"}`,
      "key",
    ));
  }

  const before = await ctx.store.listMarketDivisions(ctx.workspaceId);

  for (const d of template.divisions) {
    await ctx.store.upsertMarketDivision(ctx.workspaceId, {
      code: d.code, name: d.name, sortOrder: d.sortOrder,
    });
  }
  for (const [member, code] of Object.entries(template.members)) {
    await ctx.store.placeMember(ctx.workspaceId, member, code);
  }
  // Now that nothing points at them.
  const keep = new Set(template.divisions.map((d) => d.code));
  let replaced = 0;
  for (const old of before) {
    if (keep.has(old.code)) continue;
    await ctx.store.removeMarketDivision(ctx.workspaceId, old.code);
    replaced += 1;
  }

  return ok({ key, divisions: template.divisions.length, replaced });
}

/**
 * Create a 大区, or rename one that exists, and set which members it holds -
 * provinces under 中国市场, cities under 省级市场.
 *
 * THE TENANT OWNS THE LIST. Five are preset because a workspace has to start
 * somewhere, not because five is right: a company that sells through a 新疆基地
 * covering one province is dividing its market correctly, and nothing here
 * should argue. Codes are the anchor - upserting an existing one renames it.
 *
 * A PROVINCE ALREADY IN ANOTHER 大区 IS MOVED, not refused (owner). Refusing
 * would make the caller go and unassign it first, which is two screens to say
 * one thing; and the primary key means it could never have been in two places
 * anyway. `moved` reports which ones changed hands, so the interface can say so
 * rather than silently reorganising somebody else's division.
 */
export async function saveMarketDivision(
  ctx: AccountContext,
  input: { code: string; name: string; sortOrder?: number; members: readonly string[] },
): Promise<RuleResult<{ code: string; moved: { member: MarketMember; from: string }[] }>> {
  const gate = can(ctx.holder, ctx.entitlement, "planning.division.upsert", "data");
  if (!gate.allowed) return denied(gate);

  const code = input.code.trim();
  const name = input.name.trim();
  if (!code) return fail(violation("code_required", "a division needs a code", "code"));
  if (!name) return fail(violation("name_required", "a division needs a name", "name"));
  /* THE CODE'S SHAPE IS THE FRAME'S (incr/0043, 0045). A national code
     carries CHINA-; a province code carries no prefix at all - the province
     is its own column - and is an adcode or a word. The form composes it, so
     a person never types this wrong; an import can, and
     chk_market_division_code_frame would refuse it with a constraint name.
     Said here in the product's own words first. */
  const scope = await ctx.store.getMarketScope(ctx.workspaceId);
  const prefix = scopePrefix(scope);
  if (!code.startsWith(prefix)) {
    return fail(violation(
      "code_prefix",
      `${code} does not carry the ${scope.kind} frame's prefix ${prefix}`,
      "code",
    ));
  }
  if (!CODE_BODY.test(code.slice(prefix.length))) {
    return fail(violation(
      "code_shape",
      `${code}: after the prefix a code is letters, digits and underscores, and under a province frame it carries no prefix`,
      "code",
    ));
  }

  /* A MEMBER IS ONE OF THE FRAME'S OWN. Under 中国市场 that is one of the 34
     province names 0036 CHECKs; under 陕西 it is one of the ten cities 0045's
     foreign key resolves. Refused here, in the product's words, before either
     constraint refuses it in Postgres's. */
  const ground = new Map((await ctx.store.listFrameMembers(ctx.workspaceId)).map((m) => [m.key, m]));
  for (const k of input.members) {
    if (!ground.has(k)) {
      return fail(violation(
        "member_unknown",
        `${k} is not part of the ${scope.kind} frame's ground`,
        "members",
      ));
    }
  }

  const before = await ctx.store.listMarketDivisions(ctx.workspaceId);
  await ctx.store.upsertMarketDivision(ctx.workspaceId, { code, name, sortOrder: input.sortOrder });

  const wanted = new Set(input.members);
  const moved: { member: MarketMember; from: string }[] = [];

  for (const k of wanted) {
    const owner = before.find((d) => d.code !== code && d.members.some((m) => m.key === k));
    if (owner) moved.push({ member: ground.get(k)!, from: owner.name });
    await ctx.store.placeMember(ctx.workspaceId, k, code);
  }
  /* Members this division used to hold and no longer claims become UNPLACED
     rather than being left behind: the form states the whole membership, so a
     member dropped from it has been deliberately removed. Unplaced is a real
     state the roster reports, not a loss. */
  const mine = before.find((d) => d.code === code)?.members ?? [];
  for (const m of mine) {
    if (!wanted.has(m.key)) await ctx.store.placeMember(ctx.workspaceId, m.key, null);
  }

  return ok({ code, moved });
}

/**
 * Remove a 大区.
 *
 * REFUSED WHILE IT STILL HOLDS PROVINCES, which is the foreign key's own rule
 * (ON DELETE RESTRICT) said in the product's terms. Cascading would silently
 * unplace everything it held, and those provinces would then vanish from every
 * roll-up grouped by 大区 with nothing to say why.
 */
export async function removeMarketDivision(
  ctx: AccountContext,
  code: string,
): Promise<RuleResult<{ code: string }>> {
  const gate = can(ctx.holder, ctx.entitlement, "planning.division.upsert", "data");
  if (!gate.allowed) return denied(gate);

  const divisions = await ctx.store.listMarketDivisions(ctx.workspaceId);
  const target = divisions.find((d) => d.code === code);
  if (!target) {
    return fail(violation("division_unknown", `${code} is not a division here`, "code"));
  }
  if (target.members.length > 0) {
    return fail(violation(
      "division_not_empty",
      `${code} still holds ${target.members.length} members`,
      "code",
    ));
  }
  await ctx.store.removeMarketDivision(ctx.workspaceId, code);
  return ok({ code });
}

/**
 * Re-order the 大区 - up, down, to the top, to the bottom.
 *
 * THE ORDER IS GLOBAL (owner, 2026-09-09: 这个排序影响全局). sort_order is what
 * every reader of the list follows - the roster, the menus, the situation
 * screen's breadcrumb, every roll-up grouped by 大区 - so the roster is not
 * re-sorted for display; it IS the order, and this is the one verb that
 * changes it. Within the current frame only: a 陕西 carve and the china carve
 * are two lists and never interleave.
 */
export async function moveMarketDivision(
  ctx: AccountContext,
  input: { code: string; direction: MoveDirection },
): Promise<RuleResult<true>> {
  const gate = can(ctx.holder, ctx.entitlement, "planning.division.upsert", "data");
  if (!gate.allowed) return denied(gate);

  const rows = await ctx.store.listMarketDivisions(ctx.workspaceId);
  const plan = planMove(rows.map((r) => ({ id: r.code, movable: true })), input.code, input.direction);
  if (!plan.ok) return plan as RuleResult<true>;

  /* Dense renumbering, written through the upsert that already owns
     sort_order - only the rows whose number changed. */
  const by = new Map(rows.map((r) => [r.code, r]));
  for (const o of plan.value) {
    const row = by.get(o.id)!;
    if (row.sortOrder === o.sortOrder) continue;
    await ctx.store.upsertMarketDivision(ctx.workspaceId, { code: row.code, name: row.name, sortOrder: o.sortOrder });
  }
  return ok(true);
}

/* ---------------------------------------------------------------------------
 * 市场范围 - the frame a workspace carves inside (incr/0043).
 *
 * READ rides account.view, like the divisions: every roster that resolves a
 * customer's 大区 resolves it inside a frame. WRITE is planning.division.upsert
 * - who may re-carve the market is who may choose what it is carved out of.
 * ------------------------------------------------------------------------ */

export async function marketScope(ctx: AccountContext): Promise<RuleResult<MarketScope>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.view", "data");
  if (!gate.allowed) return denied(gate);
  return ok(await ctx.store.getMarketScope(ctx.workspaceId));
}

export async function setMarketScope(
  ctx: AccountContext,
  input: MarketScope,
): Promise<RuleResult<MarketScope>> {
  const gate = can(ctx.holder, ctx.entitlement, "planning.division.upsert", "data");
  if (!gate.allowed) return denied(gate);

  const frame = MARKET_SCOPES.find((s) => s.kind === input.kind);
  if (!frame) return fail(violation("scope_unknown", `${input.kind} is not a frame`, "kind"));
  /* 未建, and refused rather than accepted-and-hollow: a workspace switched to
     a frame it cannot carve in would see an empty roster and a form with no
     members to pick. The selector shows 全球市场 as planned; this is the rule
     behind the greyed control. */
  if (!frame.open) {
    return fail(violation("scope_not_open", `${input.kind} is not open in this build`, "kind"));
  }
  if (input.kind === "province") {
    /* A province frame NAMES ITS PROVINCE (owner: 选择省级时需要确定是哪个省的
       市场), and only a province the product has opened - 陕西 first - can be
       named: the cities and the standard carve arrive together, and a frame
       with neither is the hollow state above wearing a province's name. */
    if (!input.code) {
      return fail(violation("scope_code_required", "a province frame names its province", "code"));
    }
    if (!provinceFrame(input.code)) {
      return fail(violation("scope_province_not_open", `${input.code} is not an open province frame`, "code"));
    }
  }
  const scope: MarketScope = { kind: input.kind, code: input.kind === "province" ? input.code : null };
  if (!scopeOpen(scope)) {
    return fail(violation("scope_not_open", `${scope.kind} is not open in this build`, "kind"));
  }
  await ctx.store.setMarketScope(ctx.workspaceId, scope);
  return ok(scope);
}

/** 五分法 (东/南/西/北/中) - `DIVISION_TEMPLATES`'s `"five"` carve, `incr/0036`'s
 *  own default. Named here rather than re-derived, since the first-contact
 *  seed below and `startup-preset.ts`'s org/territory seed both read it by
 *  this exact key and must agree. */
export const DEFAULT_DIVISION_CARVE_KEY = "five";

export async function listMarketDivisions(
  ctx: AccountContext,
): Promise<RuleResult<MarketDivisionRecord[]>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.view", "data");
  if (!gate.allowed) return denied(gate);

  let rows = await ctx.store.listMarketDivisions(ctx.workspaceId);
  /* FIRST-CONTACT SEEDING, on an EMPTY list - listIndustries's own pattern,
     a few lines below. `incr/0036` only backfilled workspaces that already
     had an account at migration time; a workspace with none - every brand
     new one - reads empty here forever without this. Store calls only
     (`upsertMarketDivision`/`placeMember`), the same two `importDivisionTemplate`
     itself calls, so a manual "导入方案" later and this first read cannot
     disagree about what 五分法 looks like. */
  if (rows.length === 0) {
    const template = (await ctx.store.listCarves(ctx.workspaceId)).find(
      (t) => t.key === DEFAULT_DIVISION_CARVE_KEY,
    );
    if (template) {
      for (const d of template.divisions) {
        await ctx.store.upsertMarketDivision(ctx.workspaceId, { code: d.code, name: d.name, sortOrder: d.sortOrder });
      }
      for (const [member, code] of Object.entries(template.members)) {
        await ctx.store.placeMember(ctx.workspaceId, member, code);
      }
      rows = await ctx.store.listMarketDivisions(ctx.workspaceId);
    }
  }
  return ok(rows);
}

/** The ground the current frame is carved from - what a region may hold. */
export async function frameMembers(ctx: AccountContext): Promise<RuleResult<MarketMember[]>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.view", "data");
  if (!gate.allowed) return denied(gate);
  return ok(await ctx.store.listFrameMembers(ctx.workspaceId));
}

/** 预置方案 - the carves that cut the current frame (incr/0045). */
export async function listCarves(ctx: AccountContext): Promise<RuleResult<DivisionTemplate[]>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.view", "data");
  if (!gate.allowed) return denied(gate);
  return ok(await ctx.store.listCarves(ctx.workspaceId));
}

/* ---------------------------------------------------------------------------
 * 行业 - the workspace's own vocabulary (incr/0040).
 *
 * FIVE VERBS, the same five the catalogue vocabularies have. READ is gated on
 * `account.view` because every screen that lists customers needs the names;
 * WRITE on `account.upsert`, because deciding what industries exist is the same
 * authority as deciding what a customer is - and a seller who may not edit a
 * customer record has no business renaming the categories all of them are
 * filed under.
 * ------------------------------------------------------------------------ */

export async function listIndustries(
  ctx: AccountContext,
): Promise<RuleResult<IndustryRecord[]>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.view", "data");
  if (!gate.allowed) return denied(gate);

  let rows = await ctx.store.listIndustries(ctx.workspaceId);
  /* FIRST-CONTACT SEEDING, on an EMPTY list - the same guard the other
     vocabularies use, and the same rows incr/0040 seeds, so the two paths
     cannot disagree.
     WHAT THE GUARD DOES AND DOES NOT PROMISE. A workspace that deleted SOME
     industries keeps that list exactly as it left it; one that deleted every
     last one gets the shipped set back, because a customer cannot be filed
     under nothing and an empty picker is not a state anybody chose. */
  if (rows.length === 0) {
    for (const d of DEFAULT_INDUSTRIES) {
      await ctx.store.upsertIndustry(ctx.workspaceId, { ...d });
    }
    rows = await ctx.store.listIndustries(ctx.workspaceId);
  }
  return ok(rows);
}

/**
 * How many customers are filed under each industry.
 *
 * A SEPARATE VERB rather than a field on the list, for the reason the win/loss
 * reasons keep the two apart: the customer form needs the names and nothing
 * else, and only the configuration page needs the counts.
 */
export async function industryUsage(
  ctx: AccountContext,
): Promise<RuleResult<Record<string, number>>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.view", "data");
  if (!gate.allowed) return denied(gate);

  const rows = await ctx.store.listIndustries(ctx.workspaceId);
  const out: Record<string, number> = {};
  for (const r of rows) {
    out[r.id] = await ctx.store.countAccountsByIndustry(ctx.workspaceId, r.id);
  }
  return ok(out);
}

export async function upsertIndustry(
  ctx: AccountContext,
  input: IndustryDraft,
): Promise<RuleResult<IndustryRecord>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.upsert", "data");
  if (!gate.allowed) return denied(gate);

  const plan = planIndustry(input);
  if (!plan.ok) return plan as RuleResult<IndustryRecord>;

  return ok(await ctx.store.upsertIndustry(ctx.workspaceId, plan.value));
}

/** Reorder the list - the order every industry picker offers them in. */
export async function moveIndustry(
  ctx: AccountContext,
  input: { industryId: string; direction: MoveDirection },
): Promise<RuleResult<true>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.upsert", "data");
  if (!gate.allowed) return denied(gate);

  const rows = await ctx.store.listIndustries(ctx.workspaceId);
  const plan = planMove(
    rows.map((r) => ({ id: r.id, movable: true })),
    input.industryId,
    input.direction,
  );
  if (!plan.ok) return plan as RuleResult<true>;

  await ctx.store.setIndustryOrder(ctx.workspaceId, plan.value);
  return ok(true);
}

/**
 * Delete an industry outright.
 *
 * Refused while customers are filed under it, and that refusal has a way out
 * the win/loss one does not: re-file those customers and the row becomes
 * deletable. fk_account_industry RESTRICTs underneath as the last line.
 */
export async function removeIndustry(
  ctx: AccountContext,
  input: { industryId: string },
): Promise<RuleResult<true>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.upsert", "data");
  if (!gate.allowed) return denied(gate);

  const filed = await ctx.store.countAccountsByIndustry(ctx.workspaceId, input.industryId);
  const plan = planIndustryRemoval(filed);
  if (!plan.ok) return plan as RuleResult<true>;

  const removed = await ctx.store.removeIndustry(ctx.workspaceId, input.industryId);
  if (!removed) return fail(violation("not_found", "no such industry", "industryId"));
  return ok(true);
}

/* ---------------------------------------------------------------------------
 * 客户类型 - 客户分类's second vocabulary (incr/0071). Same five verbs, same
 * gates, same first-contact seeding as 行业 above - independent of it.
 * ------------------------------------------------------------------------ */

export async function listCustomerTypes(
  ctx: AccountContext,
): Promise<RuleResult<CustomerTypeRecord[]>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.view", "data");
  if (!gate.allowed) return denied(gate);

  let rows = await ctx.store.listCustomerTypes(ctx.workspaceId);
  if (rows.length === 0) {
    for (const d of DEFAULT_CUSTOMER_TYPES) {
      await ctx.store.upsertCustomerType(ctx.workspaceId, { ...d });
    }
    rows = await ctx.store.listCustomerTypes(ctx.workspaceId);
  }
  return ok(rows);
}

export async function customerTypeUsage(
  ctx: AccountContext,
): Promise<RuleResult<Record<string, number>>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.view", "data");
  if (!gate.allowed) return denied(gate);

  const rows = await ctx.store.listCustomerTypes(ctx.workspaceId);
  const out: Record<string, number> = {};
  for (const r of rows) {
    out[r.id] = await ctx.store.countAccountsByCustomerType(ctx.workspaceId, r.id);
  }
  return ok(out);
}

export async function upsertCustomerType(
  ctx: AccountContext,
  input: CustomerTypeDraft,
): Promise<RuleResult<CustomerTypeRecord>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.upsert", "data");
  if (!gate.allowed) return denied(gate);

  const plan = planCustomerType(input);
  if (!plan.ok) return plan as RuleResult<CustomerTypeRecord>;

  return ok(await ctx.store.upsertCustomerType(ctx.workspaceId, plan.value));
}

export async function moveCustomerType(
  ctx: AccountContext,
  input: { customerTypeId: string; direction: MoveDirection },
): Promise<RuleResult<true>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.upsert", "data");
  if (!gate.allowed) return denied(gate);

  const rows = await ctx.store.listCustomerTypes(ctx.workspaceId);
  const plan = planMove(
    rows.map((r) => ({ id: r.id, movable: true })),
    input.customerTypeId,
    input.direction,
  );
  if (!plan.ok) return plan as RuleResult<true>;

  await ctx.store.setCustomerTypeOrder(ctx.workspaceId, plan.value);
  return ok(true);
}

export async function removeCustomerType(
  ctx: AccountContext,
  input: { customerTypeId: string },
): Promise<RuleResult<true>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.upsert", "data");
  if (!gate.allowed) return denied(gate);

  const filed = await ctx.store.countAccountsByCustomerType(ctx.workspaceId, input.customerTypeId);
  const plan = planCustomerTypeRemoval(filed);
  if (!plan.ok) return plan as RuleResult<true>;

  const removed = await ctx.store.removeCustomerType(ctx.workspaceId, input.customerTypeId);
  if (!removed) return fail(violation("not_found", "no such customer type", "customerTypeId"));
  return ok(true);
}

/* ---------------------------------------------------------------------------
 * 客户规模 - 客户分类's third vocabulary (incr/0071). Same shape again.
 * ------------------------------------------------------------------------ */

export async function listCustomerSizes(
  ctx: AccountContext,
): Promise<RuleResult<CustomerSizeRecord[]>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.view", "data");
  if (!gate.allowed) return denied(gate);

  let rows = await ctx.store.listCustomerSizes(ctx.workspaceId);
  if (rows.length === 0) {
    for (const d of DEFAULT_CUSTOMER_SIZES) {
      await ctx.store.upsertCustomerSize(ctx.workspaceId, { ...d });
    }
    rows = await ctx.store.listCustomerSizes(ctx.workspaceId);
  }
  return ok(rows);
}

export async function customerSizeUsage(
  ctx: AccountContext,
): Promise<RuleResult<Record<string, number>>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.view", "data");
  if (!gate.allowed) return denied(gate);

  const rows = await ctx.store.listCustomerSizes(ctx.workspaceId);
  const out: Record<string, number> = {};
  for (const r of rows) {
    out[r.id] = await ctx.store.countAccountsByCustomerSize(ctx.workspaceId, r.id);
  }
  return ok(out);
}

export async function upsertCustomerSize(
  ctx: AccountContext,
  input: CustomerSizeDraft,
): Promise<RuleResult<CustomerSizeRecord>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.upsert", "data");
  if (!gate.allowed) return denied(gate);

  const plan = planCustomerSize(input);
  if (!plan.ok) return plan as RuleResult<CustomerSizeRecord>;

  return ok(await ctx.store.upsertCustomerSize(ctx.workspaceId, plan.value));
}

export async function moveCustomerSize(
  ctx: AccountContext,
  input: { customerSizeId: string; direction: MoveDirection },
): Promise<RuleResult<true>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.upsert", "data");
  if (!gate.allowed) return denied(gate);

  const rows = await ctx.store.listCustomerSizes(ctx.workspaceId);
  const plan = planMove(
    rows.map((r) => ({ id: r.id, movable: true })),
    input.customerSizeId,
    input.direction,
  );
  if (!plan.ok) return plan as RuleResult<true>;

  await ctx.store.setCustomerSizeOrder(ctx.workspaceId, plan.value);
  return ok(true);
}

export async function removeCustomerSize(
  ctx: AccountContext,
  input: { customerSizeId: string },
): Promise<RuleResult<true>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.upsert", "data");
  if (!gate.allowed) return denied(gate);

  const filed = await ctx.store.countAccountsByCustomerSize(ctx.workspaceId, input.customerSizeId);
  const plan = planCustomerSizeRemoval(filed);
  if (!plan.ok) return plan as RuleResult<true>;

  const removed = await ctx.store.removeCustomerSize(ctx.workspaceId, input.customerSizeId);
  if (!removed) return fail(violation("not_found", "no such customer size", "customerSizeId"));
  return ok(true);
}

/* ---------------------------------------------------------------------------
 * 客户性质 - 客户分类's fourth vocabulary (incr/0072). Same shape again.
 * ------------------------------------------------------------------------ */

export async function listCustomerNatures(
  ctx: AccountContext,
): Promise<RuleResult<CustomerNatureRecord[]>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.view", "data");
  if (!gate.allowed) return denied(gate);

  let rows = await ctx.store.listCustomerNatures(ctx.workspaceId);
  if (rows.length === 0) {
    for (const d of DEFAULT_CUSTOMER_NATURES) {
      await ctx.store.upsertCustomerNature(ctx.workspaceId, { ...d });
    }
    rows = await ctx.store.listCustomerNatures(ctx.workspaceId);
  }
  return ok(rows);
}

export async function customerNatureUsage(
  ctx: AccountContext,
): Promise<RuleResult<Record<string, number>>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.view", "data");
  if (!gate.allowed) return denied(gate);

  const rows = await ctx.store.listCustomerNatures(ctx.workspaceId);
  const out: Record<string, number> = {};
  for (const r of rows) {
    out[r.id] = await ctx.store.countAccountsByCustomerNature(ctx.workspaceId, r.id);
  }
  return ok(out);
}

export async function upsertCustomerNature(
  ctx: AccountContext,
  input: CustomerNatureDraft,
): Promise<RuleResult<CustomerNatureRecord>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.upsert", "data");
  if (!gate.allowed) return denied(gate);

  const plan = planCustomerNature(input);
  if (!plan.ok) return plan as RuleResult<CustomerNatureRecord>;

  return ok(await ctx.store.upsertCustomerNature(ctx.workspaceId, plan.value));
}

export async function moveCustomerNature(
  ctx: AccountContext,
  input: { customerNatureId: string; direction: MoveDirection },
): Promise<RuleResult<true>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.upsert", "data");
  if (!gate.allowed) return denied(gate);

  const rows = await ctx.store.listCustomerNatures(ctx.workspaceId);
  const plan = planMove(
    rows.map((r) => ({ id: r.id, movable: true })),
    input.customerNatureId,
    input.direction,
  );
  if (!plan.ok) return plan as RuleResult<true>;

  await ctx.store.setCustomerNatureOrder(ctx.workspaceId, plan.value);
  return ok(true);
}

export async function removeCustomerNature(
  ctx: AccountContext,
  input: { customerNatureId: string },
): Promise<RuleResult<true>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.upsert", "data");
  if (!gate.allowed) return denied(gate);

  const filed = await ctx.store.countAccountsByCustomerNature(ctx.workspaceId, input.customerNatureId);
  const plan = planCustomerNatureRemoval(filed);
  if (!plan.ok) return plan as RuleResult<true>;

  const removed = await ctx.store.removeCustomerNature(ctx.workspaceId, input.customerNatureId);
  if (!removed) return fail(violation("not_found", "no such customer nature", "customerNatureId"));
  return ok(true);
}

/** Read existing importance levels without seeding configuration from a signal read. */
export async function listAccountImportanceLevels(ctx: AccountContext): Promise<RuleResult<ImportanceLevel[]>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.view", "data");
  if (!gate.allowed) return denied(gate);
  return ok(await ctx.store.listImportanceLevels(ctx.workspaceId));
}

export async function listAccounts(
  ctx: AccountContext,
  filter: AccountFilter = {},
): Promise<RuleResult<AccountRecord[]>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.view", "data");
  if (!gate.allowed) return denied(gate);
  return ok(await ctx.store.listAccounts(ctx.workspaceId, filter));
}

export interface AccountDetail {
  account: AccountRecord;
  contacts: ContactRecord[];
}

/**
 * One account with its contacts, behind the same gate as the list.
 *
 * This exists because the detail PAGE previously reached the store directly.
 * The nav hides an unentitled domain, but hiding a link is not access control:
 * a workspace whose tier does not include account.manage could still read a
 * customer record and its whole contact list by typing the URL. A page holding
 * a store handle is the shape that bug takes, so the handle is removed.
 *
 * A missing account and one in another workspace are the same answer, for the
 * reason the pipeline service already gives: distinguishing them turns the
 * refusal into an oracle for which ids exist elsewhere.
 */
export async function getAccountDetail(
  ctx: AccountContext,
  accountId: string,
): Promise<RuleResult<AccountDetail>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.view", "data");
  if (!gate.allowed) return denied(gate);

  const account = await ctx.store.getAccount(ctx.workspaceId, accountId);
  if (!account) {
    return fail(violation("not_found", `account ${accountId} was not found`, "accountId"));
  }
  return ok({ account, contacts: await ctx.store.listContacts(ctx.workspaceId, accountId) });
}

export interface HealthOutcome extends HealthResult {
  accountId: string;
  /** True when the recomputed number was written back. */
  persisted: boolean;
}

/**
 * Recompute and store an account's health.
 *
 * Gated on account.write when it persists: it writes a column. With
 * persist:false it only derives, and is gated on account.view like any read.
 */
export async function recomputeHealth(
  ctx: AccountContext,
  accountId: string,
  opts: { now?: Date; persist?: boolean; source?: SnapshotSource } = {},
): Promise<RuleResult<HealthOutcome>> {
  // Writing the score is a write; DERIVING it without persisting is a read -
  // a read-only member is entitled to see the number and why (YC-021 L5).
  const gate = can(ctx.holder, ctx.entitlement, opts.persist === false ? "account.view" : "account.upsert", "data");
  if (!gate.allowed) return denied(gate);

  const account = await ctx.store.getAccount(ctx.workspaceId, accountId);
  if (!account) return fail(violation("not_found", `account ${accountId} was not found`, "accountId"));

  const inputs = await ctx.store.healthInputs(ctx.workspaceId, accountId);
  const derived = deriveHealth({
    openOpportunities: inputs.openOpportunities.map((o) => ({
      stage: o.stage as Stage,
      amount: o.amount,
    })),
    lastInteractionAt: inputs.lastInteractionAt,
    projectHealth: inputs.projectHealth,
    overdueRevenueCount: inputs.overdueRevenueCount,
    renewal: inputs.renewal,
    now: opts.now,
  });
  if (!derived.ok) return derived as RuleResult<HealthOutcome>;

  let persisted = false;
  if (opts.persist !== false) {
    persisted = await ctx.store.updateAccount(ctx.workspaceId, accountId, {
      healthScore: derived.value.score,
    });
    // The history (incr/0079): a persisted score is also a reading worth
    // keeping, when it moved. A read (persist:false) writes nothing.
    if (persisted) {
      await recordHealthReading(ctx.store, ctx.workspaceId, accountId, derived.value, opts.source ?? "recompute", opts.now ?? new Date());
    }
  }

  return ok({ ...derived.value, accountId, persisted });
}

/**
 * The health score's recorded history, newest first (incr/0079) - what 变化归因
 * and 采纳后成效回看 read. Behind the same gate as the account itself.
 */
export async function healthHistory(
  ctx: AccountContext,
  accountId: string,
  opts: { limit?: number } = {},
): Promise<RuleResult<HealthSnapshot[]>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.view", "data");
  if (!gate.allowed) return denied(gate);
  const account = await ctx.store.getAccount(ctx.workspaceId, accountId);
  if (!account) return fail(violation("not_found", `account ${accountId} was not found`, "accountId"));
  return ok(await ctx.store.listHealthSnapshots(ctx.workspaceId, accountId, opts));
}

/** One open deal and what its buying committee looks like. */
export interface OpportunityChain {
  opportunityId: string;
  opportunityName: string;
  coverage: ChainCoverage;
  /**
   * The people with THIS deal's roles resolved onto them.
   *
   * Returned rather than left to the caller because resolving is the whole
   * change: a surface that took the customer's roster and rendered it beside a
   * per-deal coverage would be showing two different deals' answers side by
   * side, which is worse than the single wrong answer this replaced.
   */
  people: ContactNode[];
}

/**
 * The decision chains at one customer: ONE PER OPEN DEAL - incr/0027.
 *
 * REPLACES a single account-level chain, which asked a question with no answer.
 * A buying committee is a fact about a purchase, so "who is the economic buyer
 * at this customer" is only meaningful once you say which purchase - and the
 * old single answer was applied to every deal at once, which is the defect
 * ADR-024 opens with.
 *
 * AN EMPTY RESULT IS A REAL STATE, not a failure: a prospect with contacts and
 * no open deal has people and no buying committee. The page says that rather
 * than rendering a committee nobody has established.
 *
 * Gated on account.graph, which is a pro-tier capability - the relationship map
 * is the thing the tier sells, and a starter workspace sees contacts without it.
 */
export async function decisionChainsByOpportunity(
  ctx: AccountContext,
  accountId: string,
  openDeals: readonly { id: string; name: string }[],
): Promise<RuleResult<OpportunityChain[]>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.graph.view", "data");
  if (!gate.allowed) return denied(gate);

  const account = await ctx.store.getAccount(ctx.workspaceId, accountId);
  if (!account) return fail(violation("not_found", `account ${accountId} was not found`, "accountId"));
  if (openDeals.length === 0) return ok([]);

  const [contacts, relations, links] = await Promise.all([
    ctx.store.listContacts(ctx.workspaceId, accountId),
    ctx.store.listRelations(ctx.workspaceId, accountId),
    // ONE round trip for every deal rather than one per deal: the customer page
    // renders them together, and N queries inside the loop would make the cost
    // scale with the pipeline.
    ctx.store.listOpportunityContactsFor(ctx.workspaceId, openDeals.map((d) => d.id)),
  ]);

  return ok(
    openDeals.map((d) => ({
      opportunityId: d.id,
      opportunityName: d.name,
      ...(() => {
        const people = chainForOpportunity(
          contacts,
          links.filter((l) => l.opportunityId === d.id),
        );
        return { coverage: analyzeChain(people, relations), people };
      })(),
    })),
  );
}

// decisionChainForOpportunity IS GONE (2026-09-05 convergence). It returned
// coverage without the PEOPLE, which is exactly the information downgrade the
// chain convergence killed on the render side (four bare counts). Every caller
// now uses decisionChainsByOpportunity, which returns both - for one deal,
// pass a one-element list.


/**
 * What this deal has already said about who is who.
 *
 * The chain gives the VERDICT; this gives the statements behind it, which is
 * what a form editing them needs. Same gate as the chain: reading the roles and
 * reading their consequence are the same act.
 */
export async function buyingRolesFor(
  ctx: AccountContext,
  opportunityId: string,
): Promise<RuleResult<OpportunityContactRecord[]>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.graph.view", "data");
  if (!gate.allowed) return denied(gate);
  return ok(await ctx.store.listOpportunityContacts(ctx.workspaceId, opportunityId));
}

/**
 * State what somebody is on one deal.
 *
 * The pair (deal, person) is the identity, so this replaces rather than adds -
 * two answers to "what is she on this deal" is the thing the unique index
 * refuses.
 */
export async function setBuyingRole(
  ctx: AccountContext,
  opportunityId: string,
  personId: string,
  buyingRole: DecisionRole,
  influence: number | null,
  // incr/0075. Optional and defaulting to "leave it alone": a caller that has
  // never heard of stance (the pipeline form predates it in older clients)
  // must not accidentally null out a stance someone already stated.
  stance?: Stance | null,
): Promise<RuleResult<{ opportunityId: string; personId: string; buyingRole: DecisionRole; stance: Stance | null }>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.contact.upsert", "data");
  if (!gate.allowed) return denied(gate);

  if (!(DECISION_ROLES as readonly string[]).includes(buyingRole)) {
    return fail(violation("unknown_decision_role", `${String(buyingRole)} is not a decision role`, "buyingRole"));
  }
  if (influence !== null && (!Number.isInteger(influence) || influence < 0 || influence > 100)) {
    return fail(violation("influence_range", "influence is a whole number from 0 to 100", "influence"));
  }
  if (stance != null && !(STANCES as readonly string[]).includes(stance)) {
    return fail(violation("unknown_stance", `${String(stance)} is not a stance`, "stance"));
  }

  const written = await ctx.store.setOpportunityContact(ctx.workspaceId, opportunityId, personId, {
    buyingRole,
    influence,
    stance,
  });
  if (!written) return fail(violation("not_found", "that deal or person was not found", "opportunityId"));
  return ok({ opportunityId, personId, buyingRole, stance: written.stance });
}

/**
 * Take a person off one deal's chain.
 *
 * What somebody is ON ONE DEAL is a statement, and a mistaken one had no way
 * out: setBuyingRole only replaces. The person stays on the customer - only the
 * statement about this deal goes. Same gate as stating it.
 */
export async function removeBuyingRole(
  ctx: AccountContext,
  opportunityId: string,
  personId: string,
): Promise<RuleResult<{ removed: true }>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.contact.upsert", "data");
  if (!gate.allowed) return denied(gate);
  const removed = await ctx.store.removeOpportunityContact(ctx.workspaceId, opportunityId, personId);
  if (!removed) return fail(violation("not_found", "that deal has no role stated for that person", "personId"));
  return ok({ removed: true });
}

/**
 * The chain's raw edges.
 *
 * Exposed so a caller can compute a SECOND analysis over the same graph -
 * specifically the evidence plane's recency walk - without either holding a
 * store handle or re-deriving the edges from a coverage result that has already
 * thrown them away. Same gate as decisionChain: the edges are the graph.
 */
export async function accountRelations(
  ctx: AccountContext,
  accountId: string,
): Promise<RuleResult<RelationEdge[]>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.graph.view", "data");
  if (!gate.allowed) return denied(gate);
  return ok(await ctx.store.listRelations(ctx.workspaceId, accountId));
}

/**
 * Record a relationship. Append-only: there is no edit path, because the edge
 * table has no UPDATE grant and a changed relationship is a new edge.
 */
/**
 * Create a contact, or edit one.
 *
 * `account.contact.upsert` has been in the action catalogue since batch 1 with
 * nothing behind it (TD-016), and this is the sharpest instance of that shape
 * in the repo: the NEIGHBOUR works. `linkContacts` below is implemented and
 * wired to a surface, so a member could draw relations between contacts while
 * having no way to create one - and the board's headline "N decision makers
 * not reached" is computed from `decision_role`, so that figure could only
 * ever describe seed data.
 *
 * BY ID, not by a business key: two people at one customer can share a name,
 * so absent id creates and present id edits that row. An id belonging to
 * another workspace or another account updates nothing and comes back as
 * not_found - creating a row instead would quietly move a person between
 * customers.
 */
export async function upsertContact(
  ctx: AccountContext,
  accountId: string,
  input: ContactDraft,
): Promise<RuleResult<ContactRecord>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.contact.upsert", "data");
  if (!gate.allowed) return denied(gate);

  const plan = planContact(input);
  if (!plan.ok) return plan as RuleResult<ContactRecord>;

  // The current scoped customer read is the write boundary. A selected ID
  // must still be visible at save time, including from the new unbound form.
  if (!await ctx.store.getAccount(ctx.workspaceId, accountId))
    return fail(violation("not_found", "customer is unavailable", "accountId"));

  const written = await ctx.store.upsertContact(ctx.workspaceId, accountId, plan.value);
  if (!written) {
    return fail(violation("not_found", `contact ${input.id} was not found on this account`, "id"));
  }
  return ok(written);
}

/** Reorder one account's roster - incr/0073, 排序四元组. Same gate as
 *  upsertContact: deciding where a person sits in the list is the same
 *  authority as editing their row. */
export async function moveContact(
  ctx: AccountContext,
  input: { accountId: string; contactId: string; direction: MoveDirection },
): Promise<RuleResult<true>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.contact.upsert", "data");
  if (!gate.allowed) return denied(gate);

  const rows = await ctx.store.listContacts(ctx.workspaceId, input.accountId);
  const plan = planMove(
    rows.map((r) => ({ id: r.id, movable: true })),
    input.contactId,
    input.direction,
  );
  if (!plan.ok) return plan as RuleResult<true>;

  await ctx.store.setContactOrder(ctx.workspaceId, input.accountId, plan.value);
  return ok(true);
}

/**
 * 关联联系人 (owner, 2026-09-20: mockup - "把系统里已有的人接到这个客户名下，
 * 不会新建一条联系人记录"). Same gate as upsertContact/moveContact: finding
 * a candidate to add to the roster is the same authority as editing it.
 *
 * A BLANK QUERY RETURNS NOTHING, not everyone. This is a picker for one
 * specific person, not a directory browse - and the store layer already
 * refuses to run an empty-string LIKE for the same reason.
 */
export async function searchExistingContacts(
  ctx: AccountContext,
  accountId: string,
  query: string,
): Promise<
  RuleResult<
    Array<{
      id: string;
      name: string;
      mobile: string | null;
      email: string | null;
      affiliations: Array<{ accountId: string; accountName: string; title: string | null }>;
    }>
  >
> {
  const gate = can(ctx.holder, ctx.entitlement, "account.contact.upsert", "data");
  if (!gate.allowed) return denied(gate);
  return ok(await ctx.store.searchPersons(ctx.workspaceId, query, accountId));
}

/** The write half of 关联联系人 - affiliates an EXISTING person (found by
 *  searchExistingContacts) with this account. Never creates a person row;
 *  upsertContact still owns that path. */
export async function linkExistingContact(
  ctx: AccountContext,
  accountId: string,
  personId: string,
): Promise<RuleResult<ContactRecord>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.contact.upsert", "data");
  if (!gate.allowed) return denied(gate);

  const written = await ctx.store.linkExistingPerson(ctx.workspaceId, accountId, personId);
  if (!written) {
    return fail(violation(
      "already_linked",
      "this person is unknown, or already a contact on this account",
      "personId",
    ));
  }
  return ok(written);
}

/**
 * 取消关联 (owner, 2026-09-20: mockup's contact row menu - 取消关联). Ends
 * the CURRENT affiliation; the person and every piece of evidence naming
 * them (interactions, relations, buying roles) survive untouched. Same gate
 * as upsertContact: removing a row from the roster is the same authority as
 * editing it.
 */
export async function unlinkContact(
  ctx: AccountContext,
  accountId: string,
  contactId: string,
): Promise<RuleResult<true>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.contact.upsert", "data");
  if (!gate.allowed) return denied(gate);

  const ended = await ctx.store.endContactAffiliation(ctx.workspaceId, accountId, contactId);
  if (!ended) {
    return fail(violation("not_found", `contact ${contactId} was not found on this account`, "contactId"));
  }
  return ok(true);
}

/**
 * The account's one owner, by name - account.ownerSub has been readable and
 * writable (via reassignAccount) since the baseline, but no page ever
 * resolved it to a display name, so it never reached the screen. Same
 * resolution, same gate as listAccountCollaborators below: account.view,
 * not account.collaborator - naming who a fact ALREADY ON THE RECORD belongs
 * to is not the same act as searching the whole directory for someone to add.
 */
export async function resolveAccountOwner(
  ctx: AccountContext & { authz: AuthzStore },
  ownerSub: string | null,
): Promise<RuleResult<string | null>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.view", "data");
  if (!gate.allowed) return denied(gate);
  if (!ownerSub) return ok(null);

  const members = await ctx.authz.listMembers(ctx.workspaceId);
  return ok(members.find((m) => m.sub === ownerSub)?.displayName ?? null);
}

/**
 * 关联协作人 (incr/0074) - who else works this account, alongside its one
 * owner (account.ownerSub, unchanged). Reading the CURRENT roster rides
 * account.view, like every other dossier fact; searchColleagues/
 * addAccountCollaborator/removeAccountCollaborator below are what the new
 * account.collaborator permission actually gates.
 */
/**
 * Names resolve here too, off the same member list searchColleagues reads -
 * gated on the broader account.view rather than account.collaborator on
 * purpose. Turning a handful of subs THIS RECORD ALREADY NAMES into display
 * names reveals nothing beyond what the roster already shows; it is a
 * different act from browsing/searching the whole directory, which is what
 * account.collaborator actually restricts.
 */
export async function listAccountCollaborators(
  ctx: AccountContext & { authz: AuthzStore },
  accountId: string,
): Promise<RuleResult<Array<{ memberSub: string; displayName: string | null; addedAt: Date }>>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.view", "data");
  if (!gate.allowed) return denied(gate);

  const rows = await ctx.store.listCollaborators(ctx.workspaceId, accountId);
  if (rows.length === 0) return ok([]);
  const members = await ctx.authz.listMembers(ctx.workspaceId);
  const nameOf = new Map(members.map((m) => [m.sub, m.displayName]));
  return ok(rows.map((r) => ({ ...r, displayName: nameOf.get(r.memberSub) ?? null })));
}

/**
 * Search this workspace's OWN member directory for a colleague to add -
 * NOT listWorkspaceMembers (authz/admin.ts), which is deliberately
 * admin-only (it backs /admin's paid-seat accounting). This is the narrower,
 * account.collaborator-gated read the DDL increment's own comment describes:
 * searching candidates is a step inside managing the roster, not a use case
 * of its own, so it carries the same permission as the write below rather
 * than a separate `.view` action - see actions.ts's own note on why (a
 * `writes: false` action here would force every read-only viewer to hold it
 * too, and no viewer-facing member search was ever asked for).
 *
 * A BLANK QUERY RETURNS NOTHING, matching searchExistingContacts.
 */
export async function searchColleagues(
  ctx: AccountContext & { authz: AuthzStore },
  query: string,
): Promise<RuleResult<Array<{ sub: string; displayName: string | null }>>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.collaborator.manage", "data");
  if (!gate.allowed) return denied(gate);

  const q = query.trim().toLowerCase();
  if (!q) return ok([]);
  const members = await ctx.authz.listMembers(ctx.workspaceId);
  return ok(
    members
      .filter(
        (m) =>
          m.status === "active" &&
          ((m.displayName ?? "").toLowerCase().includes(q) || m.sub.toLowerCase().includes(q)),
      )
      .slice(0, 20)
      .map((m) => ({ sub: m.sub, displayName: m.displayName })),
  );
}

export async function addAccountCollaborator(
  ctx: AccountContext,
  accountId: string,
  memberSub: string,
): Promise<RuleResult<true>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.collaborator.manage", "data");
  if (!gate.allowed) return denied(gate);
  if (!memberSub.trim()) {
    return fail(violation("member_required", "a collaborator needs somebody to add", "memberSub"));
  }
  await ctx.store.addCollaborator(ctx.workspaceId, accountId, memberSub);
  return ok(true);
}

export async function removeAccountCollaborator(
  ctx: AccountContext,
  accountId: string,
  memberSub: string,
): Promise<RuleResult<true>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.collaborator.manage", "data");
  if (!gate.allowed) return denied(gate);
  await ctx.store.removeCollaborator(ctx.workspaceId, accountId, memberSub);
  return ok(true);
}

export async function linkContacts(
  ctx: AccountContext,
  edge: RelationEdge,
): Promise<RuleResult<RelationEdge>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.graph.link", "data");
  if (!gate.allowed) return denied(gate);

  if (edge.fromContactId === edge.toContactId) {
    // chk_account_relation_self would reject it; saying so here names the reason.
    return fail(violation("self_relation", "a contact cannot be related to itself", "toContactId"));
  }

  await ctx.store.addRelation(ctx.workspaceId, edge);
  return ok(edge);
}

/**
 * Designate an account's tier, and set the plan that goes with a strategic one.
 *
 * WHY BOTH IN ONE VERB. ADR-013's load-bearing consequence is in the judgement
 * engine: every existing rule is EVENT-TRIGGERED and needs an open opportunity,
 * which is exactly wrong for a strategic account - a locked-in customer with no
 * open deal going quiet is the most important thing to report, and no event
 * will ever fire to say so. The cadence rule is what fires instead, and it
 * reads the PLAN. So a strategic account without a plan is a designation that
 * changes nothing, and letting one exist would make the tier decorative.
 *
 * The tier column has been writable since incr/0006 and the patch type did not
 * include it, so until now nothing could set it - the tier existed, the rule
 * read it, and no path led there.
 */
/**
 * Move an account to a different owner.
 *
 * The store has been able to write `owner_sub` since the baseline and no
 * service verb ever exposed it, so an account's owner could be set when the
 * account was created and never afterwards - which made "somebody left" a
 * problem with no answer in this domain.
 *
 * GATED ON account.upsert, the same permission that edits the record. Whose
 * account this is IS the record, not a lighter fact about it, and inventing a
 * weaker gate for reassignment would let somebody hand out a book they could
 * not otherwise touch.
 *
 * NO RULE ABOUT WHO MAY RECEIVE IT lives here, deliberately. This domain knows
 * nothing about members - `local_authz` sits under it - so "is the recipient
 * still with us" is a question the caller answers before asking. The handover
 * surface does exactly that.
 */
export async function reassignAccount(
  ctx: AccountContext,
  accountId: string,
  ownerSub: string,
): Promise<RuleResult<{ accountId: string; ownerSub: string }>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.upsert", "data");
  if (!gate.allowed) return denied(gate);

  if (!ownerSub.trim()) {
    return fail(violation("owner_required", "a reassignment needs somebody to reassign to", "ownerSub"));
  }

  const current = await ctx.store.getAccount(ctx.workspaceId, accountId);
  if (!current) {
    return fail(violation("not_found", `account ${accountId} was not found`, "accountId"));
  }

  await ctx.store.updateAccount(ctx.workspaceId, accountId, { ownerSub });
  return ok({ accountId, ownerSub });
}

/**
 * The multi-field 基础信息 form (owner, 2026-09-20: 设计图严格对齐 - 先做
 * 基础信息表单，智能采集先跳过).
 *
 * THE STORE PATCH TYPE ALREADY COVERED EVERY ONE OF THESE FIELDS - name,
 * industryId/customerTypeId/customerSizeId/customerNatureId, region,
 * province, segmentId, creditCode, website, employeeCount have all been
 * writable via `updateAccount()` since their own increments (0024/0035/0040/
 * 0071/0072), and every one of those increments said so in its own grant
 * comment. What did not exist was a SERVICE VERB taking more than one of them
 * at once - `fillAccountField` only ever writes the single completeness-gap
 * field a "补充" link points at, `reassignAccount`/`designateAccount` each own
 * one fact. A form with eleven fields calling fillAccountField eleven times
 * would gate, read and write the account eleven separate times for one save.
 *
 * UNDEFINED MEANS "LEAVE IT", null MEANS "CLEAR IT" - the same convention
 * `updateAccount`'s own patch already uses (a Partial<Pick<...>>): a caller
 * only sends the keys the form actually changed, and a nullable column can
 * still be blanked out on purpose.
 *
 * NO 智能采集 HERE. That is an AI-driven external enrichment action, a
 * different capability from "write the value a person typed" - conflating
 * the two would make this verb's gate answer a question ("may an AI fetch
 * external data about this company") that account.upsert was never meant to
 * answer. Building it out is the owner's explicit next step, not this one's.
 */
export interface AccountBasicsPatch {
  name?: string;
  region?: string | null;
  province?: string | null;
  industryId?: string | null;
  segmentId?: string | null;
  customerTypeId?: string | null;
  customerSizeId?: string | null;
  customerNatureId?: string | null;
  creditCode?: string | null;
  website?: string | null;
  employeeCount?: number | null;
}

/** The checks a customer record's basics must pass, on create and on edit alike. */
function basicsViolation(patch: AccountBasicsPatch): Violation | null {
  if (patch.name !== undefined && !patch.name.trim()) {
    return violation("name_required", "an account needs a name", "name");
  }
  // Same CHECK the database enforces (incr/0035) - refused here, in the
  // product's own terms, rather than as a raw constraint violation.
  if (patch.province != null && !isProvince(patch.province)) {
    return violation("province_unknown", `${patch.province} is not one of the 34 provincial-level divisions`, "province");
  }
  if (patch.employeeCount != null && (!Number.isInteger(patch.employeeCount) || patch.employeeCount < 0)) {
    return violation("employee_count_invalid", "employee count must be a non-negative whole number", "employeeCount");
  }
  return null;
}

/** Translate old name inputs at the boundary; new selectors send the configured UUID. */
async function accountRegionSelection(ctx: AccountContext, value: string | null | undefined, current?: AccountRecord): Promise<RuleResult<Partial<Pick<AccountRecord, "region" | "regionId">>>> {
  if (value === undefined || (current && value === (current.regionId ?? current.region))) return ok({});
  if (value === null) return ok({ region: null, regionId: null });
  const divisions = await ctx.store.listMarketDivisions(ctx.workspaceId);
  const matches = divisions.filter(d => d.name === value);
  const row = divisions.find(d => d.id === value) ?? (matches.length === 1 ? matches[0] : undefined);
  return row ? ok({ region: row.name, regionId: row.id })
    : fail(violation("region_unknown", "select a configured geographic sales region", "region"));
}

async function accountMarketViolation(ctx: AccountContext, id: string | null | undefined, current?: string | null): Promise<Violation | null> {
  if (id == null || id === current) return null;
  const rows = await ctx.strategy?.listSegments(ctx.workspaceId) ?? [];
  return rows.some(row => row.id === id && row.status === "active")
    ? null : violation("segment_unknown", "select an active market in this workspace", "segmentId");
}

/**
 * 新建客户 (owner, 2026-09-23: 独立页面全字段表单). Until this there was NO
 * way to create a customer in the product - only the demo seed and test SQL
 * wrote the table, so a real workspace could not add its first one.
 *
 * Same gate and the same checks as editing the basics. The number is the
 * store's to allocate (ACC-NNNN, under a lock); the owner is the person
 * creating it - it is theirs until somebody reassigns it. The shared create
 * page may also submit a tier and its operating plan; they commit together.
 * The status is derived, never stored (§5.1).
 */
export type AccountCreateInput = Omit<NewAccount, "ownerSub" | "plan"> & { plan?: AccountPlanDraft };

export async function createAccount(
  ctx: AccountContext,
  input: AccountCreateInput,
): Promise<RuleResult<AccountRecord>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.upsert", "data");
  if (!gate.allowed) return denied(gate);

  const region = await accountRegionSelection(ctx, input.regionId ?? input.region);
  if (!region.ok) return region;
  const marketError = await accountMarketViolation(ctx, input.segmentId);
  if (marketError) return fail(marketError);
  const tier = input.tier ?? "standard";
  if (!(ACCOUNT_TIERS as readonly string[]).includes(tier)) return fail(violation("unknown_tier", "unknown customer tier", "tier"));
  const planError = accountPlanViolation(tier, input.plan);
  if (planError) return fail(planError);
  const name = input.name.trim();
  const invalid = basicsViolation({ ...input, name });
  if (invalid) return fail(invalid);
  if (!name) return fail(violation("name_required", "an account needs a name", "name"));

  if (input.parentId !== undefined || input.childLinks !== undefined) {
    const visible = await ctx.store.listAccounts(ctx.workspaceId);
    const hierarchy = planAccountRegistrationHierarchy(input, visible, "new-account-registration");
    if (!hierarchy.ok) return hierarchy;
  }
  try {
    const { plan, ...basics } = input;
    return ok(await ctx.store.createAccount(ctx.workspaceId, {
      ...basics, ...region.value, name, tier, ownerSub: ctx.sub,
      ...(plan ? { plan: { ...plan, period: plan.period.trim().toUpperCase(), ownerSub: ctx.sub, presalesSub: null, deliverySub: null, status: "active" as const } } : {}),
    }));
  } catch (e) {
    if (e instanceof AccountHierarchyError) return fail(violation(e.code, "customer relationships could not be saved", "childLinks"));
    if (e instanceof Error && e.message === "credit_code_taken") {
      return fail(violation("credit_code_taken", "another customer already has this credit code", "creditCode"));
    }
    throw e;
  }
}

export async function updateAccountBasics(
  ctx: AccountContext,
  accountId: string,
  patch: AccountBasicsPatch,
): Promise<RuleResult<AccountRecord>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.upsert", "data");
  if (!gate.allowed) return denied(gate);

  const invalid = basicsViolation(patch);
  if (invalid) return fail(invalid);

  const current = await ctx.store.getAccount(ctx.workspaceId, accountId);
  if (!current) {
    return fail(violation("not_found", `account ${accountId} was not found`, "accountId"));
  }

  const region = await accountRegionSelection(ctx, patch.region, current);
  if (!region.ok) return region;

  const marketError = await accountMarketViolation(ctx, patch.segmentId, current.segmentId);
  if (marketError) return fail(marketError);

  const write: Partial<AccountRecord> = {};
  if (patch.name !== undefined) write.name = patch.name.trim();
  Object.assign(write, region.value);
  if (patch.province !== undefined) write.province = patch.province;
  if (patch.industryId !== undefined) write.industryId = patch.industryId;
  if (patch.segmentId !== undefined) write.segmentId = patch.segmentId;
  if (patch.customerTypeId !== undefined) write.customerTypeId = patch.customerTypeId;
  if (patch.customerSizeId !== undefined) write.customerSizeId = patch.customerSizeId;
  if (patch.customerNatureId !== undefined) write.customerNatureId = patch.customerNatureId;
  if (patch.creditCode !== undefined) write.creditCode = patch.creditCode;
  if (patch.website !== undefined) write.website = patch.website;
  if (patch.employeeCount !== undefined) write.employeeCount = patch.employeeCount;

  const written = await ctx.store.updateAccount(ctx.workspaceId, accountId, write);
  if (!written) {
    return fail(violation("not_found", `account ${accountId} was not found`, "accountId"));
  }
  const updated = await ctx.store.getAccount(ctx.workspaceId, accountId);
  return ok(updated as AccountRecord);
}

async function profileDesignationViolation(ctx: AccountContext, accountId: string,
  designation?: { tier: AccountTier; plan?: AccountPlanDraft }) {
  if (!designation) return null;
  if (!(ACCOUNT_TIERS as readonly string[]).includes(designation.tier)) return violation("unknown_tier", "unknown customer tier", "tier");
  const invalid = accountPlanViolation(designation.tier, designation.plan);
  if (invalid) return invalid;
  if (designation.plan) {
    const previous = await ctx.store.getAccountPlanForPeriod(ctx.workspaceId, accountId, designation.plan.period);
    if (previous) return violation("plan_conflict", "use the existing operating plan", "period");
  }
  return null;
}

/** Same-customer basic facts and designation, prevalidated before either write.
 * The short request's domain transaction owns both writes and its receipt. */
export async function updateAccountProfile(ctx: AccountContext, accountId: string, patch: AccountBasicsPatch,
  designation?: { tier: AccountTier; plan?: AccountPlanDraft }): Promise<RuleResult<AccountRecord>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.upsert", "data");
  if (!gate.allowed) return denied(gate);
  const current = await ctx.store.getAccount(ctx.workspaceId, accountId);
  if (!current) return fail(violation("not_found", "customer was not found", "accountId"));
  const invalid = basicsViolation(patch);
  if (invalid) return fail(invalid);
  const region = await accountRegionSelection(ctx, patch.region, current);
  if (!region.ok) return region;
  const designationError = await profileDesignationViolation(ctx, accountId, designation);
  if (designationError) return fail(designationError);
  const saved = await updateAccountBasics(ctx, accountId, patch);
  if (!saved.ok) return saved;
  if (designation) {
    const designated = await designateAccount(ctx, { accountId, ...designation });
    // Any unexpected race must abort the encompassing receipt transaction.
    if (!designated.ok) throw new Error("account_profile_write_conflict");
  }
  const result = await ctx.store.getAccount(ctx.workspaceId, accountId);
  if (!result) throw new Error("account_profile_write_conflict");
  return ok(result);
}

/**
 * Fill one field on a customer record.
 *
 * THE WRITE BEHIND ONE-CLICK FILL. The owner's ask of 2026-09-01: the agent
 * analyses, recommends, and accepting is one click. This is what the accept
 * carries out - through the copilot's existing queue, not a second mechanism,
 * so a filled field has the same signature and the same audit trail as every
 * other thing the machine suggested.
 *
 * ONE FIELD AT A TIME, deliberately. A model that got the industry right and
 * the region wrong should have one of its two suggestions taken, and a
 * whole-record write makes that impossible - the person would have to accept
 * both or neither. The same reasoning the forecast rule uses for per-deal
 * apply.
 *
 * A CLOSED SET OF FIELDS, checked here rather than trusted. `payload` on an
 * agent_action is free-form JSON written by a model, so the field name arrives
 * as arbitrary text; without this it could name `tier` (a commercial
 * designation with its own rules and its own page) or `status`. The column
 * locks would still refuse anything outside the grant, but a refusal at the
 * database is a 500 rather than an answer.
 *
 * EMPTY IS REFUSED, not written as a blank. "Fill this in" that clears the
 * field is the opposite of the request, and a model returning an empty string
 * for an industry it could not determine is a real thing to expect.
 */
/**
 * What is missing from a customer record, and who can answer it.
 *
 * READS THREE DOMAINS AND WRITES NOTHING. Territories and deals are D2's and
 * D6's, read-only from here - the completeness question spans them by nature,
 * and answering it is not the same as owning them.
 *
 * THE POINT OF SPLITTING free from paid, which the rule does and this passes
 * through untouched: a page can show everything the data knows without a model
 * call, and asking the model stays an explicit act with a count attached rather
 * than something that happens because somebody opened a record.
 */
export async function accountCompleteness(
  ctx: AccountContext & { pipeline: PipelineStore; planning: PlanningStore; strategy: StrategyStore },
  accountId: string,
): Promise<RuleResult<{ gaps: AccountGap[]; derivable: AccountGap[]; askable: AccountGap[] }>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.view", "data");
  if (!gate.allowed) return denied(gate);

  const account = await ctx.store.getAccount(ctx.workspaceId, accountId);
  if (!account) {
    return fail(violation("not_found", `account ${accountId} was not found`, "accountId"));
  }

  const [deals, territories, segments, divisions] = await Promise.all([
    ctx.pipeline.listOpportunities(ctx.workspaceId, { accountId, includeClosed: true }),
    ctx.planning.listTerritories(ctx.workspaceId),
    ctx.strategy.listSegments(ctx.workspaceId),
    ctx.store.listMarketDivisions(ctx.workspaceId),
  ]);

  const gaps = accountGaps(
    account,
    deals.map((d) => ({ territoryId: d.territoryId, ownerSub: d.ownerSub })),
    territories.map((t) => ({
      id: t.id,
      name: t.name,
      ownerSub: t.ownerSub,
      regions: t.regions ?? [],
      divisionIds: t.divisionIds,
      status: t.status,
    })),
    segments.filter(sg => sg.status === "active").map((sg) => ({
      id: sg.id,
      name: sg.name,
      // The criteria are already typed by D1 - read them, do not re-shape them.
      industries: sg.criteria?.industries ?? [],
      regions: sg.criteria?.regions ?? [],
    })),
    provinceDivision(divisions),
  );

  return ok({ gaps, derivable: fillable(gaps), askable: forModel(gaps) });
}

/* ONE LIST, RE-EXPORTED - it was two, and they had already drifted. This module
   kept its own copy of the fillable fields beside the one in
   lib/completeness.ts, so adding `province` to the gap model left the write
   path still refusing it, and the type error was the only thing that said so.
   A second copy of a vocabulary is a second chance to be wrong about it. */
/* A RE-EXPORT, NOT AN ASSIGNMENT, and the difference is load order. Writing
   `const FILLABLE_ACCOUNT_FIELDS = FILLABLE_FIELDS` evaluates at module scope,
   so under a circular import - this module already reaches pipeline/service -
   the imported binding can still be in its temporal dead zone and the whole app
   dies with "FILLABLE_FIELDS is not defined". A re-export is a live binding:
   nothing is read until somebody actually uses it. Type-checking cannot see
   this; only running it can, which is how it was found. */
export { FILLABLE_FIELDS as FILLABLE_ACCOUNT_FIELDS };
export type FillableAccountField = (typeof FILLABLE_FIELDS)[number];

/** province -> 大区 name, as this workspace divides its market (incr/0036). */
function provinceDivision(
  divisions: readonly MarketDivisionRecord[],
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const d of divisions) for (const m of d.members) out[m.key] = d.name;
  return out;
}

export function isFillableAccountField(v: string): v is FillableAccountField {
  return (FILLABLE_FIELDS as readonly string[]).includes(v);
}

export async function fillAccountField(
  ctx: AccountContext,
  accountId: string,
  field: string,
  value: string,
): Promise<RuleResult<{ accountId: string; field: string; value: string }>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.upsert", "data");
  if (!gate.allowed) return denied(gate);

  if (!isFillableAccountField(field)) {
    return fail(violation("field_not_fillable", `${field} is not a field this fills`, "field"));
  }
  if (!value.trim()) {
    return fail(violation("value_required", "filling a field needs a value, not a blank", "value"));
  }
  /* THE SAME VOCABULARY THE DATABASE ENFORCES. incr/0035 CHECK-constrains this
     column to the 34 provincial-level divisions, so a free-text write fails at
     the database with a constraint error nobody can act on - and in the
     in-memory store, which has no CHECK, it would succeed and quietly put a
     customer on ground the map has no shape for. Refused here, in the product's
     own terms, in both. */
  if (field === "province" && !isProvince(value.trim())) {
    return fail(violation(
      "province_unknown",
      `${value.trim()} is not one of the 34 provincial-level divisions`,
      "value",
    ));
  }

  const current = await ctx.store.getAccount(ctx.workspaceId, accountId);
  if (!current) {
    return fail(violation("not_found", `account ${accountId} was not found`, "accountId"));
  }

  /* incr/0040. The industry is a row now, and this is the path a MODEL writes
     through: ask-complete-action's own warning says a guessed industry decides
     the segment and then the playbook, so a value outside the workspace's list
     is refused here rather than becoming a fourteenth industry nobody chose.
     Accepting the name or the code, because the model produces the former and
     an import produces the latter. */
  if (field === "industry") {
    const vocab = await ctx.store.listIndustries(ctx.workspaceId);
    const row = resolveIndustry(vocab, value);
    if (!row) {
      return fail(violation(
        "industry_unknown",
        `${value.trim()} is not one of this workspace's industries`,
        "value",
      ));
    }
    await ctx.store.updateAccount(ctx.workspaceId, accountId, { industryId: row.id });
    return ok({ accountId, field, value: row.name });
  }

  if (field === "region") {
    const region = await accountRegionSelection(ctx, value.trim(), current);
    if (!region.ok) return region;
    if (Object.keys(region.value).length) await ctx.store.updateAccount(ctx.workspaceId, accountId, region.value);
    return ok({ accountId, field, value: region.value.region ?? current.region ?? value.trim() });
  }
  if (field === "segmentId") {
    const invalid = await accountMarketViolation(ctx, value.trim(), current.segmentId);
    if (invalid) return fail(invalid);
  }
  await ctx.store.updateAccount(ctx.workspaceId, accountId, { [field]: value.trim() });
  return ok({ accountId, field, value: value.trim() });
}

export interface BatchCompletenessRow {
  accountId: string;
  accountName: string;
  gap: AccountGap;
}


/**
 * 状态标签, derived (YC-021 L5; owner 2026-09-23: 按事实四分，读时推导).
 *
 * One status per requested account, from the facts their owning domains hold:
 * contracts and projects (D7), deals (D6). READ ONCE for the whole set - one
 * account narrows each read by accountId, a roster reads the workspace. An
 * account with no facts at all is a prospect, which is exactly what the rule
 * says about it. See lib/status.ts for the four-way rule.
 */
export async function accountStatuses(
  ctx: AccountContext & { pipeline: PipelineStore; delivery: DeliveryStore },
  accountIds: readonly string[],
  now: Date = new Date(),
): Promise<RuleResult<Map<string, AccountStatus>>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.view", "data");
  if (!gate.allowed) return denied(gate);

  const one = accountIds.length === 1 ? accountIds[0] : undefined;
  const [deals, contracts, projects] = await Promise.all([
    ctx.pipeline.listOpportunities(ctx.workspaceId, { includeClosed: true, ...(one ? { accountId: one } : {}) }),
    ctx.delivery.listContracts(ctx.workspaceId, one ? { accountId: one } : {}),
    ctx.delivery.listProjects(ctx.workspaceId, one ? { accountId: one } : {}),
  ]);

  const facts = new Map<string, AccountStatusFacts & { latestAt: number }>();
  const of = (id: string) => {
    let f = facts.get(id);
    if (!f) {
      f = {
        signedContracts: 0, inForceContracts: 0, openDeals: 0, wonDealsClosedAt: [],
        runningProjects: 0, latestRenewalOutcome: null, latestAt: -Infinity,
      };
      facts.set(id, f);
    }
    return f;
  };
  for (const d of deals) {
    if (!d.accountId) continue;
    const f = of(d.accountId);
    if (d.status === "open") f.openDeals += 1;
    else if (d.status === "won") f.wonDealsClosedAt = [...f.wonDealsClosedAt, d.closedAt];
  }
  for (const c of contracts) {
    if (c.status === "draft") continue;
    const f = of(c.accountId);
    f.signedContracts += 1;
    if (contractPhase({ status: c.status, termStart: c.termStart, termEnd: c.termEnd }, now) === "in_force") {
      f.inForceContracts += 1;
    }
    for (const e of c.events) {
      if (e.occurredAt.getTime() > f.latestAt) {
        f.latestAt = e.occurredAt.getTime();
        f.latestRenewalOutcome = e.eventType;
      }
    }
  }
  for (const p of projects) {
    if (RUNNING_PROJECT_STATUSES.has(p.status)) of(p.accountId).runningProjects += 1;
  }

  const empty: AccountStatusFacts = {
    signedContracts: 0, inForceContracts: 0, openDeals: 0, wonDealsClosedAt: [],
    runningProjects: 0, latestRenewalOutcome: null,
  };
  return ok(new Map(accountIds.map((id) => [id, deriveAccountStatus(facts.get(id) ?? empty, now)])));
}
/** One current effective plan, shared with cadence and meeting preparation. */
export async function accountPlanState(ctx: AccountContext, accountId: string): Promise<RuleResult<AccountPlanRecord | null>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.view", "data");
  if (!gate.allowed) return denied(gate);
  if (!(await ctx.store.getAccount(ctx.workspaceId, accountId))) {
    return fail(violation("not_found", "customer was not found", "accountId"));
  }
  const selected = selectAccountPlan(await ctx.store.listAccountPlans(ctx.workspaceId, accountId), ctx.now);
  if (selected.conflict) return fail(violation("plan_conflict", "current plan periods conflict; review history", "plan"));
  return ok(selected.plan);
}

/** Historical, future and unknown periods retain their exact identity. */
export async function accountPlanHistory(ctx: AccountContext, accountId: string): Promise<RuleResult<AccountPlanRecord[]>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.view", "data");
  if (!gate.allowed) return denied(gate);
  if (!(await ctx.store.getAccount(ctx.workspaceId, accountId))) {
    return fail(violation("not_found", "customer was not found", "accountId"));
  }
  return ok(await ctx.store.listAccountPlans(ctx.workspaceId, accountId));
}

/** A lifecycle command names exactly the version the member reviewed. */
export async function closeAccountPlan(ctx: AccountContext, accountId: string, reason?: string | null,
  target?: AccountPlanTarget): Promise<RuleResult<{ period: string }>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.upsert", "data");
  if (!gate.allowed) return denied(gate);
  if (!(await ctx.store.getAccount(ctx.workspaceId, accountId))) return fail(violation("not_found", "customer was not found", "accountId"));
  const row = isAccountPlanTarget(target) ? await ctx.store.getAccountPlanForPeriod(ctx.workspaceId, accountId, target.period) : null;
  if (!matchesAccountPlan(row, target)) return fail(violation("plan_conflict", "the plan changed; reload before closing", "plan"));
  const planned = planPlanClose(row, row!.status === "active" ? row : null, reason);
  if (!planned.ok) return planned as RuleResult<{ period: string }>;
  const saved = await ctx.store.replaceAccountPlan(ctx.workspaceId, accountId, target!, {
    ...accountPlanWrite(row!), status: "closed", closeReason: planned.value.reason,
  });
  return saved ? ok({ period: row!.period }) : fail(violation("plan_conflict", "the plan changed; reload before closing", "plan"));
}

export async function reopenAccountPlan(ctx: AccountContext, accountId: string,
  target?: AccountPlanTarget): Promise<RuleResult<{ period: string }>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.upsert", "data");
  if (!gate.allowed) return denied(gate);
  if (!(await ctx.store.getAccount(ctx.workspaceId, accountId))) return fail(violation("not_found", "customer was not found", "accountId"));
  const row = isAccountPlanTarget(target) ? await ctx.store.getAccountPlanForPeriod(ctx.workspaceId, accountId, target.period) : null;
  if (!matchesAccountPlan(row, target)) return fail(violation("plan_conflict", "the plan changed; reload before reopening", "plan"));
  const others = (await ctx.store.listAccountPlans(ctx.workspaceId, accountId)).filter(p => p.id !== row!.id);
  const active = selectAccountPlan(others, ctx.now);
  if (active.conflict) return fail(violation("plan_conflict", "current plan periods conflict; review history", "plan"));
  const planned = planPlanReopen(row, active.plan);
  if (!planned.ok) return planned as RuleResult<{ period: string }>;
  const saved = await ctx.store.replaceAccountPlan(ctx.workspaceId, accountId, target!, {
    ...accountPlanWrite(row!), status: "active", closeReason: null,
  }, ctx.now ?? new Date());
  return saved ? ok({ period: row!.period }) : fail(violation("plan_conflict", "the plan changed; reload before reopening", "plan"));
}

/**
 * Every derivable gap across every customer this member can see, in one pass.
 *
 * ONLY THE DATA HALF. `forModel` gaps are excluded by construction (`fillable`
 * already does this) - a batch that also spent a model turn per account would
 * meter Atlas once per customer in the workspace on one click, which is the
 * exact "paying to be told something the database already knows" defect
 * completeness.ts warns against, multiplied by the roster. The model half
 * stays a per-account, explicit act - see askToComplete.
 *
 * ONE ROUND TRIP PER DOMAIN, not per account. accountCompleteness() re-fetches
 * territories and segments on every call, which is right for one record; doing
 * that once per row here across a whole roster would turn 3 queries into N+2.
 */
export async function workspaceCompleteness(
  ctx: AccountContext & { pipeline: PipelineStore; planning: PlanningStore; strategy: StrategyStore },
): Promise<RuleResult<BatchCompletenessRow[]>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.view", "data");
  if (!gate.allowed) return denied(gate);

  // Read ONCE for the whole roster, like the territories and segments beside
  // it - the division table is the same for every row on the page.
  const [accounts, deals, territories, segments, divisions] = await Promise.all([
    ctx.store.listAccounts(ctx.workspaceId),
    ctx.pipeline.listOpportunities(ctx.workspaceId, { includeClosed: true }),
    ctx.planning.listTerritories(ctx.workspaceId),
    ctx.strategy.listSegments(ctx.workspaceId),
    ctx.store.listMarketDivisions(ctx.workspaceId),
  ]);
  const divisionOf = provinceDivision(divisions);

  const dealsByAccount = new Map<string, { territoryId: string | null; ownerSub: string | null }[]>();
  for (const d of deals) {
    const row = { territoryId: d.territoryId, ownerSub: d.ownerSub };
    const list = dealsByAccount.get(d.accountId);
    if (list) list.push(row);
    else dealsByAccount.set(d.accountId, [row]);
  }

  const territoryInputs = territories.map((t) => ({
    id: t.id,
    name: t.name,
    ownerSub: t.ownerSub,
    regions: t.regions ?? [],
    divisionIds: t.divisionIds,
    status: t.status,
  }));
  const segmentInputs = segments.filter(sg => sg.status === "active").map((sg) => ({
    id: sg.id,
      name: sg.name,
    industries: sg.criteria?.industries ?? [],
    regions: sg.criteria?.regions ?? [],
  }));

  const rows: BatchCompletenessRow[] = [];
  for (const account of accounts) {
    const gaps = accountGaps(
      account,
      dealsByAccount.get(account.id) ?? [],
      territoryInputs,
      segmentInputs,
      divisionOf,
    );
    for (const gap of fillable(gaps)) {
      rows.push({ accountId: account.id, accountName: account.name, gap });
    }
  }
  return ok(rows);
}

export async function designateAccount(
  ctx: AccountContext,
  input: {
    accountId: string;
    tier: AccountTier;
    plan?: AccountPlanDraft & {
      ownerSub?: string | null;
      presalesSub?: string | null;
      deliverySub?: string | null;
      expectedTarget?: AccountPlanTarget | null;
    };
  },
): Promise<RuleResult<{ tier: AccountTier; planned: boolean }>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.upsert", "data");
  if (!gate.allowed) return denied(gate);
  if (!(ACCOUNT_TIERS as readonly string[]).includes(input.tier)) return fail(violation("unknown_tier", "unknown customer tier", "tier"));
  // Scope is resolved before any plan identity, history or mutation is exposed.
  const account = await ctx.store.getAccount(ctx.workspaceId, input.accountId);
  if (!account) return fail(violation("not_found", "customer was not found", "accountId"));
  const target = input.plan?.expectedTarget;
  const period = input.plan ? (target?.period === input.plan.period ? input.plan.period : input.plan.period.trim().toUpperCase()) : "";
  const previous = input.plan ? await ctx.store.getAccountPlanForPeriod(ctx.workspaceId, input.accountId, period) : null;
  if (input.plan && (previous ? !matchesAccountPlan(previous, target) : !!target)) {
    return fail(violation("plan_conflict", "the plan changed; reload before saving", "plan"));
  }
  const normalized = input.plan ? { ...input.plan, period } : undefined;
  const invalid = accountPlanViolation(input.tier, normalized, previous?.period);
  if (invalid) return fail(invalid);
  const plan = normalized ? {
    ...normalized,
    ownerSub: normalized.ownerSub !== undefined ? normalized.ownerSub : (previous ? previous.ownerSub : (account.ownerSub ?? ctx.sub)),
    presalesSub: normalized.presalesSub !== undefined ? normalized.presalesSub : (previous?.presalesSub ?? null),
    deliverySub: normalized.deliverySub !== undefined ? normalized.deliverySub : (previous?.deliverySub ?? null),
    status: previous?.status ?? "active" as const,
    closeReason: previous?.closeReason ?? null,
  } : undefined;
  const moved = await ctx.store.saveAccountDesignation(ctx.workspaceId, input.accountId, input.tier, plan, target);
  if (!moved) return fail(violation(input.plan ? "plan_conflict" : "not_found", "customer plan changed; reload before saving", "plan"));
  return ok({ tier: input.tier, planned: input.plan != null });
}

/**
 * Make one customer a subsidiary of another, or detach it - incr/0025.
 *
 * BOTH GATES, in the fixed order, like every other verb here. The permission is
 * `account.upsert` and not a new one: deciding that a company belongs to a
 * group is editing the customer master record, which is exactly what that
 * permission already means. ADR-024 froze nothing about permissions, but adding
 * one that nobody can distinguish from an existing one makes the catalogue
 * bigger without making it say more.
 *
 * WHY THE WHOLE LIST IS LOADED. The cycle guard has to walk ancestry, and
 * ancestry is not local: A->B->C->A is invisible from any single row. The port
 * has no "walk parents" method and adding one would put the rule in the
 * adapter, where no test can reach it without a database.
 */
export async function setAccountParent(
  ctx: AccountContext,
  accountId: string,
  parentId: string | null,
): Promise<RuleResult<{ accountId: string; parentId: string | null }>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.upsert", "data");
  if (!gate.allowed) return denied(gate);

  const all = await ctx.store.listAccounts(ctx.workspaceId);
  const plan = planAccountParent({ accountId, parentId }, all);
  if (!plan.ok) return plan as RuleResult<{ accountId: string; parentId: string | null }>;

  let written: boolean;
  try { written = await ctx.store.updateAccount(ctx.workspaceId, accountId, { parentId }); }
  catch (e) {
    if (e instanceof AccountHierarchyError) return fail(violation(e.code, "customer relationship could not be saved", "parentId"));
    throw e;
  }
  if (!written) {
    return fail(violation("not_found", `account ${accountId} was not found`, "accountId"));
  }
  return ok({ accountId, parentId });
}

/* ---------------------------------------------------------------------------
 * 删除客户 - empty shells only (owner, 2026-09-23: 只删空壳客户).
 * ------------------------------------------------------------------------ */

export type FootprintContext = AccountContext & {
  pipeline: PipelineStore;
  delivery: DeliveryStore;
  field: FieldStore;
  signal: SignalStore;
};

/**
 * Everything that hangs on a customer, counted - lib/footprint.ts's list,
 * each kind asked of the domain that owns it. The confirmation reads this to
 * say WHY a customer cannot be deleted; deleteEmptyAccount reads it to refuse.
 */
export async function accountFootprint(ctx: FootprintContext, accountId: string): Promise<RuleResult<Footprint>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.view", "data");
  if (!gate.allowed) return denied(gate);
  const ws = ctx.workspaceId;
  const [deals, contracts, projects, interactions, commitments, contacts, leads, accounts] = await Promise.all([
    ctx.pipeline.listOpportunities(ws, { accountId, includeClosed: true }),
    ctx.delivery.listContracts(ws, { accountId }),
    ctx.delivery.listProjects(ws, { accountId }),
    ctx.field.listInteractions(ws, { accountId }),
    ctx.field.listCommitments(ws, { accountId }),
    ctx.store.listContacts(ws, accountId),
    ctx.signal.listLeads(ws),
    ctx.store.listAccounts(ws),
  ]);
  return ok({
    deals: deals.length,
    contracts: contracts.length,
    projects: projects.length,
    interactions: interactions.length,
    commitments: commitments.length,
    contacts: contacts.length,
    leads: leads.filter((l) => l.accountId === accountId).length,
    children: accounts.filter((a) => a.parentId === accountId).length,
  });
}

/**
 * Delete a customer that has no life in the product yet - created by
 * mistake, or never worked. Anything on it (a deal, a contract, a follow-up,
 * a contact, a child unit...) makes it history, and history is not deleted:
 * refused as account_not_empty. A SOFT delete (deleted_at): every read skips
 * it, and the credit-code index ignores it, so the company can be recreated.
 */
export async function deleteEmptyAccount(ctx: FootprintContext, accountId: string): Promise<RuleResult<{ id: string }>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.upsert", "data");
  if (!gate.allowed) return denied(gate);
  if (!(await ctx.store.getAccount(ctx.workspaceId, accountId))) {
    return fail(violation("not_found", `account ${accountId} was not found`, "accountId"));
  }
  const footprint = await accountFootprint(ctx, accountId);
  if (!footprint.ok) return footprint as RuleResult<{ id: string }>;
  if (!isEmptyShell(footprint.value)) {
    return fail(violation("account_not_empty", "a customer with records on it is history, not deleted", "accountId"));
  }
  if (!(await ctx.store.softDeleteAccount(ctx.workspaceId, accountId))) {
    return fail(violation("not_found", `account ${accountId} was not found`, "accountId"));
  }
  return ok({ id: accountId });
}

// --- 重要度档位与优先级 (incr/0090, YC-065 R11) ----------------------------------------

/**
 * Both axes' levels and the priority matrix. FIRST-CONTACT SEEDING on an
 * empty workspace - the same rows incr/0090 inserts for workspaces that
 * already had customers or deals, so the two paths cannot disagree.
 */
export async function importanceScheme(ctx: AccountContext): Promise<RuleResult<ImportanceScheme>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.view", "data");
  if (!gate.allowed) return denied(gate);
  let levels = await ctx.store.listImportanceLevels(ctx.workspaceId);
  if (levels.length === 0) {
    for (const l of DEFAULT_IMPORTANCE_LEVELS) {
      await ctx.store.createImportanceLevel(ctx.workspaceId, { ...l, sortOrder: l.rank });
    }
    levels = await ctx.store.listImportanceLevels(ctx.workspaceId);
    const id = (subject: string, code: string) => levels.find((l) => l.subject === subject && l.levelCode === code)?.id;
    for (const [a, o, priority] of DEFAULT_PRIORITY_MATRIX) {
      const accountLevelId = id("account", a);
      const opportunityLevelId = id("opportunity", o);
      if (accountLevelId && opportunityLevelId) {
        await ctx.store.createPriorityRule(ctx.workspaceId, { accountLevelId, opportunityLevelId, priority });
      }
    }
  }
  const byRank = (a: ImportanceLevel, b: ImportanceLevel) => a.rank - b.rank;
  return ok({
    account: levels.filter((l) => l.subject === "account").sort(byRank),
    opportunity: levels.filter((l) => l.subject === "opportunity").sort(byRank),
    rules: await ctx.store.listPriorityRules(ctx.workspaceId),
  });
}
