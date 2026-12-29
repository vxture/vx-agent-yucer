import { businessRecordMissing, nextBusinessCode, saveBusinessRecord, type BusinessWrite } from "../shared/business-code";
import { sameSolutionCreation } from "./lib/solution-creation";
import { planPricingPolicy, type PricingPolicy } from "./lib/pricing-policy";
import type { Entitlement } from "../../entitlement/types";
import { can, type PermissionHolder } from "../../authz/decide";
import { fail, ok, violation, type RuleResult } from "../shared/result";
import {
  planPrice,
  planPriceRemoval,
  planProduct,
  planSolution,
  type SolutionItemDraft,
  approvalFor,
} from "./lib/pricing";
import { planMove, planRemoval } from "./lib/lifecycle";
import { DEFAULT_TYPE_VOCABULARY, planProductType, planTypePlacement, planTypeRemoval } from "./lib/type-vocab";
import { DEFAULT_UNIT_VOCABULARY, planProductUnit, planUnitRemoval } from "./lib/unit-vocab";
import { analysePrices, type PriceAdvice } from "./lib/price-advice";
import { analyseSolutions, type SolutionAdvice } from "./lib/solution-advice";
import {
  planProductStatusChange,
  planStatus,
  planStatusRemoval,
  STARTER_STATUS_DEFAULTS,
  SYSTEM_STATUS_DEFAULTS,
} from "./lib/status-vocab";
import { denied } from "../pipeline/service";
import {
  SolutionInUseError,
  type CatalogStore,
  type CatalogFilter,
  type DiscountApprovalRecord,
  type OpportunityLineRecord,
  type PriceEntryRecord,
  type ProductRecord,
  type ProductStatusRecord,
  type ProductTypeRecord,
  type ProductUnitRecord,
  type SolutionItemRecord,
  type SolutionRecord,
} from "./store";
import type { MoveDirection } from "../shared/ordering";

/**
 * A line with the one fact a reader cannot derive from it: whether the
 * signature its `needsApproval` flag demands has actually been given.
 */
export type ApprovedLine = OpportunityLineRecord & { readonly approved: boolean };

// D9 catalogue application service - the READ half (ADR-014, ADR-017).
//
// THE GATE IS PERMISSION-ONLY, and that is the partition's whole design rather
// than an omission. `catalog.*` actions carry `feature: null`: the catalogue is
// chain infrastructure, not a sellable capability - you cannot sell anything
// without knowing what you sell - so no tier withholds it and the only question
// left is who inside the workspace may look and who may change it. See ADR-017.
//
// So every function here runs the same two-gate call as every other domain; it
// simply resolves the entitlement half to "baseline" every time. Writing the
// gate out rather than skipping it matters: a service that skipped `can()`
// because it "has no feature key" would be a service nobody could later add a
// key to without auditing every call site.
//
// THE WRITE HALF IS BELOW, and it is where the three permissions earn their
// keep: `catalog.write` maintains what we sell, `catalog.price` decides what we
// will not go below. Those are two jobs, and a product where the person editing
// the catalogue can also move the floor is a product where every discount is
// self-approved.

export interface CatalogContext {
  workspaceId: string;
  sub: string;
  holder: PermissionHolder;
  entitlement: Entitlement;
  store: CatalogStore;
}

/** A solution with the products it is made of, which is the only useful shape. */
export interface SolutionView {
  solution: SolutionRecord;
  items: SolutionItemRecord[];
}

export async function listProducts(
  ctx: CatalogContext, filter?: CatalogFilter,
): Promise<RuleResult<ProductRecord[]>> {
  const gate = can(ctx.holder, ctx.entitlement, "catalog.product.view", "data");
  if (!gate.allowed) return denied(gate);
  return ok(await ctx.store.listProducts(ctx.workspaceId, filter));
}

/** Exact, non-seeding reads for a single record surface. Composition is fetched
 * only after disambiguation; the full catalogue roster remains unchanged. */
export async function listSolutionBasics(ctx: CatalogContext, filter?: CatalogFilter): Promise<RuleResult<SolutionRecord[]>> {
  const gate = can(ctx.holder, ctx.entitlement, "catalog.solution.view", "data");
  if (!gate.allowed) return denied(gate);
  return ok(await ctx.store.listSolutions(ctx.workspaceId, filter));
}

export async function readSolutionComposition(ctx: CatalogContext, solutionId: string): Promise<RuleResult<SolutionItemRecord[]>> {
  const gate = can(ctx.holder, ctx.entitlement, "catalog.solution.view", "data");
  if (!gate.allowed) return denied(gate);
  return ok(await ctx.store.listSolutionItems(ctx.workspaceId, solutionId));
}

/** Unlike the roster helpers these reads never initialise vocabulary rows. */
export async function readProductLookupVocabulary(ctx: CatalogContext): Promise<RuleResult<{ types: ProductTypeRecord[] | null; units: ProductUnitRecord[] | null; statuses: ProductStatusRecord[] | null }>> {
  const gate = can(ctx.holder, ctx.entitlement, "catalog.product.view", "data");
  if (!gate.allowed) return denied(gate);
  const [types, units, statuses] = await Promise.all([
    ctx.store.listProductTypes(ctx.workspaceId).catch(() => null),
    ctx.store.listProductUnits(ctx.workspaceId).catch(() => null),
    ctx.store.listStatusConfigs(ctx.workspaceId).catch(() => null),
  ]);
  return ok({ types, units, statuses });
}

/**
 * Solutions, each with its items.
 *
 * The items are fetched here rather than left to the caller because a solution
 * without them is not a solution - it is a name. Every surface that shows one
 * needs to show what it contains, and making each of them loop would put the
 * same N+1 in every page instead of in one place where it is visible.
 */
export async function listSolutions(
  ctx: CatalogContext,
): Promise<RuleResult<SolutionView[]>> {
  const gate = can(ctx.holder, ctx.entitlement, "catalog.solution.view", "data");
  if (!gate.allowed) return denied(gate);

  const solutions = await ctx.store.listSolutions(ctx.workspaceId);
  const views = await Promise.all(
    solutions.map(async (solution) => ({
      solution,
      items: await ctx.store.listSolutionItems(ctx.workspaceId, solution.id),
    })),
  );
  return ok(views);
}

