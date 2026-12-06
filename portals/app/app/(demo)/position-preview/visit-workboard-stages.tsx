"use client";
import { OPPORTUNITY_ICON } from "../../(app)/lib/business-icons";

import type { ComponentProps, ReactNode } from "react";
import { Button, Checkbox, EmptyState, Icon, Label, Textarea } from "@vxture/design-ui";
import { Tag } from "../../(app)/components/tag";
import { CASES, T } from "./preview-copy";
import { goalSummary, VisitDateTime, VisitGoalComparison, type VisitBaseline } from "./visit-preparation";
import { VISIT_BLOCKS } from "./visit-workboard-template";
import styles from "../../(app)/components/visit-ui/stages.module.css";

const COPY = {
  "colon": "\uff1a",
  "happenedAt": "\u53d1\u751f\u65f6\u95f4",
  "rawFeedback": "\u53cd\u9988\u539f\u6587",
  "sampleCitation": "\u793a\u4f8b\u5f15\u7528 \u00b7 \u7b2c2\u9875",
  "recordedFeedbackTitle": "\u5df2\u4fdd\u7559\u7684\u53cd\u9988",
  "preparationBaseline": "\u51c6\u5907\u57fa\u51c6",
  "visitOutcome": "\u672c\u6b21\u6536\u83b7",
  "proposedContent": "\u62df\u6c89\u6dc0",
  "followUpActionTitle": "\u672c\u6b21\u540e\u7eed\u884c\u52a8",
  "actionContent": "\u884c\u52a8\u5185\u5bb9",
  "responsibility": "\u8d1f\u8d23\u5b89\u6392",
  "self": "\u672c\u4eba",
  "completionEvidence": "\u5b8c\u6210\u4f9d\u636e",
  "completionEvidenceText": "\u53d6\u5f97\u5bf9\u65b9\u786e\u8ba4\u7684\u8d44\u6599\u4e0e\u4e0b\u4e00\u6b21\u6c9f\u901a\u5b89\u6392\u3002",
  "sampleResult": "\u7ed3\u679c\u6837\u4f8b",
  "resultText": "\u5df2\u53d6\u5f97\u8d44\u6599\u6e05\u5355\uff0c\u7ea6\u5b9a\u4e0b\u4e00\u6b21\u6c9f\u901a\uff1b\u5546\u673a\u9636\u6bb5\u548c\u627f\u8bfa\u72b6\u6001\u4fdd\u6301\u539f\u6d41\u7a0b\u3002",
  "nextVisitTitle": "\u4e0b\u4e00\u8f6e\u62dc\u8bbf\u51c6\u5907",
  "preparationFocus": "\u51c6\u5907\u91cd\u70b9",
  "nextVisitHint": "\u5173\u8054\u672c\u6b21\u590d\u76d8\u793a\u4f8b\uff0c\u4e0d\u81ea\u52a8\u786e\u8ba4\u4e0b\u4e00\u6b21\u5b89\u6392\u3002"
} as const;

type VisitCase = typeof CASES[number];
type Mode = keyof typeof T.modes;
type IconName = ComponentProps<typeof Icon>["name"];
type SourceAction = (button: HTMLButtonElement) => void;

function StageSection({ title, icon, action, children }: {
  readonly title: string;
  readonly icon: IconName;
  readonly action?: ReactNode;
  readonly children: ReactNode;
}) {
  return <section className={styles.section} aria-label={title}>
    <header className={styles.heading}>
      <div className={styles.headingTitle}><Icon name={icon} size="lg" aria-hidden="true"/><h2>{title}</h2></div>
      {action}
    </header>
    {children}
  </section>;
}

function SourceButton({ onSource }: { readonly onSource: SourceAction }) {
  return <Button size="md" variant="ghost" onClick={e => onSource(e.currentTarget)}><Icon name="book-open" size="xs"/>{T.source}</Button>;
}

function ReadonlyRow({ icon, label, children }: {
  readonly icon: IconName;
  readonly label: string;
  readonly children: ReactNode;
}) {
  return <div className={styles.fieldRow}>
    <span className={styles.fieldLabel}><Icon name={icon} size="sm" aria-hidden="true"/>{label}{COPY.colon}</span>
    <div className={styles.fieldValue}>{children}</div>
  </div>;
}

