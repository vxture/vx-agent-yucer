// D2 application service: gate -> rule -> persistence for targets and territories.
//
// The domain split this file protects: D2 SETS targets, D6 COMPUTES achievement,
// and neither writes the other's data. attainment() therefore reads D6's
// forecast snapshots through the store and divides - it never recomputes a
// closed amount from opportunities, because that number already has an owner and
// two implementations of it would eventually disagree in a review.

import type { Entitlement } from "../../entitlement/types";
import { can, type PermissionHolder } from "../../authz/decide";
import { fail, ok, violation, type RuleResult } from "../shared/result";
import { denied } from "../pipeline/service";
import {
  measure,
  planTargetCreation,
  planTargetUpdate,
  targetValue,
  type Measurement,
  type SalesTarget,
  type TargetScope,
  type TargetStatus,
} from "./lib/target";
import { planTerritory, type TerritoryDraft } from "./lib/territory";
import { ORG_KIND_CODE_SHAPE, planOrgUnit, withMatchedRegions, type OrgTemplate, type OrgUnitDraft } from "./lib/org";
import { planMove, type MoveDirection } from "../shared/ordering";
import type { CatalogStore } from "../catalog/store";
import type { OrgKindRecord, OrgUnitRecord, PlanningStore, TargetFilter, TargetRecord, TerritoryRecord } from "./store";

export interface PlanningContext {
  workspaceId: string;
  sub: string;
  holder: PermissionHolder;
  entitlement: Entitlement;
  store: PlanningStore;
}

export async function listTargets(
  ctx: PlanningContext,
  filter: TargetFilter = {},
): Promise<RuleResult<TargetRecord[]>> {
  const gate = can(ctx.holder, ctx.entitlement, "planning.target.view", "data");
  if (!gate.allowed) return denied(gate);
  return ok(await ctx.store.listTargets(ctx.workspaceId, filter));
}

/** Read one original effective target, without achievement/forecast expansion. */
export async function readSalesTarget(ctx: PlanningContext, id: string): Promise<RuleResult<TargetRecord | null>> {
  const gate = can(ctx.holder, ctx.entitlement, "planning.target.view", "data");
  if (!gate.allowed) return denied(gate);
  return ok(await ctx.store.getTarget(ctx.workspaceId, id));
}

export async function listTerritories(
  ctx: PlanningContext,
  opts: { includeRetired?: boolean } = {},
): Promise<RuleResult<TerritoryRecord[]>> {
  const gate = can(ctx.holder, ctx.entitlement, "planning.territory.view", "data");
  if (!gate.allowed) return denied(gate);
  return ok(await ctx.store.listTerritories(ctx.workspaceId, opts));
}

/**
 * Create or update a territory.
 *
 * THE VERB THAT WAS NEVER WRITTEN. `planning.territory.upsert` has been in the
 * action catalogue since batch 1, carrying the frozen feature key
 * `planning.territory` and sold from PRO up - and nothing implemented it. A
 * paying workspace could read territories it had no way to create, and because
 * a territory-scoped target needs a territory_id, it could not set a regional
 * target either. The database, the grants, the column locks and the gate were
 * all in place; only the middle was missing.
 *
 * UPSERT BY CODE. `territory_code` is the anchor - immutable in the DDL, absent
 * from the writable columns - so the code identifies the row and everything
 * else may move. Re-importing a regional structure updates it rather than
 * duplicating it.
 *
 * The existing list is read first so the rule can refuse a parent that does not
 * exist or one that would close a cycle. A cycle is legal to the FK and
 * nonsense to every reader of the hierarchy.
 */
