"use client";

import { BusinessTooltipContent as TooltipContent } from "./business-tooltip";

import { DataTable, FilterBar, ActionMenu } from "./business-controls";

import { MemberName, useMemberName } from "../lib/member-names";
import { useMemo, useState } from "react";
import {
  EmptyState,
  Field,
  FieldDescription,
  FieldLabel,
  Input,
  ListCard,
  ListCardGrid,
  TableTitleCell,
  Tooltip,
  TooltipTrigger,
  useToast,
  type DataTableColumn,
  type FilterBarView,
} from "@vxture/design-ui";

import { RowActions, useTableSort } from "./table-fittings";
import { DialogForm } from "./dialog-form";
import type { AttainmentRow } from "../../domains/planning/service";
import type { TargetValue } from "../../domains/planning/lib/target";
import { formatMoney, formatPercent } from "../lib/view-model";

import { useMessages } from "../lib/i18n/provider";
import type { Dictionary } from "../lib/i18n/dictionary";
import { Tag } from "./tag";
// The attainment table. Client-side because DataTableColumn.cell is a function
// and functions do not cross the RSC boundary - see account-table.tsx.
//
// The column that matters is attainment, and the thing it must never do is
// render "no snapshot yet" as 0%. One means nobody has forecast this scope this
// period; the other means the period is going badly. Collapsing them makes an
// unset quota look like a missed one.

/**
 * What the row's quota is assigned TO.
 *
 * A territory rendered its `territoryId` - so the column read `terr_east`, a
 * code, when the territory table carries a `name` column and listTerritories is
 * a gated service the page can already call. The page resolves what it can and
 * passes a map in; anything unresolved falls back to the code rather than to a
 * blank, because a code a reader can look up beats an absence they cannot.
 */
function scopeLabel(
  row: AttainmentRow,
  names: ReadonlyMap<string, string>,
  nameOf: (sub: string | null | undefined) => string | null,
  PLANNING_TEXT: Dictionary["PLANNING_TEXT"],
): string {
  const t = row.target;
  if (t.scopeType === "workspace") return PLANNING_TEXT.scopeWorkspace;
  if (t.scopeType === "territory") {
    if (!t.territoryId) return PLANNING_TEXT.scopeUnnamed;
    return names.get(t.territoryId) ?? t.territoryId;
  }
  return (t.ownerSub ? nameOf(t.ownerSub) : null) ?? PLANNING_TEXT.scopeUnnamed;
}

export interface PlanningTableProps {
  readonly actions?: React.ReactNode;
  readonly context?: string;
  readonly rows: readonly AttainmentRow[];
  /** territoryId -> name, resolved on the page. Empty when unreadable. */
  readonly territoryNames?: ReadonlyMap<string, string>;
  /** False when the member may read targets but not move them. */
  readonly canUpdate?: boolean;
  readonly onUpdate?: (
    id: string,
    patch: { amount?: number; status?: string },
  ) => Promise<{ ok: boolean; error?: string }>;
  /** Draft targets only; the rule layer refuses the rest. */
  readonly onDelete?: (id: string) => Promise<{ ok: boolean; error?: string }>;
}

