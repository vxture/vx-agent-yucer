"use client";

import Link from "next/link";
import { Icon } from "@vxture/design-ui";
import { useLocale, useMessages } from "../lib/i18n/provider";
import { MemberName } from "../lib/member-names";
import { formatMoney } from "../lib/view-model";
import type { DealHandoffData, HandoffRead } from "../lib/deal-handoff";
import { SectionHeader } from "./help-section";
import { DealContentSection as Section } from "./deal-content-section";
import { Tag } from "./tag";
import { SectionActionButton } from "./section-actions";
import styles from "./deal-handoff.module.css";

const COPY = {
  "zh-CN": {
    title: "\u5408\u540c\u4e0e\u4ea4\u4ed8", contracts: "\u672c\u5355\u5408\u540c", projects: "\u4ea4\u4ed8\u9879\u76ee",
    noContracts: "\u6682\u65e0\u5173\u8054\u672c\u5546\u673a\u7684\u5408\u540c", noProjects: "\u6682\u65e0\u5173\u8054\u672c\u5546\u673a\u7684\u4ea4\u4ed8\u9879\u76ee",
    refused: "\u5f53\u524d\u65e0\u6743\u67e5\u770b", failed: "\u6682\u65f6\u65e0\u6cd5\u8bfb\u53d6\uff0c\u8bf7\u5237\u65b0\u91cd\u8bd5", unknown: "\u672a\u767b\u8bb0",
    signed: "\u7b7e\u7f72", term: "\u671f\u9650", manager: "\u9879\u76ee\u8d1f\u8d23\u4eba", ends: "\u9884\u8ba1\u7ed3\u675f", ledger: "\u5ba2\u6237\u4e1a\u52a1\u53f0\u8d26",
  },
  "en-US": {
    title: "Contracts and delivery", contracts: "Contracts for this opportunity", projects: "Delivery projects",
    noContracts: "No contracts linked to this opportunity", noProjects: "No delivery projects linked to this opportunity",
    refused: "You cannot view these records", failed: "Unable to read records. Refresh to retry.", unknown: "Not recorded",
    signed: "Signed", term: "Term", manager: "Project owner", ends: "Expected end", ledger: "Customer business records",
  },
} as const;

export function DealHandoff({ data, accountHref }: { readonly data: DealHandoffData; readonly accountHref?: string }) {
  const locale = useLocale(), text = COPY[locale], { CONTRACT_TEXT: C, PROJECT_STATUS_LABEL } = useMessages();
  const phaseText = { draft: C.phaseDraft, pending: C.phasePending, in_force: C.phaseInForce, lapsed: C.phaseLapsed, renewed: C.phaseRenewed, terminated: C.phaseTerminated };
  const day = (value: string | null) => value ? new Intl.DateTimeFormat(locale, { timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(value)) : text.unknown;
  const empty = <T,>(read: HandoffRead<T>, noItems: string) => read.kind === "ready" ? read.items.length ? null : noItems : read.kind === "refused" ? text.refused : text.failed;
  return <Section collapsible id="deal-handoff" icon="flag" title={text.title}
    actions={{ primary: accountHref ? <SectionActionButton intent="primary" render={<Link href={accountHref} />} nativeButton={false}>{text.ledger}<Icon name="arrow-right" size="sm"/></SectionActionButton> : undefined }}>
    <div className={styles.grid}>
      <section className={styles.group} aria-label={text.contracts}>
        <SectionHeader level={3} icon="receipt" title={text.contracts}/>
        {empty(data.contracts, text.noContracts) ? <p className={styles.empty}>{empty(data.contracts, text.noContracts)}</p> : null}
        {data.contracts.kind === "ready" ? <div className={styles.list}>{data.contracts.items.map(row => <article key={row.id} className={styles.record}>
          <div className={styles.row}><span className={styles.name}>{row.name}</span><Tag tone={row.phase === "in_force" || row.phase === "renewed" ? "success" : row.phase === "lapsed" ? "warning" : "neutral"}>{phaseText[row.phase]}</Tag></div>
          <div className={styles.row}><span className={styles.meta}>{row.number}</span><span>{formatMoney(row.amount, row.currency, locale)}</span></div>
          <div className={styles.meta}>{text.signed} {day(row.signedAt)}</div>
          <div className={styles.meta}>{text.term} {day(row.termStart)} {"\u2014"} {day(row.termEnd)}</div>
        </article>)}</div> : null}
      </section>
      <section className={styles.group} aria-label={text.projects}>
        <SectionHeader level={3} icon="flag" title={text.projects}/>
        {empty(data.projects, text.noProjects) ? <p className={styles.empty}>{empty(data.projects, text.noProjects)}</p> : null}
        {data.projects.kind === "ready" ? <div className={styles.list}>{data.projects.items.map(row => <article key={row.id} className={styles.record}>
          <div className={styles.row}><Link className={styles.name} href={`/delivery/project?id=${encodeURIComponent(row.id)}`}>{row.name}<Icon name="arrow-right" size="xs"/></Link><Tag tone={row.status === "delivered" ? "success" : row.status === "on_hold" ? "warning" : "neutral"}>{PROJECT_STATUS_LABEL[row.status] ?? text.unknown}</Tag></div>
          <div className={styles.row}><span className={styles.meta}>{row.number}</span><span>{formatMoney(row.amount, row.currency, locale)}</span></div>
          <div className={styles.row}><span className={styles.meta}>{text.manager}</span>{row.managerSub ? <MemberName sub={row.managerSub}/> : <span className={styles.meta}>{text.unknown}</span>}</div>
          <div className={styles.meta}>{text.ends} {day(row.endsAt)}</div>
        </article>)}</div> : null}
      </section>
    </div>
  </Section>;
}
