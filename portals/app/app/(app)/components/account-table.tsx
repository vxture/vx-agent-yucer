"use client";
import { useXiaoyuPageState } from "./use-xiaoyu-page-state";

import { DataTable, FilterBar, ActionMenu } from "./business-controls";

import { MemberName } from "../lib/member-names";
import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  EmptyState,
  Input,
  NativeSelect,
  Icon,
  useListPagination,
  useToast,
  type DataTableColumn,
  type FilterBarView,
} from "@vxture/design-ui";

import { FilterSlot, PaginationFooter, SearchSlot, useTableSort } from "./table-fittings";
import { filterAccounts, type HealthBand } from "../lib/account-list-filter";
import type { AccountRecord } from "../../domains/account/store";
import type { AccountOverviewSummary } from "../../domains/account/overview-read";
import type { AccountOverviewRecency } from "../../domains/account/overview-recency";
import { ContactPreview } from "./contact-preview";
import { AccountOpportunityPreview } from "./account-opportunity-preview";
import { AccountCondition, AccountStatus } from "./account-condition";
import { ACCOUNT_ROW_ACTION_COPY, ACCOUNT_SORT_COPY } from "../lib/account-overview-copy";
import { OPPORTUNITY_ICON } from "../lib/business-icons";
import { recomputeAccountHealth } from "../account/actions";

import { useLocale, useMessages } from "../lib/i18n/provider";
import { LevelMedal } from "./tag";
import { AccountDeleteDialog, type AccountDeleteProps } from "./account-delete-dialog";
import styles from "./account-overview.module.css";
// The account list's table.
//
// It lives in a CLIENT component because DataTableColumn.cell is a function,
// and a function cannot cross the server/client boundary - React refuses to
// serialise it. Building these columns in the page (a server component) threw
// "Functions cannot be passed directly to Client Components" at render time,
// which `next build` never caught because the page is force-dynamic and is
// therefore never prerendered.
//
// The page keeps the gates and the data fetch; only the rendering moved.
//
// IT HAD NO ACTION COLUMN, so this page carried zero buttons and a customer
// could be read but never acted on - while recomputeAccountHealth sat wired in
// account/actions.ts. The convention everywhere else in this product is a
// PINNED last column with one trigger, and it applies here for the same reason
// it applies there: a wide table scrolls its own actions out of reach, and a
// row of buttons per row is a wall of chrome.

export interface AccountTableProps {
  readonly rows: readonly AccountRecord[];
  /**
   * Accounts where nobody has reached the economic buyer.
   *
   * A SET rather than a flag per row, because the fact comes from the
   * judgement feed and not from the account record - and passing it as a set
   * keeps the roster's own type from growing a field the account service does
   * not own. Empty when the reader's tier cannot see contact chains, which is
   * why an absent id means "not established", never "reached".
   */
  readonly buyerUnreachable?: ReadonlySet<string>;
  /**
   * 状态标签, DERIVED from the facts (YC-021 L5) - never the stored
   * `account.status`, which nothing writes after creation. Null when the
   * derivation could not be read: the tag is left out rather than showing a
   * label that may be years stale.
   */
  readonly statusOf: ReadonlyMap<string, string> | null;
  /** False when the member may read accounts but not recompute them. */
  readonly canRecompute?: boolean;
  readonly actionAccess?: Readonly<{ edit: boolean; contact: boolean; deal: boolean; record: boolean; visit: boolean }>;
  /** 删除客户 in the row menu. Absent = no delete control at all; present but
   *  `canDelete` false = shown disabled with the reason (a menu that changes
   *  with the viewer teaches nobody what the product can do). */
  readonly canDelete?: boolean;
  readonly remove?: AccountDeleteProps;
  /** Authorized aggregates; an absent read is unknown, never a zero. */
  readonly overview?: ReadonlyMap<string, AccountOverviewSummary>;
  readonly recentContactOf?: ReadonlyMap<string, AccountOverviewRecency>;
  readonly asOf: string;
  /** 客户级别 per account (name + medal), resolved on the page from the
   *  importance scheme - the same source as the customer page's 级别 coin.
   *  Absent = no badge and no 级别 filter, never a guessed level. */
  readonly levelOf?: ReadonlyMap<string, { readonly name: string; readonly medal: "gold" | "silver" | "bronze" }>;
}

/* 排序取值: what each sortable column ORDERS ON, which is not always what
   it renders - a badge sorts on the score inside it, a money cell on the raw
   amount rather than its formatted string. */
