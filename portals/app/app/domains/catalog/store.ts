import { BusinessCodeCollision, BusinessRecordMissing, type BusinessWrite } from "../shared/business-code";
import { sameSolutionCreation } from "./lib/solution-creation";
import { DEFAULT_PRICING_POLICY, type PricingPolicy } from "./lib/pricing-policy";
// The product catalogue - see ADR-014.
//
// A dimension referenced across domains and written by none of them: deals,
// contracts, delivery and signal matching all read it. Nothing here knows what
// an opportunity is; the line lives on the pipeline side and points in.

export interface ProductRecord {
  /** First recorded entry into sale; legacy publication history stays unknown. */
  readonly firstPublishedAt?: Date | null;
  novelty?: "existing" | "new" | null;
  id: string;
  workspaceId: string;
  productCode: string;
  name: string;
  /** The type association - a uuid since incr/0029 (internal joins are uuid;
   * the business code never joins). Null = untyped. */
  typeId: string | null;
  /** The unit association - a uuid since incr/0037, for the reason the type
   * and the status became uuids: a line quotes qty x unit price, so the field
   * multiplies money and cannot be free text. */
  unitId: string;
  /** The status association - a uuid like the type's; the vocabulary row
   * carries the name and 状态描述 the interface renders. */
  statusId: string;
  /** Manual catalogue order - the module page's up/down buttons write it. */
  sortOrder: number;
}

/** The workspace's own type vocabulary - incr/0028. Products associate by
 * uuid; the code is the workspace's anchor for upserts and imports. */
export interface ProductTypeRecord {
  /** The identity - products reference it. Never shown (owner, 2026-09-29). */
  id: string;
  workspaceId: string;
  /** The English code (software, ...) of the CATEGORY - editable since
   * incr/0100, unique per workspace (imports match on it). One per category,
   * not per level (incr/0101): null on a 一级类 created with its first 二级类. */
  typeCode: string | null;
  /** Two digits, the number people read (incr/0100): 01 for a 一级类; a
   * 二级类 reads as its parent's number then its own, 01-02. Unique among
   * siblings. */
  typeNo: string;
  /** Null for a 一级类; the 一级类's id for a 二级类. Two levels at most. */
  parentId: string | null;
  name: string;
  sortOrder: number;
  status: "active" | "retired";
  /** 支持定制 (incr/0102) - a marker on the category row; nothing enforces it yet. */
  customizable: boolean;
}

/** What a save writes. With `id`: update that row; without: a new one. */
export type ProductTypeInput = Omit<ProductTypeRecord, "id" | "workspaceId" | "sortOrder"> & {
  readonly id?: string;
};

/** 计价单位 - the third catalogue vocabulary (incr/0037). Anchor code, display
 * name, order; independent of type and status. */
export interface ProductUnitRecord {
  id: string;
  workspaceId: string;
  unitCode: string;
  name: string;
  sortOrder: number;
}

/** One row of the status vocabulary - incr/0029. Rows ARE the content: a
 * code (anchor), a name, a 状态描述, an order - nothing else. The three
 * canonical rows are ordinary rows the workspace may rename. */
export interface ProductStatusRecord {
  id: string;
  workspaceId: string;
  statusCode: string;
  name: string;
  description: string | null;
  sortOrder: number;
}

export interface SolutionRecord {
  /** First recorded activation, independent of creation and price dates. */
  readonly firstPublishedAt?: Date | null;
  novelty?: "existing" | "new" | null;
  id: string;
  workspaceId: string;
  solutionCode: string;
  name: string;
  summary: string | null;
  /** 适用场景 - the situation this solution is shaped for (incr/0031). Free
   * text: it is a sentence somebody says to a customer, not a key. */
  scenario: string | null;
  status: "active" | "retired";
  sortOrder: number;
}

export class SolutionInUseError extends Error {}

export type ProductInput = Omit<ProductRecord, "id" | "workspaceId" | "sortOrder" | "firstPublishedAt">;
export type SolutionInput = Omit<SolutionRecord, "id" | "workspaceId" | "sortOrder" | "firstPublishedAt">;

export interface SolutionItemRecord {
  id: string;
  workspaceId: string;
  solutionId: string;
  productId: string;
  quantity: number;
  /** Standard or add-on (incr/0031). The customisation INSIDE the
   * combination: everything mandatory is a package, nothing mandatory is a
   * menu, and the rule layer refuses the second. */
  optional: boolean;
  /** What is tailored about this line - "按门店数量", "含二次开发 10 人日". */
  note: string | null;
}

