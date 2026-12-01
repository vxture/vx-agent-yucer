"use client";
import { MemberName } from "../lib/member-names";

import { Section } from "./help-section";
import { DataTable, FilterBar } from "./business-controls";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Badge,
  BulkActionBar,
  Button,
  DetailList,
  DetailRow,
  EmptyState,
  Input,
  NativeSelect,
  StatusBadge,
  TableTitleCell,
  type DataTableColumn,
} from "@vxture/design-ui";
import {
  batchRisk,
  type AgentAction,
  type Decision,
} from "../../domains/copilot/lib/action";
import { operationRisk, isExecutable } from "../../domains/copilot/lib/autonomy";
import { capabilityLabel } from "../../domains/copilot/lib/capability";
import { ACTION_STATUS_TONE, confidenceTone } from "../lib/view-model";
import {
  FilterSlot,
  RowActions,
  SearchSlot,
  useTableSort,
} from "./table-fittings";

import { useMessages } from "../lib/i18n/provider";
import { displayRationale } from "../lib/proposal-rationale";
import { Tag } from "./tag";
import { ConfirmDestructive } from "./confirm-destructive";
import { DialogForm } from "./dialog-form";
// The copilot proposal queue - where a human decides what the agent may do.
//
// ADR-003 named the risk this surface exists to answer: one-at-a-time
// confirmation becomes the bottleneck the moment the agent scores a feed and
// produces hundreds of proposals, and a bottleneck is what makes an organisation
// turn the human step off entirely. So batching is a first-class path here.
//
// What batching must NOT do is weaken accountability, and the design keeps that
// honest in three ways:
//
//   1. Every accepted row still gets its own decided_by_sub. planBatchDecision
//      signs each one; there is no "batch approval" record standing in for the
//      individual ones.
//   2. The confirmation is built from batchRisk(), so the dialog states what is
//      actually being waved through - how many, of what kind, against what, and
//      how many are low-confidence. "Accept 200 items" is exactly the framing
//      that makes bulk approval dangerous.
//   3. Rationale is always visible on the row, never behind a click. A decision
//      made without reading the reasoning is not the human-in-the-loop the rule
//      is asking for.
//
// Every element here is a DS component. The only thing this file adds is the
// binding to yucer's domain semantics.

/** A proposal's subject as the reader should meet it: its name, the page
 *  where its full context lives, and (for a deal) whose it is. */
export interface ProposalSubjectView {
  readonly name: string;
  readonly href: string;
  readonly context?: string | null;
}

export interface ProposalQueueProps {
  readonly actions: readonly AgentAction[];
  /** False when the member lacks copilot.decide; the queue becomes read-only. */
  readonly canDecide: boolean;
  /**
   * Proposals this member may NOT decide although they may decide others: the
   * per-row half of the gate (YC-042). An advisor's proposal follows its host
   * feature; a session tool-loop one still needs copilot.suggest, so a free
   * workspace that downgraded sees those rows and cannot select them. The
   * server re-checks either way.
   */
  readonly undecidable?: readonly string[];
  /**
   * `${subjectType}:${subjectId}` -> name and page, resolved by the page
   * through the member's scoped stores. Absent key: the subject is not one
   * this member can open (or has no page), and the row falls back to its id.
   */
  readonly subjects?: Readonly<Record<string, ProposalSubjectView>>;
  /** sub -> display name, so the decider column names a person. */
  readonly deciderNames?: Readonly<Record<string, string>>;
  /**
   * Sends the SELECTION and the verdict - never a computed patch.
   *
   * The server re-reads each proposal, re-runs both gates and re-plans the
   * decision. If this handed over a patch, a caller could name the decider and
   * sign someone else's name to an approval, which is exactly the record the
   * whole domain exists to keep honest.
   */
  readonly onDecide: (
    ids: string[],
    decision: Decision,
  ) => Promise<{
    ok: boolean;
    error?: string;
    /** Accepted, tried, and refused - see apply(). */
    failed?: ReadonlyArray<{ id: string; reason: string }>;
    /** Accepted, and never attempted because nothing can perform the type. */
    manual?: readonly string[];
  }>;
}

/* 排序取值: what each sortable column ORDERS ON. Not always what the cell
   renders - a money cell sorts on the raw amount, not its formatted string. */
const SORT_ON = {
  action: (r: AgentAction) => r.actionType,
};