/** Cross-domain selectors need names and status, not composition or prices. */
export type SolutionReference = Pick<SolutionRecord, "id" | "solutionCode" | "name" | "status" | "novelty">;

export async function listSolutionReferences(
  ctx: Omit<CatalogContext, "store"> & { store: Pick<CatalogStore, "listSolutions"> },
): Promise<RuleResult<SolutionReference[]>> {
  const gate = can(ctx.holder, ctx.entitlement, "catalog.solution.view", "data");
  if (!gate.allowed) return denied(gate);
  return ok((await ctx.store.listSolutions(ctx.workspaceId)).map(({ id, solutionCode, name, status, novelty }) => ({ id, solutionCode, name, status, ...(novelty?{novelty}:{}) })));
}

/** Products remain distinct from solutions even when selected together. */
export type ProductReference = { novelty?:"existing"|"new"|null; id: string; productCode: string; name: string; status: "active" | "retired" };
export async function listProductReferences(
  ctx: Omit<CatalogContext, "store"> & { store: Pick<CatalogStore, "listProducts" | "listStatusConfigs"> },
): Promise<RuleResult<ProductReference[]>> {
  const gate = can(ctx.holder, ctx.entitlement, "catalog.product.view", "data");
  if (!gate.allowed) return denied(gate);
  const [products, statuses] = await Promise.all([ctx.store.listProducts(ctx.workspaceId), ctx.store.listStatusConfigs(ctx.workspaceId)]);
  const byStatus = new Map(statuses.map(s => [s.id, s.statusCode]));
  return ok(products.map(({ id, productCode, name, statusId, novelty }) => ({
    ...(novelty?{novelty}:{}),
    id, productCode, name, status: byStatus.get(statusId) === "retired" ? "retired" : "active",
  })));
}

/**
 * The price book.
 *
 * A SEPARATE ACTION from the product list even though both resolve to
 * `catalog.read` today. The floor price is the most commercially sensitive
 * number in this domain - it decides which discounts need a signature - and
 * giving it its own action id means the day someone decides reps may see
 * products but not floors, there is already a seam to cut along. Collapsing it
 * into `catalog.product.view` would make that a refactor instead of a grant.
 */
export async function listPrices(
  ctx: CatalogContext,
): Promise<RuleResult<PriceEntryRecord[]>> {
  const gate = can(ctx.holder, ctx.entitlement, "catalog.pricebook.view", "data");
  if (!gate.allowed) return denied(gate);
  return ok(await ctx.store.listPrices(ctx.workspaceId));
}

/**
 * Every opportunity line in the workspace, for product-level rollups.
 *
 * GATED ON `pipeline.view`, NOT ON A CATALOGUE ACTION, and the mismatch is
 * deliberate. `opportunity_line` lives in `yucer_pipeline` and by ADR-001 the
 * owning partition is D6: a line is part of a DEAL, and reading deals is what
 * decides whether you may see it. The catalogue store holds it only because the
 * pricing rules and the line rows travel together.
 *
 * It exists at all because two surfaces were reaching `getCatalogStore()`
 * directly - `/pipeline` and the board - which is the same defect PR #26 fixed
 * on the account detail page: a page holding a store handle has skipped both
 * gates, and hiding the navigation link is not access control.
 */
export async function listOpportunityLines(
  ctx: CatalogContext,
): Promise<RuleResult<ApprovedLine[]>> {
  const gate = can(ctx.holder, ctx.entitlement, "pipeline.view", "data");
  if (!gate.allowed) return denied(gate);
  const [lines, approvals] = await Promise.all([
    ctx.store.allLines(ctx.workspaceId),
    ctx.store.allApprovals(ctx.workspaceId),
  ]);
  // The join happens HERE rather than in each caller, because `needsApproval`
  // without `approved` reads as "still pending" and every surface that shows
  // one would have to remember to fetch the other. Three of them exist today
  // and a caller that CAN forget the join will forget it - the same reasoning
  // that put this read behind a service instead of a store handle.
  const byDeal = new Map<string, DiscountApprovalRecord[]>();
  for (const a of approvals) {
    const list = byDeal.get(a.opportunityId);
    if (list) list.push(a);
    else byDeal.set(a.opportunityId, [a]);
  }
  return ok(
    lines.map((l) => ({
      ...l,
      approved: approvalFor(l, byDeal.get(l.opportunityId) ?? []) !== null,
    })),
  );
}

/**
 * One deal's discount signatures, oldest first (deal batch 12: 复盘底稿's
 * 让了几轮). Read with the deal (pipeline.view), like the lines they sign.
 */
export async function dealApprovals(ctx: CatalogContext, opportunityId: string): Promise<RuleResult<DiscountApprovalRecord[]>> {
  const gate = can(ctx.holder, ctx.entitlement, "pipeline.view", "data");
  if (!gate.allowed) return denied(gate);
  const rows = await ctx.store.listApprovals(ctx.workspaceId, opportunityId);
  return ok([...rows].sort((a, b) => a.approvedAt.getTime() - b.approvedAt.getTime()));
}

// --- writes ------------------------------------------------------------------