/**
 * A price at a point in time.
 *
 * `floorPrice` is why the table exists: without it a price book is a reference
 * sheet whose presence changes nothing. With it, a line priced below the floor
 * is a decision somebody has to sign.
 */
export interface PriceEntryRecord {
  id: string;
  workspaceId: string;
  productId: string;
  currency: string;
  listPrice: number;
  /** 审批价 in the interface since 2026-09-29: a line below it needs a
   * signature. The column keeps its name (incr/0099 says why). */
  floorPrice: number;
  /** 保底价 - incr/0099. A line below it is REFUSED; no signature makes it
   * legal. Null on entries written before that increment. */
  minPrice: number | null;
  effectiveAt: Date;
  /** The entry this one replaced - incr/0030. The chain the product ASSERTED,
   * as opposed to the one a sort by date infers: a backdated correction or an
   * import landing three prices at once reads wrong when inferred. Null for
   * the first price of a product, and for one whose predecessor was deleted. */
  supersedesId: string | null;
}

/** One product on one deal. See ADR-014 section 2 for who is authoritative. */
export interface OpportunityLineRecord {
  id: string;
  workspaceId: string;
  opportunityId: string;
  productId: string;
  /** Provenance only - never used to decide which products are in the deal. */
  solutionId: string | null;
  quantity: number;
  unitPrice: number;
  amount: number;
  currency: string;
  needsApproval: boolean;
  /** What THIS deal tailored on this line (incr/0082) - the catalogue's usual
   *  tailoring is solution_item.note; this is the deal's own. */
  customNote: string | null;
}

/**
 * One signature authorising one price below one product's floor (incr/0012).
 *
 * Deliberately NOT a column on the line. Lines are written by replace, so an
 * approval held on a line would be destroyed whenever any OTHER line on the
 * same deal was edited. Keyed by the price instead: re-quoting lower matches
 * nothing and needs a new signature, re-quoting back up matches again.
 */
export interface DiscountApprovalRecord {
  id: string;
  workspaceId: string;
  opportunityId: string;
  productId: string;
  /** The exact number signed off. A line matches only on equality. */
  unitPrice: number;
  currency: string;
  /** The floor in force at signing, copied in - a price book moves. */
  floorPrice: number;
  reason: string;
  approvedBySub: string;
  approvedAt: Date;
}

/** What a caller supplies when appending a price. The LINEAGE is optional
 * here because deciding it is the service's job - it knows which entry is in
 * force - and a store that inferred it would be holding policy. */
export type PriceDraft = Omit<PriceEntryRecord, "id" | "workspaceId" | "supersedesId"> & {
  readonly supersedesId?: string | null;
};

export type CatalogTextPatch = { id: string; value: string } & (
  { kind: "product"; field: "name" } | { kind: "solution"; field: "name" | "summary" | "scenario" });

export interface CatalogFilter { id?: string; term?: string }

export interface CatalogStore {
  setSolutionStatus(workspaceId: string, id: string, status: "active" | "retired"): Promise<SolutionRecord | null>;
  patchText(workspaceId: string, patch: CatalogTextPatch): Promise<ProductRecord | SolutionRecord | null>;
  listProducts(workspaceId: string, filter?: CatalogFilter): Promise<ProductRecord[]>;
  listSolutions(workspaceId: string, filter?: CatalogFilter): Promise<SolutionRecord[]>;
  listSolutionItems(workspaceId: string, solutionId: string): Promise<SolutionItemRecord[]>;
  /** The entry in force for a product, or null when it is not priced. */
  priceFor(workspaceId: string, productId: string, currency: string): Promise<PriceEntryRecord | null>;
  /**
   * Every price entry in the workspace, newest first.
   *
   * Separate from priceFor because a price BOOK is a different question from a
   * price: the book shows what is on offer and at what floor, including the
   * superseded rows that explain how today's number was arrived at. Fanning
   * priceFor out over the product list could not produce it - the caller would
   * have to guess the currencies.
   */
  listPrices(workspaceId: string): Promise<PriceEntryRecord[]>;