export async function upsertTerritory(
  ctx: PlanningContext,
  input: TerritoryDraft,
  /**
   * The 大区 ids this workspace has (0052), read by the caller from the
   * account domain - this service may not. Given, an id outside it is refused
   * in the product's words; absent, the foreign key is the last word.
   */
  knownDivisionIds?: ReadonlySet<string>,
): Promise<RuleResult<TerritoryRecord>> {
  const gate = can(ctx.holder, ctx.entitlement, "planning.territory.upsert", "data");
  if (!gate.allowed) return denied(gate);

  // Retired ones included: they still occupy their code, and a parent that has
  // been wound down is still a real ancestor for cycle purposes.
  const existing = await ctx.store.listTerritories(ctx.workspaceId, { includeRetired: true });
  const plan = planTerritory(input, existing);
  if (!plan.ok) return plan as RuleResult<TerritoryRecord>;

  // THE TWO LINKS (0052) name rows that exist. The units are this domain's;
  // the 大区 are the account domain's, so the caller says which ones there are.
  if (plan.value.unitIds && plan.value.unitIds.length > 0) {
    const units = new Set((await ctx.store.listOrgUnits(ctx.workspaceId)).map((u) => u.id));
    const bad = plan.value.unitIds.find((u) => !units.has(u));
    if (bad) return fail(violation("unit_unknown", `${bad} is not a unit of this workspace`, "unitIds"));
  }
  if (knownDivisionIds && plan.value.divisionIds) {
    const bad = plan.value.divisionIds.find((d) => !knownDivisionIds.has(d));
    if (bad) return fail(violation("division_unknown", `${bad} is not a division here`, "divisionIds"));
  }

  return ok(await ctx.store.upsertTerritory(ctx.workspaceId, plan.value));
}

/**
 * 关联区域 (incr/0055, owner 2026-09-11): a department linked directly to a
 * 大区, not through a sales territory - org_unit_division is its own table,
 * so this reads it directly rather than through listTerritories. Same gate
 * as listTerritories - a unit's association to the market's carve is the
 * same "who may see the sales ground" question territories already answer.
 */
export async function listUnitDivisionLinks(ctx: PlanningContext): Promise<RuleResult<{ id: string; unitIds: string[] }[]>> {
  const gate = can(ctx.holder, ctx.entitlement, "planning.division.view", "data");
  if (!gate.allowed) return denied(gate);
  return ok(await ctx.store.listUnitDivisionLinks(ctx.workspaceId));
}

/**
 * Retire the AUTO-<大区代码> territories a carve no longer covers.
 *
 * applyStartupPreset's own upsert loop only ever touches the codes the
 * CURRENTLY chosen carve produces - switching carves (七分法 -> 五分法) leaves
 * the codes the OLD carve made behind: still `active`, still naming the
 * divisions and units the org-template reset and the division import already
 * deleted underneath them. Nothing ever re-submits their code, so
 * upsertTerritory never touches them again on its own, and the "全范围" badge
 * on admin/org/page.tsx has to filter them out of its denominator - a
 * workaround that stays correct while the rows keep piling up.
 *
 * REUSES upsertTerritory rather than adding a delete capability: this domain
 * never deletes a territory row - `status` is how a territory leaves service -
 * and status/divisionIds/unitIds are exactly what upsertTerritory already
 * replaces by code. A row already retired with nothing attached is left alone
 * rather than re-upserted on every template application.
 *
 * Originally PR #251 (2026-09-11), which could not be rebased: main moved the
 * orchestration into (app)/lib/startup-preset.ts underneath it, so the verb is
 * the same and the wiring is new.
 */
export async function retireOrphanedAutoTerritories(
  ctx: PlanningContext,
  currentAutoCodes: ReadonlySet<string>,
): Promise<RuleResult<{ retired: number }>> {
  const gate = can(ctx.holder, ctx.entitlement, "planning.territory.upsert", "data");
  if (!gate.allowed) return denied(gate);

  const existing = await ctx.store.listTerritories(ctx.workspaceId, { includeRetired: true });
  const orphans = existing.filter(
    (t) =>
      t.territoryCode.startsWith("AUTO-") &&
      !currentAutoCodes.has(t.territoryCode) &&
      !(t.status === "retired" && t.divisionIds.length === 0 && t.unitIds.length === 0),
  );

  let retired = 0;
  for (const t of orphans) {
    const result = await upsertTerritory(ctx, {
      territoryCode: t.territoryCode,
      name: t.name,
      parentId: t.parentId,
      ownerSub: t.ownerSub,
      status: "retired",
      divisionIds: [],
      unitIds: [],
    });
    if (result.ok) retired += 1;
  }
  return ok({ retired });
}

/**
 * Replace a unit's direct 大区 links with exactly this set.
 *
 * Same gate as upsertTerritory, deliberately - division/page.tsx's own
 * comment already settled this: who may re-carve the market is the same
 * authority as who may redraw the territories on it, and a department's own
 * link to a 大区 is the same authority a third time.
 */