export function VisitFeedbackStage({ actualWhen, note, recorded, recordedWhen, recordedLabel, baseline, pending, canAct, mode, onActualChange, onNoteChange, onLoad, onRecord, onMaterialRetry, onAnalyse }: {
  readonly actualWhen: string;
  readonly note: string;
  readonly recorded: string;
  readonly recordedWhen: string;
  readonly recordedLabel: string;
  readonly baseline: VisitBaseline | null;
  readonly pending: boolean;
  readonly canAct: boolean;
  readonly mode: Mode;
  readonly onActualChange: (value: string) => void;
  readonly onNoteChange: (value: string) => void;
  readonly onLoad: () => void;
  readonly onRecord: () => void;
  readonly onMaterialRetry: () => void;
  readonly onAnalyse: () => void;
}) {
  return <div className={styles.stage} data-workboard-block={VISIT_BLOCKS.feedback.id} data-template-version={VISIT_BLOCKS.feedback.templateVersion}>
    <StageSection title={T.feedbackTitle} icon="edit" action={<Tag>{T.sample}</Tag>}>
      <div className={styles.card}>
        <div className={styles.fieldRow}>
          <span className={styles.fieldLabel}><Icon name="calendar" size="sm" aria-hidden="true"/>{COPY.happenedAt}{COPY.colon}</span>
          <VisitDateTime label={T.actual} disabled={pending} value={actualWhen} onChange={onActualChange}/>
        </div>
        <div className={styles.fieldRow}>
          <Label htmlFor="feedback" className={styles.fieldLabel}><Icon name="chat-circle" size="sm" aria-hidden="true"/>{COPY.rawFeedback}{COPY.colon}</Label>
          <Textarea id="feedback" aria-label={T.note} className={styles.feedbackInput} rows={7} disabled={pending} value={note} onChange={e => onNoteChange(e.target.value)}/>
        </div>
        <p className={styles.meta}>{T.privacy}</p>
        <div className={styles.actions}>
          <Button size="md" variant="ghost" disabled={pending} onClick={onLoad}>{T.load}</Button>
          <Button size="default" disabled={pending || !canAct || !note.trim() || !actualWhen} onClick={onRecord}>{T.record}</Button>
        </div>
      </div>
    </StageSection>

    <StageSection title={T.materialTitle} icon="file-text">
      <article className={styles.documentCard}>
        <Icon name="file-text" size="lg" aria-hidden="true"/>
        <div className={styles.documentContent}>
          <h3>{T.materialName}</h3>
          <p className={styles.meta}>{T.materialHint}</p>
          {mode === "material" ? <>
            <p role="alert" className={styles.warning}>{T.materialFail}</p>
            <div className={styles.actions}><Button size="md" variant="secondary" onClick={onMaterialRetry}>{T.materialRetry}</Button></div>
          </> : <div className={styles.row}><Tag tone="info">{COPY.sampleCitation}</Tag></div>}
        </div>
      </article>
    </StageSection>

    {recorded ? <StageSection title={COPY.recordedFeedbackTitle} icon="check-circle" action={<Tag tone="success">{recordedLabel}</Tag>}>
      <div className={styles.card}>
        <ReadonlyRow icon="calendar" label={COPY.happenedAt}><p>{recordedWhen.replace("T", " ")}</p></ReadonlyRow>
        <ReadonlyRow icon="target" label={COPY.preparationBaseline}><p>{baseline ? `${T.baseline} P${baseline.revision}: ${goalSummary(baseline.goals)}` : T.noBaseline}</p></ReadonlyRow>
        <div className={styles.actions}><Button size="default" onClick={onAnalyse}>{T.analyse}<Icon name="arrow-right" size="sm"/></Button></div>
      </div>
    </StageSection> : null}
  </div>;
}