  // --- writes (batch 6b-1b, ADR-017) ---------------------------------------
  //
  // UI creates insert new records, and edits target workspace + UUID.
  // Legacy import/seed calls without a mode deduplicate by business number.
  upsertProduct(
    workspaceId: string,
    input: ProductInput,
    mode?: BusinessWrite,
  ): Promise<ProductRecord>;
  /** Point the product at another status row. Null when no such product. */
  setProductStatus(
    workspaceId: string,
    productId: string,
    statusId: string,
  ): Promise<ProductRecord | null>;
  /** Apply a renumbering computed by planMove - the whole list, dense. */
  setProductOrder(
    workspaceId: string,
    orders: readonly { id: string; sortOrder: number }[],
  ): Promise<void>;
  /** Delete the row. The SERVICE refuses referenced products first
   * (planRemoval); the FKs RESTRICT underneath as the last line. */
  removeProduct(workspaceId: string, productId: string): Promise<boolean>;
  /** How many records point at this product - what planRemoval judges. */
  countProductRefs(
    workspaceId: string,
    productId: string,
  ): Promise<{ lines: number; solutionItems: number; strategyLinks?: number }>;

  /** The type vocabulary, in its own order. */
  listProductTypes(workspaceId: string): Promise<ProductTypeRecord[]>;
  /** Save BY ID (incr/0100): the code is editable now, so it can no longer be
   * the key - an upsert on it would turn a rename into a second type. */
  saveProductType(workspaceId: string, input: ProductTypeInput): Promise<ProductTypeRecord>;
  setProductTypeOrder(
    workspaceId: string,
    orders: readonly { id: string; sortOrder: number }[],
  ): Promise<void>;
  /** Delete a type outright. The SERVICE refuses in-use types first
   * (planTypeRemoval); the FK RESTRICTs underneath as the last line. */
  removeProductType(workspaceId: string, typeId: string): Promise<boolean>;
  listProductUnits(workspaceId: string): Promise<ProductUnitRecord[]>;
  upsertProductUnit(
    workspaceId: string,
    input: Omit<ProductUnitRecord, "id" | "workspaceId" | "sortOrder">,
  ): Promise<ProductUnitRecord>;
  setProductUnitOrder(
    workspaceId: string,
    orders: readonly { id: string; sortOrder: number }[],
  ): Promise<void>;
  removeProductUnit(workspaceId: string, unitId: string): Promise<boolean>;
  countProductsByUnit(workspaceId: string, unitId: string): Promise<number>;
  /** How many products carry this type - what planTypeRemoval judges. */
  countProductsByType(workspaceId: string, typeId: string): Promise<number>;

  /** The status vocabulary, in its own order. */
  listStatusConfigs(workspaceId: string): Promise<ProductStatusRecord[]>;
  /** Upsert by status_code - the anchor, like type_code one table over. */
  upsertStatusConfig(
    workspaceId: string,
    input: Omit<ProductStatusRecord, "id" | "workspaceId" | "sortOrder">,
  ): Promise<ProductStatusRecord>;
  setStatusConfigOrder(
    workspaceId: string,
    orders: readonly { id: string; sortOrder: number }[],
  ): Promise<void>;
  removeStatusConfig(workspaceId: string, statusId: string): Promise<boolean>;
  /** How many products reference this status row - what planStatusRemoval judges. */
  countProductsByStatusId(workspaceId: string, statusId: string): Promise<number>;
  upsertSolution(
    workspaceId: string,
    input: SolutionInput,
    items: readonly Omit<SolutionItemRecord, "id" | "workspaceId" | "solutionId">[],
    mode?: BusinessWrite,
    createId?: string,
  ): Promise<SolutionRecord>;
  /** Apply a renumbering computed by planMove - the whole list, dense. */
  setSolutionOrder(
    workspaceId: string,
    orders: readonly { id: string; sortOrder: number }[],
  ): Promise<void>;
  /** Delete a solution and its items (the FK cascades). */
  removeSolution(workspaceId: string, solutionId: string): Promise<boolean>;
  /**
   * A price is APPENDED, never edited in place.
   *
   * `effective_at` is part of the unique key, so a new price at a new instant
   * is a new row and the superseded one stays readable - which is what makes a
   * price BOOK different from a price. The UPDATE grant on list/floor exists
   * for correcting a typo in a row that was just written, not for rewriting
   * history, and this port deliberately does not expose that.
   */
  appendPrice(
    workspaceId: string,
    input: PriceDraft,
  ): Promise<PriceEntryRecord>;

  /** Delete one price entry. The SERVICE refuses the in-force row and any
   * entry a discount signature cites (planPriceRemoval). */
  removePrice(workspaceId: string, priceId: string): Promise<boolean>;