export async function setUnitDivisions(
  ctx: PlanningContext,
  unitId: string,
  desiredDivisionIds: readonly string[],
  /** The 大区 ids this workspace has, read by the caller from the account
   *  domain - this service may not, same restriction upsertTerritory's
   *  `knownDivisionIds` carries. */
  knownDivisionIds?: ReadonlySet<string>,
): Promise<RuleResult<object>> {
  const gate = can(ctx.holder, ctx.entitlement, "planning.division.upsert", "data");
  if (!gate.allowed) return denied(gate);
  const units = new Set((await ctx.store.listOrgUnits(ctx.workspaceId)).map((u) => u.id));
  if (!units.has(unitId)) return fail(violation("unit_unknown", `${unitId} is not a unit of this workspace`, "unitId"));
  if (knownDivisionIds) {
    const bad = desiredDivisionIds.find((d) => !knownDivisionIds.has(d));
    if (bad) return fail(violation("division_unknown", `${bad} is not a division here`, "divisionIds"));
  }
  await ctx.store.setUnitDivisions(ctx.workspaceId, unitId, desiredDivisionIds);
  return ok({});
}

/**
 * The caller sends a NUMBER and a currency, never a typed value.
 *
 * The unit is a pure function of the metric (`unitOf`), so deriving it here
 * makes "a count target that carries a currency" unrepresentable rather than
 * merely discouraged. TD-013 existed because the caller chose the shape, and
 * the only shape on offer was money.
 */
export async function createTarget(
  /* THE CATALOGUE IS READ for one thing: what a target is in when the caller
     did not say (incr/0044). It was money.ts's constant; it is the workspace's
     计价规则 now, read the way the pipeline reads it. */
  ctx: PlanningContext & { catalog: CatalogStore },
  input: { scope: TargetScope; amount: number; currency?: string; planId?: string | null },
): Promise<RuleResult<TargetRecord>> {
  const gate = can(ctx.holder, ctx.entitlement, "planning.target.create", "data");
  if (!gate.allowed) return denied(gate);
  if (await ctx.store.isManagedScope?.(ctx.workspaceId, input.scope)) return fail(violation("managed_by_sales_plan", "use a sales plan draft to add this target", "scope"));
  const policy = await ctx.catalog.getPricingPolicy(ctx.workspaceId);

  // The duplicate check is done against the scope tuple, so the caller gets
  // "a target already exists for this scope" instead of a unique-index error.
  const existing = await ctx.store.listTargets(ctx.workspaceId, { period: input.scope.period });
  const plan = planTargetCreation({
    scope: input.scope,
    targetValue: targetValue(input.scope.metric, input.amount, input.currency ?? policy.defaultCurrency),
    planId: input.planId,
    existing,
  });
  if (!plan.ok) return plan as RuleResult<TargetRecord>;

  return ok(await ctx.store.createTarget(ctx.workspaceId, plan.value as SalesTarget));
}

export async function updateTarget(
  ctx: PlanningContext,
  id: string,
  patch: { amount?: number; status?: TargetStatus; planId?: string | null },
): Promise<RuleResult<{ id: string }>> {
  const gate = can(ctx.holder, ctx.entitlement, "planning.target.update", "data");
  if (!gate.allowed) return denied(gate);

  const current = await ctx.store.getTarget(ctx.workspaceId, id);
  if (!current) return fail(violation("not_found", `target ${id} was not found`, "id"));
  if (current.managedBySalesPlan) return fail(violation("managed_by_sales_plan", "this target is managed by a released sales plan", "id"));

  // The unit and the currency come from the target being edited, never from the
  // caller: changing either is what `planTargetUpdate` refuses outright.
  const plan = planTargetUpdate(current, {
    ...(patch.amount === undefined
      ? {}
      : {
          targetValue:
            current.targetValue.unit === "count"
              ? ({ unit: "count", amount: patch.amount } as const)
              : ({ unit: "money", amount: patch.amount, currency: current.targetValue.currency } as const),
        }),
    ...(patch.status === undefined ? {} : { status: patch.status }),
    ...(patch.planId === undefined ? {} : { planId: patch.planId }),
  });
  if (!plan.ok) return plan as RuleResult<{ id: string }>;

  const applied = await ctx.store.updateTarget(ctx.workspaceId, id, plan.value);
  if (!applied) return fail(violation("not_found", `target ${id} was not found`, "id"));
  return ok({ id });
}

/**
 * Delete a target that was only ever a draft.
 *
 * A target's scope - period, metric, who it is for - is frozen the moment it is
 * created, so one made for the wrong scope could not be corrected and sat
 * there forever. Only a DRAFT may go: a committed target is what a team was
 * held to, and a closed one is the record of how a finished period went.
 * Gated like any other edit of a target.
 */