export function PlanningTable({
  rows,
  territoryNames,
  actions: tableActions,
  context,
  canUpdate = false,
  onUpdate,
  onDelete,
}: PlanningTableProps) {
  const {
    DATA_TABLE_LABELS,
    DS_LABELS,
    PLANNING_TEXT,
    TARGET_METRIC_LABEL,
    TARGET_STATUS_LABEL,
    TARGET_ERROR,
  } = useMessages();
  const nameOf = useMemberName();
  // The DS confirm outlets, passed together. Word order and full-width
  // punctuation are the caller's job since design-ui 5.0 made the fallback
  // neutral.
  const CONFIRM = {
    titleTemplate: DS_LABELS.confirmTitleTemplate,
    cancelLabel: DS_LABELS.confirmCancel,
    pendingLabel: DS_LABELS.confirmPending,
  };
  const [view, setView] = useState<FilterBarView>("list");
  // 调整 asks in a DS dialog (module rebuild, 2026-09-27) - it was a
  // window.prompt: not a DS element, unstyled, and it could not say which
  // target it was adjusting or validate before the round trip.
  const [adjusting, setAdjusting] = useState<AttainmentRow | null>(null);
  const [draft, setDraft] = useState("");
  const { toast } = useToast();

  // A refused update used to be discarded (`void onUpdate(...)`), so a rule
  // refusal - a closed target, a regressing status - looked exactly like
  // success: the menu closed and nothing moved. The row not changing was the
  // only signal, and it reads as "the product is broken", not "the rule said
  // no" (TD-010 sweep).
  function runUpdate(id: string, patch: Parameters<NonNullable<typeof onUpdate>>[1]) {
    if (!onUpdate) return;
    void onUpdate(id, patch).then((r) => {
      if (!r.ok) {
        toast({ tone: "danger", title: TARGET_ERROR[r.error ?? "denied"] ?? TARGET_ERROR.denied });
      }
    });
  }
  function runDelete(id: string) {
    if (!onDelete) return;
    void onDelete(id).then((r) => {
      if (!r.ok) {
        toast({ tone: "danger", title: TARGET_ERROR[r.error ?? "denied"] ?? TARGET_ERROR.denied });
      }
    });
  }
  const names = territoryNames ?? new Map<string, string>();

  /* 排序取值 lives INSIDE the component here, unlike the other tables: the
     scope column sorts on its rendered label, and that label needs both the
     territory names and the dictionary - neither of which exists at module
     scope. Memoised because the hook keys its comparator on this object. */
  const SORT_ON = useMemo(
    () => ({
      scope: (r: AttainmentRow) => scopeLabel(r, names, nameOf, PLANNING_TEXT),
      target: (r: AttainmentRow) => r.target.targetValue.amount,
      closed: (r: AttainmentRow) =>
        r.measurement.kind === "measured" ? r.measurement.achieved.amount : null,
    }),
    [names, PLANNING_TEXT],
  );
  const sorted = useTableSort(rows, SORT_ON);

  if (rows.length === 0) {
    return (
      <EmptyState
        title={PLANNING_TEXT.emptyTitle}
        description={PLANNING_TEXT.emptyDescription}
      />
    );
  }

  const columns: readonly DataTableColumn<AttainmentRow>[] = [
    {
      id: "scope",
  sortable: true,
      header: PLANNING_TEXT.columnScope,
      cell: (row) => <TableTitleCell title={row.target.scopeType === "owner" ? <MemberName sub={row.target.ownerSub} fallback={PLANNING_TEXT.scopeUnnamed}/> : scopeLabel(row, names, nameOf, PLANNING_TEXT)} />,
    },
    {
      id: "metric",
      header: PLANNING_TEXT.columnMetric,
      // Labelled. This printed the raw enum, so every row read `revenue`.
      cell: (row) =>
        TARGET_METRIC_LABEL[row.target.metric] ?? row.target.metric,
    },
    {
      id: "target",
      header: PLANNING_TEXT.columnTarget,
      sortable: true,
      align: "numeric",
      cell: (row) => formatValue(row.target.targetValue, PLANNING_TEXT),
    },
    {
      id: "closed",
      header: PLANNING_TEXT.columnClosed,
      // Blank, not zero, when the metric could not be measured: there is no
      // achieved number, which is a different fact from having achieved none.
      sortable: true,
      align: "numeric",
      cell: (row) =>
        row.measurement.kind === "measured"
          ? formatValue(row.measurement.achieved, PLANNING_TEXT)
          : "-",
    },
    {
      id: "attainment",
      header: PLANNING_TEXT.columnAttainment,
      // "No snapshot yet" is rendered as its own state, never as 0%.
      cell: (row) => <Attainment row={row} />,
    },
    {
      id: "status",
      header: PLANNING_TEXT.columnStatus,
      cell: (row) => (
        <Tag
          tone={row.target.status === "committed" ? "warning" : "neutral"}
        >
          {TARGET_STATUS_LABEL[row.target.status] ?? row.target.status}
        </Tag>
      ),
    },
  ];

  function actions(row: AttainmentRow) {
    // A CLOSED target, or a reader who may not adjust: the column keeps its
    // place with the DS's disabled trigger (表格三件标配 - the action column is
    // there even with nothing in it; DS 14 batch 4). It is frozen by rule -
    // planTargetUpdate refuses every patch - so no item is offered.
    if (!canUpdate || !onUpdate || row.target.status === "closed" || row.target.managedBySalesPlan) {
      return <RowActions label={DS_LABELS.actionMenu} items={[]} />;
    }
    const label = scopeLabel(row, names, nameOf, PLANNING_TEXT);
    return (
      <ActionMenu
        label={DS_LABELS.actionMenu}
        items={[
          {
            id: "adjust",
            label: PLANNING_TEXT.adjust,
            icon: "edit",
            onSelect: () => {
              setDraft(String(row.target.targetValue.amount));
              setAdjusting(row);
            },
          },
          // Committing is offered only from draft, because the rule layer
          // refuses committed -> draft. An item that can only ever be refused
          // is worse than an absent one: it teaches that the product is broken.
          //
          // PLAIN, NOT GUARDED, and the DS forced the question in a useful way:
          // it only lets a `confirm` sit on a `danger: true` item, so asking for
          // a dialog means calling the action dangerous. Committing a quota is
          // one-way but it is the NORMAL step - it is what the page is for.
          // Painting the happy path red would spend the colour that close needs.
          // The one-way part is said in the hint, and enforced by the rule layer
          // either way.
          ...(row.target.status === "draft"
            ? [
                {
                  id: "commit",
                  label: PLANNING_TEXT.commit,
                  icon: "check" as const,
                  hint: PLANNING_TEXT.commitWhy,
                  onSelect: () => runUpdate(row.target.id, { status: "committed" }),
                },
              ]
            : []),
          ...(row.target.status === "draft" && onDelete
            ? [
                {
                  id: "delete",
                  label: PLANNING_TEXT.deleteTarget,
                  icon: "trash" as const,
                  danger: true as const,
                  separatorBefore: true,
                  confirm: {
                    verb: PLANNING_TEXT.deleteTarget,
                    target: label,
                    consequence: PLANNING_TEXT.deleteWhy,
                    ...CONFIRM,
                    onConfirm: () => runDelete(row.target.id),
                  },
                },
              ]
            : []),
          {
            id: "close",
            label: PLANNING_TEXT.closeTarget,
            icon: "lock" as const,
            // GUARDED, and this one earns it: closing freezes the historical
            // record of what was committed for a finished period. Re-opening it
            // to change the number is how a missed quarter becomes a met one,
            // which is precisely what planTargetUpdate refuses afterwards.
            danger: true as const,
            separatorBefore: true,
            confirm: {
              verb: PLANNING_TEXT.closeTarget,
              target: label,
              consequence: PLANNING_TEXT.closeWhy,
              ...CONFIRM,
              onConfirm: () => runUpdate(row.target.id, { status: "closed" }),
            },
          },
        ]}
      />
    );
  }

  return (
    <>
      <FilterBar
        heading={{ title: PLANNING_TEXT.targetRoster, icon: "target", help: context }}
        actions={tableActions}
        view={view}
        onViewChange={setView}
        count={PLANNING_TEXT.rowCount(rows.length)}
      />

      {/* THE ACTION COLUMN IS FOR ADJUSTING, NOT FOR SETTING (batch 6a-2).
          This comment used to say there was nothing for a menu to call, which
          was true until planning/actions.ts existed. The half of it that still
          holds is the half worth keeping: CREATING a target is not a row
          gesture - it needs a period, a scope, a metric and an amount that do
          not exist yet - so that lives in the form above the table. What a row
          menu is right for is changing a number you are already looking at, and
          moving its state forward. Both of those are here.

          A CLOSED target, or a reader without the right, gets the disabled
          trigger: the column never vanishes (表格三件标配). */}
        {view === "list" ? (
          <DataTable
            labels={DATA_TABLE_LABELS}
            rowActions={actions}
            indexStart={1}
            columns={columns}
            rows={[...sorted.rows]}
            sort={sorted.sort}
            onSortChange={sorted.onSortChange}
            rowKey={(row) => row.target.id}
          />
        ) : (
          <ListCardGrid className="p-md">
            {rows.map((row) => (
              <ListCard
                key={row.target.id}
                title={row.target.scopeType === "owner" ? <MemberName sub={row.target.ownerSub} fallback={PLANNING_TEXT.scopeUnnamed}/> : scopeLabel(row, names, nameOf, PLANNING_TEXT)}
                description={
                  TARGET_METRIC_LABEL[row.target.metric] ?? row.target.metric
                }
                status={<Attainment row={row} />}
                meta={
                  <>
                    <span>{formatValue(row.target.targetValue, PLANNING_TEXT)}</span>
                    <span>
                      {row.measurement.kind === "measured"
                        ? formatValue(row.measurement.achieved, PLANNING_TEXT)
                        : "-"}
                    </span>
                    <span>
                      {TARGET_STATUS_LABEL[row.target.status] ??
                        row.target.status}
                    </span>
                  </>
                }
              />
            ))}
          </ListCardGrid>
        )}
      {adjusting ? (
        <DialogForm
          open
          onOpenChange={(o: boolean) => {
            if (!o) setAdjusting(null);
          }}
          title={PLANNING_TEXT.adjust}
          submitLabel={PLANNING_TEXT.adjustConfirm}
          onSubmit={(e) => {
            e.preventDefault();
            const n = Number(draft);
            if (draft.trim() === "" || !Number.isFinite(n) || n < 0) return;
            runUpdate(adjusting.target.id, { amount: n });
            setAdjusting(null);
          }}
        >
          <Field>
            <FieldLabel>
              {adjusting.target.targetValue.unit === "count" ? PLANNING_TEXT.setCount : PLANNING_TEXT.setAmount}
            </FieldLabel>
            <Input
              value={draft}
              inputMode="decimal"
              aria-invalid={draft.trim() !== "" && !(Number(draft) >= 0) ? true : undefined}
              onChange={(e) => setDraft(e.target.value)}
            />
            <FieldDescription>{PLANNING_TEXT.adjustWhich(scopeLabel(adjusting, names, nameOf, PLANNING_TEXT))}</FieldDescription>
          </Field>
        </DialogForm>
      ) : null}
    </>
  );
}