  listLines(workspaceId: string, opportunityId: string): Promise<OpportunityLineRecord[]>;
  /** Every line in the workspace, for product-level rollups. */
  allLines(workspaceId: string): Promise<OpportunityLineRecord[]>;
  replaceLines(
    workspaceId: string,
    opportunityId: string,
    lines: readonly Omit<OpportunityLineRecord, "id" | "workspaceId" | "opportunityId">[],
  ): Promise<OpportunityLineRecord[]>;

  /** Every signature on this deal, newest first. Append-only (ADR-019). */
  listApprovals(workspaceId: string, opportunityId: string): Promise<DiscountApprovalRecord[]>;
  /** Every signature in the workspace, for the same rollups allLines feeds. */
  allApprovals(workspaceId: string): Promise<DiscountApprovalRecord[]>;
  appendApproval(
    workspaceId: string,
    input: Omit<DiscountApprovalRecord, "id" | "workspaceId">,
  ): Promise<DiscountApprovalRecord>;

  /* --- 计价规则 (incr/0044) -------------------------------------------------
     One row per workspace: `get` answers the shipped default where no row
     exists yet, `set` writes it either way. */
  getPricingPolicy(workspaceId: string): Promise<PricingPolicy>;
  setPricingPolicy(workspaceId: string, policy: PricingPolicy): Promise<void>;
}

export class InMemoryCatalogStore implements CatalogStore {
  private products: ProductRecord[] = [];
  private types: ProductTypeRecord[] = [];
  private units: ProductUnitRecord[] = [];
  private statuses: ProductStatusRecord[] = [];
  private solutions: SolutionRecord[] = [];
  private items: SolutionItemRecord[] = [];
  private prices: PriceEntryRecord[] = [];
  private lines: OpportunityLineRecord[] = [];
  private approvals: DiscountApprovalRecord[] = [];
  private readonly policies = new Map<string, PricingPolicy>();
  private seq = 0;
  private readonly trackedProductPublications = new Set<string>();
  private readonly trackedSolutionPublications = new Set<string>();

  private recordProductPublication(row: ProductRecord): ProductRecord {
    const tracked = this.trackedProductPublications.has(`${row.workspaceId}:${row.id}`);
    const active = this.statuses.some(s => s.workspaceId === row.workspaceId && s.id === row.statusId && s.statusCode === "active");
    return tracked && active && !row.firstPublishedAt ? { ...row, firstPublishedAt: new Date() } : row;
  }

  private recordSolutionPublication(row: SolutionRecord): SolutionRecord {
    const tracked = this.trackedSolutionPublications.has(`${row.workspaceId}:${row.id}`);
    return tracked && row.status === "active" && !row.firstPublishedAt ? { ...row, firstPublishedAt: new Date() } : row;
  }

  constructor(
    private readonly solutionInUse?: (workspaceId: string, solutionId: string) => Promise<boolean>,
    private readonly productInUse?: (workspaceId: string, productId: string) => Promise<boolean>,
  ) {}

  async getPricingPolicy(workspaceId: string): Promise<PricingPolicy> {
    return this.policies.get(workspaceId) ?? DEFAULT_PRICING_POLICY;
  }

  async setPricingPolicy(workspaceId: string, policy: PricingPolicy): Promise<void> {
    this.policies.set(workspaceId, { ...policy });
  }

  seed(input: {
    products?: ProductRecord[];
    types?: ProductTypeRecord[];
    units?: ProductUnitRecord[];
    statuses?: ProductStatusRecord[];
    solutions?: SolutionRecord[];
    items?: SolutionItemRecord[];
    prices?: PriceEntryRecord[];
    lines?: OpportunityLineRecord[];
    approvals?: DiscountApprovalRecord[];
  }): void {
    if (input.products) { this.products = [...input.products]; this.trackedProductPublications.clear(); }
    if (input.types) this.types = [...input.types];
    if (input.units) this.units = [...input.units];
    if (input.statuses) this.statuses = [...input.statuses];
    if (input.solutions) { this.solutions = [...input.solutions]; this.trackedSolutionPublications.clear(); }
    if (input.items) this.items = [...input.items];
    if (input.prices) this.prices = [...input.prices];
    if (input.lines) this.lines = [...input.lines];
    if (input.approvals) this.approvals = [...input.approvals];
  }