export async function removeTarget(
  ctx: PlanningContext,
  id: string,
): Promise<RuleResult<{ removed: true }>> {
  const gate = can(ctx.holder, ctx.entitlement, "planning.target.update", "data");
  if (!gate.allowed) return denied(gate);

  const current = await ctx.store.getTarget(ctx.workspaceId, id);
  if (!current) return fail(violation("not_found", `target ${id} was not found`, "id"));
  if (current.managedBySalesPlan) return fail(violation("managed_by_sales_plan", "this target is managed by a released sales plan", "id"));
  if (current.status !== "draft") {
    return fail(violation("target_not_draft", "only a draft target can be deleted", "id"));
  }
  await ctx.store.removeTarget(ctx.workspaceId, id);
  return ok({ removed: true });
}

export interface AttainmentRow {
  target: TargetRecord;
  /**
   * What the target has achieved, or why it could not be measured.
   *
   * WAS `{closed, ratio, hasSnapshot}` - three fields the caller had to combine
   * correctly, and which could not express "this metric has no numerator at
   * all". A discriminated union means a page cannot render a percentage for a
   * target that was never measured, because there is no number to render.
   */
  measurement: Measurement;
}

/**
 * Attainment for a period: each target against what actually closed.
 *
 * The two null cases are kept apart on purpose. `hasSnapshot: false` means D6
 * has not produced a snapshot for that scope yet - nobody has forecast it. A
 * `ratio: null` with a snapshot present means the target was zero. Rendering
 * both as "0%" would report an unforecast quarter as a failed one.
 */
export async function attainment(
  ctx: PlanningContext,
  period: string,
): Promise<RuleResult<AttainmentRow[]>> {
  const gate = can(ctx.holder, ctx.entitlement, "planning.attainment.view", "data");
  if (!gate.allowed) return denied(gate);

  const targets = await ctx.store.listTargets(ctx.workspaceId, { period });
  const rows: AttainmentRow[] = [];

  for (const target of targets) {
    const totals = await ctx.store.publishedTotalsFor(ctx.workspaceId, target);
    rows.push({ target, measurement: measure(target, totals) });
  }
  return ok(rows);
}

/* ===== 组织结构 (incr/0051) ===================================================
 *
 * The fourth axis (see lib/org.ts). Reads ride admin.member.view - the
 * organisation is what 成员管理 is organised BY, and whoever may see the
 * members may see the tree. Writes are two ids under admin.manage:
 * admin.org.upsert (a unit, its order, a kind, a template applied) and
 * admin.org.remove (the two deletes). Placing a member is admin.member.scope,
 * the id that already governs what a member may see: which unit they are in
 * is the next batch's data scope, so it takes the scope permission today.
 *
 * FIRST SIGHTING: every read seeds the workspace that has nothing yet, the
 * way presets are materialised (seedPresetRoles). 0051 seeds the workspaces
 * that exist at deploy time; a workspace provisioned later gets the same
 * defaults the first time anybody opens the page.
 */

export interface OrgUnitView extends OrgUnitRecord {
  readonly kind: { readonly id: string; readonly code: string; readonly name: string } | null;
  /** How many members are placed here (not counting the units under it). */
  readonly members: number;
  /** `members` plus every descendant unit's, recursively - the roster a
   *  leader stationed here actually manages, not just who sits at their own
   *  desk. Still a SUM of placements, not a deduplicated headcount: the same
   *  0053 rule `members` already follows (a person in two units counts in
   *  both) carries up, so someone placed in two units under this one is
   *  counted twice in its total, same as they would be counted twice if
   *  both were read separately. */
  readonly totalMembers: number;
  readonly depth: number;
}

async function ensureOrgSeeded(ctx: PlanningContext): Promise<void> {
  await ctx.store.seedOrgDefaults(ctx.workspaceId);
}

export async function listOrgKinds(ctx: PlanningContext): Promise<RuleResult<OrgKindRecord[]>> {
  const gate = can(ctx.holder, ctx.entitlement, "admin.member.view", "data");
  if (!gate.allowed) return denied(gate);
  await ensureOrgSeeded(ctx);
  return ok(await ctx.store.listOrgKinds(ctx.workspaceId));
}

