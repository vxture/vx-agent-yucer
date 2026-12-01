"use client";

import { useState, useTransition, type ReactNode } from "react";
import {
  Button,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  Field,
  FieldLabel,
  Icon,
  NativeSelect,
  StatusBadge,
  Textarea,
} from "@vxture/design-ui";
import { DialogForm } from "./dialog-form";
import { Tag } from "./tag";
import { useMessages } from "../lib/i18n/provider";

// 购买证据槽 (incr/0085): one row per slot - its name, the latest statement or
// 未写明, and whether it is 有据 (cites a follow-up) or 口述. Used in two
// panels with different slots: 购买理由 (栏2: 痛点 / 量化价值 / 不作为) and 决策流程's
// lower half (栏1: 决策流程 / 签约流程).
//
// EMPTY IS EMPTY (YC-069 §07): an unwritten slot says 未写明 and shows no
// example phrasing - an example gets copied in and then counted as filled.
//
// VERSIONS, NEVER OVERWRITES: 修改 appends; the slot's history opens under it.

export interface EvidenceRow {
  readonly slot: string;
  readonly statement: string | null;
  readonly grounded: boolean;
  /** "谭处端 · 09-03" - who wrote the latest, and when. */
  readonly meta: ReactNode;
  /** The cited follow-up, labelled ("09-15 电话"), when grounded. */
  readonly cite: string | null;
  readonly citeId: string | null;
  readonly accepted: boolean;
  /** Earlier versions, newest first, already labelled. */
  readonly history: readonly { readonly id: string; readonly statement: string; readonly meta: ReactNode }[];
  /** 证据抽取's pending proposals for this slot, decided in place (batch 4b). */
  readonly pending?: ReactNode;
}

