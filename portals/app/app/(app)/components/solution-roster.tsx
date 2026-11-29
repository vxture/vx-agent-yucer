"use client";

import { BusinessTooltipContent as TooltipContent } from "./business-tooltip";

import { useXiaoyuPageState } from "./use-xiaoyu-page-state";

import { ModuleHeadline } from "./module-headline";
import { useSummaryFilter } from "./use-summary-filter";
import { SolutionModuleSummary } from "./planning-module-summary";
import { CollectionHistory, CollectionToolbar } from "./collection-layout";
import { CollectionTable, CollectionTitleCell } from "./collection-table";
import links from "./business-reference.module.css";
import { useCollectionView } from "./collection-view-provider";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  Button,
  EmptyState,
  Input,
  StatusBadge,
  Tooltip,
  TooltipTrigger,
  useToast,
} from "@vxture/design-ui";
import type {
  ProductTypeRecord,
  ProductRecord,
  SolutionItemRecord,
  SolutionRecord,
} from "../../domains/catalog/store";
import { useMessages } from "../lib/i18n/provider";
import {
  RowActions,
  SearchSlot,
  useTableSort,
  moveItems,
} from "./table-fittings";
import { LibraryCardField, LibraryCardPublishedDate, MarketOfferingCard } from "./market-offering-card";
import { StrategyReferenceSummary } from "./strategy-reference-summary";
import { Tag } from "./tag";
import { SolutionDetails } from "./solution-details";
import { ProductPriceValues, SolutionCardPrices } from "./product-price-values";
import type { SolutionFacts } from "../lib/solution-prices";
import { typeFamily, typeLabel } from "../../domains/catalog/lib/type-vocab";
import { CardsEmpty, TypeFilter } from "./catalog-tool-row";
import type { MoveDirection } from "../../domains/shared/ordering";

// The solution module's rosters - the catalogue's pattern, applied here on
// the owner's 2026-09-05 ruling. A SOLUTION IS A COMBINATION PLUS ITS
// CUSTOMISATION, so the table shows both halves: how many lines are standard
// against how many are add-ons, and the scenario the whole thing is shaped
// for. Neither is decoration - they are what makes a bundle a solution.
//
// Two rosters, live and retired, for the reason the catalogue has two: a
// retired template is not clutter, it is the record of how something used to
// be sold.
//
// EDITING THE COMBINATION IS A PAGE (the 2026-09-05 flow ruling: content-rich
// work gets a page, flow operations get a menu). Retiring, reinstating,
// ordering and deleting are flow operations and live in the row menu.

export interface SolutionView {
  readonly solution: SolutionRecord;
  readonly items: readonly SolutionItemRecord[];
}

export interface SolutionRosterProps {
  readonly summaryReads?: { readonly prices: boolean; readonly policy: boolean; readonly solutions: boolean };
  readonly initialSolutionId?: string;
  readonly solutions: readonly SolutionView[];
  readonly products: readonly ProductRecord[];
  /** Keyed by solution id. */
  readonly facts: Readonly<Record<string, SolutionFacts>>;
  readonly marketsBySolution: Readonly<Record<string, readonly { id: string; name: string }[]>>;
  /** The catalogue's type vocabulary - the 产品类型 filter and column. */
  readonly types: readonly ProductTypeRecord[];
  readonly currency: string;
  readonly canWrite: boolean;
  readonly canConfigureProducts?: boolean;
  readonly onMove: (id: string, direction: MoveDirection) => Promise<{ ok: boolean; error?: string }>;
  readonly onStatus: (
    solutionId: string,
    status: "active" | "retired",
  ) => Promise<{ ok: boolean; error?: string }>;
  readonly onDelete: (id: string) => Promise<{ ok: boolean; error?: string }>;
}

/* 排序取值: what each sortable column ORDERS ON. Not always what the cell
   renders - a money cell sorts on the raw amount, not its formatted string. */
const SORT_ON = {
  name: (r: SolutionView) => r.solution.name,
  composition: (r: SolutionView) => r.items.length,
};

const EMPTY_FACTS: SolutionFacts = {
  typeIds: [], listTotal: 0, unpriced: 0, prices: {},
  missing: { listPrice: 0, floorPrice: 0, minPrice: 0 },
};

