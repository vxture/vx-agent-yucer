"use client";

import { Section } from "./help-section";
import { DataTable, FilterBar } from "./business-controls";

import { MemberName } from "../lib/member-names";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition, type ReactNode } from "react";
import {
  EmptyState,
  Card,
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
import { worseThan, type ProjectHealth } from "../../domains/delivery/lib/delivery-stats";
import { projectProgress } from "../../domains/delivery/lib/progress";
import { DeliveryPlanFlow } from "./delivery-plan-flow";

// 交付清单 - the catalogue module's pattern, applied to projects.
//
// TWO SECTIONS. What is running is the work; delivered, closed and cancelled
// projects are the record. The old single table carried both, so a finished
// engagement sat between two live ones and the health column meant different
// things on adjacent rows.
//
// HEALTH OVER STATUS in one cell: "at risk, and still marked active" is one
// reading, and splitting it into two columns made the reader assemble it.
//
// THE DOWNGRADE IS MARKED ON THE ROW. When the derived reading is worse than
// the reported one, the cell says so - a green badge that is only the delivery
// team's own word, with no sign that the facts disagree, is the single thing
// this page exists to prevent.

// 项目进展 - the cell, at module scope rather than inside the roster.
//
// TWO FACTS, and the order is the reading: WHERE the project is, then how far
// that is through the plan (owner, 2026-09-06). The percentage alone says
// nothing about what happens next; the milestone name alone says nothing about
// how much is left.
//
// DERIVED, NOT ESTIMATED - see progress.ts. It counts the plan; it does not
// judge it.
function ProgressCell({ row }: { readonly row: DeliveryRow }) {
  const { DELIVERY_TEXT } = useMessages();
  const zh = useLocale() === "zh-CN";
  if (row.readState !== "ready") return <span className="text-muted-foreground text-body-small" title={row.readError ?? undefined}>
    {zh ? "\u8fdb\u5c55\u8bfb\u53d6\u4e0d\u53ef\u7528" : "Progress unavailable"}
  </span>;
  const p = projectProgress(row.milestones, row.status);

  if (p.unplanned && p.percent === 0) {
    return (
      <span className="text-(color:--warning-text) text-body-small">
        {DELIVERY_TEXT.progressNoPlan}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-sm whitespace-nowrap">
      {/* NO CURRENT MILESTONE HAS TWO CAUSES AND THEY ARE NOT THE SAME CLAIM.
          Either the plan was walked through, or the project closed with gates
          still open - in which case saying the plan is complete would assert
          something the milestones deny. The second case is a record-keeping
          gap, and showing it is how it gets closed. */}
      <span
        className={`truncate text-body-small ${p.planComplete ? "text-foreground" : "text-muted-foreground"}`}
      >
        {p.currentName ??
          (p.planComplete ? DELIVERY_TEXT.progressPlanDone : DELIVERY_TEXT.progressPlanOpen)}
      </span>
      <span className="text-muted-foreground tabular-nums text-body-small">{p.percent}%</span>
    </span>
  );
}

// The column's own accessor, hoisted for the same reason.
//
// An arrow that returns nothing but one component with props IS a component
// definition as far as the linter is concerned, and defining one inside the
// parent also hands DataTable a new function identity on every render. Naming
// it once here costs a line and settles both.
const progressCell = (r: DeliveryRow) => <ProgressCell row={r} />;

export interface DeliveryRow {
  readonly id: string;
  readonly name: string;
  readonly projectNo: string;
  readonly accountId: string;
  readonly accountName: string | null;
  readonly managerSub: string | null;
  readonly contractAmount: number | null;
  readonly currency: string;
  readonly status: string;
  readonly reported: ProjectHealth;
  readonly derived: ProjectHealth | null;
  readonly readState: "ready" | "unavailable";
  readonly readError: string | null;
  /** THE PROJECT'S OWN PLAN, carried on the row rather than listed beside it.
   * `(project, sequence)` is a milestone's identity in the DDL - it is a
   * MEMBER of a project, not an object in its own right - and the flat
   * cross-project table this replaced spent its first column repeating the
   * parent's name on every row (owner, 2026-09-06). */
  readonly milestones: readonly MilestoneRow[];
}

export interface MilestoneRow {
  readonly id: string;
  readonly sequence: number;
  readonly name: string;
  readonly status: string;
  readonly dueAt: string | null;
  readonly completedAt: string | null;
  /** incr/0032 - how far this gate has moved from what was committed, and
   * whether the customer has signed it off. Both come from the page, which is
   * where the rule that computes them lives. */
  readonly slippedDays: number | null;
  readonly acceptedBy: string | null;
  readonly changeCount: number;
  readonly lastChangeReason: string | null;
}

export interface DeliveryRosterProps {
  readonly rows: readonly DeliveryRow[];
  readonly initialProjectId?: string;
  readonly canWrite: boolean;
  /** Whether to offer the milestone form. Gated on delivery.milestone.upsert,
   * which is a different permission from the one that reconciles health. */
  readonly canPlan: boolean;
  readonly onReconcile: (
    id: string,
  ) => Promise<{ ok: boolean; changed?: boolean; error?: string }>;
  /** Call a project off. Present = offered; the rule layer refuses the rest. */
  readonly onCancel?: (id: string) => Promise<{ ok: boolean; error?: string }>;
}

/* 排序取值: what each sortable column ORDERS ON. Not always what the cell
   renders - a money cell sorts on the raw amount, not its formatted string. */
const SORT_ON = {
  name: (r: DeliveryRow) => r.name,
  contract: (r: DeliveryRow) => r.contractAmount,
};

export function DeliveryRoster({ rows, initialProjectId, canWrite, canPlan, onReconcile, onCancel }: DeliveryRosterProps) {
  const {
    DELIVERY_TEXT,
    DATA_TABLE_LABELS,
    DS_LABELS,
    PROJECT_ERROR,
    PROJECT_STATUS_LABEL,
    HEALTH_LABEL,
    TABLE_TOOLBAR_TEXT,
  } = useMessages();
  const zh = useLocale() === "zh-CN";
  const { toast } = useToast();
  const router = useRouter();
  const sorted = useTableSort<DeliveryRow>([], SORT_ON);
  const [pending, start] = useTransition();
  // 选择列 - one of the three standard fittings (table-fittings.tsx).
  // WHICH PLANS ARE OPEN. Controlled by the caller, as the DS requires when
  // expandedContent is used, because "expand everything" has to be pressable
  // from outside the table.
  const [expanded, setExpanded] = useState<readonly string[]>(initialProjectId ? [initialProjectId] : []);
  const [focusedProject, setFocusedProject] = useState(initialProjectId ?? "");
  useEffect(() => {
    setFocusedProject(initialProjectId ?? "");
    setExpanded(initialProjectId ? [initialProjectId] : []);
  }, [initialProjectId]);
  // 工具行的两个状态. Both tables read them: a keyword narrows the running and
  // the finished list at once, which is what somebody looking for ONE project
  // by name wants - they do not know, and should not have to know, which of
  // the two it ended up in.
  const [query, setQuery] = useState("");
  const [healthFilter, setHealthFilter] = useState("");

  /* WHAT THE BOX SEARCHES is what the row SHOWS - project name, project
     number, customer. Searching a field the table does not render produces a
     hit the reader cannot see the reason for. */
  const match = (r: DeliveryRow) => {
    if (focusedProject !== "" && r.id !== focusedProject) return false;
    const q = query.trim().toLowerCase();
    const hitQuery =
      q === "" ||
      [r.name, r.projectNo, r.accountName ?? ""].some((v) =>
        v.toLowerCase().includes(q),
      );
    /* 健康度 filters on the DERIVED reading, not the reported one: the
       question this filter answers is "which projects are actually in
       trouble", and the reported colour is a claim about that, not the
       answer. */
    return hitQuery && (healthFilter === "" || (healthFilter === "unavailable" ? r.derived === null : r.derived === healthFilter));
  };

  const filtered = rows.filter(match);
  const narrowed = query.trim() !== "" || healthFilter !== "" || focusedProject !== "";

  /* The UNFILTERED totals - the denominators of "3 / 12 条", and the test for
     whether an archive exists at all as opposed to having been narrowed to
     nothing. Read off `rows`, never off `filtered`, or the ratio would always
     be N / N. */
  const isFinished = (r: DeliveryRow) =>
    r.status === "delivered" || r.status === "closed" || r.status === "cancelled";
  const inFlight = rows.filter((r) => !isFinished(r)).length;
  const archived = rows.filter(isFinished).length;

  const running = filtered.filter((r) => !isFinished(r));
  const finished = filtered.filter(isFinished);

  const tone = (h: ProjectHealth) =>
    h === "red" ? "danger" : h === "amber" ? "warning" : "success";

  const columns = [
    {
      id: "name",
  sortable: true,
      header: DELIVERY_TEXT.columnNameAccount,
      cell: (r: DeliveryRow) => (
        /* The subtitle stays a LINK here - the customer is the one thing on
           this row that leads somewhere else, and the DS takes a node. An
           identifier is what the detail page is for; the customer name is
           what a reader scans this column for. */
        <TableTitleCell
          title={r.name}
          tooltip={r.name}
          description={
            <span className="flex min-w-0 items-center gap-sm">
              <Link href={`/account/${r.accountId}`} className="truncate hover:text-primary-text">
                {r.accountName ?? "-"}
              </Link>
              <span className="shrink-0 tabular-nums">{r.projectNo}</span>
            </span>
          }
        />
      ),
    },
    {
      id: "manager",
      header: DELIVERY_TEXT.columnManager,
      // A raw subject, marked as one - dressing a machine string as a person
      // is how a UUID ends up in front of someone who then does not chase it.
      cell: (r: DeliveryRow) =>
        r.managerSub ? (
          <span className="flex min-w-0 justify-center text-body"><MemberName sub={r.managerSub} /></span>
        ) : (
          <span className="text-muted-foreground text-body-small">{DELIVERY_TEXT.managerNone}</span>
        ),
    },
    {
      id: "health",
      header: DELIVERY_TEXT.columnHealthStatus,
      cell: (r: DeliveryRow) => r.derived === null ? (
        <span className="flex flex-col items-start gap-2xs" title={r.readError ?? undefined}>
          <StatusBadge tone="warning">{zh ? "\u8bfb\u53d6\u4e0d\u53ef\u7528" : "Unavailable"}</StatusBadge>
          <span className="text-muted-foreground text-body-small">{PROJECT_STATUS_LABEL[r.status] ?? r.status}</span>
        </span>
      ) : (
        <span className="flex flex-col items-start gap-2xs">
          <StatusBadge tone={tone(r.derived)}>
            {HEALTH_LABEL[r.derived] ?? r.derived}
          </StatusBadge>
          {worseThan(r.derived, r.reported) ? (
            <span className="text-(color:--warning-text) text-body-small">
              {DELIVERY_TEXT.reportedAs(HEALTH_LABEL[r.reported] ?? r.reported)}
            </span>
          ) : (
            <span className="text-muted-foreground text-body-small">
              {PROJECT_STATUS_LABEL[r.status] ?? r.status}
            </span>
          )}
        </span>
      ),
    },
    {
      id: "progress",
      header: DELIVERY_TEXT.columnProgress,
      // TWO FACTS, and the order is the reading: WHERE the project is, then
      // how far that is through the plan (owner, 2026-09-06). The percentage
      // alone says nothing about what happens next; the milestone name alone
      // says nothing about how much is left.
      //
      // DERIVED, NOT ESTIMATED - see progress.ts. It counts the plan; it does
      // not judge it.
      cell: progressCell,
    },
    {
      id: "contract",
      header: DELIVERY_TEXT.columnContract,
      // 金额列走 DS 的 numeric 档（design-ui 8.0.0）：右对齐 + 一档右内
      // 边距 + tabular-nums。本地那个 MoneyCell 就是手搓的同一件事。
      sortable: true,
      align: "money" as const,
      cell: (r: DeliveryRow) => formatMoney(r.contractAmount, r.currency),
    },
  ];

  const rowActions = (row: DeliveryRow) => (
    <RowActions
      disabled={pending}
      items={
        [
          // A MILESTONE BELONGS TO ONE PROJECT, so creating one is a row
          // operation (owner, 2026-09-06). In the section header it was a
          // page-level action whose form then had to ask which project - a
          // question the reader had already answered by clicking somewhere.
          // The row carries the answer in its href.
          ...(canPlan
            ? [
                {
                  id: "plan",
                  label: DELIVERY_TEXT.newMilestoneEntry,
                  onSelect: () => {
                    window.location.href = `/delivery/new?project=${encodeURIComponent(row.id)}`;
                  },
                },
              ]
            : []),
          ...(!canWrite
            ? []
            : [
              {
                id: "edit",
                separatorBefore: canPlan,
                label: DELIVERY_TEXT.editProject,
                icon: "edit" as const,
                disabled: ["delivered", "closed", "cancelled"].includes(row.status),
                onSelect: () => {
                  window.location.href = `/delivery/project?id=${encodeURIComponent(row.id)}`;
                },
              },
              {
                id: "reconcile",
                separatorBefore: canPlan,
                label: DELIVERY_TEXT.reconcile,
                icon: "refresh" as const,
                hint: DELIVERY_TEXT.reconcileHint,
                onSelect: () =>
                  start(() => {
                    void onReconcile(row.id).then((r) => {
                      if (!r.ok) {
                        toast({
                          tone: "danger",
                          title: PROJECT_ERROR[r.error ?? "denied"] ?? PROJECT_ERROR.not_found,
                        });
                        return;
                      }
                      // THREE OUTCOMES, THREE MESSAGES. Saying "recomputed"
                      // for all of them would hide the one that matters: the
                      // report and the rows agreed, which is a different fact
                      // from having just corrected a misreport.
                      toast({
                        tone: r.changed ? "success" : "info",
                        title: r.changed
                          ? DELIVERY_TEXT.reconciledChanged
                          : DELIVERY_TEXT.reconciledSame,
                      });
                    });
                  }),
              },
              ...(onCancel && ["planning", "active", "on_hold"].includes(row.status)
                ? [
                    {
                      id: "cancel",
                      label: DELIVERY_TEXT.cancelProject,
                      icon: "x" as const,
                      danger: true as const,
                      separatorBefore: true,
                      confirm: {
                        verb: DELIVERY_TEXT.cancelProject,
                        target: row.name,
                        consequence: DELIVERY_TEXT.cancelProjectConsequence,
                        titleTemplate: DS_LABELS.confirmTitleTemplate,
                        cancelLabel: DS_LABELS.confirmCancel,
                        pendingLabel: DS_LABELS.confirmPending,
                        onConfirm: () =>
                          start(() => {
                            void onCancel(row.id).then((r) => {
                              toast(
                                r.ok
                                  ? { tone: "success", title: DELIVERY_TEXT.projectCancelled }
                                  : { tone: "danger", title: PROJECT_ERROR[r.error ?? "denied"] ?? PROJECT_ERROR.denied ?? "" },
                              );
                              if (r.ok) router.refresh();
                            });
                          }),
                      },
                    },
                  ]
                : []),
            ]),
        ]
      }
    />
  );

  /* THE PLAN SITS UNDER THE PROJECT IT BELONGS TO (owner, 2026-09-06).
     A milestone is a member of a project - `(project, sequence)` is its
     identity - and it is also the EVIDENCE for the health reading on the row
     above it: deriveProjectHealth reads milestone status, and one `missed`
     overrides a manager's reported green. A verdict and its evidence belong
     on the same screen, which is the same rule the assistant panel follows.
     The DS's own expandedContent note says this beats opening a page for a
     belongs-to relationship, and leadingSpacer is what aligns the nested
     table's row head with the parent's.

     Returning null for a project with no milestones is deliberate: the DS
     then draws no chevron at all, rather than a chevron that opens nothing.

     IT OPENS AS A FLOW, NOT A TABLE (owner ruling). A plan is a sequence, and
     a table makes the reader rebuild that order in their head - see
     delivery-plan-flow.tsx. */
  const expandedContent = (row: DeliveryRow) => {
    if (row.readState !== "ready") return <p className="p-lg text-body-small text-(color:--warning-text)">{row.readError ?? (zh ? "\u8ba1\u5212\u8bfb\u53d6\u4e0d\u53ef\u7528" : "Plan unavailable")}</p>;
    if (row.milestones.length > 0) return <DeliveryPlanFlow nodes={row.milestones} />;
    return row.id === focusedProject ? <p className="p-lg text-body-small text-muted-foreground">{DELIVERY_TEXT.progressNoPlan}</p> : null;
  };

  /* THE FIXED COLUMNS ARE FIXED AND EVERYTHING ELSE IS DIVIDED EQUALLY
     (owner, 2026-09-06). 选择 / 序号 / 操作 carry a width and no other column
     does; table-fixed hands out the remainder in equal shares by itself. */
  const table = (list: readonly DeliveryRow[], empty: ReactNode) => {
    return (
      <Card
        className="min-w-0 overflow-hidden [&_table]:table-fixed [&_table]:min-w-[52rem]"
      >
        <DataTable
          labels={DATA_TABLE_LABELS}
          indexStart={1}
          rowKey={(r: DeliveryRow) => r.id}
          rows={[...sorted.sortRows(list)]}
          sort={sorted.sort}
          onSortChange={sorted.onSortChange}
          columns={columns}
          rowActions={rowActions}
          expandedContent={expandedContent}
          expandedKeys={expanded}
          onExpandedChange={setExpanded}
          empty={empty}
        />
      </Card>
    );
  };

  return (
    <>
      <Section
        id="delivery"
      >
        {/* ONE TOOL ROW FOR BOTH TABLES, and it lives with the running one
            because that is the list people work. A keyword narrows the
            archive below at the same time - somebody hunting one project by
            name does not know which of the two it ended up in, and should not
            have to guess before typing. The archive says so itself rather
            than narrowing silently: its own heading carries the note. */}
        <FilterBar
          heading={{ icon: "package", title: DELIVERY_TEXT.rosterRunning, help: DELIVERY_TEXT.rosterRunningWhy }}
          count={
            narrowed
              ? TABLE_TOOLBAR_TEXT.filteredCount(running.length, inFlight)
              : DELIVERY_TEXT.rowCount(running.length)
          }
          notice={focusedProject ? <StatusBadge tone="info">{zh ? "\u5f53\u524d\u9879\u76ee" : "Selected project"}</StatusBadge> : undefined}
          search={
            <SearchSlot>
              <Input
                type="search"
                className="w-full"
                value={query}
                placeholder={DELIVERY_TEXT.searchHint}
                aria-label={TABLE_TOOLBAR_TEXT.searchLabel}
                onChange={(e) => setQuery(e.target.value)}
              />
            </SearchSlot>
          }
          onReset={
            narrowed
              ? () => {
                  setQuery("");
                  setHealthFilter("");
                  setFocusedProject("");
                  if (focusedProject) router.replace("/delivery", { scroll: false });
                }
              : undefined
          }
          resetLabel={TABLE_TOOLBAR_TEXT.resetFilters}
        >
          <FilterSlot>
            <NativeSelect
              value={healthFilter}
              aria-label={DELIVERY_TEXT.filterAllHealth}
              onChange={(e) => setHealthFilter(e.target.value)}
            >
              <option value="">{DELIVERY_TEXT.filterAllHealth}</option>
              {Object.entries(HEALTH_LABEL).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
              <option value="unavailable">{zh ? "\u8bfb\u53d6\u4e0d\u53ef\u7528" : "Unavailable"}</option>
            </NativeSelect>
          </FilterSlot>
        </FilterBar>

        {table(
          running,
          /* A NARROWED EMPTY LIST IS NOT AN EMPTY LIST. "还没有交付项目" under
             an active keyword is simply false, and it sends the reader to
             create a project that already exists. */
          narrowed ? (
            <EmptyState
              title={TABLE_TOOLBAR_TEXT.noMatch}
              description={TABLE_TOOLBAR_TEXT.noMatchWhy}
            />
          ) : (
            <EmptyState title={DELIVERY_TEXT.noProjects} description={DELIVERY_TEXT.description} />
          ),
        )}
      </Section>

      {/* STAYS ON SCREEN WHILE NARROWED even with nothing in it. Gating on
          `finished.length` alone made the archive disappear outright the
          moment a keyword matched none of it - and the note explaining why
          went with it, so the reader saw a section vanish and nothing said a
          search had done it (measured, 2026-09-07). */}
      {finished.length > 0 || (narrowed && archived > 0) ? (
        <Section
          collapsible
          id="delivery-finished"
          icon="file-text"
          title={DELIVERY_TEXT.rosterFinished}
          help={DELIVERY_TEXT.rosterFinishedWhy}
          /* Says out loud that a control in the section ABOVE is narrowing
             this one. Without it the archive quietly loses rows and nothing
             on screen explains where they went. */
          action={
            narrowed ? (
              <StatusBadge tone="info">{DELIVERY_TEXT.narrowedNote}</StatusBadge>
            ) : undefined
          }
        >
          {table(
            finished,
            narrowed ? (
              <EmptyState
                title={TABLE_TOOLBAR_TEXT.noMatch}
                description={TABLE_TOOLBAR_TEXT.noMatchWhy}
              />
            ) : (
              <EmptyState
                title={DELIVERY_TEXT.noProjects}
                description={DELIVERY_TEXT.description}
              />
            ),
          )}
        </Section>
      ) : null}
    </>
  );
}
