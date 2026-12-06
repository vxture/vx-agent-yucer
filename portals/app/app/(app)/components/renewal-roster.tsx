"use client";

import { Section } from "./help-section";
import { DataTable, FilterBar } from "./business-controls";

import { useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import {
  Button,
  Card,
  EmptyState,
  Input,
  NativeSelect,
  StatusBadge,
  TableTitleCell,
  useToast,
} from "@vxture/design-ui";
import { formatMoney } from "../lib/view-model";
import { useLocale, useMessages } from "../lib/i18n/provider";
import {
  FilterSlot,
  RowActions,
  SearchSlot,
  useTableSort,
} from "./table-fittings";

// 续约清单 - the catalogue module's pattern, applied to renewals.
//
// TWO SECTIONS, and the split is the page's argument. What is DUE is this
// quarter's work; what is NOT is kept because one of its reasons is a defect:
// `no_end_date` on a subscription means the term will never come round on any
// screen. The old single table carried both with a verdict column, which put
// a data gap and a healthy renewal on the same line of sight.
//
// A PROPOSAL, NEVER A WRITE. Opening a renewal is a commercial approach to a
// customer - ADR-003 at its sharpest - so it is a row operation a person takes
// one customer at a time. There is deliberately no bulk equivalent: a "renew
// everything" control would approach a dozen customers on one click.
//
// THE RISK COLUMN READS THE DERIVED HEALTH, not the one the delivery team
// reported. A green report next to an overdue instalment is precisely the case
// where the reported answer is the wrong one to act on.

export interface RenewalRow {
  readonly projectId: string;
  readonly projectNo: string;
  readonly projectName: string;
  readonly accountId: string;
  readonly accountName: string | null;
  readonly deadlineAt: string | null;
  /** Negative once the term has lapsed, which is when it matters most. */
  readonly daysToEnd: number | null;
  readonly amount: number | null;
  readonly currency: string;
  readonly risk: "low" | "watch" | null;
  /** Why it is not due, when it is not. */
  readonly notDueReason: string | null;
  /** L4 batch two: the contract the date came from, null = the project's own. */
  readonly anchorContractNo: string | null;
}

export interface RenewalRosterProps {
  readonly rows: readonly RenewalRow[];
  readonly canOpen: boolean;
  readonly onOpen: (input: {
    projectId: string;
  }) => Promise<{ ok: boolean; error?: string }>;
}

/* 排序取值: what each sortable column ORDERS ON. Not always what the cell
   renders - a money cell sorts on the raw amount, not its formatted string. */
const SORT_ON = {
  project: (r: RenewalRow) => r.projectName,
  amount: (r: RenewalRow) => r.amount,
};

export function RenewalRoster({ rows, canOpen, onOpen }: RenewalRosterProps) {
  const { DATA_TABLE_LABELS, RENEWAL_TEXT, RENEWAL_ERROR, TABLE_TOOLBAR_TEXT } =
    useMessages();
  const zh = useLocale() === "zh-CN";
  const [pending, startTransition] = useTransition();
  // 选择列 - one of the three standard fittings (table-fittings.tsx). One state
  // across both tables: the keys are project ids.
  const sorted = useTableSort<RenewalRow>([], SORT_ON);
  const { toast } = useToast();

  /* 工具行. Searches the project's name and number - the only free-text
     fields the row shows. The 风险 filter is the second axis because 续约风险
     is the reason this page exists: "which of these is likely to churn" is
     the question, and it is the only closed-set column on the table. */
  const [query, setQuery] = useState("");
  const [riskFilter, setRiskFilter] = useState("");
  const match = (r: RenewalRow) => {
    const q = query.trim().toLowerCase();
    const hit =
      q === "" ||
      r.projectName.toLowerCase().includes(q) ||
      r.projectNo.toLowerCase().includes(q) ||
      (r.accountName ?? "").toLowerCase().includes(q);
    /* "无评级" is a real answer, not an absent one: a renewal nobody has
       assessed is exactly what somebody auditing coverage wants to list. */
    const risk =
      riskFilter === "" ||
      (riskFilter === "__none__" ? r.risk === null : r.risk === riskFilter);
    return hit && risk;
  };
  const narrowed = query.trim() !== "" || riskFilter !== "";

  const dueTotal = rows.filter((r) => r.notDueReason === null).length;
  const notDueTotal = rows.filter((r) => r.notDueReason !== null).length;

  const shown = rows.filter(match);
  const due = shown.filter((r) => r.notDueReason === null);
  const notDue = shown.filter((r) => r.notDueReason !== null);

  const run = (p: Promise<{ ok: boolean; error?: string }>) =>
    startTransition(() => {
      void p.then((r) => {
        if (r.ok) return;
        toast({
          tone: "danger",
          title: RENEWAL_ERROR[r.error ?? "denied"] ?? RENEWAL_ERROR.denied,
        });
      });
    });

  const endsCell = (r: RenewalRow) =>
    r.daysToEnd === null ? (
      <span className="text-muted-foreground text-body-small">{RENEWAL_TEXT.noEndDate}</span>
    ) : r.daysToEnd < 0 ? (
      // A LAPSED TERM IS NOT "-12 days left". Saying it the other way round
      // is what makes it read as the most urgent row rather than the
      // furthest-away one.
      //
      // COLOUR, NOT A BADGE. The badge measured 105px against a 64px
      // content box and spilled into the amount beside it; what carries
      // the urgency is the wording and the red, not the chrome around
      // them, so the chrome is what goes (measured 2026-09-06).
      <span className="text-destructive-text text-body-small font-semibold tabular-nums">
        {/* A contract's date is its NOTICE deadline: past it, the term is
          still running - "lapsed" would say the contract ended. */}
        {r.anchorContractNo ? RENEWAL_TEXT.noticePassed(-r.daysToEnd) : RENEWAL_TEXT.lapsed(-r.daysToEnd)}
      </span>
    ) : (
      <span className="text-foreground text-body-small tabular-nums">
        {r.anchorContractNo ? RENEWAL_TEXT.noticeIn(r.daysToEnd) : RENEWAL_TEXT.dueIn(r.daysToEnd)}
      </span>
    );

  const columns = [
    {
      id: "project",
  sortable: true,
      header: RENEWAL_TEXT.colProject,
      cell: (r: RenewalRow) => (
        <TableTitleCell
          title={<Link href={`/delivery?project=${encodeURIComponent(r.projectId)}`} className="hover:text-primary-text">{r.projectName}</Link>}
          description={<span className="flex min-w-0 items-center gap-sm">
            <Link href={`/account/${r.accountId}`} className="truncate hover:text-primary-text">{r.accountName ?? "-"}</Link>
            <span className="shrink-0 tabular-nums">{r.projectNo}</span>
          </span>}
          tooltip={r.projectName}
        />
      ),
    },
    {
      id: "ends",
      header: zh ? "\u7eed\u7ea6\u8282\u70b9" : "Renewal deadline",
      width: "sm" as const,
      cell: (r: RenewalRow) => (
        <span className="flex min-w-0 flex-col items-start gap-2xs">
          {endsCell(r)}
          {/* WHERE THE DATE CAME FROM (§9.1). A contract's date is its notice
              deadline, a project's is its end - the same number means two
              different things, so it never appears without its source. */}
          <span className="text-muted-foreground text-body-small">
            {r.deadlineAt ? <span className="mr-xs tabular-nums">{r.deadlineAt}</span> : null}
            {r.anchorContractNo ? RENEWAL_TEXT.anchorContract(r.anchorContractNo) : RENEWAL_TEXT.anchorProject}
          </span>
        </span>
      ),
    },
    {
      id: "amount",
      header: RENEWAL_TEXT.colAmount,
      width: "sm" as const,
      // 资金列：右对齐 + 右侧留白 (owner, 2026-09-06). 7rem column leaves an
      // 金额列走 DS 的 numeric 档（design-ui 8.0.0）。手量出来的那个 0.7rem 右
      // 内边距不再需要——DS 自己给一档，整列宽度一致由表格布局保证。
      // WHAT LAST TERM WAS WORTH, carried forward unchanged. What the next one
      // is worth is a negotiation, and seeding it with an invented uplift puts
      // a number nobody chose in front of a customer.
      sortable: true,
      align: "money" as const,
      cell: (r: RenewalRow) => (
        <span className="text-foreground text-body tabular-nums">{formatMoney(r.amount, r.currency)}</span>
      ),
    },
  ];

  /* 商机分析 - the DUE table's column (owner, 2026-09-06), between the money
     and the action columns.

     WHAT IT CARRIES IS THE READ THE RULE ALREADY MAKES: `assessRenewal`
     grades a due renewal 低风险 or 需关注 from the project's DERIVED delivery
     health, not from what the delivery team reported - a green report next to
     an overdue instalment is precisely the case where the reported answer is
     the wrong one to act on. So this column says whether the renewal in front
     of you is a straightforward one, and 需关注 means look at the delivery
     before the approach.

     It is not a second dock. The dock says the same thing in a sentence with
     its evidence and offers the act; this is the one-glance version, in the
     row it belongs to. */
  const analysisColumn = {
    id: "analysis",
    header: zh ? "\u4ea4\u4ed8\u98ce\u9669" : "Delivery risk",
    // COLOUR, NOT A BADGE - the same call the lapsed cell makes. 交付有隐忧
    // inside badge chrome measures about 94px against the 56px content box
    // this table can spare; the wording and the colour are what carry the
    // reading, so the chrome is what goes.
    cell: (r: RenewalRow) => (
      <span
        className={`text-body-small ${
          r.risk === "watch" ? "text-(color:--warning-text) font-semibold" : "text-muted-foreground"
        }`}
      >
        {RENEWAL_TEXT.risk[r.risk ?? "low"] ?? ""}
      </span>
    ),
  };

  /* 结论 IS THE NOT-DUE TABLE'S COLUMN, and only its own. Measured against the
     616px this shell actually gives the main column: seven columns at the
     width their contents need come to about 50px more than there is, which is
     what produced both the crowding and the horizontal scrollbar (owner,
     2026-09-06). In 待续约 this column only ever held a risk badge, and the
     dock now states that same risk in a sentence with its evidence; in 暂不
     到期 it carries the REASON, which exists nowhere else on the page. So the
     column follows the information rather than the layout. */
  const verdictColumn = {
    id: "verdict",
    header: RENEWAL_TEXT.colVerdict,
    cell: (r: RenewalRow) =>
      r.notDueReason ? (
        <span className="text-muted-foreground text-body-small">
          {RENEWAL_TEXT.notDue[r.notDueReason] ?? r.notDueReason}
        </span>
      ) : (
        <StatusBadge tone={r.risk === "watch" ? "warning" : "success"}>
          {RENEWAL_TEXT.risk[r.risk ?? "low"] ?? ""}
        </StatusBadge>
      ),
  };

  /* THE KEY ACTION IS OUT IN THE OPEN, the rest is behind the dots - owner
     ruling, 2026-09-06. 开商机 is the one thing anybody comes to this page to
     do; making it a menu item behind an icon costs two clicks for the page's
     entire purpose. The dots stay beside it and hold the FULL set, so nothing
     is only reachable through the shortcut.

     THE MENU KEEPS 开商机 TOO, disabled with its reason rather than hidden.
     `notDue` already spells out why a row cannot be opened - too far out,
     already renewed, no end date - and a control that vanishes teaches
     nothing, which is the same call the price book's delete item makes. */
  const rowActions = (row: RenewalRow) => {
    const openable = canOpen && row.notDueReason === null;
    return (
      <span className="flex items-center justify-end gap-2xs">
        {openable ? (
          <Button
            size="md"
            variant="default"
            disabled={pending}
            onClick={() => run(onOpen({ projectId: row.projectId }))}
          >
            {RENEWAL_TEXT.open}
          </Button>
        ) : null}
        <RowActions
          disabled={pending}
          items={[
            {
              id: "open",
              label: RENEWAL_TEXT.open,
              disabled: !openable,
              hint: !canOpen
                ? RENEWAL_TEXT.denied
                : row.notDueReason
                  ? RENEWAL_TEXT.notDue[row.notDueReason]
                  : undefined,
              onSelect: () => run(onOpen({ projectId: row.projectId })),
            },
            {
              id: "delivery",
              label: RENEWAL_TEXT.viewDelivery,
              separatorBefore: true,
              onSelect: () => {
                window.location.href = `/delivery?project=${encodeURIComponent(row.projectId)}`;
              },
            },
          ]}
        />
      </span>
    );
  };

  /* GEOMETRY - the table FILLS the content area, and three columns do not
     move (owner, 2026-09-06: 在表格铺满的前提下，选择列、序号列、操作列定宽).

     THE EDGES ARE PINNED AND THE TEXT COLUMN IS AUTO, and both halves are
     needed. Under `table-fixed`, a specified width only holds while some
     column is left auto to absorb the slack: with every column pinned the
     surplus is shared out proportionally, and at 1920px a 1096px container
     stretched 选择 and 序号 from 56px to 100px and 操作 to 228px. The DS's
     "fixed" edge columns are only fixed when something else can give.

     NO min-width AND NO max-width. Both were tried and both broke the fill: a
     min-width put a scrollbar under a table with room, and a max-width left
     the right of the content area empty.

     AND THE CONTENT COLUMNS ARE PERCENTAGES, NOT rem. One auto column and the
     rest pinned does fill the width, but it fills it by giving the WHOLE
     surplus to that one column: the name swelled while the figures beside it
     stayed at their rem and read as narrow, crowded and wrapping (owner,
     2026-09-06). Percentages share the surplus in a fixed ratio instead, so
     the proportions hold at 616px and at 1096px alike, and the only columns
     that never move are the three that are supposed not to.

     THE LAYOUT RULE, and it is the whole rule: THE FIXED COLUMNS ARE FIXED
     AND EVERYTHING ELSE IS DIVIDED EQUALLY (owner, 2026-09-06). 选择 / 序号
     are 64px, the action column is 64px or the width its inline control needs,
     and no other column carries a width at all - `table-fixed` then gives the
     remainder out in equal shares. Nothing to tune per table, and it holds at
     any container width because the shares are computed from what is left.

     Three earlier attempts each broke it by pinning something extra: rem
     widths on every column (which made the "fixed" edges stretch, because
     nothing was left to absorb the slack), a percentage on the title (which
     gave that column a bigger share than the rest by construction), and rem
     pins on the right-hand columns (which starved the title down to 88px).

     The not-due table's action slot is the DS's own 64px: nothing is openable
     there, so there is no inline button to make room for - the column still
     holds its place with the dots, which is the fittings ruling. */
  const DUE_WIDTHS = "[&_thead_th:last-child]:w-[8rem]";

  const table = (list: readonly RenewalRow[], empty: ReactNode, due: boolean) => {
    return (
      <Card
        className={`min-w-0 overflow-hidden [&_table]:table-fixed [&_table]:min-w-[52rem] ${due ? DUE_WIDTHS : ""}`}
      >
        <DataTable
          labels={DATA_TABLE_LABELS}
          indexStart={1}
          rowKey={(r: RenewalRow) => r.projectId}
          rows={[...sorted.sortRows(list)]}
          sort={sorted.sort}
          onSortChange={sorted.onSortChange}
          columns={due ? [...columns, analysisColumn] : [...columns, verdictColumn]}
          rowActions={rowActions}
          empty={empty}
        />
      </Card>
    );
  };

  return (
    <>
      <Section
        id="renewal"
      >
        {/* One tool row for both tables; the 未到期 list below says on its own
            heading that this control is narrowing it. */}
        <FilterBar
          heading={{ icon: "calendar", title: RENEWAL_TEXT.rosterDue, help: RENEWAL_TEXT.rosterDueWhy }}
          count={
            narrowed
              ? TABLE_TOOLBAR_TEXT.filteredCount(due.length, dueTotal)
              : RENEWAL_TEXT.rowCount(due.length)
          }
          search={
            <SearchSlot>
              <Input
                type="search"
                className="w-full"
                value={query}
                placeholder={zh ? "\u9879\u76ee\u3001\u7f16\u53f7\u6216\u5ba2\u6237" : "Project, number or account"}
                aria-label={TABLE_TOOLBAR_TEXT.searchLabel}
                onChange={(e) => setQuery(e.target.value)}
              />
            </SearchSlot>
          }
          onReset={
            narrowed
              ? () => {
                  setQuery("");
                  setRiskFilter("");
                }
              : undefined
          }
          resetLabel={TABLE_TOOLBAR_TEXT.resetFilters}
        >
          <FilterSlot width="w-[9rem]">
            <NativeSelect
              value={riskFilter}
              aria-label={RENEWAL_TEXT.filterAllRisk}
              onChange={(e) => setRiskFilter(e.target.value)}
            >
              <option value="">{RENEWAL_TEXT.filterAllRisk}</option>
              <option value="low">{RENEWAL_TEXT.riskLow}</option>
              <option value="watch">{RENEWAL_TEXT.riskWatch}</option>
              <option value="__none__">{RENEWAL_TEXT.riskNone}</option>
            </NativeSelect>
          </FilterSlot>
        </FilterBar>

        {table(
          due,
          narrowed ? (
            <EmptyState
              title={TABLE_TOOLBAR_TEXT.noMatch}
              description={TABLE_TOOLBAR_TEXT.noMatchWhy}
            />
          ) : (
            <EmptyState title={RENEWAL_TEXT.none} description={RENEWAL_TEXT.noneWhy} />
          ),
          true,
        )}
        {!canOpen ? (
          <p className="text-muted-foreground mt-sm text-body-small">{RENEWAL_TEXT.denied}</p>
        ) : null}
      </Section>

      {/* Holds its place while narrowed rather than vanishing under a keyword
          and taking its own explanation with it. */}
      {notDue.length > 0 || (narrowed && notDueTotal > 0) ? (
        <Section
          collapsible
          id="renewal-not-due"
          icon="file-text"
          title={RENEWAL_TEXT.rosterNotDue}
          help={RENEWAL_TEXT.rosterNotDueWhy}
          action={
            narrowed ? (
              <StatusBadge tone="info">{RENEWAL_TEXT.narrowedNote}</StatusBadge>
            ) : undefined
          }
        >
          {table(
            notDue,
            narrowed ? (
              <EmptyState
                title={TABLE_TOOLBAR_TEXT.noMatch}
                description={TABLE_TOOLBAR_TEXT.noMatchWhy}
              />
            ) : (
              <EmptyState title={RENEWAL_TEXT.none} description={RENEWAL_TEXT.noneWhy} />
            ),
            false,
          )}
        </Section>
      ) : null}
    </>
  );
}