export function AccountTable({
  rows,
  canRecompute = true,
  actionAccess,
  overview,
  recentContactOf,
  asOf,
  buyerUnreachable,
  statusOf,
  levelOf,
  canDelete = false,
  remove,
}: AccountTableProps) {
  const { ACCOUNT_DELETE_TEXT, ACCOUNT_TEXT, ACCOUNT_OVERVIEW_TEXT: O, DATA_TABLE_LABELS, DS_LABELS, TABLE_TOOLBAR_TEXT } =
    useMessages();
  const sortText = ACCOUNT_SORT_COPY[useLocale()];
  const actionText = ACCOUNT_ROW_ACTION_COPY[useLocale()];
  const [deleting, setDeleting] = useState<AccountRecord | null>(null);
  const props = { remove, canDelete };
  const router = useRouter();
  const { toast } = useToast();
  const [view, setView] = useState<FilterBarView>("list");
  const sortOn = useMemo(() => ({
    name: (r: AccountRecord) => r.name,
    health: (r: AccountRecord) => r.healthScore,
    recent: (r: AccountRecord) => {
      const value = recentContactOf?.get(r.id);
      return value?.state === "ready" && value.at ? new Date(value.at).getTime() : null;
    },
    opportunities: (r: AccountRecord) => {
      const value = overview?.get(r.id)?.opportunities;
      return value?.state === "ready" ? value.open : null;
    },
  }), [overview, recentContactOf]);
  const sorted = useTableSort(rows, sortOn, { columnId: "health", direction: "asc" });
  // 工具行 (module rebuild, 2026-09-27): 98 customers used to sit on one page
  // with no way to look one up.
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState("");
  const [health, setHealth] = useState<HealthBand | "">("");
  const filtering = query !== "" || level !== "" || health !== "";
  useXiaoyuPageState({query:query.slice(0,160),level,health,view,sort:sorted.sort ? `${sorted.sort.columnId}:${sorted.sort.direction}` : "health:asc"});
  const visible = useMemo(() => filterAccounts(rows, { query, level, health }, levelOf), [rows, query, level, health, levelOf]);
  const ordered = useMemo(() => sorted.sortRows(visible), [sorted, visible]);
  const pagination = useListPagination(ordered, 20);
  // By rank - the medal is the rank (gold = 1) - so 战略级 leads the filter.
  const MEDAL_ORDER = { gold: 0, silver: 1, bronze: 2 } as const;
  const levelsPresent = useMemo(
    () =>
      [...new Map([...(levelOf?.values() ?? [])].map((l) => [l.name, MEDAL_ORDER[l.medal]] as const))]
        .sort((a, b) => a[1] - b[1])
        .map(([name]) => name),
    [levelOf],
  );
  const [pending, start] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);

  function recompute(id: string, name: string) {
    setBusyId(id);
    start(async () => {
      const r = await recomputeAccountHealth(id);
      setBusyId(null);
      // The new number is announced rather than left for the reader to spot in
      // a re-rendered table: the whole point of asking was to learn what it
      // became, and a row that quietly changes colour does not answer that.
      toast(
        r.ok
          ? {
              tone: "success",
              title: ACCOUNT_TEXT.recomputedTitle,
              description: ACCOUNT_TEXT.recomputedOn(name, r.score ?? null),
            }
          : {
              tone: "danger",
              title: ACCOUNT_TEXT.recomputeFailed,
              description: r.error ?? "",
            },
      );
    });
  }

  function actions(row: AccountRecord) {
    return (
      <ActionMenu
        label={DS_LABELS.actionMenu}
        disabled={pending && busyId === row.id}
        items={[
          {
            id: "open",
            label: ACCOUNT_TEXT.openAccount,
            icon: "arrow-right",
            onSelect: () => router.push(`/account/${row.id}`),
          },
          {
            id: "edit",
            label: actionText.edit,
            icon: "edit",
            disabled: !actionAccess?.edit,
            hint: !actionAccess?.edit ? actionText.editDenied : undefined,
            onSelect: () => router.push(`/account/${row.id}?edit=basics`),
          },
          {
            id: "owner",
            label: actionText.owner,
            icon: "user",
            disabled: !actionAccess?.edit,
            hint: !actionAccess?.edit ? actionText.editDenied : undefined,
            onSelect: () => router.push(`/account/${row.id}?edit=owner`),
          },
          {
            id: "tier",
            label: actionText.tier,
            icon: "target",
            disabled: !actionAccess?.edit,
            hint: !actionAccess?.edit ? actionText.editDenied : undefined,
            onSelect: () => router.push(`/account/${row.id}?edit=tier`),
          },
          {
            id: "contact",
            label: actionText.contact,
            icon: "users",
            separatorBefore: true,
            disabled: !actionAccess?.contact,
            hint: !actionAccess?.contact ? actionText.contactDenied : undefined,
            onSelect: () => router.push(`/contact/new?account=${encodeURIComponent(row.id)}&back=/account`),
          },
          {
            id: "deal",
            label: actionText.deal,
            icon: OPPORTUNITY_ICON,
            disabled: !actionAccess?.deal,
            hint: !actionAccess?.deal ? actionText.dealDenied : undefined,
            onSelect: () => router.push(`/pipeline/new?account=${encodeURIComponent(row.id)}`),
          },
          {
            id: "record",
            label: actionText.record,
            icon: "clipboard",
            disabled: !actionAccess?.record,
            hint: !actionAccess?.record ? actionText.recordDenied : undefined,
            onSelect: () => router.push(`/capture?account=${encodeURIComponent(row.id)}&back=/account`),
          },
          {
            id: "visit",
            label: actionText.visit,
            icon: "calendar",
            disabled: !actionAccess?.visit,
            hint: !actionAccess?.visit ? actionText.visitDenied : undefined,
            onSelect: () => router.push(`/copilot?visit=new&account=${encodeURIComponent(row.id)}`),
          },
          {
            id: "recompute",
            label: ACCOUNT_TEXT.recompute,
            icon: "refresh",
            separatorBefore: true,
            // Present and disabled rather than absent: a menu whose contents
            // change with the viewer teaches nobody what the product can do.
            disabled: !canRecompute,
            hint: canRecompute
              ? ACCOUNT_TEXT.recomputeHint
              : ACCOUNT_TEXT.recomputeDenied,
            onSelect: () => recompute(row.id, row.name),
          },
          ...(props.remove
            ? [
                {
                  id: "delete",
                  label: ACCOUNT_DELETE_TEXT.menu,
                  icon: "trash" as const,
                  danger: true as const,
                  // The item only OPENS the confirmation (which checks what is on
                  // the customer first), so the menu has nothing more to ask.
                  confirmExempt: "opens its own confirmation dialog, which reads the customer's records first",
                  separatorBefore: true,
                  disabled: !props.canDelete,
                  hint: props.canDelete ? undefined : ACCOUNT_TEXT.recomputeDenied,
                  onSelect: () => setDeleting(row),
                },
              ]
            : []),
        ]}
      />
    );
  }

  function identity(row: AccountRecord) {
    const level = levelOf?.get(row.id);
    const location = [...new Set([row.province, row.region].filter(Boolean))].join(" / ");
    return <div className={styles.identity} data-with-level={Boolean(level)}>
      <div className={styles.nameRow}>
        {level ? <LevelMedal medal={level.medal} label={ACCOUNT_TEXT.levelOf(level.name)} /> : null}
        <Link href={`/account/${row.id}`} className={styles.name}>{row.name}</Link>
        <AccountStatus status={statusOf?.get(row.id)} score={row.healthScore}/>
      </div>
      <div className={styles.identityFacts}>
        <span>{row.accountNo}</span>
        <span aria-label={O.industry}>{row.industry?.trim() || "-"}</span>
        {location ? <span className={styles.location}><Icon name="map-pin" size="xs" aria-hidden="true"/>{location}</span> : null}
      </div>
    </div>;
  }

  function contacts(row: AccountRecord) {
    const summary = overview?.get(row.id)?.contacts;
    return <div className={styles.contacts}>
      <ContactPreview accountId={row.id} summary={summary ?? { state: "unavailable" }} layout="overview"/>
    </div>;
  }

  function owner(row: AccountRecord) {
    return <div className={styles.owner}>
      {row.ownerSub ? <MemberName sub={row.ownerSub}/> : <span className={styles.muted}>{ACCOUNT_TEXT.ownerNone}</span>}
    </div>;
  }

  function condition(row: AccountRecord) {
    return <AccountCondition status={statusOf?.get(row.id)} score={row.healthScore}
      buyerUnreachable={buyerUnreachable?.has(row.id) ?? false} recency={recentContactOf?.get(row.id)} asOf={asOf}/>;
  }

  const columns: readonly DataTableColumn<AccountRecord>[] = [
    { id: "name", sortable: true, align: "left", header: ACCOUNT_TEXT.columnName, cell: identity },
    { id: "contacts", align: "center", width: "lg", header: O.columnContacts, cell: contacts },
    { id: "opportunities", align: "center", width: "md", header: O.columnOpportunities,
      cell: row => <div className={styles.opportunities}><AccountOpportunityPreview accountId={row.id} summary={overview?.get(row.id)?.opportunities}/></div> },
    { id: "owner", align: "center", width: "sm", header: ACCOUNT_TEXT.columnOwner, cell: owner },
    { id: "condition", align: "center", width: "lg", header: O.columnCondition, cell: condition },
  ];

  return (
    <>
      {/* The tool row: what this list looks like, and how many are in it.
          FilterBar owns the arrangement, so the page does not invent a second
          toolbar grammar. */}
      <FilterBar
        heading={{ title: TABLE_TOOLBAR_TEXT.accounts, icon: "list-checks" }}
        view={view}
        onViewChange={setView}
        count={filtering ? TABLE_TOOLBAR_TEXT.filteredCount(visible.length, rows.length) : ACCOUNT_TEXT.rowCount(rows.length)}
        search={
          <SearchSlot>
            <Input
              type="search"
              className="w-full"
              value={query}
              placeholder={ACCOUNT_TEXT.searchHint}
              aria-label={TABLE_TOOLBAR_TEXT.searchLabel}
              onChange={(e) => {
                setQuery(e.target.value);
                pagination.resetPage();
              }}
            />
          </SearchSlot>
        }
        onReset={
          filtering
            ? () => {
                setQuery("");
                setLevel("");
                setHealth("");
                pagination.resetPage();
              }
            : undefined
        }
        resetLabel={TABLE_TOOLBAR_TEXT.resetFilters}
      >
        <FilterSlot width="w-[11rem]">
          <NativeSelect aria-label={sortText.label} aria-description={sortText.basis} title={sortText.basis} value={sorted.sort ? `${sorted.sort.columnId}:${sorted.sort.direction}` : "health:asc"} onChange={e => {
            const [columnId, direction] = e.target.value.split(":");
            sorted.onSortChange({ columnId, direction: direction === "desc" ? "desc" : "asc" });
            pagination.resetPage();
          }}>
            {sortText.options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
          </NativeSelect>
        </FilterSlot>
        {levelsPresent.length > 0 ? (
          <FilterSlot width="w-[7rem]">
            <NativeSelect value={level} aria-label={ACCOUNT_TEXT.filterLevel} onChange={(e) => { setLevel(e.target.value); pagination.resetPage(); }}>
              <option value="">{ACCOUNT_TEXT.filterAllLevels}</option>
              {levelsPresent.map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </NativeSelect>
          </FilterSlot>
        ) : null}
        <FilterSlot width="w-[7rem]">
          <NativeSelect value={health} aria-label={ACCOUNT_TEXT.filterHealth} onChange={(e) => { setHealth(e.target.value as HealthBand | ""); pagination.resetPage(); }}>
            <option value="">{ACCOUNT_TEXT.filterAllHealth}</option>
            {(["good", "warn", "bad", "unscored"] as const).map((b) => (
              <option key={b} value={b}>{ACCOUNT_TEXT.healthBand[b]}</option>
            ))}
          </NativeSelect>
        </FilterSlot>
      </FilterBar>

      {/* ONLY THE TABLE IS IN A CARD, not the section: the section is a heading
          and its tools, the card is the surface the rows sit on. */}
        {visible.length === 0 ? (
          <EmptyState title={rows.length ? TABLE_TOOLBAR_TEXT.noMatch : ACCOUNT_TEXT.emptyTitle} description={rows.length ? TABLE_TOOLBAR_TEXT.noMatchWhy : ACCOUNT_TEXT.emptyDescription} />
        ) : view === "list" ? (
          <DataTable
            className={styles.table}
            labels={DATA_TABLE_LABELS}
            indexStart={pagination.indexStart}
            columns={columns}
            rows={[...pagination.pageRows]}
            sort={sorted.sort}
            onSortChange={(s) => {
              sorted.onSortChange(s);
              pagination.resetPage();
            }}
            rowKey={(row) => row.id}
            rowActions={actions}
          />
        ) : (
          <div className={styles.cards}>
            {pagination.pageRows.map(row => <article key={row.id} className={styles.card}>
              <header className={styles.cardHeader}>{identity(row)}{actions(row)}</header>
              <dl className={styles.cardFields}>
                <div><dt>{O.columnContacts}</dt><dd>{contacts(row)}</dd></div>
                <div><dt>{O.columnOpportunities}</dt><dd><AccountOpportunityPreview accountId={row.id} summary={overview?.get(row.id)?.opportunities}/></dd></div>
                <div><dt>{ACCOUNT_TEXT.columnOwner}</dt><dd>{owner(row)}</dd></div>
                <div><dt>{O.columnCondition}</dt><dd>{condition(row)}</dd></div>
              </dl>
            </article>)}
          </div>
        )}
      {visible.length > 0 ? (
        <PaginationFooter pagination={pagination} total={rows.length} filteredTotal={filtering ? visible.length : undefined} />
      ) : null}
      {remove && deleting ? (
        <AccountDeleteDialog
          accountId={deleting.id}
          name={deleting.name}
          open
          onOpenChange={(o) => {
            if (!o) setDeleting(null);
          }}
          onFootprint={remove.onFootprint}
          onDelete={remove.onDelete}
        />
      ) : null}
    </>
  );
}