export function ProposalQueue({
  actions,
  canDecide,
  undecidable = [],
  onDecide,
  subjects = {},
  deciderNames = {},
}: ProposalQueueProps) {
  const subjectOf = (a: AgentAction) => subjects[`${a.subjectType}:${a.subjectId}`];
  const {
    ACTION_STATUS_LABEL,
    AGENT_ACTION_LABEL,
    AGENT_SUBJECT_LABEL,
    BOARD_TEXT,
    DATA_TABLE_LABELS,
    DS_LABELS,
    PROPOSAL_TEXT,
    PROPOSAL_ERROR,
    ACCOUNT_BASICS_TEXT,
    DECISION_ROLE_LABEL,
    STANCE_LABEL,
    TABLE_TOOLBAR_TEXT,
    RATIONALE_TEXT,
  } = useMessages();
  // What the reader sees - and searches. A rule sweep's stored rationale is
  // an English audit sentence; this rebuilds it from the payload (TD-010).
  const why = (a: AgentAction) => displayRationale(a, RATIONALE_TEXT);
  const sorted = useTableSort<AgentAction>([], SORT_ON);
  const router = useRouter();
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  // The DS owns the disclosure, the same way it owns the selection above.
  const [expanded, setExpanded] = useState<readonly string[]>([]);
  const [confirming, setConfirming] = useState<Decision | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  /* 工具行. ONE TABLE HERE, holding proposed and decided rows together, so
     状态 is the filter that matters most - 「只看还没定的」 is the whole
     working mode of this page, and scrolling past a hundred decided rows to
     find it is the thing the filter removes.

     The box searches the RATIONALE and the SUBJECT'S NAME - "what did it
     propose about 华东零售" is the question a reader brings. Searching the
     action type would duplicate the filter; a subject with no resolved name
     is not searched, because its id is a uuid. */
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const narrowed = query.trim() !== "" || statusFilter !== "";
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return actions.filter(
      (a) =>
        (q === "" ||
          (displayRationale(a, RATIONALE_TEXT) ?? "").toLowerCase().includes(q) ||
          (subjects[`${a.subjectType}:${a.subjectId}`]?.name ?? "").toLowerCase().includes(q)) &&
        (statusFilter === "" || a.status === statusFilter),
    );
  }, [actions, query, statusFilter, subjects, RATIONALE_TEXT]);

  // Only pending proposals are selectable. A decided one is history.
  const pending = useMemo(
    () => actions.filter((a) => a.status === "proposed"),
    [actions],
  );
  const selectedActions = useMemo(
    () => pending.filter((a) => selected.has(a.id)),
    [pending, selected],
  );
  const risk = useMemo(() => batchRisk(selectedActions), [selectedActions]);

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    setSelected((prev) =>
      prev.size === pending.length
        ? new Set()
        : new Set(pending.map((a) => a.id)),
    );
  }

  async function apply(decision: Decision) {
    // The result used to be discarded, so a refused adjudication cleared the
    // selection and closed the dialog exactly like a successful one. The two
    // outcomes must not be indistinguishable (TD-010 sweep).
    if (submitting) return;
    setSubmitting(true);
    setNotice(null);
    let refusal: string | undefined;
    try {
      const r = await onDecide(
        selectedActions.map((a) => a.id),
        decision,
      );
      // A PARTIAL SUCCESS IS NOT A SUCCESS AND NOT A FAILURE, and saying nothing
      // would be the worst of the three. Since 2026-09-01 accepting also carries
      // the action out, so "ok" can mean "signed for, and one of them did not
      // happen" - the queue empties either way, and without this line the deal
      // that did not move is a thing the reader would have to go and notice.
      //
      // The COUNT and the FIRST REASON, not a list: the row itself now says
      // `failed`, so this is the nudge to look rather than the report.
      if (!r.ok) {
        refusal = PROPOSAL_ERROR[r.error ?? "denied"] ?? PROPOSAL_ERROR.not_found;
        throw new Error("Decision refused");
      } else if (r.failed && r.failed.length > 0) {
        // A REAL ATTEMPT THAT WAS REFUSED - reported first, because it is the
        // one that needs looking at.
        const reason =
          PROPOSAL_ERROR[r.failed[0].reason] ?? PROPOSAL_ERROR.not_found;
        setError(PROPOSAL_TEXT.executionFailed(r.failed.length, reason));
      } else if (r.manual && r.manual.length > 0) {
        // NOT AN ERROR, and it does not pretend to be: these were accepted and
        // nothing was attempted, so the row stays `accepted` rather than being
        // ended as `failed`. The reader still has to know a person now owes the
        // work.
        setNotice(PROPOSAL_TEXT.acceptedForManual(r.manual.length));
        setError(null);
      } else {
        setError(null);
      }
      setSelected(new Set());
      setConfirming(null);
    } catch (cause) {
      setError(refusal ?? PROPOSAL_ERROR.denied);
      throw cause;
    } finally {
      setSubmitting(false);
    }
  }
  const columns: readonly DataTableColumn<AgentAction>[] = [
    {
      id: "action",
  sortable: true,
      header: PROPOSAL_TEXT.columnAction,
      // LABELLED. This printed the raw action_type, so a Chinese table proposed
      // `advance_stage` - and action_type is an open vocabulary (bare
      // VARCHAR(64), no CHECK), so the map cannot be exhaustive and the raw
      // value is the fallback rather than a blank.
      // AND WHETHER ACCEPTING WILL DO IT. Since 2026-09-01 accepting performs
      // the action, and for some types it cannot - `draft_outreach` has no
      // handler on purpose, because a sent message cannot be unsent. Those
      // proposals are still worth accepting; the agreement is recorded and a
      // person does the work. Saying so on the row is what keeps one button
      // from meaning two different things.
      /* The 需人工 mark qualifies the ACTION itself - whether accepting will
         perform it - so it shares the title's line via `titleSuffix` rather
         than dropping to the description, which is for a second fact. */
      cell: (row) => (
        <TableTitleCell
          title={AGENT_ACTION_LABEL[row.actionType] ?? row.actionType}
          titleSuffix={
            row.status === "proposed" && !isExecutable(row.actionType) ? (
              <Badge variant="secondary">{PROPOSAL_TEXT.manualBadge}</Badge>
            ) : undefined
          }
        />
      ),
    },
    {
      id: "subject",
      header: PROPOSAL_TEXT.columnSubject,
      // The subject was a badge reading `opportunity / opp_demo` - an English
      // enum next to eight characters of an id. The type is a closed set with a
      // CHECK behind it, so it gets a label; the id stays because it is how a
      // reader tells two proposals on the same kind of thing apart, and it is
      // marked as machine text rather than dressed as a name.
      //
      // BY NAME, AND ONE CLICK FROM ITS CONTEXT (YC-021 L6: decide in full
      // context, not on a summary row). The name links to the page where the
      // proposal sits among everything else known about that customer or deal
      // - its health, its chain, its follow-ups - which is the context this
      // row can never hold. A deal also names its customer. The id remains
      // only where no name could be resolved.
      cell: (row) => {
        const subject = subjectOf(row);
        return (
          <span className="flex flex-col gap-3xs">
            <Badge variant="secondary">
              {AGENT_SUBJECT_LABEL[row.subjectType] ?? row.subjectType}
            </Badge>
            {subject ? (
              <>
                <Link href={subject.href} className="text-body-small hover:underline">
                  {subject.name}
                </Link>
                {subject.context ? (
                  <span className="text-muted-foreground text-body-small">{subject.context}</span>
                ) : null}
              </>
            ) : (
              <span className="text-muted-foreground font-mono text-body-small">
                {row.subjectId}
              </span>
            )}
          </span>
        );
      },
    },
    {
      id: "rationale",
      // Always on the row, never behind a click: a decision made without reading
      // the reasoning is not human-in-the-loop.
      //
      // AND WIDE ENOUGH TO BE READ, which the principle above needs and did not
      // have. Every column here was `auto`, and auto layout sizes a column by
      // the widest thing it CANNOT break: a badge is whitespace-nowrap, so its
      // column is pinned to its own text, while Chinese prose breaks between any
      // two characters and therefore has a minimum content width of one glyph.
      // The reasoning column came out at 59px - narrower than the status badges
      // and narrower than a "decider" column that reads "-" on every row - and
      // wrapped one word per line. "Visible on the row" was true and useless.
      //
      // 置信度 ON TOP OF THE REASONING (DS 14 batch 4, 2026-09-27): it says how
      // sure the machine is of exactly this reasoning, so the two are read
      // together - and as a column of its own it pushed 状态 under the pinned
      // action column in the 776px middle column.
      header: PROPOSAL_TEXT.columnRationaleConfidence,
      width: "md",
      cell: (row) => (
        <span className="flex flex-col items-start gap-3xs text-left">
          <Tag tone={confidenceTone(row.confidence)}>
            {row.confidence == null ? PROPOSAL_TEXT.confidenceMissing : `${row.confidence}%`}
          </Tag>
          <span>{why(row) ?? "-"}</span>
        </span>
      ),
    },
    {
      // 状态 with 裁决人 beneath it (DS 14 batch 4, 2026-09-27): who decided is
      // part of the decision, not a column of its own - and the separate
      // column pushed the table past the 776px middle column so the status
      // badges were clipped.
      id: "status",
      header: PROPOSAL_TEXT.columnStatusDecider,
      cell: (row) => (
        <span className="flex flex-col items-center gap-3xs">
          <Tag tone={ACTION_STATUS_TONE[row.status]} dot>
            {ACTION_STATUS_LABEL[row.status]}
          </Tag>
          {
            // A null decider on an executed row is the autopilot marker, not
            // missing data - it is how the record says no human signed for this.
            row.status === "executed" && !row.decidedBySub ? (
              <StatusBadge size="default" tone="warning">
                {PROPOSAL_TEXT.autopilotMarker}
              </StatusBadge>
            ) : row.decidedBySub ? (
              <MemberName sub={row.decidedBySub} name={deciderNames[row.decidedBySub]}/>
            ) : null
          }
        </span>
      ),
    },
  ];

  return (
    <Section>
      {/* 按需: search + 状态 filter + count. No view switch - a proposal is
          read as a row against its neighbours (confidence, who decided, when),
          and a grid of cards loses exactly that comparison. */}
      <FilterBar
          heading={{ title: PROPOSAL_TEXT.title, icon: "list-checks", help: PROPOSAL_TEXT.description }}
          count={
            narrowed
              ? TABLE_TOOLBAR_TEXT.filteredCount(shown.length, actions.length)
              : PROPOSAL_TEXT.rowCount(actions.length)
          }
          search={actions.length > 0 ? (
            <SearchSlot>
              <Input
                type="search"
                className="w-full"
                value={query}
                placeholder={PROPOSAL_TEXT.searchHint}
                aria-label={TABLE_TOOLBAR_TEXT.searchLabel}
                onChange={(e) => setQuery(e.target.value)}
              />
            </SearchSlot>
          ) : undefined}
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
          {actions.length > 0 ? <FilterSlot width="w-[9rem]">
            <NativeSelect
              value={statusFilter}
              aria-label={PROPOSAL_TEXT.filterAllStatus}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">{PROPOSAL_TEXT.filterAllStatus}</option>
              {Object.entries(ACTION_STATUS_LABEL).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </NativeSelect>
          </FilterSlot> : null}
      </FilterBar>

      {error ? <StatusBadge tone="danger">{error}</StatusBadge> : null}
      {notice ? <StatusBadge tone="info">{notice}</StatusBadge> : null}
      {/* The bar takes data now, not three JSX slots, and returns null itself
          when nothing is selected - so the outer guard is gone. Both bulk
          actions still open the confirmation rather than acting: ADR-003 is
          that a person decides, and a one-click "accept 200" is exactly the
          frictionless path batchRisk() exists to interrupt. */}
      {/* ALL FOUR outlets passed, and the template and the noun move together
          by necessity - the changelog names this pair, because passing only
          the noun yields 「已选择 3 items」. The shipped defaults are English
          ("{count} {noun} selected" / "items" / "Bulk actions" / "Clear");
          note that the .d.ts comments still claim Chinese ones, so this was
          verified against the bundle rather than the types. */}
      <BulkActionBar
        count={selected.size}
        noun={PROPOSAL_TEXT.selectionNoun}
        selectionTemplate={DS_LABELS.bulkSelectionTemplate}
        toolbarLabel={DS_LABELS.bulkToolbar}
        clearLabel={PROPOSAL_TEXT.clearSelection}
        onClear={() => setSelected(new Set())}
        actions={[
          {
            id: "reject",
            label: PROPOSAL_TEXT.bulkReject,
            onSelect: () => setConfirming("reject"),
          },
          {
            id: "accept",
            label: PROPOSAL_TEXT.bulkAccept,
            onSelect: () => setConfirming("accept"),
          },
        ]}
      />

      {confirming ? (
        <BatchConfirm
          decision={confirming}
          risk={risk}
          onCancel={() => setConfirming(null)}
          destructive={confirming === "accept" && selectedActions.some(action => operationRisk(action.actionType) === "destructive" && isExecutable(action.actionType))}
          targets={selectedActions.map(action => {
            const p = action.payload;
            const field = String(p.field ?? "");
            const fieldLabel = (ACCOUNT_BASICS_TEXT as Record<string, unknown>)[field];
            const effect = action.actionType === "fill_account_field"
              ? `${typeof fieldLabel === "string" ? fieldLabel : field}: ${String(p.value ?? "")}`
              : action.actionType === "set_buying_role"
                ? `${String(p.personName ?? p.personId ?? "")}: ${DECISION_ROLE_LABEL[String(p.buyingRole)] ?? String(p.buyingRole ?? "")}${p.stance ? ` / ${STANCE_LABEL[String(p.stance)] ?? String(p.stance)}` : ""}`
                : "";
            return `${AGENT_ACTION_LABEL[action.actionType] ?? action.actionType}: ${subjectOf(action)?.name ?? action.subjectId}${effect ? ` - ${effect}` : ""}`;
          }).join("; ")}
          submitting={submitting}
          error={error}
          onConfirm={() => apply(confirming)}
        />
      ) : null}

      {actions.length === 0 ? (
        <EmptyState
          title={PROPOSAL_TEXT.emptyTitle}
          description={PROPOSAL_TEXT.emptyDescription}
        />
      ) : shown.length === 0 ? (
        <EmptyState
          title={TABLE_TOOLBAR_TEXT.noMatch}
          description={TABLE_TOOLBAR_TEXT.noMatchWhy}
        />
      ) : (
          <DataTable
            labels={DATA_TABLE_LABELS}
            indexStart={1}
            columns={columns}
            rows={[...sorted.sortRows(shown)]}
          sort={sorted.sort}
          onSortChange={sorted.onSortChange}
            rowKey={(row) => row.id}
            /* 操作列 (DS 14 batch 4): one row's 采纳 / 拒绝 go through the SAME
               confirmation as a batch - the row becomes the selection - so a
               single decision is never a lighter path than a bulk one. A row
               that cannot be decided keeps the column with a disabled trigger. */
            rowActions={(row) => {
              const decidable = canDecide && row.status === "proposed" && !undecidable.includes(row.id);
              const subject = subjectOf(row);
              return (
                <RowActions
                  label={DS_LABELS.actionMenu}
                  items={[
                    ...(decidable
                      ? [
                          { id: "accept", label: PROPOSAL_TEXT.verbAccept, icon: "check" as const, onSelect: () => { setSelected(new Set([row.id])); setConfirming("accept"); } },
                          { id: "reject", label: PROPOSAL_TEXT.verbReject, icon: "x" as const, onSelect: () => { setSelected(new Set([row.id])); setConfirming("reject"); } },
                        ]
                      : []),
                    ...(subject ? [{ id: "open", label: PROPOSAL_TEXT.openSubject, icon: "arrow-right" as const, separatorBefore: decidable, onSelect: () => router.push(subject.href) }] : []),
                  ]}
                />
              );
            }}
            /* SELECTION IS THE DS'S NOW. It was a hand-rolled `select` column
               with two Checkboxes, which landed the boxes AFTER the index
               instead of first - the convention is select, then index, then
               title - and duplicated the select-all logic the DS already has.
               `leadingSpacer` comes off with it: the checkbox column IS the
               leading column once the DS draws it, and keeping both left two
               empty cells before the first number.

               Only a still-proposed row is selectable. A decided one is not a
               thing a batch can act on, and offering a box that does nothing is
               how a reader learns to distrust the boxes. */
            selectedKeys={[...selected]}
            onSelectionChange={(keys) => setSelected(new Set(keys))}
            isRowSelectable={(row) => canDecide && row.status === "proposed" && !undecidable.includes(row.id)}
            /* THE DRAWER IS THE DS'S TOO. `expandedContent` is why this queue
               stays a table: a proposal needs a full-width read AND the batch
               selection above, and DataTable gives both. Rebuilding it as one
               panel per proposal would have meant hand-rolling the multi-select
               that ADR-003 makes a first-class path - reimplementing what the
               DS already hands over.

               WHAT IS IN HERE IS NOT A COPY OF THE ROW. `payload` is what the
               action would actually DO and `capability` is which capability
               proposed it (ADR-015); neither appears on the row at any width,
               so this adds the two facts a decision needs rather than repeating
               the four it already has. The rationale stays ON the row as well -
               the header's rule is that reasoning is never behind a click, and
               the full-measure copy here is a second reading, not the only one. */
            expandedKeys={expanded}
            onExpandedChange={setExpanded}
            expandedContent={(row) => (
              <DetailList columns={1}>
                <DetailRow label={PROPOSAL_TEXT.detailRationale}>
                  {why(row) ?? "-"}
                </DetailRow>
                <DetailRow label={PROPOSAL_TEXT.detailPayload}>
                  {Object.keys(row.payload).length === 0 ? (
                    "-"
                  ) : (
                    <span className="flex flex-col gap-3xs">
                      {Object.entries(row.payload).map(([k, v]) => (
                        <span key={k} className="font-mono text-body-small">
                          {k}: {typeof v === "string" ? v : JSON.stringify(v)}
                        </span>
                      ))}
                    </span>
                  )}
                </DetailRow>
                <DetailRow label={PROPOSAL_TEXT.detailCapability}>
                  {capabilityLabel(
                    row.capability,
                    BOARD_TEXT.capabilityLabels,
                    BOARD_TEXT.capUnlabelled,
                  )}
                </DetailRow>
              </DetailList>
            )}
          />
      )}
    </Section>
  );
}