export async function upsertProduct(
  ctx: CatalogContext,
  input: {
    novelty?:"existing"|"new"|null;
    productCode: string;
    name: string;
    typeId?: string | null;
    /** A unit row's uuid (incr/0037). */
    unitId: string;
    /** A status row's uuid. Omitted on an edit = keep what the row has;
     * omitted on a create = the canonical 在售 row. */
    statusId?: string;
  },
  mode?: BusinessWrite,
): Promise<RuleResult<ProductRecord>> {
  const gate = can(ctx.holder, ctx.entitlement, "catalog.product.upsert", "data");
  if (!gate.allowed) return denied(gate);

  // The type must be the workspace's own. A dangling uuid would only fail at
  // the FK; this names the refusal.
  if (input.typeId) {
    const types = await ctx.store.listProductTypes(ctx.workspaceId);
    if (!types.some((t) => t.id === input.typeId)) {
      return fail(violation("type_not_found", "no such product type", "typeId"));
    }
  }

  /* Same check for the unit, and it is not optional: a product is priced in
     exactly one, so a uuid from another workspace's vocabulary - or from a row
     deleted between the form loading and saving - has to be named here rather
     than surfacing as an FK violation nobody can read.

     STRAIGHT OFF THE STORE, like the type check above and NOT through
     listProductUnits: that verb gates on catalog.product.view, and a holder of
     catalog.write alone would then be refused its own write by a READ gate it
     was never meant to need. Caught by the test that exercises write and price
     as separate grants - which is what that test is for. */
  const units = await ctx.store.listProductUnits(ctx.workspaceId);
  if (!units.some((u) => u.id === input.unitId)) {
    return fail(violation("unit_not_found", "no such unit", "unitId"));
  }

  const [rows, vocab] = await Promise.all([ctx.store.listProducts(ctx.workspaceId), ensureStatusVocab(ctx)]);
  const existing = mode === "create" ? undefined : rows.find(p => mode ? p.id === mode.editId : p.productCode === input.productCode.trim());
  if (mode !== "create" && mode && !existing) return businessRecordMissing();
  if (input.typeId && input.typeId !== existing?.typeId) {
    const type = (await ctx.store.listProductTypes(ctx.workspaceId)).find(row => row.id === input.typeId);
    if (type?.status === "retired") return fail(violation("type_unavailable", "a retired type cannot be newly assigned", "typeId"));
  }
  const manualCode = input.productCode.trim();
  const codes = rows.map(p => p.productCode);
  const productCode = mode === "create" && !manualCode ? nextBusinessCode("PRD", codes) : manualCode;

  // Status is the vocabulary's, not the form's. Omitted keeps what the row
  // has (edit mode); a provided change on an EXISTING product must be a legal
  // move - otherwise re-saving the form would be a side door around
  // planProductStatusChange.
  let statusId: string;
  if (existing) {
    if (input.statusId !== undefined && input.statusId !== existing.statusId) {
      const from = vocab.find((r) => r.id === existing.statusId);
      const to = vocab.find((r) => r.id === input.statusId);
      if (!from || !to) {
        return fail(violation("status_not_found", "no such status", "statusId"));
      }
      const move = planProductStatusChange(from.statusCode, to.statusCode);
      if (!move.ok) return move as RuleResult<ProductRecord>;
      statusId = to.id;
    } else {
      statusId = existing.statusId;
    }
  } else {
    const born = input.statusId
      ? vocab.find((r) => r.id === input.statusId)
      : vocab.find((r) => r.statusCode === "active");
    if (!born) {
      return fail(violation("status_not_found", "no such status", "statusId"));
    }
    // Born straight onto the shelf would be a product that never existed
    // commercially - a record error, refused.
    if (born.statusCode === "retired") {
      return fail(
        violation("born_shelved", "a product cannot be created already retired", "statusId"),
      );
    }
    statusId = born.id;
  }

  const plan = planProduct({
    productCode,
    name: input.name,
      novelty: input.novelty===undefined?existing?.novelty:input.novelty,
    typeId: input.typeId ?? null,
    unitId: input.unitId,
    statusId,
  }, existing);
  if (!plan.ok) return plan as RuleResult<ProductRecord>;

  return saveBusinessRecord("PRD", codes, mode,
    code => ctx.store.upsertProduct(ctx.workspaceId, { ...plan.value, productCode: code ?? plan.value.productCode }, mode),
    mode === "create" && manualCode ? manualCode : undefined);
}

/**
 * Point a product at another status row - the roster menu's 上线/退役/转入.
 *
 * planProductStatusChange holds the one rule (在研 is birth-only); everything
 * else is the workspace's own business.
 */
export async function setProductStatus(
  ctx: CatalogContext,
  input: { productId: string; statusId: string },
): Promise<RuleResult<ProductRecord>> {
  const gate = can(ctx.holder, ctx.entitlement, "catalog.product.upsert", "data");
  if (!gate.allowed) return denied(gate);

  const [products, vocab] = await Promise.all([
    ctx.store.listProducts(ctx.workspaceId),
    ensureStatusVocab(ctx),
  ]);
  const current = products.find((p) => p.id === input.productId);
  if (!current) {
    return fail(violation("not_found", "no such product", "productId"));
  }
  const from = vocab.find((r) => r.id === current.statusId);
  const to = vocab.find((r) => r.id === input.statusId);
  if (!from || !to) {
    return fail(violation("status_not_found", "no such status", "statusId"));
  }
  const plan = planProductStatusChange(from.statusCode, to.statusCode);
  if (!plan.ok) return plan as RuleResult<ProductRecord>;

  const row = await ctx.store.setProductStatus(ctx.workspaceId, input.productId, to.id);
  if (!row) return fail(violation("not_found", "no such product", "productId"));
  return ok(row);
}

/**
 * Move a product one place up or down in the catalogue.
 *
 * The move happens within the roster the user is LOOKING at - the retired
 * shelf (products on the canonical 已退役 row) and the live roster split, so
 * a move never swaps with a row the click cannot see. planMove returns a
 * dense renumbering, which also heals the all-zero order pre-0028 rows carry.
 */
export async function moveProduct(
  ctx: CatalogContext,
  input: { productId: string; direction: MoveDirection },
): Promise<RuleResult<true>> {
  const gate = can(ctx.holder, ctx.entitlement, "catalog.product.upsert", "data");
  if (!gate.allowed) return denied(gate);

  const [products, vocab] = await Promise.all([
    ctx.store.listProducts(ctx.workspaceId),
    ensureStatusVocab(ctx),
  ]);
  const moving = products.find((p) => p.id === input.productId);
  if (!moving) {
    return fail(violation("not_found", "no such product", "productId"));
  }
  const retiredId = vocab.find((r) => r.statusCode === "retired")?.id;
  const group = (p: ProductRecord) => (p.statusId === retiredId ? "retired" : "live");
  const plan = planMove(
    products.map((p) => ({ id: p.id, movable: group(p) === group(moving) })),
    input.productId,
    input.direction,
  );
  if (!plan.ok) return plan as RuleResult<true>;

  await ctx.store.setProductOrder(ctx.workspaceId, plan.value);
  return ok(true);
}

/**
 * Delete a product outright.
 *
 * Refused while any deal line or solution item references it (planRemoval) -
 * the refusal names the counts, and the row-level answer for a product with
 * history is retirement. Price entries go with the product, as the DDL's
 * cascade already says.
 */