  async listProducts(workspaceId: string, filter?: CatalogFilter): Promise<ProductRecord[]> {
    // Catalogue order, code as the tiebreak so rows still carrying the DDL's
    // default 0 come out deterministically.
    return this.products
      .filter((p) => p.workspaceId === workspaceId && (!filter?.id || p.id === filter.id) && (!filter?.term || p.name === filter.term || p.productCode === filter.term))
      .sort((a, b) => a.sortOrder - b.sortOrder || a.productCode.localeCompare(b.productCode));
  }

  async listSolutions(workspaceId: string, filter?: CatalogFilter): Promise<SolutionRecord[]> {
    return this.solutions
      .filter((s) => s.workspaceId === workspaceId && (!filter?.id || s.id === filter.id) && (!filter?.term || s.name === filter.term || s.solutionCode === filter.term))
      .sort((a, b) => a.sortOrder - b.sortOrder || a.solutionCode.localeCompare(b.solutionCode));
  }

  async listSolutionItems(workspaceId: string, solutionId: string): Promise<SolutionItemRecord[]> {
    return this.items.filter((i) => i.workspaceId === workspaceId && i.solutionId === solutionId);
  }

  async priceFor(workspaceId: string, productId: string, currency: string): Promise<PriceEntryRecord | null> {
    // The latest entry that has taken effect. Sorted rather than assumed,
    // because seed order is not chronological order.
    const rows = this.prices
      .filter((p) => p.workspaceId === workspaceId && p.productId === productId && p.currency === currency)
      .sort((a, b) => b.effectiveAt.getTime() - a.effectiveAt.getTime());
    return rows[0] ?? null;
  }

  async patchText(workspaceId: string, patch: CatalogTextPatch): Promise<ProductRecord | SolutionRecord | null> {
    if (patch.kind === "product") {
      if (patch.field !== "name") throw Error("invalid_catalog_text_field");
      const row = this.products.find(p => p.workspaceId === workspaceId && p.id === patch.id);
      if (!row) return null;
      row.name = patch.value; return { ...row };
    }
    if (patch.kind !== "solution" || !["name", "summary", "scenario"].includes(patch.field)) throw Error("invalid_catalog_text_field");
    const row = this.solutions.find(p => p.workspaceId === workspaceId && p.id === patch.id);
    if (!row) return null;
    if (patch.field === "name") row.name = patch.value;
    else row[patch.field] = patch.value || null;
    return { ...row };
  }

  async upsertProduct(
    workspaceId: string,
    input: ProductInput,
    mode?: BusinessWrite,
  ): Promise<ProductRecord> {
    const at = this.products.findIndex(
      (x) => x.workspaceId === workspaceId && (mode && mode !== "create" ? x.id === mode.editId : x.productCode === input.productCode),
    );
    if (mode === "create" && at >= 0) throw new BusinessCodeCollision();
    if (mode && mode !== "create" && at < 0) throw new BusinessRecordMissing();
    if (at >= 0) {
      if (mode && this.products.some((x, i) => i !== at && x.workspaceId === workspaceId && x.productCode === input.productCode)) {
        throw new BusinessCodeCollision();
      }
      // The edit follows the UUID; legacy imports still match the number.
      const next = this.recordProductPublication({ ...this.products[at]!, ...input, firstPublishedAt: this.products[at]!.firstPublishedAt ?? null });
      this.products[at] = next;
      return next;
    }
    // A new product joins at the END of the catalogue - last place is the one
    // position that is nobody else's decision to give away.
    const tail = Math.max(
      0,
      ...this.products.filter((p) => p.workspaceId === workspaceId).map((p) => p.sortOrder),
    );
    const id = `prd_${++this.seq}`;
    this.trackedProductPublications.add(`${workspaceId}:${id}`);
    const row = this.recordProductPublication({ id, workspaceId, sortOrder: tail + 1, ...input, firstPublishedAt: null });
    this.products.push(row);
    return row;
  }

  async setProductStatus(
    workspaceId: string,
    productId: string,
    statusId: string,
  ): Promise<ProductRecord | null> {
    const at = this.products.findIndex(
      (p) => p.workspaceId === workspaceId && p.id === productId,
    );
    if (at < 0) return null;
    const next = this.recordProductPublication({ ...this.products[at]!, statusId });
    this.products[at] = next;
    return next;
  }

  async setSolutionStatus(workspaceId: string, id: string, status: "active" | "retired"): Promise<SolutionRecord | null> {
    const at = this.solutions.findIndex(row => row.workspaceId === workspaceId && row.id === id);
    if (at < 0) return null;
    const next = this.recordSolutionPublication({ ...this.solutions[at]!, status });
    this.solutions[at] = next;
    return next;
  }