interface BatchConfirmProps {
  readonly decision: Decision;
  readonly risk: ReturnType<typeof batchRisk>;
  readonly onCancel: () => void;
  readonly onConfirm: () => Promise<void>;
  readonly destructive: boolean;
  readonly targets: string;
  readonly submitting: boolean;
  readonly error: string | null;
}

/**
 * The confirmation states what is actually being waved through. Rendering this
 * as "accept 200 items" is precisely what makes bulk approval dangerous, so the
 * count, the kinds, the targets and the low-confidence share are all named.
 */
function BatchConfirm({ decision, risk, onCancel, onConfirm, destructive, targets, submitting, error }: BatchConfirmProps) {
  const { AGENT_ACTION_LABEL, AGENT_SUBJECT_LABEL, PROPOSAL_TEXT, AUTONOMY_TEXT } = useMessages();
  const verb = decision === "accept" ? PROPOSAL_TEXT.verbAccept : PROPOSAL_TEXT.verbReject;
  const detail = PROPOSAL_TEXT.confirmDetail({
    actionTypes: PROPOSAL_TEXT.joinLabels(risk.actionTypes.map(type => AGENT_ACTION_LABEL[type] ?? type)),
    subjectTypes: PROPOSAL_TEXT.joinLabels(risk.subjectTypes.map(type => AGENT_SUBJECT_LABEL[type] ?? type)),
    meanConfidence: risk.meanConfidence, lowConfidenceCount: risk.lowConfidenceCount,
  });
  if (destructive) return <ConfirmDestructive open onOpenChange={open => { if (!open && !submitting) onCancel(); }}
    verb={verb} target={targets} consequence={`${AUTONOMY_TEXT.overwriteConsequence} ${detail}${error ? ` ${error}` : ""}`} onConfirm={onConfirm} />;
  return <DialogForm open onOpenChange={open => { if (!open && !submitting) onCancel(); }}
    title={PROPOSAL_TEXT.confirmTitle(verb, risk.count)} description={detail} size="sm"
    submitLabel={PROPOSAL_TEXT.confirm(verb)} submitting={submitting}
    onSubmit={event => { event.preventDefault(); void onConfirm().catch(() => undefined); }}>
    <p className="text-body-small">{targets}</p>
    {error ? <p role="alert" className="text-body-small text-destructive-text">{error}</p> : null}
    <p className="text-body-small text-muted-foreground">{decision === "accept" ? PROPOSAL_TEXT.acceptNote : PROPOSAL_TEXT.rejectNote}</p>
    {decision === "accept" && risk.manualCount > 0 ? <p className="text-body-small text-muted-foreground">{PROPOSAL_TEXT.acceptManualNote(risk.manualCount, risk.count)}</p> : null}
  </DialogForm>;
}
