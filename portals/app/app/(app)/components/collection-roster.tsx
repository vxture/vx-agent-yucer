"use client";

import { Section } from "./help-section";
import { DataTable, FilterBar } from "./business-controls";

import { useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import {
  Button,
  Card,
  CardContent,
  EmptyState,
  Field,
  FieldDescription,
  FieldLabel,
  Input,
  NativeSelect,
  StatusBadge,
  TableTitleCell,
  useToast,
} from "@vxture/design-ui";
import { DialogForm } from "./dialog-form";
import { useLocale, useMessages } from "../lib/i18n/provider";
import {
  FilterSlot,
  RowActions,
  SearchSlot,
  useTableSort,
} from "./table-fittings";
import { allowedRevenueMoves, type RevenueStatus } from "../../domains/delivery/lib/revenue";

// Collection roster - the catalogue module pattern, applied to the collections
// schedule.
//
// TWO SECTIONS. What is still owed is this month's work; what is settled or
// written off is the record. The old single table carried both and let a
// terminal row sit between two live ones.
//
// THE MENU OFFERS EXACTLY THE LEGAL MOVES, read from the machine's own map.
// Listing all five statuses and letting the rule layer refuse four would teach
// people the product says no for reasons they cannot predict. A terminal row
// keeps the column with an empty, disabled trigger (the fittings ruling):
// money that arrived did arrive, and a write-off is reversed by a new schedule
// rather than by editing this row.
//
// SETTLING ASKS FOR THE AMOUNT IN A DIALOG, not a browser prompt. The rule
// layer refuses without it (actual_amount_required) and is right to: assuming
// the planned amount arrived would report money nobody has. What changed is
// the asking - `window.prompt` is not a DS element, cannot be styled, cannot
// say why it is asking, and validates nothing until the round trip.

export interface CollectionRow {
  readonly id: string;
  readonly projectId: string;
  readonly projectName: string;
  readonly sequence: number;
  readonly status: RevenueStatus;
  /** Date-derived display status must never grant a persisted state transition. */
  readonly recordedStatus?: RevenueStatus;
  readonly plannedAmount: number;
  readonly actualAmount: number | null;
  readonly currency: string;
  readonly dueAt: string | null;
}

export interface CollectionRosterProps {
  readonly rows: readonly CollectionRow[];
  readonly canWrite: boolean;
  readonly onMove: (input: {
    projectId: string;
    instalmentId: string;
    to: string;
    actualAmount?: number;
    currency?: string;
  }) => Promise<{ ok: boolean; status?: string; error?: string }>;
  /** Take a still-planned instalment off the plan. Present = offered. */
  readonly onDelete?: (projectId: string, instalmentId: string) => Promise<{ ok: boolean; error?: string }>;
}

/* Sort accessors: what each sortable column orders on, not always what its cell
   renders - a money cell sorts on the raw amount, not its formatted string. */
const SORT_ON = {
  project: (r: CollectionRow) => r.projectName,
  planned: (r: CollectionRow) => r.plannedAmount,
  actual: (r: CollectionRow) => r.actualAmount,
};

export function CollectionRoster({ rows, canWrite, onMove, onDelete }: CollectionRosterProps) {
  const {
    DELIVERY_TEXT,
    DATA_TABLE_LABELS,
    DS_LABELS,
    REVENUE_ERROR,
    REVENUE_STATUS_LABEL,
    TABLE_TOOLBAR_TEXT,
  } = useMessages();
  const locale = useLocale();
  const sorted = useTableSort<CollectionRow>([], SORT_ON);
  const { toast } = useToast();
  const [pending, start] = useTransition();
  // One settlement dialog is shared across both tables.
  // across both tables: the keys are instalment ids.
  const [settling, setSettling] = useState<CollectionRow | null>(null);
  const [amount, setAmount] = useState("");
  // One query across both tables, as on delivery: somebody chasing one
  // instalment by project name does not know whether it has settled yet.
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  /* Searches the PROJECT NAME only, which is the one free-text field the row
     shows. The instalment has no name of its own, only its project sequence,
     and the sequence is shown with the project identity. */
  const match = (r: CollectionRow) => {
    const q = query.trim().toLowerCase();
    return (
      (q === "" || r.projectName.toLowerCase().includes(q)) &&
      (statusFilter === "" || r.status === statusFilter)
    );
  };
  const narrowed = query.trim() !== "" || statusFilter !== "";

  const isClosed = (r: CollectionRow) =>
    r.status === "settled" || r.status === "written_off";
  /* Denominators use the unfiltered rows: "2 / 9" is only true if the 9
     never saw the filter. */
  const openTotal = rows.filter((r) => !isClosed(r)).length;
  const closedTotal = rows.filter(isClosed).length;

  const filtered = rows.filter(match);
  const open = filtered.filter((r) => !isClosed(r));
  const closed = filtered.filter(isClosed);

  const tone = (s: RevenueStatus) =>
    s === "settled" ? "success" : s === "overdue" ? "danger" : s === "written_off" ? "neutral" : "info";

  const move = (row: CollectionRow, to: string, actualAmount?: number) =>
    start(() => {
      void onMove({
        projectId: row.projectId,
        instalmentId: row.id,
        to,
        actualAmount,
        currency: row.currency,
      }).then((r) => {
        if (!r.ok) {
          toast({ tone: "danger", title: REVENUE_ERROR[r.error ?? "denied"] ?? r.error ?? "" });
          return;
        }
        setSettling(null);
        toast({
          tone: "success",
          title: DELIVERY_TEXT.moved(
            (REVENUE_STATUS_LABEL as Record<string, string>)[r.status ?? ""] ?? r.status ?? "",
          ),
        });
      });
    });

  const columns = [
    {
      id: "project",
      sortable: true,
      header: DELIVERY_TEXT.colProject,
      cell: (r: CollectionRow) => (
        <Link href={`/delivery?project=${encodeURIComponent(r.projectId)}`} className="block min-w-0 hover:text-primary-text">
          <TableTitleCell title={r.projectName}
            description={DELIVERY_TEXT.instalmentSeq(r.sequence)} tooltip={r.projectName} />
        </Link>
      ),
    },
    {
      id: "planned",
      header: DELIVERY_TEXT.colPlanned,
      // DS numeric columns provide right alignment and tabular digits.
      sortable: true,
      align: "money" as const,
      cell: (r: CollectionRow) => `${r.currency} ${r.plannedAmount.toLocaleString(locale)}`,
    },
    {
      id: "actual",
      header: DELIVERY_TEXT.colActual,
      // A short payment is shown as short rather than rounded away: the gap
      // between planned and received is the number this table is for.
      sortable: true,
      align: "money" as const,
      cell: (r: CollectionRow) =>
        r.actualAmount == null ? (
          <span className="text-muted-foreground">-</span>
        ) : (
          <span
            className={
              r.actualAmount < r.plannedAmount ? "text-(color:--warning-text)" : undefined
            }
          >
            {r.currency} {r.actualAmount.toLocaleString(locale)}
          </span>
        ),
    },
    {
      id: "due",
      header: DELIVERY_TEXT.colDueStatus,
      // DUE OVER STATUS IN ONE CELL, the shape the delivery table settled on:
      // "eight days late, and marked overdue" is ONE reading, and splitting it
      // across two columns made the reader assemble it - while costing a
      // column the project name needed (it was down to 72px).
      //
      // HOW LATE, NOT WHEN. A collections table's whole subject is money that
      // has not arrived, and a bare 2026-08-29 makes every reader subtract
      // today's date in their head - while the dock beside it was already
      // saying "8 days overdue" (owner, 2026-09-06). Terminal rows keep the
      // plain date: a settled instalment's due date is history, not a clock.
      cell: (r: CollectionRow) => {
        const settledRow = r.status === "settled" || r.status === "written_off";
        const late =
          r.dueAt === null
            ? null
            : Math.floor((Date.now() - Date.parse(`${r.dueAt}T00:00:00Z`)) / 86_400_000);
        const clock =
          r.dueAt === null ? (
            <span className="text-muted-foreground text-body-small">{DELIVERY_TEXT.noDueDate}</span>
          ) : settledRow ? (
            <span className="text-muted-foreground tabular-nums text-body-small">{r.dueAt}</span>
          ) : (late ?? 0) > 0 ? (
            <span className="text-destructive-text font-semibold tabular-nums text-body-small">
              {DELIVERY_TEXT.overdueBy(late ?? 0)}
            </span>
          ) : (
            <span className="text-foreground tabular-nums text-body-small">
              {DELIVERY_TEXT.dueIn(-(late ?? 0))}
            </span>
          );
        return (
          <span className="inline-flex items-center gap-sm whitespace-nowrap">
            {clock}
            <StatusBadge tone={tone(r.status)}>
              {REVENUE_STATUS_LABEL[r.status] ?? r.status}
            </StatusBadge>
          </span>
        );
      },
    },
  ];

  /* THE KEY ACTION IS OUT IN THE OPEN, the rest behind the dots - the shape
     the renewal table settled on. Registering payment is what people come here to
     do; leaving it two clicks deep inside a menu costs the page's purpose. The
     dots keep the FULL set beside it, so nothing is reachable only through the
     shortcut. */
  const rowActions = (row: CollectionRow) => {
    const recordedStatus = row.recordedStatus ?? row.status;
    const canSettle = canWrite && allowedRevenueMoves(recordedStatus).includes("settled");
    return (
      <span className="flex items-center justify-end gap-2xs">
        {canSettle ? (
          <Button
            size="md"
            variant="secondary"
            disabled={pending}
            onClick={() => {
              setAmount(String(row.plannedAmount));
              setSettling(row);
            }}
          >
            {DELIVERY_TEXT.settleShort}
          </Button>
        ) : null}
        <RowActions
      disabled={pending}
      items={
        !canWrite
          ? []
          : [
              ...allowedRevenueMoves(recordedStatus).map((to) => ({
                id: to,
                label: `${DELIVERY_TEXT.moveTo} ${REVENUE_STATUS_LABEL[to] ?? to}`,
                onSelect: () => {
                  if (to === "settled") {
                    setAmount(String(row.plannedAmount));
                    setSettling(row);
                    return;
                  }
                  move(row, to);
                },
              })),
              // A mistaken row that was only ever a plan can be taken off it.
              ...(onDelete && recordedStatus === "planned"
                ? [
                    {
                      id: "delete",
                      label: DELIVERY_TEXT.instalmentDelete,
                      icon: "trash" as const,
                      danger: true as const,
                      separatorBefore: true,
                      confirm: {
                        verb: DELIVERY_TEXT.instalmentDelete,
                        target: `${row.projectName} #${row.sequence}`,
                        consequence: DELIVERY_TEXT.instalmentDeleteConsequence,
                        titleTemplate: DS_LABELS.confirmTitleTemplate,
                        cancelLabel: DS_LABELS.confirmCancel,
                        pendingLabel: DS_LABELS.confirmPending,
                        onConfirm: () =>
                          start(() => {
                            void onDelete(row.projectId, row.id).then((r) => {
                              if (!r.ok) {
                                toast({ tone: "danger", title: REVENUE_ERROR[r.error ?? "denied"] ?? REVENUE_ERROR.denied ?? "" });
                              }
                            });
                          }),
                      },
                    },
                  ]
                : []),
            ]
      }
        />
      </span>
    );
  };

  /* THE FIXED COLUMNS ARE FIXED AND EVERYTHING ELSE IS DIVIDED EQUALLY
     (owner, 2026-09-06). Selection, index and actions carry a width; no other column
     does; table-fixed hands out the remainder in equal shares by itself. */
  const table = (list: readonly CollectionRow[], empty: ReactNode) => {
    return (
      <Card className="min-w-0 overflow-hidden">
        <CardContent className="p-0 [&_table]:table-fixed [&_thead_th:last-child]:w-[8rem]">
        <DataTable
          labels={DATA_TABLE_LABELS}
          indexStart={1}
          rowKey={(r: CollectionRow) => r.id}
          rows={[...sorted.sortRows(list)]}
          sort={sorted.sort}
          onSortChange={sorted.onSortChange}
          columns={columns}
          rowActions={rowActions}
          empty={empty}
        />
        </CardContent>
      </Card>
    );
  };

  const overdue = open.filter((r) => r.status === "overdue").length;

  return (
    <>
      <Section id="collections">
        <FilterBar
          heading={{ icon: "coins", title: DELIVERY_TEXT.rosterOpen, help: DELIVERY_TEXT.rosterOpenWhy }}
          scope={overdue > 0 ? (
            <StatusBadge tone="danger">{DELIVERY_TEXT.overdueCount(overdue)}</StatusBadge>
          ) : undefined}
          count={
            narrowed
              ? TABLE_TOOLBAR_TEXT.filteredCount(open.length, openTotal)
              : DELIVERY_TEXT.instalmentCount(open.length)
          }
          search={
            <SearchSlot>
              <Input
                type="search"
                className="w-full"
                value={query}
                placeholder={DELIVERY_TEXT.collectionSearchHint}
                aria-label={TABLE_TOOLBAR_TEXT.searchLabel}
                onChange={(e) => setQuery(e.target.value)}
              />
            </SearchSlot>
          }
          onReset={
            narrowed
              ? () => {
                  setQuery("");
                  setStatusFilter("");
                }
              : undefined
          }
          resetLabel={TABLE_TOOLBAR_TEXT.resetFilters}
        >
          <FilterSlot width="w-[9rem]">
            <NativeSelect
              value={statusFilter}
              aria-label={DELIVERY_TEXT.filterAllRevenueStatus}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">{DELIVERY_TEXT.filterAllRevenueStatus}</option>
              {Object.entries(REVENUE_STATUS_LABEL).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </NativeSelect>
          </FilterSlot>
        </FilterBar>

        {table(
          open,
          narrowed ? (
            <EmptyState
              title={TABLE_TOOLBAR_TEXT.noMatch}
              description={TABLE_TOOLBAR_TEXT.noMatchWhy}
            />
          ) : (
            <EmptyState
              title={DELIVERY_TEXT.noInstalments}
              description={DELIVERY_TEXT.collectionsWhy}
            />
          ),
        )}
      </Section>

      {/* Holds its place while narrowed even with nothing left in it - a
          section that vanishes under a keyword takes its own explanation with
          it (the delivery finding, 2026-09-07). */}
      {closed.length > 0 || (narrowed && closedTotal > 0) ? (
        <Section
          collapsible
          id="collections-closed"
          icon="file-text"
          title={DELIVERY_TEXT.rosterClosed}
          help={DELIVERY_TEXT.rosterClosedWhy}
          action={
            narrowed ? (
              <StatusBadge tone="info">{DELIVERY_TEXT.narrowedNote}</StatusBadge>
            ) : undefined
          }
        >
          {table(
            closed,
            narrowed ? (
              <EmptyState
                title={TABLE_TOOLBAR_TEXT.noMatch}
                description={TABLE_TOOLBAR_TEXT.noMatchWhy}
              />
            ) : (
              <EmptyState
                title={DELIVERY_TEXT.noInstalments}
                description={DELIVERY_TEXT.collectionsWhy}
              />
            ),
          )}
        </Section>
      ) : null}

      {settling ? (
        <DialogForm
          open
          onOpenChange={(o: boolean) => {
            if (!o) setSettling(null);
          }}
          title={DELIVERY_TEXT.settleTitle}
          submitLabel={DELIVERY_TEXT.settleConfirm}
          onSubmit={(e) => {
            e.preventDefault();
            const n = Number(amount);
            if (!Number.isFinite(n) || n < 0) return;
            move(settling, "settled", n);
          }}
        >
          <Field>
            <FieldLabel>{DELIVERY_TEXT.settleAmount}{" \u00b7 "}{settling.currency}</FieldLabel>
            <Input
              value={amount}
              inputMode="decimal"
              onChange={(e) => setAmount(e.target.value)}
            />
            {/* Said before the first attempt, not after the refusal. */}
            <FieldDescription>{DELIVERY_TEXT.settleAsk}</FieldDescription>
          </Field>
        </DialogForm>
      ) : null}
    </>
  );
}