export function VisitReviewStage({ c, baseline, validAnalysis, recorded, isExample, mode, onSource, onAnalyse, onRetry, onSettle }: {
  readonly c: VisitCase;
  readonly baseline: VisitBaseline | null;
  readonly validAnalysis: boolean;
  readonly recorded: string;
  readonly isExample: boolean;
  readonly mode: Mode;
  readonly onSource: SourceAction;
  readonly onAnalyse: () => void;
  readonly onRetry: () => void;
  readonly onSettle: () => void;
}) {
  const limited = mode === "sparse" || mode === "conflict";
  return <div className={styles.stage} data-workboard-block={VISIT_BLOCKS["goal-comparison"].id} data-template-version="1">
    {validAnalysis ? <>
      <StageSection title={T.reviewTitle} icon="scales" action={<SourceButton onSource={onSource}/>}>
        <div className={styles.card}>
          <p className={styles.meta}>{T.reviewHint}</p>
          {!baseline ? <p className={styles.warning}>{T.noBaseline}</p> : null}
          <ReadonlyRow icon="scales" label={COPY.visitOutcome}><p>{mode === "sparse" ? T.sparseText : mode === "conflict" ? T.conflictText : c.finding}</p></ReadonlyRow>
        </div>
      </StageSection>

      <StageSection title={T.goalCompare} icon="target">
        <div className={styles.comparisonCards}><VisitGoalComparison c={c} baseline={baseline} sparse={mode === "sparse"} conflict={mode === "conflict"}/></div>
      </StageSection>

      {limited ? <StageSection title={mode === "sparse" ? T.sparseTitle : T.conflictTitle} icon="warning">
        <div className={styles.card}><p>{mode === "sparse" ? T.sparseText : T.conflictText}</p></div>
      </StageSection> : <div className={styles.reviewGrid}>
        <StageSection title={T.positive} icon="check-circle"><div className={styles.card}><p>{c.positive}</p><div className={styles.actions}><SourceButton onSource={onSource}/></div></div></StageSection>
        <StageSection title={T.gap} icon="search"><div className={styles.card}><p>{c.gap}</p><div className={styles.actions}><SourceButton onSource={onSource}/></div></div></StageSection>
        <StageSection title={T.mistake} icon="warning"><div className={styles.card}><p>{T.noMistake}</p></div></StageSection>
      </div>}

      <StageSection title={T.private} icon="lock">
        <div className={styles.card}><p>{T.privateText}</p></div>
      </StageSection>
      <StageSection title={T.businessReport} icon="file-text">
        <div className={styles.card}>
          <p>{limited ? T.unknown : c.business}</p>
          <div className={styles.actions}><Button size="default" disabled={limited} onClick={onSettle}>{T.settleTitle}<Icon name="arrow-right" size="sm"/></Button></div>
        </div>
      </StageSection>
    </> : <StageSection title={T.notAnalysed} icon="scales">
      <div className={styles.card}>
        <p>{mode === "model" ? T.analyseFail : recorded && !isExample ? T.custom : T.notRecorded}</p>
        <div className={styles.actions}>
          {mode === "model" ? <Button size="md" variant="secondary" onClick={onRetry}>{T.retry}</Button> : null}
          <Button size="default" disabled={!recorded || mode === "changed"} onClick={onAnalyse}>{T.analyse}</Button>
        </div>
      </div>
    </StageSection>}
  </div>;
}

export type VisitSettlementItem = { id: string; target: string; kind: string; text: string };