export async function removeProduct(
  ctx: CatalogContext,
  input: { productId: string },
): Promise<RuleResult<true>> {
  const gate = can(ctx.holder, ctx.entitlement, "catalog.product.upsert", "data");
  if (!gate.allowed) return denied(gate);

  const refs = await ctx.store.countProductRefs(ctx.workspaceId, input.productId);
  const plan = planRemoval(refs);
  if (!plan.ok) return plan as RuleResult<true>;

  const removed = await ctx.store.removeProduct(ctx.workspaceId, input.productId);
  if (!removed) return fail(violation("not_found", "no such product", "productId"));
  return ok(true);
}

/**
 * The type vocabulary, for the module header's per-type stats and the config
 * page. View-gated with the products it classifies.
 *
 * A FRESH workspace is seeded with the product's starter vocabulary (a
 * delivered tenant is usable, not empty - owner ruling 2026-09-05). Fresh
 * means no types AND no products: a tenant that deleted every type on
 * purpose has products, and their empty vocabulary stays deleted rather
 * than resurrecting on the next read.
 */
export async function listProductTypes(
  ctx: CatalogContext,
): Promise<RuleResult<ProductTypeRecord[]>> {
  const gate = can(ctx.holder, ctx.entitlement, "catalog.product.view", "data");
  if (!gate.allowed) return denied(gate);
  let types = await ctx.store.listProductTypes(ctx.workspaceId);
  if (types.length === 0) {
    const products = await ctx.store.listProducts(ctx.workspaceId);
    if (products.length === 0) {
      for (const d of DEFAULT_TYPE_VOCABULARY) {
        await ctx.store.saveProductType(ctx.workspaceId, {
          typeCode: d.typeCode,
          typeNo: d.typeNo,
          parentId: null,
          name: d.name,
          status: "active",
          customizable: false,
        });
      }
      types = await ctx.store.listProductTypes(ctx.workspaceId);
    }
  }
  return ok(types);
}

/** One level as the dialog sends it: an existing row (`id`) or a new one. */
export interface TypeRowInput {
  readonly id?: string;
  readonly typeNo: string;
  readonly name: string;
}

/**
 * Save what the type dialog holds (owner, 2026-09-29): a 一级类 line, an
 * optional 二级类 line under it, and ONE code on a line of its own.
 *
 * ONE CODE PER CATEGORY (owner's review of incr/0100: 代码需要单独一行，一二级
 * 都有代码不合理). The code belongs to the category being saved - the 二级类
 * when there is one, otherwise the 一级类. A 一级类 saved together with a
 * 二级类 keeps whatever code it already had, and a new one gets none.
 *
 * Both lines are judged BEFORE either is written, so a refused second line
 * does not leave a half-saved first one.
 *
 * `catalog.product.upsert`, deliberately NOT a new permission: the vocabulary
 * exists to classify products, and the person trusted to say what a product IS
 * is the person trusted to say what kinds exist.
 */
export async function saveProductTypes(
  ctx: CatalogContext,
  input: {
    readonly level1: TypeRowInput;
    readonly level2?: TypeRowInput | null;
    readonly typeCode: string;
    /** 支持定制 (incr/0102) - like the code, it belongs to the category row. */
    readonly customizable?: boolean;
  },
): Promise<RuleResult<{ level1: ProductTypeRecord; level2: ProductTypeRecord | null }>> {
  const gate = can(ctx.holder, ctx.entitlement, "catalog.product.upsert", "data");
  if (!gate.allowed) return denied(gate);

  const code = input.typeCode.trim();
  if (!code) return fail(violation("code_required", "a category needs a code", "typeCode"));

  const existing = await ctx.store.listProductTypes(ctx.workspaceId);
  const keep = (id: string | undefined) => existing.find((t) => t.id === id);
  const hasL2 = Boolean(input.level2);

  // Whose code is it: the 二级类 when there is one, else the 一级类.
  const l1Code = hasL2 ? (keep(input.level1.id)?.typeCode ?? null) : code;
  const plan1 = planProductType({ ...input.level1, typeCode: l1Code, status: keep(input.level1.id)?.status ?? "active" });
  if (!plan1.ok) return plan1 as never;
  // The first line is always a 一级类.
  const place1 = planTypePlacement({ ...plan1.value, id: input.level1.id, parentId: null }, existing);
  if (!place1.ok) return place1 as never;

  let plan2: ProductTypeDraftOf | null = null;
  if (input.level2) {
    const r = planProductType({ ...input.level2, typeCode: code, status: keep(input.level2.id)?.status ?? "active" });
    if (!r.ok) return r as never;
    // Judged as if the 一级类 were already saved: a new one gets a stand-in id.
    const parentId = input.level1.id ?? "__new_level1__";
    const withParent = input.level1.id
      ? existing
      : [...existing, { ...plan1.value, id: parentId, parentId: null } as never];
    const place2 = planTypePlacement({ ...r.value, id: input.level2.id, parentId }, withParent);
    if (!place2.ok) return place2 as never;
    plan2 = r.value;
  }

  // 支持定制 follows the code: the category row gets what the dialog says;
  // a 一级类 saved alongside a 二级类 keeps what it had (false when new).
  const marker = input.customizable ?? false;
  const level1 = await ctx.store.saveProductType(ctx.workspaceId, {
    ...plan1.value,
    id: input.level1.id,
    parentId: null,
    customizable: hasL2 ? (keep(input.level1.id)?.customizable ?? false) : marker,
  });
  const level2 = plan2
    ? await ctx.store.saveProductType(ctx.workspaceId, {
        ...plan2,
        id: input.level2?.id,
        parentId: level1.id,
        customizable: marker,
      })
    : null;
  return ok({ level1, level2 });
}
type ProductTypeDraftOf = { typeCode: string | null; typeNo: string; name: string; status: "active" | "retired" };

/** Retire or reinstate one type - the list's own toggle, not the dialog. */
export async function setProductTypeStatus(
  ctx: CatalogContext,
  input: { typeId: string; status: "active" | "retired" },
): Promise<RuleResult<ProductTypeRecord>> {
  const gate = can(ctx.holder, ctx.entitlement, "catalog.product.upsert", "data");
  if (!gate.allowed) return denied(gate);
  const row = (await ctx.store.listProductTypes(ctx.workspaceId)).find((t) => t.id === input.typeId);
  if (!row) return fail(violation("not_found", "no such type", "typeId"));
  return ok(await ctx.store.saveProductType(ctx.workspaceId, { ...row, status: input.status }));
}