export function SolutionRoster({
  summaryReads,
  initialSolutionId,
  solutions,
  products,
  facts,
  marketsBySolution,
  types,
  currency,
  canWrite,
  canConfigureProducts = false,
  onMove,
  onStatus,
  onDelete,
}: SolutionRosterProps) {
  const { CATALOG_ERROR, CATALOG_TEXT, DATA_TABLE_LABELS, ROW_OPS, TABLE_TOOLBAR_TEXT, MARKET_STRATEGY_TEXT, PLANNING_WORKSPACE_TEXT: W, DOMAIN_LABEL } =
    useMessages();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [detailId, setDetailId] = useState<string | null>(initialSolutionId ?? null);
  const detail = solutions.find((row) => row.solution.id === detailId);
  const factsOf = (r: SolutionView) => facts[r.solution.id] ?? EMPTY_FACTS;
  const sorted = useTableSort<SolutionView>([], {
    ...SORT_ON,
    total: (r: SolutionView) => factsOf(r).prices.listPrice ?? null,
  });
  const [view, setView] = useCollectionView("cards");
  // Full names, 软件产品-基础软件 (incr/0100).
  const typeName = new Map(types.map((t) => [t.id, typeLabel(types, t.id)?.name ?? t.name]));
  const { toast } = useToast();

  /* 工具行. 适用场景 is in the search alongside the name and code, and that
     is the point of putting a box here at all: the scenario is free text
     somebody says to a customer, so "找一个讲得通零售连锁的方案" is a lookup
     nobody can do by scanning a name column.

     产品类型 IS THE FILTER (owner, 2026-09-29: the same control as the
     product catalogue's): a solution matches when it contains a product of
     that type. Status is still not one - it is the split between the two
     tables, and a dropdown re-answering the headings changes nothing. */
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const summary = useSummaryFilter();
  const selectSummary = (value: string) => { setQuery(""); setTypeFilter(""); summary.select(value); };
  const narrowed = query.trim() !== "" || typeFilter !== "" || summary.value !== "all";
  const match = (r: (typeof solutions)[number]) => {
    const historical = r.solution.status === "retired";
    if (summary.value === "history" ? !historical : historical) return false;
    const standard = r.items.filter(i=>!i.optional);
    const unready = !standard.length || standard.some(i=>!products.some(p=>p.id === i.productId)) || !facts[r.solution.id] || factsOf(r).missing.listPrice > 0;
    if (summary.value === "unready" && !unready || summary.value === "ready" && unready) return false;
    if (summary.value === "covered" && !r.items.some(i=>products.some(p=>p.id === i.productId))) return false;
    if (typeFilter !== "") {
      // A 一级类 matches a solution carrying any of its 二级类 (incr/0100).
      const family = typeFamily(types, typeFilter);
      if (!factsOf(r).typeIds.some((id) => family.has(id))) return false;
    }
    const q = query.trim().toLowerCase();
    if (q === "") return true;
    const sol = r.solution;
    return [sol.name, sol.solutionCode, sol.scenario ?? "", sol.summary ?? ""].some(
      (v) => v.toLowerCase().includes(q),
    );
  };

  const shown = solutions.filter(match);
  useXiaoyuPageState({query:query.slice(0,160),type:typeFilter,view});
  const live = shown.filter((s) => s.solution.status !== "retired");
  const retired = shown.filter((s) => s.solution.status === "retired");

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

  const columns = [
    {
      id: "name",
      sortable: true,
      header: CATALOG_TEXT.colName,
      cell: (r: SolutionView) => (
        <CollectionTitleCell
          title={<Button type="button" size="md" variant="ghost" data-control-size="preserve" className={`${links.textLink} ${links.titleButton} h-auto min-h-0 max-w-full border-0 justify-start truncate p-0 hover:bg-transparent`} onClick={() => setDetailId(r.solution.id)}>{r.solution.name}</Button>}
          description={r.solution.solutionCode}
          tooltip={`${r.solution.name} - ${CATALOG_TEXT.solutionDetailsHint}`}
        />
      ),
    },
    {
      id: "types",
      header: CATALOG_TEXT.solutionContents,
      align: "left" as const,
      track: "category" as const,
      cell: (r: SolutionView) => <CoveredTypes ids={factsOf(r).typeIds} names={typeName} />,
    },
    {
      id: "composition",
      sortable: true,
      header: CATALOG_TEXT.colComposition,
      track: "composition" as const,
      cell: (r: SolutionView) => (
        <span className="tabular-nums">
          {CATALOG_TEXT.compositionCount(
            r.items.filter((item) => !item.optional).length,
            r.items.filter((item) => item.optional).length,
          )}
        </span>
      ),
    },
    {
      id: "unit",
      header: CATALOG_TEXT.colUnitPrice,
      track: "unit" as const,
      cell: () => (
        <Tooltip>
          <TooltipTrigger asChild>
            <span tabIndex={0}>{CATALOG_TEXT.solutionUnit}</span>
          </TooltipTrigger>
          <TooltipContent>{CATALOG_TEXT.solutionUnitHint}</TooltipContent>
        </Tooltip>
      ),
    },
    {
      id: "total",
      header: `${CATALOG_TEXT.productPrices} (${currency})`,
      align: "center" as const,
      sortable: true,
      track: "price" as const,
      cell: (r: SolutionView) => (
        <ProductPriceValues price={factsOf(r).prices} missing={factsOf(r).missing} currency={currency} />
      ),
    },
    {
      id: "status",
      header: CATALOG_TEXT.colStatus,
      track: "state" as const,
      cell: (r: SolutionView) =>
        r.solution.status === "retired" ? (
          <Tag>{CATALOG_TEXT.typeRetiredBadge}</Tag>
        ) : (
          <StatusBadge tone="success">{CATALOG_TEXT.typeEffectiveBadge}</StatusBadge>
        ),
    },
  ];

  // Every reader can open details; write actions retain their original gate.
  const rowActions = (row: SolutionView) => {
    const group = solutions.filter(({ solution }) => solution.status === row.solution.status);
    return (
      <RowActions
        disabled={pending}
        items={[
          { id: "details", label: ROW_OPS.details(CATALOG_TEXT.solutionNoun),
            onSelect: () => setDetailId(row.solution.id) },
          ...(canWrite ? [
              {
                id: "edit",
                label: ROW_OPS.configure(CATALOG_TEXT.solutionNoun),
                onSelect: () => {
                  window.location.href = `/solution/new?id=${encodeURIComponent(row.solution.id)}`;
                },
              },
              {
                id: "status",
                label:
                  row.solution.status === "retired"
                    ? CATALOG_TEXT.solutionReinstate
                    : CATALOG_TEXT.solutionRetire,
                onSelect: () =>
                  run(
                    onStatus(
                      row.solution.id,
                      row.solution.status === "retired" ? "active" : "retired",
                    ),
                  ),
              },
              ...moveItems(ROW_OPS, group.findIndex(({ solution }) => solution.id === row.solution.id), group.length, (d) => run(onMove(row.solution.id, d))),
              {
                id: "delete",
                label: ROW_OPS.remove(CATALOG_TEXT.solutionNoun),
                danger: true as const,
                separatorBefore: true,
                confirm: {
                  verb: ROW_OPS.remove(CATALOG_TEXT.solutionNoun),
                  target: row.solution.name,
                  consequence: CATALOG_TEXT.solutionDeleteConsequence,
                  onConfirm: () => run(onDelete(row.solution.id)),
                },
              },
          ] : []),
        ]}
      />
    );
  };

  // Use the DS table's own horizontal scroll when the pane is narrow.
  const table = (rows: readonly SolutionView[], retiredGroup = false) => (
      <CollectionTable
        labels={DATA_TABLE_LABELS}
        indexStart={1}
        rowKey={(r: SolutionView) => r.solution.id}
        rows={[...sorted.sortRows(rows)]}
        sort={sorted.sort}
        onSortChange={sorted.onSortChange}
        columns={columns}
        rowActions={rowActions}
        empty={
          narrowed ? (
            <EmptyState
              title={TABLE_TOOLBAR_TEXT.noMatch}
              description={TABLE_TOOLBAR_TEXT.noMatchWhy}
            />
          ) : (
            <EmptyState
              title={retiredGroup ? CATALOG_TEXT.noRetiredSolutions : CATALOG_TEXT.noSolutions}
              description={retiredGroup ? undefined : CATALOG_TEXT.rosterSolutionWhy}
            />
          )
        }
      />
  );

  const render = (rows: readonly SolutionView[]) => view === "list" ? table(rows)
    : !rows.length ? <CardsEmpty narrowed={narrowed} title={CATALOG_TEXT.noSolutions}
      description={CATALOG_TEXT.rosterSolutionWhy} />
    : <div className="flex flex-col gap-lg">{sorted.sortRows(rows).map((row) => {
      const { solution, items } = row;
      const productReferences = [...new Set(items.map(item=>item.productId))].flatMap(id=>{
        const product=products.find(p=>p.id===id);
        return product ? [{id:product.id,name:product.name,icon:"cube" as const}] : [];
      });
      const standardCount = items.filter(it => !it.optional).length;
      const optionalCount = items.filter(it => it.optional).length;
      const markets = marketsBySolution[solution.id] ?? [];
      const pricing = factsOf(row);
      return <MarketOfferingCard key={solution.id} kind="solution" name={solution.name} number={solution.solutionCode}
        metadata={<LibraryCardPublishedDate date={solution.firstPublishedAt ?? null}/>}
        titleTags={<>
          <Tag>{CATALOG_TEXT.standardProductCount(standardCount)}</Tag>
          {optionalCount > 0 ? <Tag>{CATALOG_TEXT.optionalProductCount(optionalCount)}</Tag> : null}
        </>}
        status={<StatusBadge tone="success">{CATALOG_TEXT.typeEffectiveBadge}</StatusBadge>}
        actions={rowActions(row)} onOpen={() => setDetailId(solution.id)}
        summary={<>
          <LibraryCardField icon="lightbulb" label={CATALOG_TEXT.solutionSummary}><p className={`line-clamp-2 ${solution.summary ? "" : "text-muted-foreground"}`} title={solution.summary || undefined}>{solution.summary || CATALOG_TEXT.noScenario}</p></LibraryCardField>
          <LibraryCardField icon="ticket" label={CATALOG_TEXT.colScenario}><p className={`line-clamp-2 ${solution.scenario ? "" : "text-muted-foreground"}`} title={solution.scenario || undefined}>{solution.scenario || CATALOG_TEXT.noScenario}</p></LibraryCardField>
          <div data-solution-card-markets><LibraryCardField icon="target" label={MARKET_STRATEGY_TEXT.targetMarketsTitle}>
            {markets.length ? <StrategyReferenceSummary rows={markets.map(m=>({...m,icon:"globe" as const,href:`/segment/${encodeURIComponent(m.id)}`}))} label={MARKET_STRATEGY_TEXT.targetMarketsTitle} href={`/solution?solution=${encodeURIComponent(solution.id)}`} kind="solution-markets"/>
              : <span className="text-muted-foreground">-</span>}
          </LibraryCardField></div>
        </>}
        context={<SolutionCardPrices price={pricing.prices} missing={pricing.missing} currency={currency}/>}
        facts={<div data-solution-card-products>
          <LibraryCardField icon="cube" label={CATALOG_TEXT.colComposition}>
            {productReferences.length ? <StrategyReferenceSummary rows={productReferences} label={CATALOG_TEXT.colComposition} href={`/solution?solution=${encodeURIComponent(solution.id)}`} kind="solution-products"/>
              : <span className="text-muted-foreground">-</span>}
          </LibraryCardField>
        </div>}
      />;
    })}</div>;

  return (
    <>
      <ModuleHeadline moduleKey="solution"
        description={<SolutionModuleSummary input={[solutions, products, facts, !!summaryReads?.prices && !!summaryReads?.policy, !!summaryReads?.solutions]} filter={summary.value} onFilter={selectSummary}/>}
        pageActions={{more:<RowActions label={W.pageActions(DOMAIN_LABEL.solution)} items={[
          {id:"products",label:DOMAIN_LABEL.catalog,icon:"cube",onSelect:()=>router.push("/catalog")},
          ...(canConfigureProducts?[{id:"settings",label:W.systemSettings,icon:"settings" as const,separatorBefore:true,onSelect:()=>router.push("/admin/product")}]:[]),
        ]}/>}}
        help={<><p>{CATALOG_TEXT.rosterSolutionWhy}</p><p>{CATALOG_TEXT.solutionPricesHint}</p></>}
        create={canWrite ? { href: "/solution/new", label: CATALOG_TEXT.newSolutionEntry } : undefined} />
      {detail ? <SolutionDetails view={detail} products={products} facts={factsOf(detail)} currency={currency}
        onClose={() => setDetailId(null)} /> : null}
      <CollectionToolbar
        id="solutions"
        title={CATALOG_TEXT.solutionRoster}
        icon="list-checks"
        mode={{ value: view, onChange: setView }}
        count={shown.length}
        search={
          <SearchSlot>
            <Input
              type="search"
              className="w-full"
              value={query}
              placeholder={CATALOG_TEXT.solutionSearchHint}
              aria-label={TABLE_TOOLBAR_TEXT.searchLabel}
              onChange={(e) => setQuery(e.target.value)}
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
      {live.length || !retired.length ? render(live) : null}
      <CollectionHistory id="solutions-retired" title={CATALOG_TEXT.rosterSolutionRetired} count={retired.length} mode={view}
        revealMatches={narrowed && !live.length}>
        {table(retired, true)}
      </CollectionHistory>
    </>
  );
}

/** 涵盖产品类型: the types' names, in the vocabulary's order the page gave. */
function CoveredTypes({
  ids,
  names,
}: {
  readonly ids: readonly string[];
  readonly names: ReadonlyMap<string, string>;
}) {
  if (ids.length === 0) return <span className="text-muted-foreground">-</span>;
  return (
    <span className="flex flex-wrap gap-x-xs gap-y-2xs">
      {ids.map((id) => (
        <span key={id} className="max-w-full truncate" title={names.get(id)}>
          {names.get(id) ?? ""}
        </span>
      ))}
    </span>
  );
}