export function VisitSettlementStage({ canSettle, items, selected, receipts, pending, onSelectionChange, onDifference, onApply, onAction }: {
  readonly canSettle: boolean;
  readonly items: readonly VisitSettlementItem[];
  readonly selected: readonly string[];
  readonly receipts: readonly string[];
  readonly pending: boolean;
  readonly onSelectionChange: (id: string, selected: boolean) => void;
  readonly onDifference: (id: string, button: HTMLButtonElement) => void;
  readonly onApply: () => void;
  readonly onAction: () => void;
}) {
  return <div className={styles.stage} data-workboard-block={VISIT_BLOCKS.settlement.id} data-template-version="1">
    <StageSection title={T.settleTitle} icon="clipboard">
      {canSettle ? <>
        <p className={styles.meta}>{T.settleHint}</p>
        <div className={styles.cardList}>{items.map(item => <article key={item.id} className={styles.card}>
          <header className={styles.cardHeader}>
            <label className={styles.selection}>
              <Checkbox aria-label={`${T.select}${COPY.colon}${item.kind} / ${item.target}`} checked={selected.includes(item.id)} disabled={pending || receipts.includes(item.id)} onCheckedChange={v => onSelectionChange(item.id, v === true)}/>
              <span className={styles.cardTitle}>{item.kind}</span>
            </label>
            <Tag tone={receipts.includes(item.id) ? "success" : "neutral"}>{receipts.includes(item.id) ? `${T.receipt} R-${item.id}` : T.pending}</Tag>
          </header>
          <ReadonlyRow icon={item.id === "action" ? "flag" : item.id === "account" ? "buildings" : OPPORTUNITY_ICON} label={T.target}><p>{item.target}</p></ReadonlyRow>
          <ReadonlyRow icon="file-text" label={COPY.proposedContent}><p>{item.text}</p></ReadonlyRow>
          <div className={styles.actions}><Button size="md" variant="ghost" onClick={e => onDifference(item.id, e.currentTarget)}><Icon name="book-open" size="xs"/>{T.difference}</Button></div>
        </article>)}</div>
        <div className={styles.actions}>
          <Button size="default" variant="secondary" onClick={onAction}>{T.actionTitle}</Button>
          <Button size="default" disabled={pending || !selected.length} onClick={onApply}>{T.apply}</Button>
        </div>
      </> : <div className={styles.card}><EmptyState title={T.nothing}/></div>}
    </StageSection>
  </div>;
}

export function VisitActionStage({ c, hasAction, done, nextRound, canAct, onDone, onNextVisit }: {
  readonly c: VisitCase;
  readonly hasAction: boolean;
  readonly done: boolean;
  readonly nextRound: boolean;
  readonly canAct: boolean;
  readonly onDone: () => void;
  readonly onNextVisit: () => void;
}) {
  return <div className={styles.stage} data-workboard-block={VISIT_BLOCKS.actions.id} data-template-version="1">
    <StageSection title={T.actionTitle} icon="flag">
      <p className={styles.meta}>{T.actionHint}</p>
      {hasAction ? <article className={styles.card}>
        <header className={styles.cardHeader}><h3>{COPY.followUpActionTitle}</h3><Tag tone={done ? "success" : "info"}>{done ? T.done : T.pending}</Tag></header>
        <ReadonlyRow icon="flag" label={COPY.actionContent}><p>{c.action}</p></ReadonlyRow>
        <ReadonlyRow icon="user" label={COPY.responsibility}><div className={styles.row}><span>{COPY.self}</span><span className={styles.meta}>2026-12-04</span></div></ReadonlyRow>
        <ReadonlyRow icon="check-circle" label={COPY.completionEvidence}><p>{COPY.completionEvidenceText}</p></ReadonlyRow>
        {done ? <div className={styles.result}><span className={styles.resultLabel}><Icon name="check-circle" size="sm"/>{COPY.sampleResult}</span><p>{COPY.resultText}</p></div> : null}
        <div className={styles.actions}>
          <Button size="default" variant="secondary" disabled={!canAct} onClick={onNextVisit}>{T.nextVisit}</Button>
          {!done ? <Button size="default" disabled={!canAct} onClick={onDone}>{T.markDone}</Button> : null}
        </div>
      </article> : <div className={styles.card}><EmptyState title={T.nothing}/></div>}
    </StageSection>
    {hasAction && nextRound ? <StageSection title={COPY.nextVisitTitle} icon="calendar">
      <div className={styles.card}>
        <div className={styles.row}><Tag tone="info">{T.nextDraft}</Tag></div>
        <ReadonlyRow icon="target" label={COPY.preparationFocus}><p>{T.newRound}</p></ReadonlyRow>
        <p className={styles.meta}>{COPY.nextVisitHint}</p>
      </div>
    </StageSection> : null}
  </div>;
}
