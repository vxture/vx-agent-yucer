"use client";

import { useState } from "react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger, Icon } from "@vxture/design-ui";
import { useLocale, useMessages } from "../lib/i18n/provider";
import { MemberName } from "../lib/member-names";
import { riskLanePreview } from "../lib/risk-lane-preview";
import { Tag } from "./tag";
import { StaleMark } from "./stale-mark";
import { CitationList } from "./citation-list";
import type { Judgement } from "./judgement-note";
import {
  findingSource,
  type FindingSource,
  type LaneJudgement,
  type RiskLevel,
  type RiskTypeResult,
} from "../../domains/account/lib/risk-types";
import styles from "./risk-types.module.css";

// 风险分型 (YC-021 L5): the five risk types side by side, each with what it
// rests on and who to go to. Inside the assessment card, under the factors -
// the same facts regrouped by who can act on them, not a new card.
//
// THE RULES ENGINE'S JUDGEMENTS LIVE HERE TOO (owner, 2026-09-24: 合并进风险
// 分型). Each joined the lane it is about (mergeJudgements); its line opens in
// place to the trigger condition and the cited rows. The title says which
// lanes carry something due today.

export type LaneRisk = RiskTypeResult & { readonly judgements: readonly (Judgement & LaneJudgement)[] };

const LEVEL_TONE: Record<RiskLevel, "danger" | "warning" | "success" | "neutral"> = {
  risk: "danger",
  watch: "warning",
  clear: "success",
  unknown: "neutral",
};

// The row's left edge carries the level (owner, 2026-09-24: 只带左边线的轻量
// 表格, 信息展开, 松散布局) - the tag says it in words, the edge lets the eye
// run down five rows and see where the trouble is.
const RISK_PANEL_COPY = {
  "zh-CN": {
    count: (n: number) => `${n} \u6761\u4fe1\u606f`,
    show: "\u67e5\u770b\u5168\u90e8",
    hide: "\u6536\u8d77\u660e\u7ec6",
  },
  "en-US": { count: (n: number) => `${n} items`, show: "View all", hide: "Hide details" },
};

// 来源作为开头标签 (owner, 2026-09-24: 规则判断 | 智能分析 | 人工填报). A fixed
// width so the text after it starts on one line down the lane.
function SourceTag({ source }: { readonly source: FindingSource }) {
  const { RISK_TEXT } = useMessages();
  return (
    <span className={styles.source} title={RISK_TEXT.sourceHint[source]}>
      <Tag tone={source === "model" ? "info" : "neutral"}>{RISK_TEXT.source[source]}</Tag>
    </span>
  );
}

function JudgementLine({ judgement }: { readonly judgement: Judgement & LaneJudgement }) {
  const { RISK_TEXT } = useMessages();
  const [open, setOpen] = useState(false);
  const citations = judgement.citations ?? [];
  const canOpen = Boolean(judgement.rule) || citations.length > 0;
  return (
    <div className={styles.judgement}>
      <button data-control-kind="structural"
        type="button"
        disabled={!canOpen}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        title={canOpen ? RISK_TEXT.showEvidence : undefined}
        className={styles.judgementTrigger}
      >
        <SourceTag source={judgement.source} />
        <span className={styles.claim}>{judgement.claim}</span>
        {judgement.freshness?.stale ? (
          <span className="shrink-0">
            <StaleMark freshness={judgement.freshness} />
          </span>
        ) : null}
        {canOpen ? (
          <Icon name={open ? "chevron-down" : "chevron-right"} size="sm" className="text-muted-foreground shrink-0" />
        ) : null}
      </button>
      {open && judgement.rule ? <p className={styles.rule}>{judgement.rule}</p> : null}
      {open && citations.length > 0 ? (
        <div className={styles.evidence}>
          <CitationList citations={citations} />
        </div>
      ) : null}
    </div>
  );
}

function RiskLane({ risk: r }: { readonly risk: LaneRisk }) {
  const { RISK_TEXT, healthReasonText } = useMessages();
  const text = RISK_PANEL_COPY[useLocale()];
  const [open, setOpen] = useState(false);
  const acting = r.level === "risk" || r.level === "watch";
  const count = r.judgements.length + r.findings.length;
  const { judgement: firstJudgement, finding: firstFinding, otherJudgements, otherFindings: remainingFindings } = riskLanePreview(r.judgements, r.findings);
  const hasMore = otherJudgements.length > 0 || remainingFindings.length > 0;
  const finding = (f: LaneRisk["findings"][number], key: number) => <div key={key} className={styles.finding}>
    <SourceTag source={findingSource(f)} />
    <span>{f.code === "renewal" ? healthReasonText(f.reason) : RISK_TEXT.finding(f)}</span>
  </div>;
  return <Collapsible open={open} onOpenChange={setOpen} className={styles.lane} data-level={r.level}>
    <div className={styles.laneHeader}>
      <h3>{RISK_TEXT.type[r.type]}</h3>
      <Tag tone={LEVEL_TONE[r.level]}>{RISK_TEXT.level[r.level]}</Tag>
      {count > 0 ? <span className={styles.count}>{text.count(count)}</span> : null}
    </div>
    <div className={styles.preview}>
      {firstJudgement ? <JudgementLine judgement={firstJudgement}/> : null}
      {firstFinding ? finding(firstFinding, 0) : null}
      {!firstJudgement && !firstFinding ? <p className={styles.empty}>{RISK_TEXT.noFinding(r.level)}</p> : null}
    </div>
    <div className={styles.laneFooter}>
      {acting ? <div className={styles.owner}>
        <span className={styles.ownerRole}>{RISK_TEXT.role[r.who.role]}</span>
        {r.who.name ? <MemberName name={r.who.name}/> : <span className={styles.ownerRole}>{RISK_TEXT.whoUnassigned}</span>}
      </div> : <span/>}
      {hasMore ? <CollapsibleTrigger type="button" className={styles.expand} aria-label={`${RISK_TEXT.type[r.type]} - ${open ? text.hide : text.show} (${count})`}>
        {open ? text.hide : text.show}<Icon name={open ? "chevron-up" : "chevron-down"} size="xs" aria-hidden="true"/>
      </CollapsibleTrigger> : null}
    </div>
    {hasMore ? <CollapsibleContent className={styles.details}>
      {otherJudgements.map(j => <JudgementLine key={j.id} judgement={j}/>)}
      {remainingFindings.map((item, index) => finding(item, index))}
    </CollapsibleContent> : null}
  </Collapsible>;
}

export function RiskTypes({ risks }: { readonly risks: readonly LaneRisk[] }) {
  const { RISK_TEXT } = useMessages();
  const dueToday = risks.filter((r) => r.judgements.some((j) => j.urgency === "today"));
  return (
    <div className={styles.risks}>
      <div className={styles.heading}>
        <span>{RISK_TEXT.title}</span>
        {dueToday.length > 0 ? (
          <Tag tone="danger">{RISK_TEXT.today(dueToday.map((r) => RISK_TEXT.type[r.type]).join(RISK_TEXT.lanesJoin))}</Tag>
        ) : null}
      </div>
      <div className={styles.lanes}>{risks.map(r => <RiskLane key={r.type} risk={r}/>)}</div>
    </div>
  );
}