/**
 * A target's number, in the unit its metric actually uses.
 *
 * The whole of TD-013 in one function: `formatMoney(count, currency)` was the
 * only formatter on offer, so "10 new customers" rendered as "¥10". The union
 * makes the count branch impossible to skip.
 */
function formatValue(
  value: TargetValue,
  text: { countUnit: (n: string) => string },
): string {
  return value.unit === "count"
    ? text.countUnit(value.amount.toLocaleString())
    : formatMoney(value.amount, value.currency);
}

/**
 * Attainment, with "no snapshot yet" kept as its own state.
 *
 * It must never render as 0%. One means nobody has forecast this scope this
 * period; the other means the period is going badly. Collapsing them reports an
 * unforecast quarter as a failed one.
 */
function Attainment({ row }: { row: AttainmentRow }) {
  const { PLANNING_TEXT } = useMessages();
  const nameOf = useMemberName();
  const m = row.measurement;
  if (m.kind === "not_measurable") {
    // Each gap says WHY in its own words. "-" for all three would tell the
    // reader nothing about whether to wait, to forecast, or to stop expecting
    // a number at all.
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span>
            <Tag>
              {PLANNING_TEXT.gapLabel[m.code]}
            </Tag>
          </span>
        </TooltipTrigger>
        <TooltipContent>{PLANNING_TEXT.gapHint[m.code]}</TooltipContent>
      </Tooltip>
    );
  }
  return (
    <Tag tone={m.ratio != null && m.ratio >= 1 ? "success" : "neutral"}>
      {formatPercent(m.ratio)}
    </Tag>
  );
}