/** The tree, flattened in tree order, with its kind, depth and head-count. */
export async function listOrgUnits(ctx: PlanningContext): Promise<RuleResult<OrgUnitView[]>> {
  const gate = can(ctx.holder, ctx.entitlement, "admin.member.view", "data");
  if (!gate.allowed) return denied(gate);
  await ensureOrgSeeded(ctx);
  const [units, kinds, members] = await Promise.all([
    ctx.store.listOrgUnits(ctx.workspaceId),
    ctx.store.listOrgKinds(ctx.workspaceId),
    ctx.store.listOrgMembers(ctx.workspaceId),
  ]);
  const kindById = new Map(kinds.map((k) => [k.id, k]));
  const count = new Map<string, number>();
  // Head-count per unit: a person in two units is counted in both (0053).
  for (const unitIds of members.values()) for (const unitId of unitIds) count.set(unitId, (count.get(unitId) ?? 0) + 1);
  /* THE SUBTREE ROLLUP (owner, 2026-09-13: 成员数统计只统计了直属人员，没有
     汇集下属部门人员，这个应该是递归的) - one reverse pass over `units`
     suffices because the store's own contract (planning/store.ts) is
     "parents before children, siblings by sort_order": every descendant of
     a unit is guaranteed to appear AFTER it, so walking backwards visits a
     unit's whole subtree before the unit itself, and a child's already-
     rolled-up total is ready the moment its parent needs it. */
  const childrenOf = new Map<string, string[]>();
  for (const u of units) if (u.parentId) childrenOf.get(u.parentId)?.push(u.id) ?? childrenOf.set(u.parentId, [u.id]);
  const total = new Map<string, number>();
  for (let i = units.length - 1; i >= 0; i -= 1) {
    const u = units[i]!;
    const childSum = (childrenOf.get(u.id) ?? []).reduce((s, id) => s + (total.get(id) ?? 0), 0);
    total.set(u.id, (count.get(u.id) ?? 0) + childSum);
  }
  const depth = new Map<string, number>();
  return ok(
    units.map((u) => {
      const d = u.parentId ? (depth.get(u.parentId) ?? 0) + 1 : 0;
      depth.set(u.id, d);
      const k = kindById.get(u.kindId);
      return {
        ...u,
        kind: k ? { id: k.id, code: k.kindCode, name: k.name } : null,
        members: count.get(u.id) ?? 0,
        totalMembers: total.get(u.id) ?? 0,
        depth: d,
      };
    }),
  );
}

export async function listOrgMembers(ctx: PlanningContext): Promise<RuleResult<Map<string, string[]>>> {
  const gate = can(ctx.holder, ctx.entitlement, "admin.member.view", "data");
  if (!gate.allowed) return denied(gate);
  await ensureOrgSeeded(ctx);
  return ok(await ctx.store.listOrgMembers(ctx.workspaceId));
}

export async function listOrgTemplates(ctx: PlanningContext): Promise<RuleResult<OrgTemplate[]>> {
  const gate = can(ctx.holder, ctx.entitlement, "admin.member.view", "data");
  if (!gate.allowed) return denied(gate);
  return ok(await ctx.store.listOrgTemplates());
}

/** Create or edit a unit. Upsert by code, like a territory: the code is the anchor. */
export async function upsertOrgUnit(ctx: PlanningContext, input: OrgUnitDraft): Promise<RuleResult<OrgUnitRecord>> {
  const gate = can(ctx.holder, ctx.entitlement, "admin.org.upsert", "data");
  if (!gate.allowed) return denied(gate);
  await ensureOrgSeeded(ctx);
  const [existing, kinds] = await Promise.all([ctx.store.listOrgUnits(ctx.workspaceId), ctx.store.listOrgKinds(ctx.workspaceId)]);
  const plan = planOrgUnit(input, existing, new Set(kinds.map((k) => k.id)));
  if (!plan.ok) return plan as RuleResult<OrgUnitRecord>;
  return ok(await ctx.store.upsertOrgUnit(ctx.workspaceId, plan.value));
}

/**
 * 迁到… (owner, 2026-09-11): change a unit's PARENT, everything else about it
 * held fixed - its own current code, name, kind and leader, re-submitted
 * through the same upsert-by-code path the full edit form uses, so the same
 * cycle check (`parent_cycle`, in `planOrgUnit`) and every other invariant
 * apply exactly as they do there. Not a sibling reorder - see `moveOrgUnit`
 * for that, a different axis entirely.
 */