/**
 * Delete a TYPE outright.
 *
 * Refused while products carry it (planTypeRemoval names the count and points
 * at retirement); fk_product_type RESTRICTs underneath as the last line.
 */
export async function removeProductType(
  ctx: CatalogContext,
  input: { typeId: string },
): Promise<RuleResult<true>> {
  const gate = can(ctx.holder, ctx.entitlement, "catalog.product.upsert", "data");
  if (!gate.allowed) return denied(gate);

  const carrying = await ctx.store.countProductsByType(ctx.workspaceId, input.typeId);
  const children = (await ctx.store.listProductTypes(ctx.workspaceId)).filter(
    (t) => t.parentId === input.typeId,
  ).length;
  const plan = planTypeRemoval(carrying, children);
  if (!plan.ok) return plan as RuleResult<true>;

  const removed = await ctx.store.removeProductType(ctx.workspaceId, input.typeId);
  if (!removed) return fail(violation("not_found", "no such type", "typeId"));
  return ok(true);
}

/**
 * The workspace's status vocabulary, materialising the three canonical rows
 * on first contact. Every product write references a status row by uuid, so
 * the rows must exist before anything else can - and a fresh workspace gets
 * them from the domain's own defaults, the same values the DDL backfills.
 */
async function ensureStatusVocab(ctx: CatalogContext) {
  let rows = await ctx.store.listStatusConfigs(ctx.workspaceId);
  // A completely empty vocabulary is FIRST CONTACT: seed the full shipped
  // set, starter rows included. Otherwise only the load-bearing system codes
  // are re-ensured - starter rows are ordinary rows, and a tenant that
  // deleted one must not meet it again on the next read.
  const seed =
    rows.length === 0
      ? [...SYSTEM_STATUS_DEFAULTS, ...STARTER_STATUS_DEFAULTS].sort(
          (a, b) => a.sortOrder - b.sortOrder,
        )
      : SYSTEM_STATUS_DEFAULTS.filter(
          (d) => !rows.some((r) => r.statusCode === d.statusCode),
        );
  if (seed.length > 0) {
    for (const d of seed) {
      await ctx.store.upsertStatusConfig(ctx.workspaceId, {
        statusCode: d.statusCode,
        name: d.name,
        description: d.description,
      });
    }
    rows = await ctx.store.listStatusConfigs(ctx.workspaceId);
  }
  return rows;
}

/** The status vocabulary - what every status label on screen reads. */
/* ---------------------------------------------------------------------------
 * 计价单位 - the catalogue's third vocabulary (incr/0037).
 *
 * FOUR VERBS, the same four the type has, because it is the same shape of
 * decision: list, upsert, reorder, delete-if-unused. What it does NOT have is
 * a retirement state - see planUnitRemoval for why a unit cannot be half-out.
 * ------------------------------------------------------------------------ */

export async function listProductUnits(
  ctx: CatalogContext,
): Promise<RuleResult<ProductUnitRecord[]>> {
  const gate = can(ctx.holder, ctx.entitlement, "catalog.product.view", "data");
  if (!gate.allowed) return denied(gate);
  let units = await ctx.store.listProductUnits(ctx.workspaceId);
  /* FIRST-CONTACT SEEDING, and only into an untouched workspace - the same
     guard the type vocabulary uses and the same rows incr/0037 seeds, so the
     two paths cannot disagree. A workspace that deleted every unit keeps its
     empty list rather than having ours grow back. */
  if (units.length === 0) {
    const products = await ctx.store.listProducts(ctx.workspaceId);
    if (products.length === 0) {
      for (const d of DEFAULT_UNIT_VOCABULARY) {
        await ctx.store.upsertProductUnit(ctx.workspaceId, {
          unitCode: d.unitCode,
          name: d.name,
        });
      }
      units = await ctx.store.listProductUnits(ctx.workspaceId);
    }
  }
  return ok(units);
}

/**
 * Create or rename a unit.
 *
 * `catalog.product.upsert`, not a new permission: whoever may say what a
 * product IS may say what it is sold by. NOT catalog.price - a unit is not a
 * number, and the floor-price signature is about amounts.
 */
export async function upsertProductUnit(
  ctx: CatalogContext,
  input: { unitCode: string; name: string },
): Promise<RuleResult<ProductUnitRecord>> {
  const gate = can(ctx.holder, ctx.entitlement, "catalog.product.upsert", "data");
  if (!gate.allowed) return denied(gate);

  const plan = planProductUnit({ unitCode: input.unitCode, name: input.name });
  if (!plan.ok) return plan as RuleResult<ProductUnitRecord>;

  return ok(await ctx.store.upsertProductUnit(ctx.workspaceId, plan.value));
}

/** Reorder the unit vocabulary - the order the product form's picker offers. */
export async function moveProductUnit(
  ctx: CatalogContext,
  input: { unitId: string; direction: MoveDirection },
): Promise<RuleResult<true>> {
  const gate = can(ctx.holder, ctx.entitlement, "catalog.product.upsert", "data");
  if (!gate.allowed) return denied(gate);

  const units = await ctx.store.listProductUnits(ctx.workspaceId);
  const plan = planMove(
    units.map((u) => ({ id: u.id, movable: true })),
    input.unitId,
    input.direction,
  );
  if (!plan.ok) return plan as RuleResult<true>;

  await ctx.store.setProductUnitOrder(ctx.workspaceId, plan.value);
  return ok(true);
}

/**
 * Delete a unit outright.
 *
 * Refused while products are priced in it - planUnitRemoval names the count,
 * and fk_product_unit RESTRICTs underneath as the last line.
 */
export async function removeProductUnit(
  ctx: CatalogContext,
  input: { unitId: string },
): Promise<RuleResult<true>> {
  const gate = can(ctx.holder, ctx.entitlement, "catalog.product.upsert", "data");
  if (!gate.allowed) return denied(gate);

  const priced = await ctx.store.countProductsByUnit(ctx.workspaceId, input.unitId);
  const plan = planUnitRemoval(priced);
  if (!plan.ok) return plan as RuleResult<true>;

  const removed = await ctx.store.removeProductUnit(ctx.workspaceId, input.unitId);
  if (!removed) return fail(violation("not_found", "no such unit", "unitId"));
  return ok(true);
}