  async setProductOrder(
    workspaceId: string,
    orders: readonly { id: string; sortOrder: number }[],
  ): Promise<void> {
    const want = new Map(orders.map((o) => [o.id, o.sortOrder]));
    this.products = this.products.map((p) =>
      p.workspaceId === workspaceId && want.has(p.id)
        ? { ...p, sortOrder: want.get(p.id)! }
        : p,
    );
  }

  async removeProduct(workspaceId: string, productId: string): Promise<boolean> {
    const before = this.products.length;
    this.products = this.products.filter(
      (p) => !(p.workspaceId === workspaceId && p.id === productId),
    );
    // Prices cascade with their product, as the DDL does.
    this.prices = this.prices.filter(
      (p) => !(p.workspaceId === workspaceId && p.productId === productId),
    );
    return this.products.length < before;
  }

  async countProductRefs(
    workspaceId: string,
    productId: string,
  ): Promise<{ lines: number; solutionItems: number; strategyLinks?: number }> {
    const strategyLinks = await this.productInUse?.(workspaceId, productId) ? 1 : 0;
    return {
      ...(strategyLinks ? { strategyLinks } : {}),
      lines: this.lines.filter(
        (l) => l.workspaceId === workspaceId && l.productId === productId,
      ).length,
      solutionItems: this.items.filter(
        (i) => i.workspaceId === workspaceId && i.productId === productId,
      ).length,
    };
  }

