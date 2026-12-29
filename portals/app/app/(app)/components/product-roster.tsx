"use client";

import { Section } from "./help-section";
import { DataTable } from "./business-controls";
import { ModuleHeadline } from "./module-headline";
import { useSummaryFilter } from "./use-summary-filter";
import { ProductModuleSummary } from "./planning-module-summary";
import { CollectionHistory, CollectionToolbar } from "./collection-layout";
import { CollectionTable, CollectionTitleCell } from "./collection-table";
import links from "./business-reference.module.css";
import { useCollectionView } from "./collection-view-provider";

import { useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { inForceByProduct } from "../../domains/catalog/lib/pricing";
import { StrategyInfoCard, StrategyInfoContent } from "./strategy-info-card";
import cardStyles from "./market-offering-card.module.css";
import { LibraryCardField, LibraryCardHeader, LibraryCardPublishedDate } from "./market-offering-card";
import { ProductCardPrices, ProductPriceValues } from "./product-price-values";
import { ProductPricePanel, type ProductPricing } from "./product-price-panel";
import {
  Button,
  EmptyState,
  Icon,
  Input,
  useToast,
} from "@vxture/design-ui";
import { statusTone } from "./status-label";
import { typeFamily, typeLabel } from "../../domains/catalog/lib/type-vocab";
import {
  RowActions,
  SearchSlot,
  useTableSort,
  moveItems,
} from "./table-fittings";
import type {
  ProductRecord,
  ProductStatusRecord,
  ProductTypeRecord,
  ProductUnitRecord,
} from "../../domains/catalog/store";
import { useMessages } from "../lib/i18n/provider";
import { Tag } from "./tag";
import { TypeFilter } from "./catalog-tool-row";
import type { MoveDirection } from "../../domains/shared/ordering";

// The module page's roster - owner ruling 2026-09-05: the page is DISPLAY, the
// row is where the operations live, locked to the right.
//
// Products and their current prices share one roster. The price column holds
// up to three labelled amounts; unpriced products remain visible. Current and
// retired groups keep lifecycle context, and price records open per product.
//
// ROW OPERATIONS live in ONE ActionMenu per row: the DS row-action column is
// fixed at 64px and holds a single trigger by design, so a row of buttons is
// not an option there. The status items are only the LEGAL moves (the
// lifecycle map's, not a full list the service would refuse), and 删除 is the
// DS danger item with its consequence spelled out - the confirm dialog is the
// DS's own. Sorting IS still one-click somewhere: the 新建 page's sort variant
// puts the arrows in a regular column, because sorting is a burst activity
// and that page is the one the ruling names for it (新建与排序同一页面).
//
// FAILURES GO TO A TOAST, the lifecycle-control argument: a violation is an
// event, not a property of the row, and a 56px cell cannot hold a sentence.

export interface ProductRosterProps {
  readonly summaryReads?: { readonly prices: boolean; readonly policy: boolean; readonly statuses: boolean };
  readonly products: readonly ProductRecord[];
  readonly types: readonly ProductTypeRecord[];
  /** The status vocabulary - labels, tones and legal moves all read it. */
  readonly statuses: readonly ProductStatusRecord[];
  /** 计价单位 (0037) - the row carries a uuid, this turns it into 套 / 人天.
   *  REQUIRED, not optional-with-a-default: an optional one let /catalog
   *  render the roster without it and print an empty 单位 column, which is
   *  exactly the kind of miss a type can catch and a default cannot. */
  readonly units: readonly ProductUnitRecord[];
  readonly pricing?: ProductPricing;
  readonly canWrite: boolean;
  readonly canViewSolutions?: boolean;
  /** "sort" renders only the live roster with the move arrows - the 新建 page
   * mounts it beside the create form so a new product can be put in place. */
  readonly variant?: "full" | "sort";
  readonly onMove: (id: string, direction: MoveDirection) => Promise<{ ok: boolean; error?: string }>;
  readonly onStatus: (id: string, statusId: string) => Promise<{ ok: boolean; error?: string }>;
  readonly onDelete: (id: string) => Promise<{ ok: boolean; error?: string }>;
}

/* 排序取值: what each sortable column ORDERS ON. Not always what the cell
   renders - a money cell sorts on the raw amount, not its formatted string. */
const SORT_ON = {
  name: (r: ProductRecord) => r.name,
};

export function ProductRoster({
  summaryReads,
  units,
  products,
  types,
  statuses,
  pricing,
  canWrite,
  canViewSolutions = false,
  variant = "full",
  onMove,
  onStatus,
  onDelete,
}: ProductRosterProps) {
  const { CATALOG_ERROR, CATALOG_TEXT, DATA_TABLE_LABELS, ROW_OPS, TABLE_TOOLBAR_TEXT, PLANNING_WORKSPACE_TEXT: W, DOMAIN_LABEL } =
    useMessages();
  const router = useRouter();
  const params = useSearchParams();
  const [editingPrice, setEditingPrice] = useState<string | null>(null);
  const historyId = params.get("priceHistory");
  const historyProduct = products.find((p) => p.id === historyId);
  const showHistory = historyId === "all" || historyProduct !== undefined;
  const priceByProduct = inForceByProduct(pricing?.prices ?? [], pricing?.currency ?? "", pricing?.now ?? 0);
  const updateQuery = (key: string, value: string | null) => {
    const url = new URL(window.location.href);
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
    // Only the client roster and the analysis link read these two parameters.
    window.history.replaceState(null, "", url);
  };
  const openHistory = (productId: string | null) => updateQuery("priceHistory", productId);
  const [pending, startTransition] = useTransition();
  // Product UUIDs feed the price analysis in the parallel assistant pane.
  const [selected, setSelected] = useState<readonly string[]>(() =>
    (params.get("sel")?.split(",") ?? []).filter((id) => products.some((p) => p.id === id)));
  const sorted = useTableSort<ProductRecord>([], {
    ...SORT_ON,
    type: (row: ProductRecord) => typeLabel(types,row.typeId)?.name ?? null,
    unit: (row: ProductRecord) => units.find(unit=>unit.id===row.unitId)?.name ?? null,
    status: (row: ProductRecord) => statuses.find(status=>status.id===row.statusId)?.sortOrder ?? null,
    ...(pricing ? { list: (row: ProductRecord) => priceByProduct.get(row.id)?.listPrice ?? null } : {}),
  });
  const { toast } = useToast();

  // 类别 reads 软件产品-基础软件 for a 二级类 (owner, 2026-09-29: 两个字段，
  // 连接显示), and a filter on a 一级类 matches its 二级类 too.
  const typeNameOf = (typeId: string | null) => typeLabel(types, typeId)?.name ?? CATALOG_TEXT.noCategory;
  const unitName = new Map(units.map((u) => [u.id, u.name]));
  const vocab = new Map(statuses.map((r) => [r.id, r]));
  const codeOf = (p: ProductRecord) => vocab.get(p.statusId)?.statusCode;

  /* 工具行 - one query across the live and retired rosters. A catalogue is
     looked up by name or code, and the person looking it up does not
     necessarily know it has been retired; that is often the answer they came
     for. The 分类 filter is the second axis because it is the only column
     with a small, closed set of values. */
  const focusedProduct = products.find(p => p.id === params.get("product"));
  const [query, setQuery] = useState(() => focusedProduct?.name ?? "");
  const [view, setView] = useCollectionView("list");
  const [typeFilter, setTypeFilter] = useState("");
  const family = typeFilter === "" ? null : typeFamily(types, typeFilter);
  const summary = useSummaryFilter();
  const selectSummary = (value: string) => { setQuery(""); setTypeFilter(""); setSelected([]); summary.select(value); };
  const match = (p: ProductRecord) => {
    // An exact record link must also reveal a retired product. Editing search
    // or a filter returns to the ordinary roster lifecycle groups.
    if (focusedProduct && query === focusedProduct.name && !typeFilter && summary.value === "all") return p.id === focusedProduct.id;
    const code = codeOf(p);
    if (summary.value === "history" ? code !== "retired" : code === "retired") return false;
    if (summary.value === "active" && code !== "active" || summary.value === "development" && code !== "in_development") return false;
    if (summary.value === "priced" && (code !== "active" || !priceByProduct.has(p.id))) return false;
    if (summary.value === "other" && code === "active") return false;
    const q = query.trim().toLowerCase();
    return (
      (q === "" ||
        p.name.toLowerCase().includes(q) ||
        p.productCode.toLowerCase().includes(q)) &&
      (family === null || (p.typeId !== null && family.has(p.typeId)))
    );
  };
  const narrowed = query.trim() !== "" || typeFilter !== "" || summary.value !== "all";

  const isRetired = (p: ProductRecord) => codeOf(p) === "retired";

  const shown = products.filter(match);
  const currentIds = new Set(products.filter(p => !isRetired(p)).map(p => p.id));
  const selectedProducts = selected.filter(id => currentIds.has(id));
  const changeSelection = (keys: readonly string[]) => {
    const ids = keys.filter(id => currentIds.has(id));
    setSelected(ids);
    updateQuery("sel", ids.length ? ids.join(",") : null);
  };
  const live = shown.filter((p) => !isRetired(p));
  const retired = shown.filter(isRetired);

  /** The legal targets for one product - the mirror of
   * planProductStatusChange: a different row, and never INTO 在研 (the birth
   * state). Offering an illegal move would be offering a refusal. */
  const targetsFor = (p: ProductRecord) =>
    statuses.filter(
      (r) => r.id !== p.statusId && r.statusCode !== "in_development",
    );

  /** The crafted verbs for the canonical moves; a generic 转入 otherwise. */
  const moveLabel = (p: ProductRecord, to: ProductStatusRecord) => {
    if (to.statusCode === "active" && codeOf(p) === "in_development")
      return CATALOG_TEXT.opLaunch;
    if (to.statusCode === "active" && codeOf(p) === "retired")
      return CATALOG_TEXT.opReinstate;
    if (to.statusCode === "retired") return CATALOG_TEXT.opRetire;
    return CATALOG_TEXT.moveToStatus(to.name);
  };

  const run = (p: Promise<{ ok: boolean; error?: string }>) =>
    startTransition(() => {
      void p.then((r) => {
        if (r.ok) return;
        toast({
          tone: "danger",
          title: CATALOG_ERROR[r.error ?? "denied"] ?? CATALOG_ERROR.denied,
        });
      });
    });

  const statusBadge = (product: ProductRecord) => {
    const status = vocab.get(product.statusId);
    return status ? <Tag tone={statusTone(status)}>{status.name}</Tag> : null;
  };
  const columns = [
    {
      id: "name",
      sortable: true,
      header: CATALOG_TEXT.colName,
      cell: (r: ProductRecord) => (
        <CollectionTitleCell title={pricing ? <Button type="button" size="md" variant="ghost" data-control-size="preserve" className={`${links.textLink} ${links.titleButton} h-auto min-h-0 max-w-full border-0 justify-start truncate p-0 hover:bg-transparent`} onClick={() => openHistory(r.id)}>{r.name}</Button> : r.name} description={r.productCode} tooltip={`${r.name} / ${r.productCode}`} />
      ),
    },
    {
      id: "type",
      sortable: true,
      header: CATALOG_TEXT.colType,
      align: "left" as const,
      track: "category" as const,
      cell: (r: ProductRecord) =>
        <span className="line-clamp-2 wrap-anywhere" title={typeNameOf(r.typeId)}>{typeNameOf(r.typeId)}</span>,
    },
    {
      id: "unit",
      sortable: true,
      header: CATALOG_TEXT.colUnitPrice,
      track: "unit" as const,
      /* THE NAME, resolved from the vocabulary (0037). The row carries a uuid;
         printing it would be a column of hex. A product whose unit row was
         deleted underneath it cannot exist - fk_product_unit RESTRICTs - so
         the fallback is for a partial read, not for a real state. */
      cell: (r: ProductRecord) => unitName.get(r.unitId) ?? "",
    },
    ...(pricing ? [{
      id: "list",
      header: `${CATALOG_TEXT.productPrices} (${pricing.currency})`,
      track: "price" as const,
      sortable: true,
      align: "center" as const,
      cell: (row: ProductRecord) => <ProductPriceValues price={priceByProduct.get(row.id)} currency={pricing.currency} />,
    }] : []),
    {
      id: "status",
      sortable: true,
      header: CATALOG_TEXT.colStatus,
      track: "state" as const,
      cell: statusBadge,
    },
  ];

  /** One menu per row - the DS's single-trigger row-action column. ALWAYS
   * rendered: with no write permission the menu is empty and the trigger is
   * disabled, so the column holds its place (the 2026-09-06 fittings ruling). */
  const rowActions = (row: ProductRecord) => {
    const group = products.filter(product => isRetired(product) === isRetired(row));
    return (
      <RowActions
        disabled={pending}
        items={
          [
            ...(canWrite ? [
              {
                id: "edit",
                label: ROW_OPS.configure(CATALOG_TEXT.productNoun),
                onSelect: () => {
                  window.location.href = `/catalog/new?id=${encodeURIComponent(row.id)}`;
                },
              },
              ...targetsFor(row).map((to) => ({
                id: to.id,
                label: moveLabel(row, to),
                onSelect: () => run(onStatus(row.id, to.id)),
              })),
              ...moveItems(ROW_OPS, group.findIndex(product => product.id === row.id), group.length, (d) => run(onMove(row.id, d))),
              {
                id: "delete",
                label: ROW_OPS.remove(CATALOG_TEXT.productNoun),
                danger: true as const,
                separatorBefore: true,
                confirm: {
                  verb: ROW_OPS.remove(CATALOG_TEXT.productNoun),
                  target: row.name,
                  consequence: CATALOG_TEXT.deleteConsequence,
                  onConfirm: () => run(onDelete(row.id)),
                },
              },
              ] : []),
            ...(pricing ? [{
              id: "price-history", label: CATALOG_TEXT.priceHistory,
              onSelect: () => openHistory(row.id),
            }] : []),
            ...(pricing?.canPrice && codeOf(row) !== "retired" ? [{
              id: "price-edit",
              label: priceByProduct.has(row.id) ? CATALOG_TEXT.reprice : CATALOG_TEXT.newPrice,
              onSelect: () => setEditingPrice(row.id),
            }] : []),
          ]
        }
      />
    );
  };

  /** The sort page's arrows: a REGULAR column, not the 64px action slot -
   * sorting is a burst activity and each step must stay one click. */
  const arrowColumn = {
    id: "order",
    header: CATALOG_TEXT.colOps,
    cell: (r: ProductRecord, rowIndex: number) => (
      <span className="flex items-center gap-xs">
        <Button
          variant="ghost"
          size="icon-md"
          data-control-size="compact"
          aria-label={CATALOG_TEXT.opUp}
          title={CATALOG_TEXT.opUp}
          disabled={pending || rowIndex === 0}
          onClick={() => run(onMove(r.id, "up"))}
        >
          <Icon name="chevron-up" size="sm" />
        </Button>
        <Button
          variant="ghost"
          size="icon-md"
          data-control-size="compact"
          aria-label={CATALOG_TEXT.opDown}
          title={CATALOG_TEXT.opDown}
          disabled={pending || rowIndex === live.length - 1}
          onClick={() => run(onMove(r.id, "down"))}
        >
          <Icon name="chevron-down" size="sm" />
        </Button>
      </span>
    ),
  };

  const RosterTable = variant === "sort" ? DataTable<ProductRecord> : CollectionTable<ProductRecord>;
  const table = (rows: readonly ProductRecord[], extra?: typeof arrowColumn, retiredGroup = false) => {
    const selectable = variant === "full" && Boolean(pricing) && !retiredGroup;
    return (
    <div
      className={`${variant === "sort" ? "[&_table]:table-fixed [&_thead_th:nth-child(2)]:w-[34%]" : ""} ${extra ? "[&_thead_th:last-child]:w-[6.5rem]" : ""}`}
    >
      <RosterTable
        labels={DATA_TABLE_LABELS}
        indexStart={1}
        compactSelection={selectable ? { label: row => TABLE_TOOLBAR_TEXT.selectRecord(row.name) } : undefined}
        selectedKeys={selectable ? selectedProducts : undefined}
        onSelectionChange={selectable ? changeSelection : undefined}
        rowKey={(r: ProductRecord) => r.id}
        rows={[...sorted.sortRows(rows)]}
          sort={sorted.sort}
          onSortChange={sorted.onSortChange}
        columns={extra ? [...columns, extra] : columns}
        /* The sort variant puts its arrows in a regular column, so IT is the
           trailing column there - the action slot would be a second one. */
        rowActions={extra ? undefined : rowActions}
        empty={
          narrowed ? (
            <EmptyState
              title={TABLE_TOOLBAR_TEXT.noMatch}
              description={TABLE_TOOLBAR_TEXT.noMatchWhy}
            />
          ) : (
            <EmptyState
              title={retiredGroup ? CATALOG_TEXT.noRetiredProducts : CATALOG_TEXT.noCurrentProducts}
              description={retiredGroup ? undefined : CATALOG_TEXT.byTypeEmpty}
            />
          )
        }
      />
      </div>
    );
  };

  if (variant === "sort") {
    return (
      <Section icon="sort-ascending" title={CATALOG_TEXT.sortTitle} help={CATALOG_TEXT.sortWhy}>
        {table(live, canWrite ? arrowColumn : undefined)}
      </Section>
    );
  }

  const renderLive = () => view === "list" || !live.length ? table(live) : (
    <div className="@container">
      <div className="grid min-w-0 grid-cols-1 gap-lg @2xl:grid-cols-2 @5xl:grid-cols-3" data-product-cards>
        {sorted.sortRows(live).map((product) => <StrategyInfoCard key={product.id} variant="overview" surface="soft" className={cardStyles.product} data-product-card>
          <StrategyInfoContent className={cardStyles.productContent}>
            <LibraryCardHeader name={product.name} number={product.productCode} icon="cube" metadata={<LibraryCardPublishedDate date={product.firstPublishedAt ?? null}/>} status={statusBadge(product)} actions={rowActions(product)} onOpen={pricing ? ()=>openHistory(product.id) : undefined}/>
            <div className={cardStyles.productBody} data-product-card-body>
              <div className={cardStyles.productDetails}>
                <LibraryCardField icon="squares-four" label={CATALOG_TEXT.colType}><span className="block truncate" title={typeNameOf(product.typeId)}>{typeNameOf(product.typeId) || "\u2014"}</span></LibraryCardField>
              </div>
              {pricing ? <ProductCardPrices price={priceByProduct.get(product.id)} currency={pricing.currency} unit={unitName.get(product.unitId)}/> : null}
            </div>
          </StrategyInfoContent>
        </StrategyInfoCard>)}
      </div>
    </div>
  );

  return (
    <>
      <ModuleHeadline moduleKey="catalog" help={CATALOG_TEXT.rosterLiveWhy}
        description={<ProductModuleSummary input={[products,statuses,priceByProduct,!!summaryReads?.statuses,!!summaryReads?.prices && !!summaryReads?.policy]} filter={summary.value} onFilter={selectSummary}/>}
        pageActions={{more:canWrite||canViewSolutions?<RowActions label={W.pageActions(DOMAIN_LABEL.catalog)} items={[
          ...(canViewSolutions?[{id:"solutions",label:DOMAIN_LABEL.solution,icon:"puzzle" as const,onSelect:()=>router.push("/solution")}]:[]),
          ...(canWrite?[{id:"settings",label:W.systemSettings,icon:"settings" as const,separatorBefore:canViewSolutions,onSelect:()=>router.push("/admin/product")}]:[]),
        ]}/>:undefined}}
        create={canWrite ? { href: "/catalog/new", label: CATALOG_TEXT.newProduct } : undefined} />
      <CollectionToolbar
        id="products"
        title={CATALOG_TEXT.productRoster}
        icon="list-checks"
        mode={{ value: view, onChange: setView }}
        count={shown.length}
        notice={selectedProducts.length ? <span className="text-body-small text-muted-foreground" role="status">{TABLE_TOOLBAR_TEXT.selectedRecords(selectedProducts.length)}</span> : undefined}
        actions={pricing ? <>
          {selectedProducts.length ? <Button size="default" variant="ghost" onClick={() => changeSelection([])}>{TABLE_TOOLBAR_TEXT.clearSelection}</Button> : null}
          <RowActions label={W.listActions(CATALOG_TEXT.productRoster)} items={[
            {id:"price-history",label:CATALOG_TEXT.priceHistory,icon:"clock-counter-clockwise",onSelect:()=>openHistory("all")},
          ]}/></> : undefined}
        search={
          <SearchSlot>
            <Input
              type="search"
              className="w-full"
              value={query}
              placeholder={CATALOG_TEXT.productSearchHint}
              aria-label={TABLE_TOOLBAR_TEXT.searchLabel}
              onChange={(e) => { setQuery(e.target.value); updateQuery("product", null); }}
            />
          </SearchSlot>
        }
        onReset={
          narrowed
            ? () => {
                setQuery("");
                setTypeFilter(""); summary.select("all");
              }
            : undefined
        }
      >
        <TypeFilter types={types} value={typeFilter} onChange={setTypeFilter} />
      </CollectionToolbar>
      {live.length || !retired.length ? renderLive() : null}
      <CollectionHistory id="retired" title={CATALOG_TEXT.rosterRetired} count={retired.length} mode={view}
        revealMatches={narrowed && !live.length}>
        {table(retired, undefined, true)}
      </CollectionHistory>
      {pricing && editingPrice ? (
        <ProductPricePanel key={`edit-${editingPrice}`} mode="edit" products={products}
          product={products.find((p) => p.id === editingPrice)} pricing={pricing}
          current={priceByProduct.get(editingPrice)} onClose={() => setEditingPrice(null)} />
      ) : null}
      {pricing && showHistory ? (
        <ProductPricePanel key={`history-${historyId}`} mode="history" products={products}
          product={historyProduct} pricing={pricing} onClose={() => openHistory(null)} />
      ) : null}
    </>
  );
}