export async function listProductStatuses(
  ctx: CatalogContext,
): Promise<RuleResult<ProductStatusRecord[]>> {
  const gate = can(ctx.holder, ctx.entitlement, "catalog.product.view", "data");
  if (!gate.allowed) return denied(gate);
  return ok(await ensureStatusVocab(ctx));
}

/** Create a status, or rename one / edit its 状态描述 (upsert by the code
 * anchor - the canonical rows rename like any other row). */
export async function saveProductStatus(
  ctx: CatalogContext,
  input: { statusCode: string; name: string; description?: string | null },
): Promise<RuleResult<ProductStatusRecord>> {
  const gate = can(ctx.holder, ctx.entitlement, "catalog.product.upsert", "data");
  if (!gate.allowed) return denied(gate);

  await ensureStatusVocab(ctx);
  const plan = planStatus({
    statusCode: input.statusCode,
    name: input.name,
    description: input.description ?? null,
  });
  if (!plan.ok) return plan as RuleResult<ProductStatusRecord>;

  return ok(await ctx.store.upsertStatusConfig(ctx.workspaceId, plan.value));
}

/**
 * Delete one ADDED status row. Canonical rows never delete
 * (planStatusRemoval); an added row is refused while products carry it.
 */
export async function removeProductStatus(
  ctx: CatalogContext,
  input: { statusId: string },
): Promise<RuleResult<true>> {
  const gate = can(ctx.holder, ctx.entitlement, "catalog.product.upsert", "data");
  if (!gate.allowed) return denied(gate);

  const row = (await ctx.store.listStatusConfigs(ctx.workspaceId)).find(
    (r) => r.id === input.statusId,
  );
  if (!row) return fail(violation("not_found", "no such status", "statusId"));

  const carrying = await ctx.store.countProductsByStatusId(ctx.workspaceId, input.statusId);
  const plan = planStatusRemoval(row.statusCode, carrying);
  if (!plan.ok) return plan as RuleResult<true>;

  await ctx.store.removeStatusConfig(ctx.workspaceId, input.statusId);
  return ok(true);
}

/** Reorder the status vocabulary. */
export async function moveProductStatus(
  ctx: CatalogContext,
  input: { statusId: string; direction: MoveDirection },
): Promise<RuleResult<true>> {
  const gate = can(ctx.holder, ctx.entitlement, "catalog.product.upsert", "data");
  if (!gate.allowed) return denied(gate);

  const rows = await ensureStatusVocab(ctx);
  const plan = planMove(
    rows.map((r) => ({ id: r.id, movable: true })),
    input.statusId,
    input.direction,
  );
  if (!plan.ok) return plan as RuleResult<true>;

  await ctx.store.setStatusConfigOrder(ctx.workspaceId, plan.value);
  return ok(true);
}

export async function upsertSolution(
  ctx: CatalogContext,
  input: {
    novelty?:"existing"|"new"|null;
    solutionCode: string;
    name: string;
    summary?: string | null;
    scenario?: string | null;
    status?: "active" | "retired";
    items: readonly SolutionItemDraft[];
  },
  mode?: BusinessWrite,
  createId?: string,
): Promise<RuleResult<SolutionRecord>> {
  const gate = can(ctx.holder, ctx.entitlement, "catalog.solution.upsert", "data");
  if (!gate.allowed) return denied(gate);

  const rows = await ctx.store.listSolutions(ctx.workspaceId);
  const existing = mode === "create" ? undefined : rows.find(s => mode ? s.id === mode.editId : s.solutionCode === input.solutionCode.trim());
  const held = mode === "create" && createId ? rows.find(s => s.id === createId) : undefined;
  if (mode !== "create" && mode && !existing) return businessRecordMissing();
  const existingItems = existing || held ? await ctx.store.listSolutionItems(ctx.workspaceId, (existing ?? held)!.id) : [];

  // Every product in the bundle must be this workspace's own. A dangling id
  // would only fail at the FK; this names it.
  const products = await ctx.store.listProducts(ctx.workspaceId);
  const known = new Set(products.map((p) => p.id));
  const stranger = input.items.find((i) => !known.has(i.productId));
  if (stranger) {
    return fail(violation("product_not_found", "no such product", "productId"));
  }

  const statuses = await ctx.store.listStatusConfigs(ctx.workspaceId);
  const retired = statuses.find(row => row.statusCode === "retired")?.id;
  if (input.items.some(item => products.find(p => p.id === item.productId)?.statusId === retired && !existingItems.some(row => row.productId === item.productId))) {
    return fail(violation("product_unavailable", "a retired product cannot be added to a solution", "productId"));
  }

  // AN OMITTED STATUS KEEPS WHAT THE ROW HAS, and a new solution starts in
  // use. Defaulting to "active" unconditionally made the edit page a side
  // door around setSegmentStatus's whole reason for existing: the form never
  // sends status (it has no field for it), so saving a retired solution -
  // which the roster's Edit action offers on the retired table - silently put
  // it back in front of customers. upsertProduct closes exactly this door two
  // hundred lines up; this path had copied the form's half of the contract
  // without the service's half.
  const codes = rows.map(s => s.solutionCode);
  const plan = planSolution(
    {
      solutionCode: existing?.solutionCode ?? (mode === "create" ? nextBusinessCode("SOL", codes) : input.solutionCode),
      name: input.name,
      novelty: input.novelty===undefined?existing?.novelty:input.novelty,
      summary: input.summary ?? null,
      scenario: input.scenario ?? null,
      status: input.status ?? existing?.status ?? "active",
    },
    input.items,
    existing ? { solution: existing, items: existingItems } : undefined,
  );
  if (!plan.ok) return plan as RuleResult<SolutionRecord>;
  if (held) return sameSolutionCreation({ solution: held, items: existingItems }, plan.value) ? ok(held) : fail(violation("creation_changed", "original creation has different fields"));

  return saveBusinessRecord("SOL", codes, mode, code =>
    ctx.store.upsertSolution(
      ctx.workspaceId,
      { ...plan.value.solution, solutionCode: code ?? plan.value.solution.solutionCode },
      plan.value.items.map((i) => ({
        productId: i.productId,
        quantity: i.quantity,
        optional: i.optional ?? false,
        note: i.note ?? null,
      })),
      mode,
      createId,
    ),
  );
}