export async function reparentOrgUnit(
  ctx: PlanningContext,
  input: { id: string; parentId: string | null },
): Promise<RuleResult<OrgUnitRecord>> {
  const gate = can(ctx.holder, ctx.entitlement, "admin.org.upsert", "data");
  if (!gate.allowed) return denied(gate);
  const units = await ctx.store.listOrgUnits(ctx.workspaceId);
  const self = units.find((u) => u.id === input.id);
  if (!self) return fail(violation("not_found", "no such unit to move", "id"));
  return upsertOrgUnit(ctx, {
    unitCode: self.unitCode,
    name: self.name,
    parentId: input.parentId,
    kindId: self.kindId,
    leaderSub: self.leaderSub,
  });
}

/** Move a unit among its SIBLINGS - the order is per parent. */
export async function moveOrgUnit(
  ctx: PlanningContext,
  input: { id: string; direction: MoveDirection },
): Promise<RuleResult<true>> {
  const gate = can(ctx.holder, ctx.entitlement, "admin.org.upsert", "data");
  if (!gate.allowed) return denied(gate);
  const units = await ctx.store.listOrgUnits(ctx.workspaceId);
  const self = units.find((u) => u.id === input.id);
  if (!self) return fail(violation("not_found", "no such unit to move", "id"));
  const siblings = units.filter((u) => u.parentId === self.parentId);
  const plan = planMove(siblings.map((u) => ({ id: u.id, movable: true })), input.id, input.direction);
  if (!plan.ok) return plan as RuleResult<true>;
  await ctx.store.setOrgUnitOrder(ctx.workspaceId, plan.value);
  return ok(true);
}

/**
 * Delete a unit. REFUSED while anything stands under it (the FK's RESTRICT,
 * said first and in the reader's words) - a tree is dismantled leaf by leaf,
 * never by removing a trunk. Members placed here become un-placed (CASCADE),
 * and the count is returned so the caller can say so.
 */
export async function removeOrgUnit(
  ctx: PlanningContext,
  id: string,
): Promise<RuleResult<{ id: string; unplaced: number; detached: number }>> {
  const gate = can(ctx.holder, ctx.entitlement, "admin.org.remove", "data");
  if (!gate.allowed) return denied(gate);
  const [units, members, territories] = await Promise.all([
    ctx.store.listOrgUnits(ctx.workspaceId),
    ctx.store.listOrgMembers(ctx.workspaceId),
    ctx.store.listTerritories(ctx.workspaceId, { includeRetired: true }),
  ]);
  if (!units.some((u) => u.id === id)) return fail(violation("not_found", "no such unit", "id"));
  if (units.some((u) => u.parentId === id)) {
    return fail(violation("unit_has_children", "a unit with units under it cannot be removed", "id"));
  }
  // Placements that go with the unit - a person also placed elsewhere keeps
  // their other units and is counted here all the same (0053).
  const unplaced = [...members.values()].filter((v) => v.includes(id)).length;
  // Territories that listed this unit lose it (0052, CASCADE) - counted first
  // so the caller can say so; a territory with no unit is an ordinary state.
  const detached = territories.filter((t) => t.unitIds.includes(id)).length;
  await ctx.store.removeOrgUnit(ctx.workspaceId, id);
  return ok({ id, unplaced, detached });
}

/**
 * 应用模版 for the organisation: REPLACE the tree with a template. Every unit
 * goes (leaves first), every placement with it, and the template's units come
 * in fresh. The caller confirms; this reports how many members it un-placed.
 */
/**
 * `regions`, when given, regenerates the template's own 大区 arm to match
 * them instead of whatever the shipped template hardcodes - see
 * `withMatchedRegions` (owner, 2026-09-11: 大区级组织结构也需要创建并关联).
 * Omitted (or the template is not region-aware), the template applies
 * exactly as shipped - today's behaviour, unchanged.
 */