  async listProductTypes(workspaceId: string): Promise<ProductTypeRecord[]> {
    return this.types
      .filter((t) => t.workspaceId === workspaceId)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.typeNo.localeCompare(b.typeNo));
  }

  async saveProductType(workspaceId: string, input: ProductTypeInput): Promise<ProductTypeRecord> {
    const { id, ...fields } = input;
    const at = id ? this.types.findIndex((t) => t.workspaceId === workspaceId && t.id === id) : -1;
    if (at >= 0) {
      const next = { ...this.types[at]!, ...fields };
      this.types[at] = next;
      return next;
    }
    const tail = Math.max(
      0,
      ...this.types.filter((t) => t.workspaceId === workspaceId).map((t) => t.sortOrder),
    );
    const row: ProductTypeRecord = { id: `ptp_${++this.seq}`, workspaceId, sortOrder: tail + 1, ...fields };
    this.types.push(row);
    return row;
  }

  async setProductTypeOrder(
    workspaceId: string,
    orders: readonly { id: string; sortOrder: number }[],
  ): Promise<void> {
    const want = new Map(orders.map((o) => [o.id, o.sortOrder]));
    this.types = this.types.map((t) =>
      t.workspaceId === workspaceId && want.has(t.id)
        ? { ...t, sortOrder: want.get(t.id)! }
        : t,
    );
  }

  async removeProductType(workspaceId: string, typeId: string): Promise<boolean> {
    const before = this.types.length;
    this.types = this.types.filter(
      (t) => !(t.workspaceId === workspaceId && t.id === typeId),
    );
    return this.types.length < before;
  }

  async countProductsByType(workspaceId: string, typeId: string): Promise<number> {
    return this.products.filter(
      (p) => p.workspaceId === workspaceId && p.typeId === typeId,
    ).length;
  }

  /* 计价单位 - the same five methods the type vocabulary has, because it is the
     same shape of thing: a per-workspace list with an anchor code, a manual
     order, and a count of what is pointing at a row before it may go. */
  async listProductUnits(workspaceId: string): Promise<ProductUnitRecord[]> {
    return this.units
      .filter((u) => u.workspaceId === workspaceId)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.unitCode.localeCompare(b.unitCode));
  }

  async upsertProductUnit(
    workspaceId: string,
    input: Omit<ProductUnitRecord, "id" | "workspaceId" | "sortOrder">,
  ): Promise<ProductUnitRecord> {
    const at = this.units.findIndex(
      (u) => u.workspaceId === workspaceId && u.unitCode === input.unitCode,
    );
    if (at >= 0) {
      const next = { ...this.units[at]!, ...input, unitCode: this.units[at]!.unitCode };
      this.units[at] = next;
      return next;
    }
    const tail = Math.max(
      0,
      ...this.units.filter((u) => u.workspaceId === workspaceId).map((u) => u.sortOrder),
    );
    const row: ProductUnitRecord = { id: `pun_${++this.seq}`, workspaceId, sortOrder: tail + 1, ...input };
    this.units.push(row);
    return row;
  }

  async setProductUnitOrder(
    workspaceId: string,
    orders: readonly { id: string; sortOrder: number }[],
  ): Promise<void> {
    const want = new Map(orders.map((o) => [o.id, o.sortOrder]));
    this.units = this.units.map((u) =>
      u.workspaceId === workspaceId && want.has(u.id) ? { ...u, sortOrder: want.get(u.id)! } : u,
    );
  }

  async removeProductUnit(workspaceId: string, unitId: string): Promise<boolean> {
    const before = this.units.length;
    this.units = this.units.filter((u) => !(u.workspaceId === workspaceId && u.id === unitId));
    return this.units.length < before;
  }

  async countProductsByUnit(workspaceId: string, unitId: string): Promise<number> {
    return this.products.filter(
      (p) => p.workspaceId === workspaceId && p.unitId === unitId,
    ).length;
  }

  async listStatusConfigs(workspaceId: string): Promise<ProductStatusRecord[]> {
    return this.statuses
      .filter((r) => r.workspaceId === workspaceId)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.statusCode.localeCompare(b.statusCode));
  }

  async upsertStatusConfig(
    workspaceId: string,
    input: Omit<ProductStatusRecord, "id" | "workspaceId" | "sortOrder">,
  ): Promise<ProductStatusRecord> {
    const at = this.statuses.findIndex(
      (r) => r.workspaceId === workspaceId && r.statusCode === input.statusCode,
    );
    if (at >= 0) {
      // The code is the anchor - matched on, never moved by an upsert.
      const next = {
        ...this.statuses[at]!,
        ...input,
        statusCode: this.statuses[at]!.statusCode,
      };
      this.statuses[at] = next;
      return next;
    }
    const tail = Math.max(
      0,
      ...this.statuses.filter((r) => r.workspaceId === workspaceId).map((r) => r.sortOrder),
    );
    const row: ProductStatusRecord = {
      id: `pst_${++this.seq}`,
      workspaceId,
      sortOrder: tail + 1,
      ...input,
    };
    this.statuses.push(row);
    return row;
  }

  async setStatusConfigOrder(
    workspaceId: string,
    orders: readonly { id: string; sortOrder: number }[],
  ): Promise<void> {
    const want = new Map(orders.map((o) => [o.id, o.sortOrder]));
    this.statuses = this.statuses.map((r) =>
      r.workspaceId === workspaceId && want.has(r.id)
        ? { ...r, sortOrder: want.get(r.id)! }
        : r,
    );
  }

  async removeStatusConfig(workspaceId: string, statusId: string): Promise<boolean> {
    const before = this.statuses.length;
    this.statuses = this.statuses.filter(
      (r) => !(r.workspaceId === workspaceId && r.id === statusId),
    );
    return this.statuses.length < before;
  }

  async countProductsByStatusId(workspaceId: string, statusId: string): Promise<number> {
    return this.products.filter(
      (p) => p.workspaceId === workspaceId && p.statusId === statusId,
    ).length;
  }

  async upsertSolution(
    workspaceId: string,
    input: SolutionInput,
    items: readonly Omit<SolutionItemRecord, "id" | "workspaceId" | "solutionId">[],
    mode?: BusinessWrite,
    createId?: string,
  ): Promise<SolutionRecord> {
    if (mode === "create" && createId) {
      const held = this.solutions.find(s => s.id === createId);
      if (held) {
        if (held.workspaceId === workspaceId && sameSolutionCreation({ solution: held, items: this.items.filter(i => i.workspaceId === workspaceId && i.solutionId === held.id) }, { solution: input, items })) return held;
        throw new Error("solution_creation_conflict");
      }
    }
    const at = this.solutions.findIndex(
      (x) => x.workspaceId === workspaceId && (mode && mode !== "create" ? x.id === mode.editId : x.solutionCode === input.solutionCode),
    );
    if (mode === "create" && at >= 0) throw new BusinessCodeCollision();
    if (mode && mode !== "create" && at < 0) throw new BusinessRecordMissing();
    let row: SolutionRecord;
    if (at >= 0) {
      row = this.recordSolutionPublication({ ...this.solutions[at]!, ...input, solutionCode: this.solutions[at]!.solutionCode, firstPublishedAt: this.solutions[at]!.firstPublishedAt ?? null });
      this.solutions[at] = row;
    } else {
      const tail = Math.max(
        0,
        ...this.solutions.filter((x) => x.workspaceId === workspaceId).map((x) => x.sortOrder),
      );
      const id = createId ?? `sol_${++this.seq}`;
      this.trackedSolutionPublications.add(`${workspaceId}:${id}`);
      row = this.recordSolutionPublication({ id, workspaceId, sortOrder: tail + 1, ...input, firstPublishedAt: null });
      this.solutions.push(row);
    }
    // REPLACED WHOLE, like opportunity lines. A solution's contents are a set,
    // and merging by product id would leave a removed product silently in the
    // bundle - the caller sent the list it wants, not a patch.
    this.items = this.items.filter(
      (i) => !(i.workspaceId === workspaceId && i.solutionId === row.id),
    );
    for (const it of items) {
      this.items.push({ id: `sit_${++this.seq}`, workspaceId, solutionId: row.id, ...it });
    }
    return row;
  }

  async setSolutionOrder(
    workspaceId: string,
    orders: readonly { id: string; sortOrder: number }[],
  ): Promise<void> {
    const want = new Map(orders.map((o) => [o.id, o.sortOrder]));
    this.solutions = this.solutions.map((s) =>
      s.workspaceId === workspaceId && want.has(s.id)
        ? { ...s, sortOrder: want.get(s.id)! }
        : s,
    );
  }

  async removeSolution(workspaceId: string, solutionId: string): Promise<boolean> {
    if (await this.solutionInUse?.(workspaceId, solutionId)) throw new SolutionInUseError();
    const before = this.solutions.length;
    this.solutions = this.solutions.filter(
      (s) => !(s.workspaceId === workspaceId && s.id === solutionId),
    );
    // The items go with it, as the DDL's cascade does.
    this.items = this.items.filter(
      (i) => !(i.workspaceId === workspaceId && i.solutionId === solutionId),
    );
    return this.solutions.length < before;
  }

  async appendPrice(workspaceId: string, input: PriceDraft): Promise<PriceEntryRecord> {
    const row: PriceEntryRecord = {
      id: `pbe_${++this.seq}`,
      workspaceId,
      supersedesId: input.supersedesId ?? null,
      ...input,
    };
    this.prices.push(row);
    return row;
  }

  async listPrices(workspaceId: string): Promise<PriceEntryRecord[]> {
    return this.prices
      .filter((p) => p.workspaceId === workspaceId)
      .sort((a, b) => b.effectiveAt.getTime() - a.effectiveAt.getTime());
  }

  async removePrice(workspaceId: string, priceId: string): Promise<boolean> {
    const before = this.prices.length;
    this.prices = this.prices.filter(
      (p) => !(p.workspaceId === workspaceId && p.id === priceId),
    );
    return this.prices.length < before;
  }

  async listLines(workspaceId: string, opportunityId: string): Promise<OpportunityLineRecord[]> {
    return this.lines.filter((l) => l.workspaceId === workspaceId && l.opportunityId === opportunityId);
  }

  async allLines(workspaceId: string): Promise<OpportunityLineRecord[]> {
    return this.lines.filter((l) => l.workspaceId === workspaceId);
  }

  async replaceLines(
    workspaceId: string,
    opportunityId: string,
    lines: readonly Omit<OpportunityLineRecord, "id" | "workspaceId" | "opportunityId">[],
  ): Promise<OpportunityLineRecord[]> {
    this.lines = this.lines.filter(
      (l) => !(l.workspaceId === workspaceId && l.opportunityId === opportunityId),
    );
    const created = lines.map((l) => ({
      ...l,
      id: `line_${++this.seq}`,
      workspaceId,
      opportunityId,
    }));
    this.lines.push(...created);
    return created;
  }

  async listApprovals(
    workspaceId: string,
    opportunityId: string,
  ): Promise<DiscountApprovalRecord[]> {
    return this.approvals
      .filter((a) => a.workspaceId === workspaceId && a.opportunityId === opportunityId)
      .sort((a, b) => b.approvedAt.getTime() - a.approvedAt.getTime());
  }

  async allApprovals(workspaceId: string): Promise<DiscountApprovalRecord[]> {
    return this.approvals.filter((a) => a.workspaceId === workspaceId);
  }

  async appendApproval(
    workspaceId: string,
    input: Omit<DiscountApprovalRecord, "id" | "workspaceId">,
  ): Promise<DiscountApprovalRecord> {
    const created = { ...input, id: `appr_${++this.seq}`, workspaceId };
    this.approvals.push(created);
    return created;
  }
}