/**
 * Retire a solution, or put it back in use.
 *
 * A VERB OF ITS OWN rather than a save with a different status: upsert
 * REPLACES the items, so routing a status change through it would make every
 * caller resend a composition it has no business touching - and one that
 * forgot would empty the bundle.
 */
export async function setSolutionStatus(
  ctx: CatalogContext,
  input: { solutionId: string; status: "active" | "retired" },
): Promise<RuleResult<SolutionRecord>> {
  const gate = can(ctx.holder, ctx.entitlement, "catalog.solution.upsert", "data");
  if (!gate.allowed) return denied(gate);

  const solutions = await ctx.store.listSolutions(ctx.workspaceId);
  const current = solutions.find((s) => s.id === input.solutionId);
  if (!current) return fail(violation("not_found", "no such solution", "solutionId"));
  if (current.status === input.status) {
    return fail(violation("status_unchanged", `already ${current.status}`, "status"));
  }

  const items = await ctx.store.listSolutionItems(ctx.workspaceId, current.id);
  return ok(
    await ctx.store.upsertSolution(
      ctx.workspaceId,
      { ...current, status: input.status },
      items.map((i) => ({
        productId: i.productId,
        quantity: i.quantity,
        optional: i.optional,
        note: i.note,
      })),
    ),
  );
}

/**
 * Move a solution one place up or down.
 *
 * The roster's order is the order somebody presents these in - the same
 * argument product.sort_order carries (incr/0028), and the same dense
 * renumbering, so a list still on the DDL's zeroes heals on the first move.
 */
export async function moveSolution(
  ctx: CatalogContext,
  input: { solutionId: string; direction: MoveDirection },
): Promise<RuleResult<true>> {
  const gate = can(ctx.holder, ctx.entitlement, "catalog.solution.upsert", "data");
  if (!gate.allowed) return denied(gate);

  const solutions = await ctx.store.listSolutions(ctx.workspaceId);
  const moving = solutions.find((s) => s.id === input.solutionId);
  if (!moving) return fail(violation("not_found", "no such solution", "solutionId"));

  const group = (s: SolutionRecord) => (s.status === "retired" ? "retired" : "live");
  const plan = planMove(
    solutions.map((s) => ({ id: s.id, movable: group(s) === group(moving) })),
    input.solutionId,
    input.direction,
  );
  if (!plan.ok) return plan as RuleResult<true>;

  await ctx.store.setSolutionOrder(ctx.workspaceId, plan.value);
  return ok(true);
}

/**
 * Delete a solution outright.
 *
 * Nothing refuses it, and that is the difference between a solution and a
 * product: a quote line references the PRODUCT and only remembers the bundle
 * it was built from as provenance (ADR-014 s4). Deleting the template cannot
 * strand a deal - the items go with it, as the DDL's cascade says. Retiring
 * it is still the softer move, and the roster offers both.
 */
export async function removeSolution(
  ctx: CatalogContext,
  input: { solutionId: string },
): Promise<RuleResult<true>> {
  const gate = can(ctx.holder, ctx.entitlement, "catalog.solution.upsert", "data");
  if (!gate.allowed) return denied(gate);

  try {
    const removed = await ctx.store.removeSolution(ctx.workspaceId, input.solutionId);
    if (!removed) return fail(violation("not_found", "no such solution", "solutionId"));
  } catch (error) {
    if (!(error instanceof SolutionInUseError)) throw error;
    return fail(violation("solution_in_use", "solution referenced by strategy", "solutionId"));
  }
  return ok(true);
}

/**
 * Set a price, which APPENDS a new entry rather than editing the old one.
 *
 * `catalog.price`, not `catalog.write`. Whoever can move the floor can approve
 * every discount in the product without approving anything - `priceLine` reads
 * the floor to decide `needsApproval` - so it is a different job from editing
 * the catalogue, held by different roles. Same shape as pipeline.forecast
 * splitting off pipeline.write one domain over.
 */
/* ---------------------------------------------------------------------------
 * 计价规则 - the currency a workspace prices in (incr/0044).
 *
 * READ rides catalog.pricebook.view: the price book is meaningless without
 * knowing what its numbers are in - untouched, and still called from 8 other
 * pages besides /admin/opportunity, so its gate cannot narrow.
 *
 * WRITE (incr/0063): only /admin/opportunity's own pricing-currency section
 * calls this verb - the real price book's own entry upserts (below) still
 * gate on catalog.pricebook.upsert unchanged. Moved to the page's single
 * pipeline.opportunityconfig.manage permission instead of staying on
 * catalog.price, the same way the other five /admin/opportunity sections did.
 * ------------------------------------------------------------------------ */

export async function pricingPolicy(ctx: CatalogContext): Promise<RuleResult<PricingPolicy>> {
  const gate = can(ctx.holder, ctx.entitlement, "catalog.pricebook.view", "data");
  if (!gate.allowed) return denied(gate);
  return ok(await ctx.store.getPricingPolicy(ctx.workspaceId));
}

export async function setPricingPolicy(
  ctx: CatalogContext,
  input: PricingPolicy,
): Promise<RuleResult<PricingPolicy>> {
  const gate = can(ctx.holder, ctx.entitlement, "pipeline.opportunityconfig.manage", "data");
  if (!gate.allowed) return denied(gate);
  const plan = planPricingPolicy(input);
  if (!plan.ok) return plan;
  await ctx.store.setPricingPolicy(ctx.workspaceId, plan.value);
  return ok(plan.value);
}

export async function setPrice(
  ctx: CatalogContext,
  input: {
    productId: string;
    currency: string;
    listPrice: number;
    floorPrice: number;
    minPrice: number | null;
    effectiveAt?: Date;
  },
): Promise<RuleResult<PriceEntryRecord>> {
  const gate = can(ctx.holder, ctx.entitlement, "catalog.pricebook.upsert", "data");
  if (!gate.allowed) return denied(gate);

  const plan = planPrice({
    productId: input.productId,
    currency: input.currency,
    listPrice: input.listPrice,
    floorPrice: input.floorPrice,
    minPrice: input.minPrice,
    effectiveAt: input.effectiveAt ?? new Date(),
  });
  if (!plan.ok) return plan as RuleResult<PriceEntryRecord>;

  // THE CHAIN IS ASSERTED, NOT INFERRED (incr/0030). The new entry records
  // which price it replaced - the one in force for this product and currency
  // at the moment of writing - so an analysis of how a price moved reads the
  // decisions somebody made rather than an order a sort produced. Null when
  // this is the product's first price.
  const now = plan.value.effectiveAt.getTime();
  const supersedesId =
    (await ctx.store.listPrices(ctx.workspaceId))
      .filter(
        (e) =>
          e.productId === plan.value.productId &&
          e.currency === plan.value.currency &&
          e.effectiveAt.getTime() <= now,
      )
      .sort((a, b) => b.effectiveAt.getTime() - a.effectiveAt.getTime())[0]?.id ?? null;

  return ok(await ctx.store.appendPrice(ctx.workspaceId, { ...plan.value, supersedesId }));
}