export async function applyOrgTemplate(
  ctx: PlanningContext,
  key: string,
  regions?: readonly { readonly code: string; readonly name: string }[],
): Promise<RuleResult<{ key: string; units: number; unplaced: number; detached: number }>> {
  const gate = can(ctx.holder, ctx.entitlement, "admin.org.upsert", "data");
  if (!gate.allowed) return denied(gate);
  const found = (await ctx.store.listOrgTemplates()).find((t) => t.key === key);
  if (!found) return fail(violation("template_unknown", `${key} is not a shipped template`, "key"));
  const template = regions ? withMatchedRegions(found, regions) : found;
  await ensureOrgSeeded(ctx);
  const [units, members, territories] = await Promise.all([
    ctx.store.listOrgUnits(ctx.workspaceId),
    ctx.store.listOrgMembers(ctx.workspaceId),
    ctx.store.listTerritories(ctx.workspaceId, { includeRetired: true }),
  ]);
  // Every territory that listed any unit loses its units with the tree (0052).
  const detached = territories.filter((t) => t.unitIds.length > 0).length;
  // Leaves first: listOrgUnits gives parents before children, so reversed is
  // children before parents, which is the order RESTRICT allows.
  for (const u of [...units].reverse()) await ctx.store.removeOrgUnit(ctx.workspaceId, u.id);
  await ctx.store.applyOrgTemplate(ctx.workspaceId, template);
  return ok({ key, units: template.units.length, unplaced: members.size, detached });
}

/**
 * Place a member in exactly these units - several, one, or none (incr/0053,
 * owner: 支持一人在多个组织内). Their units are what the unit data scope
 * reads: the frame is the union of their subtrees.
 */
export async function setMemberUnits(ctx: PlanningContext, input: { sub: string; unitIds: readonly string[] }): Promise<RuleResult<true>> {
  const gate = can(ctx.holder, ctx.entitlement, "admin.member.scope", "data");
  if (!gate.allowed) return denied(gate);
  await ensureOrgSeeded(ctx);
  const unitIds = [...new Set(input.unitIds)];
  if (unitIds.length > 0) {
    const units = await ctx.store.listOrgUnits(ctx.workspaceId);
    const known = new Set(units.map((u) => u.id));
    if (unitIds.some((id) => !known.has(id))) return fail(violation("unit_unknown", "no such unit", "unitIds"));
  }
  await ctx.store.setMemberUnits(ctx.workspaceId, input.sub, unitIds);
  return ok(true);
}

/* --- 单位类型, the vocabulary ---------------------------------------------- */

export async function saveOrgKind(ctx: PlanningContext, input: { kindCode: string; name: string }): Promise<RuleResult<OrgKindRecord>> {
  const gate = can(ctx.holder, ctx.entitlement, "admin.org.upsert", "data");
  if (!gate.allowed) return denied(gate);
  await ensureOrgSeeded(ctx);
  const kindCode = input.kindCode.trim();
  const name = input.name.trim();
  if (!kindCode) return fail(violation("code_required", "a kind needs a code", "kindCode"));
  if (!ORG_KIND_CODE_SHAPE.test(kindCode)) {
    return fail(violation("code_shape", `${kindCode}: a kind code is lower-case letters, digits and underscores`, "kindCode"));
  }
  if (!name) return fail(violation("name_required", "a kind needs a name", "name"));
  return ok(await ctx.store.upsertOrgKind(ctx.workspaceId, { kindCode, name }));
}

export async function moveOrgKind(ctx: PlanningContext, input: { id: string; direction: MoveDirection }): Promise<RuleResult<true>> {
  const gate = can(ctx.holder, ctx.entitlement, "admin.org.upsert", "data");
  if (!gate.allowed) return denied(gate);
  const rows = await ctx.store.listOrgKinds(ctx.workspaceId);
  const plan = planMove(rows.map((r) => ({ id: r.id, movable: true })), input.id, input.direction);
  if (!plan.ok) return plan as RuleResult<true>;
  await ctx.store.setOrgKindOrder(ctx.workspaceId, plan.value);
  return ok(true);
}

/** Refused while any unit is of this kind (RESTRICT), in the reader's words. */
export async function removeOrgKind(ctx: PlanningContext, id: string): Promise<RuleResult<{ id: string }>> {
  const gate = can(ctx.holder, ctx.entitlement, "admin.org.remove", "data");
  if (!gate.allowed) return denied(gate);
  const rows = await ctx.store.listOrgKinds(ctx.workspaceId);
  if (!rows.some((r) => r.id === id)) return fail(violation("not_found", "no such kind", "id"));
  if ((await ctx.store.countUnitsOfKind(ctx.workspaceId, id)) > 0) {
    return fail(violation("kind_in_use", "units of this kind still exist", "id"));
  }
  await ctx.store.removeOrgKind(ctx.workspaceId, id);
  return ok({ id });
}