export function EvidenceSlots({
  opportunityId,
  rows,
  citable,
  canRecord,
  compact = false,
  hideLabel = false,
  marks,
  onRecord,
}: {
  readonly opportunityId: string;
  readonly rows: readonly EvidenceRow[];
  /** This deal's follow-ups, newest first: what a statement may cite. */
  readonly citable: readonly { readonly id: string; readonly label: string }[];
  readonly canRecord: boolean;
  /** 栏1 width: the meta goes under the statement instead of beside it. */
  readonly compact?: boolean;
  /** Under a host row that already names the slot (决策链's 展开详情). */
  readonly hideLabel?: boolean;
  /** 商机评估's verdict on a slot, shown on its row (owner 2026-09-26:
   *  同一件事只说一次 - the dimension's checklist leaves these out). */
  readonly marks?: Readonly<Record<string, SlotMark>>;
  readonly onRecord: (
    opportunityId: string,
    input: { slot: string; statement: string; interactionId?: string | null },
  ) => Promise<{ ok: boolean; error?: string }>;
}) {
  const { DEAL_PAGE_TEXT, EVIDENCE_ERROR } = useMessages();
  const [editing, setEditing] = useState<EvidenceRow | null>(null);
  const [statement, setStatement] = useState("");
  const [cite, setCite] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const open = (row: EvidenceRow) => {
    setEditing(row);
    setStatement(row.statement ?? "");
    setCite(row.citeId ?? "");
    setError(null);
  };

  const save = () => {
    if (!editing) return;
    start(async () => {
      const r = await onRecord(opportunityId, { slot: editing.slot, statement, interactionId: cite || null });
      if (!r.ok) {
        setError(EVIDENCE_ERROR[r.error ?? "denied"] ?? EVIDENCE_ERROR.denied ?? null);
        return;
      }
      setEditing(null);
    });
  };

  const indent = hideLabel ? "" : "pl-[6rem]";
  const label = (slot: string) => DEAL_PAGE_TEXT.evidenceSlot[slot] ?? slot;

  return (
    <div className="divide-primary/10 dark:divide-primary/20 flex flex-col divide-y divide-dashed">
      {rows.map((row) => (
        <div key={row.slot} className="flex flex-col gap-2xs py-xs">
          <div className="flex flex-wrap items-start gap-sm text-body">
            {marks?.[row.slot] ? <MarkDot mark={marks[row.slot]!} /> : null}
            {hideLabel ? null : <span className="text-muted-foreground w-[5.5rem] flex-none text-body-small font-medium">{label(row.slot)}</span>}
            <span className={`min-w-0 flex-1 whitespace-pre-wrap ${row.statement ? "text-foreground" : "text-muted-foreground"}`}>
              {row.statement ?? DEAL_PAGE_TEXT.evidenceEmpty}
              {marks?.[row.slot]?.work ? (
                <span className={`ml-sm text-body-small ${MARK_INK[marks[row.slot]!.tone]}`}>{marks[row.slot]!.work}</span>
              ) : null}
              {/* AN EMPTY SLOT THAT COSTS NOTHING SAYS SO (owner 2026-09-26:
                  对照客户详情页 - the customer page's 0-point factor still
                  gives its reason, 业务规则 §5 不跳过). 不作为 scores 稳 while
                  unwritten, so beside 痛点 and 量化价值 - which both ask for
                  work - it was a third identical 未写明 with no explanation of
                  why it was not asking for anything. */}
              {!row.statement && marks?.[row.slot]?.tone === "good" ? (
                <span className="text-muted-foreground ml-sm text-body-small">{DEAL_PAGE_TEXT.evidenceNoPenalty}</span>
              ) : null}
            </span>
            {!compact && row.statement ? <SlotMarks row={row} /> : null}
            {canRecord ? (
              <Button variant="ghost" size="md" className="text-muted-foreground flex-none py-0" onClick={() => open(row)}>
                {row.statement ? DEAL_PAGE_TEXT.evidenceEdit : DEAL_PAGE_TEXT.evidenceFill}
              </Button>
            ) : null}
          </div>
          {compact && row.statement ? (
            <div className={indent}>
              <SlotMarks row={row} />
            </div>
          ) : null}
          {row.pending ? <div className={compact ? "" : indent}>{row.pending}</div> : null}
          {row.history.length > 0 ? (
            <Collapsible>
              <CollapsibleTrigger data-control-kind="operation" data-control-size="compact" className={`text-muted-foreground hover:text-foreground flex items-center gap-2xs ${indent} text-body-small`}>
                <Icon name="chevron-right" size="xs" />
                {DEAL_PAGE_TEXT.evidenceHistory(row.history.length)}
              </CollapsibleTrigger>
              <CollapsibleContent>
                <ol className={`mt-2xs flex flex-col gap-2xs ${indent}`}>
                  {row.history.map((h) => (
                    <li key={h.id} className="text-muted-foreground text-body-small">
                      <span className="line-through decoration-muted-foreground/40">{h.statement || DEAL_PAGE_TEXT.evidenceCleared}</span>
                      <span> · {h.meta}</span>
                    </li>
                  ))}
                </ol>
              </CollapsibleContent>
            </Collapsible>
          ) : null}
        </div>
      ))}

      <DialogForm
        open={editing !== null}
        onOpenChange={(o) => (o ? null : setEditing(null))}
        title={editing ? DEAL_PAGE_TEXT.evidenceDialog(label(editing.slot)) : ""}
        description={DEAL_PAGE_TEXT.evidenceDialogWhy}
        submitLabel={DEAL_PAGE_TEXT.evidenceSave}
        submitting={pending}
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <Field>
          <FieldLabel htmlFor="evidence-statement">{DEAL_PAGE_TEXT.evidenceStatement}</FieldLabel>
          <Textarea
            id="evidence-statement"
            value={statement}
            maxLength={2000}
            onChange={(e) => setStatement(e.target.value)}
            disabled={pending}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="evidence-cite">{DEAL_PAGE_TEXT.evidenceCite}</FieldLabel>
          <NativeSelect id="evidence-cite" value={cite} onChange={(e) => setCite(e.target.value)} disabled={pending}>
            <option value="">{DEAL_PAGE_TEXT.evidenceCiteNone}</option>
            {citable.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </NativeSelect>
        </Field>
        {error ? <StatusBadge tone="danger">{error}</StatusBadge> : null}
      </DialogForm>
    </div>
  );
}

function SlotMarks({ row }: { readonly row: EvidenceRow }) {
  const { DEAL_PAGE_TEXT } = useMessages();
  return (
    <span className="text-muted-foreground flex flex-none flex-wrap items-center gap-xs text-body-small">
      <span title={row.cite ?? undefined}>
        <Tag tone={row.grounded ? "success" : "neutral"}>{row.grounded ? DEAL_PAGE_TEXT.evidenceGrounded : DEAL_PAGE_TEXT.evidenceSaid}</Tag>
      </span>
      {row.accepted ? <Tag tone="info">{DEAL_PAGE_TEXT.evidenceAccepted}</Tag> : null}
      {row.meta ? <span className="tabular-nums">{row.meta}</span> : null}
    </span>
  );
}

export interface SlotMark {
  readonly tone: "good" | "warn" | "bad" | "unknown";
  readonly verdict: string;
  readonly work: string | null;
}

const MARK_DOT = {
  good: "bg-(color:--success-text)",
  warn: "bg-(color:--warning-text)",
  bad: "bg-destructive",
  unknown: "border border-dashed border-muted-foreground",
};
const MARK_INK = {
  good: "text-(color:--success-text)",
  warn: "text-(color:--warning-text)",
  bad: "text-destructive-text",
  unknown: "text-muted-foreground",
};

/** The dimension's verdict dot on a slot row; the verdict word is its title. */
function MarkDot({ mark }: { readonly mark: SlotMark }) {
  return <span className={`mt-[0.45rem] size-2 flex-none rounded-full ${MARK_DOT[mark.tone]}`} title={mark.verdict} />;
}