/**
 * Delete one price entry.
 *
 * `catalog.pricebook.upsert`, the same permission that sets one: whoever may
 * move the floor may remove a floor they just typed wrong. What they may NOT
 * remove is the row a quote reads or a signature cites - planPriceRemoval
 * decides, and both refusals name what stands in the way.
 */
export async function removePrice(
  ctx: CatalogContext,
  input: { priceId: string },
): Promise<RuleResult<true>> {
  const gate = can(ctx.holder, ctx.entitlement, "catalog.pricebook.upsert", "data");
  if (!gate.allowed) return denied(gate);

  const prices = await ctx.store.listPrices(ctx.workspaceId);
  const entry = prices.find((e) => e.id === input.priceId);
  if (!entry) return fail(violation("not_found", "no such price entry", "priceId"));

  // In force = the newest entry for this product+currency that has taken
  // effect. Recomputed here rather than trusted from the caller: the interface
  // disables the control, the service decides.
  const now = Date.now();
  const inForce =
    prices
      .filter(
        (e) =>
          e.productId === entry.productId &&
          e.currency === entry.currency &&
          e.effectiveAt.getTime() <= now,
      )
      .sort((a, b) => b.effectiveAt.getTime() - a.effectiveAt.getTime())[0]?.id === entry.id;

  const approvals = await ctx.store.allApprovals(ctx.workspaceId);
  const signaturesOnFloor = approvals.filter(
    (a) =>
      a.productId === entry.productId &&
      a.currency === entry.currency &&
      a.floorPrice === entry.floorPrice,
  ).length;

  const plan = planPriceRemoval({ inForce, signaturesOnFloor });
  if (!plan.ok) return plan as RuleResult<true>;

  const removed = await ctx.store.removePrice(ctx.workspaceId, input.priceId);
  if (!removed) return fail(violation("not_found", "no such price entry", "priceId"));
  return ok(true);
}

/**
 * What the price book has to say about itself.
 *
 * GATED ON THE PRICE BOOK'S OWN READ, not on the write: analysis is reading
 * the floors and reasoning out loud, and a member who may see floors may see
 * what they imply. Acting on a recommendation is a separate act behind
 * `catalog.pricebook.upsert`, as every price write is.
 *
 * HISTORY IS NOT ANALYSED (owner, 2026-09-05): a superseded price is the
 * record of a decision already taken, and advising on it would be advising
 * about the past. Only the entry in force per product is considered.
 *
 * `productIds` narrows to a selection; omitted, every sellable product is
 * looked at - which is what the dock's own button asks for.
 */
export async function analysePriceBook(
  ctx: CatalogContext,
  input: { productIds?: readonly string[] } = {},
): Promise<RuleResult<PriceAdvice[]>> {
  const gate = can(ctx.holder, ctx.entitlement, "catalog.pricebook.view", "data");
  if (!gate.allowed) return denied(gate);

  const [products, statuses, prices, approvals] = await Promise.all([
    ctx.store.listProducts(ctx.workspaceId),
    ensureStatusVocab(ctx),
    ctx.store.listPrices(ctx.workspaceId),
    ctx.store.allApprovals(ctx.workspaceId),
  ]);

  // Only what can be sold is expected to carry a price: advising that a
  // retired product is unpriced would be noise the reader has to learn to
  // ignore, and a list you learn to ignore stops being read at all.
  const onSaleId = statuses.find((r) => r.statusCode === "active")?.id;
  let sellable = products.filter((p) => p.statusId === onSaleId);
  if (input.productIds && input.productIds.length > 0) {
    const wanted = new Set(input.productIds);
    sellable = sellable.filter((p) => wanted.has(p.id));
  }

  const now = Date.now();
  const inForce = new Map<string, (typeof prices)[number]>();
  for (const e of prices) {
    if (e.effectiveAt.getTime() > now) continue;
    const key = `${e.productId}::${e.currency}`;
    const held = inForce.get(key);
    if (!held || held.effectiveAt.getTime() < e.effectiveAt.getTime()) inForce.set(key, e);
  }

  const signaturesByProduct = new Map<string, number>();
  for (const a of approvals) {
    signaturesByProduct.set(a.productId, (signaturesByProduct.get(a.productId) ?? 0) + 1);
  }

  return ok(
    analysePrices({
      products: sellable,
      current: [...inForce.values()],
      allPrices: prices,
      signaturesByProduct,
    }),
  );
}

/**
 * What the solution set has to say about itself.
 *
 * Gated on the solution READ, like the price analysis is gated on the price
 * book's: reasoning out loud about templates you may see is still seeing
 * them. Acting on any of it goes through the write verbs, each with its own
 * gate.
 */
export async function analyseSolutionSet(
  ctx: CatalogContext,
): Promise<RuleResult<SolutionAdvice[]>> {
  const gate = can(ctx.holder, ctx.entitlement, "catalog.solution.view", "data");
  if (!gate.allowed) return denied(gate);

  const [solutions, products, statuses, prices] = await Promise.all([
    ctx.store.listSolutions(ctx.workspaceId),
    ctx.store.listProducts(ctx.workspaceId),
    ensureStatusVocab(ctx),
    ctx.store.listPrices(ctx.workspaceId),
  ]);
  const withItems = await Promise.all(
    solutions.map(async (solution) => ({
      solution,
      items: await ctx.store.listSolutionItems(ctx.workspaceId, solution.id),
    })),
  );

  return ok(
    analyseSolutions({
      solutions: withItems,
      products,
      onSaleStatusId: statuses.find((r) => r.statusCode === "active")?.id ?? null,
      retiredStatusId: statuses.find((r) => r.statusCode === "retired")?.id ?? null,
      prices,
    }),
  );
}
