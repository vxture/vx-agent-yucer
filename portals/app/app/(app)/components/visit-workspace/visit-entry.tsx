"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, Icon } from "@vxture/design-ui";
import type { VisitOptions } from "./contract";
import { V } from "./copy";
import { Tag } from "../tag";
import type { VisitAdvice } from "../../../domains/copilot/lib/visit-advice";
import { useLocale } from "../../lib/i18n/provider";
import { MemberName } from "../../lib/member-names";
import { SectionHeader } from "../help-section";
import { DealContentSection as Section } from "../deal-content-section";
import { SectionActionButton } from "../section-actions";
import styles from "../visit-ui/stages.module.css";
import entry from "./visit-entry.module.css";

interface Publication { id: string; visitId: string; reportId: string; content: VisitAdvice; createdAt: string; current: boolean }
type ReadState<T> = { state: "loading" } | { state: "failed" } | { state: "ready"; value: T };
interface EntryReads { key: string; options: ReadState<VisitOptions>; publications: ReadState<Publication[]> }
const loading = { state: "loading" } as const;

async function readJson<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { cache: "no-store", signal });
  if (!response.ok) throw Error("visit_entry_unavailable");
  return response.json() as Promise<T>;
}

export function VisitEntry({ accountId, opportunityId, allowNew = true, mode = "customer" }: { readonly accountId: string; readonly opportunityId?: string; readonly allowNew?: boolean; readonly mode?: "customer" | "opportunity" }) {
  const key = `${accountId}:${opportunityId ?? ""}`;
  const [reads, setReads] = useState<EntryReads>({ key, options: loading, publications: loading });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setReads({ key, options: loading, publications: loading });
    const query = new URLSearchParams({ account: accountId });
    if (opportunityId) query.set("opportunity", opportunityId);
    const update = (patch: Partial<Pick<EntryReads, "options" | "publications">>) => {
      if (active) setReads(previous => previous.key === key ? { ...previous, ...patch } : previous);
    };
    void readJson<VisitOptions>(`/api/visits?${query}`, controller.signal)
      .then(value => update({ options: { state: "ready", value } }), () => update({ options: { state: "failed" } }));
    void readJson<Publication[]>(`/api/visits/publications?${query}`, controller.signal)
      .then(value => update({ publications: { state: "ready", value } }), () => update({ publications: { state: "failed" } }));
    return () => { active = false; controller.abort(); };
  }, [accountId, opportunityId, key, attempt]);

  // Render the new object's loading state immediately, before its effect runs.
  const options = reads.key === key ? reads.options : loading;
  const publications = reads.key === key ? reads.publications : loading;
  const href = (visitId: string) => {
    const query = new URLSearchParams({ account: accountId });
    if (visitId === "new") {
      if (opportunityId) query.set("opportunity", opportunityId);
      return `/account/visit/new?${query}`;
    }
    query.set("visit", visitId);
    if (opportunityId) query.set("opportunity", opportunityId);
    return `/copilot?${query}`;
  };
  const failed = options.state === "failed" || publications.state === "failed";
  if (mode === "opportunity") return <OpportunityVisitEntry options={options} publications={publications} href={href} allowNew={allowNew} onRetry={() => setAttempt(value => value + 1)}/>;
  const retry = () => setAttempt(value => value + 1);
  return <div className={entry.root}>
    <Section collapsible icon="calendar" title={V.boardLabel} actions={{
      primary: allowNew && options.state === "ready" && options.value.canWrite ? <SectionActionButton intent="primary" render={<Link href={href("new")} />} nativeButton={false}><Icon name="plus" size="sm"/>{V.newVisit}</SectionActionButton> : undefined,
      secondary: failed ? <SectionActionButton onClick={retry}><Icon name="refresh" size="sm"/>{V.refresh}</SectionActionButton> : undefined,
      more: [{ id: "refresh", label: V.refresh, icon: "refresh", onSelect: retry }],
    }}>
    <div aria-live="polite">
      {options.state === "loading" ? <p className={styles.meta}>{V.loading}</p> : null}
      {options.state === "failed" ? <p className={styles.warning}>{V.error}</p> : null}
      {options.state === "ready" ? options.value.visits.length ? <div className={styles.cardList}>
        {options.value.visits.slice(0, 5).map(visit => <div key={visit.id} className={styles.cardHeader}>
          <Link className="text-primary-text hover:underline" href={href(visit.id)}>{visit.subject}</Link>
          <Tag>{visit.status === "occurred" ? V.review : visit.status === "scheduled" ? V.confirmed : V.unconfirmed}</Tag>
        </div>)}
      </div> : <p className={styles.meta}>{opportunityId ? "\u6682\u65e0\u5173\u8054\u672c\u5355\u7684\u62dc\u8bbf\u8bb0\u5f55\u3002" : "\u6682\u65e0\u62dc\u8bbf\u8bb0\u5f55\u3002"}</p> : null}
    </div>
    </Section>
    <Section collapsible icon="clipboard" title={V.publications} actions={{ more: [{ id: "refresh", label: V.refresh, icon: "refresh", onSelect: retry }] }}>
    <div className={styles.cardList} aria-live="polite">
      {publications.state === "loading" ? <p className={styles.meta}>{V.loading}</p> : null}
      {publications.state === "failed" ? <p className={styles.warning}>{V.error}</p> : null}
      {publications.state === "ready" && !publications.value.length ? <p className={styles.meta}>{V.noPublications}</p> : null}
      {publications.state === "ready" ? publications.value.map(publication => <article key={publication.id} className={styles.card}>
        <Tag tone={publication.current ? "success" : "warning"}>{publication.current ? V.published : V.historyReport}</Tag>
        {publication.content.blocks.map(block => <p key={block.id}>{block.type === "goal-comparison" ? block.summary : block.opening}</p>)}
        {publication.content.capability === "account.visit.review" && !publication.content.blocks.length ? [...publication.content.positive, ...publication.content.gaps, ...publication.content.uncertain, ...publication.content.actions].map((row, i) => <p key={i}>{row.text}</p>) : null}
        <Button size="md" variant="ghost" render={<Link href={href(publication.visitId)} />} nativeButton={false}>{V.sources}</Button>
      </article>) : null}
    </div></Section>
  </div>;
}

const ENTRY_COPY = {
  "zh-CN": {
    title: "\u62dc\u8bbf\u4e0e\u534f\u4f5c", new: "\u51c6\u5907\u62dc\u8bbf", refresh: "\u91cd\u8bd5", loading: "\u6b63\u5728\u8bfb\u53d6",
    visitsFailed: "\u6682\u65f6\u65e0\u6cd5\u8bfb\u53d6\u672c\u5355\u62dc\u8bbf\uff0c\u8bf7\u91cd\u8bd5\u3002", reportsFailed: "\u6682\u65f6\u65e0\u6cd5\u8bfb\u53d6\u5df2\u53d1\u5e03\u6210\u679c\uff0c\u8bf7\u91cd\u8bd5\u3002",
    pending: "\u5f85\u5f00\u5c55", occurred: "\u5df2\u53d1\u751f", ended: "\u5df2\u7ed3\u675f", empty: "\u6682\u65e0\u5173\u8054\u672c\u5355\u7684\u62dc\u8bbf", noPending: "\u6682\u65e0\u5f85\u5f00\u5c55\u7684\u62dc\u8bbf",
    draft: "\u51c6\u5907\u4e2d", scheduled: "\u5df2\u786e\u8ba4", happened: "\u5df2\u53cd\u9988", closed: "\u5df2\u7ed3\u675f", cancelled: "\u5df2\u53d6\u6d88",
    prepare: "\u7ee7\u7eed\u51c6\u5907", arrangement: "\u67e5\u770b\u5b89\u6392", review: "\u7ee7\u7eed\u590d\u76d8", record: "\u67e5\u770b\u8bb0\u5f55", owner: "\u8d1f\u8d23\u4eba",
    publications: "\u5df2\u53d1\u5e03\u6210\u679c", noPublications: "\u6682\u65e0\u5df2\u53d1\u5e03\u7684\u672c\u5355\u6210\u679c", preparation: "\u62dc\u8bbf\u51c6\u5907\u6210\u679c", comparison: "\u62dc\u8bbf\u590d\u76d8\u6210\u679c",
    current: "\u5f53\u524d\u7248\u672c", historical: "\u5386\u53f2\u7248\u672c", source: "\u67e5\u770b\u6765\u6e90", expand: "\u5c55\u5f00\u6210\u679c", published: "\u53d1\u5e03\u65f6\u95f4",
  },
  "en-US": {
    title: "Visits and collaboration", new: "Prepare visit", refresh: "Retry", loading: "Loading",
    visitsFailed: "Visits for this opportunity could not be loaded. Retry.", reportsFailed: "Published results could not be loaded. Retry.",
    pending: "Upcoming", occurred: "Occurred", ended: "Ended", empty: "No visits linked to this opportunity", noPending: "No upcoming visits",
    draft: "Preparing", scheduled: "Confirmed", happened: "Feedback recorded", closed: "Closed", cancelled: "Cancelled",
    prepare: "Continue preparation", arrangement: "View arrangement", review: "Continue review", record: "View record", owner: "Owner",
    publications: "Published results", noPublications: "No published results for this opportunity", preparation: "Visit preparation result", comparison: "Visit review result",
    current: "Current version", historical: "Historical version", source: "View source", expand: "Expand result", published: "Published on",
  },
} as const;

function publicationText(content: VisitAdvice): string[] {
  const blocks = content.blocks.map(block => block.type === "goal-comparison" ? block.summary : block.opening);
  return blocks.length || content.capability !== "account.visit.review" ? blocks : [...content.positive, ...content.gaps, ...content.mistakes, ...content.uncertain, ...content.actions].map(row => row.text);
}

function OpportunityVisitEntry({ options, publications, href, allowNew, onRetry }: {
  readonly options: ReadState<VisitOptions>;
  readonly publications: ReadState<Publication[]>;
  readonly href: (visitId: string) => string;
  readonly allowNew: boolean;
  readonly onRetry: () => void;
}) {
  const locale = useLocale(), text = ENTRY_COPY[locale];
  const visits = options.state === "ready" ? options.value.visits : [];
  const groups = [
    { id: "pending", label: text.pending, rows: visits.filter(visit => visit.status === "draft" || visit.status === "scheduled") },
    { id: "occurred", label: text.occurred, rows: visits.filter(visit => visit.status === "occurred") },
    { id: "ended", label: text.ended, rows: visits.filter(visit => visit.status === "closed" || visit.status === "cancelled") },
  ];
  const status = { draft: text.draft, scheduled: text.scheduled, occurred: text.happened, closed: text.closed, cancelled: text.cancelled };
  const action = { draft: text.prepare, scheduled: text.arrangement, occurred: text.review, closed: text.record, cancelled: text.record };
  return <div className={entry.root}>
    <Section collapsible icon="calendar" title={text.title} actions={{
      primary: allowNew && options.state === "ready" && options.value.canWrite ? <SectionActionButton intent="primary" render={<Link href={href("new")} />} nativeButton={false}><Icon name="plus" size="sm"/>{text.new}</SectionActionButton> : undefined,
      secondary: options.state === "failed" || publications.state === "failed" ? <SectionActionButton onClick={onRetry}><Icon name="refresh" size="sm"/>{text.refresh}</SectionActionButton> : undefined,
      more: [{ id: "refresh", label: text.refresh, icon: "refresh", onSelect: onRetry }],
    }}>
    <div className={entry.content} aria-live="polite">
      {options.state === "loading" ? <p className={entry.meta}>{text.loading}</p> : null}
      {options.state === "failed" ? <p className={entry.warning}>{text.visitsFailed}</p> : null}
      {options.state === "ready" && !visits.length ? <p className={entry.meta}>{text.empty}</p> : null}
      {options.state === "ready" && visits.length ? groups.map(group => group.rows.length || group.id === "pending" ? <div key={group.id} className={entry.group}>
        <SectionHeader level={3} title={group.label} titleSuffix={<span className={entry.count}>{group.rows.length}</span>}/>
        {!group.rows.length ? <p className={entry.meta}>{text.noPending}</p> : <ul className={entry.list}>{group.rows.map(visit => <li key={visit.id} className={entry.visit}>
          <div className={entry.subject}><Link href={href(visit.id)}>{visit.subject}</Link><Tag tone={visit.status === "scheduled" ? "info" : visit.status === "occurred" ? "success" : "neutral"}>{status[visit.status]}</Tag></div>
          <span className={entry.owner} aria-label={text.owner}><MemberName sub={visit.ownerSub}/></span>
          <Button size="md" variant="ghost" render={<Link href={href(visit.id)} />} nativeButton={false}>{action[visit.status]}<Icon name="arrow-right" size="xs"/></Button>
        </li>)}</ul>}
      </div> : null) : null}
    </div>
    </Section>
    <Section collapsible icon="clipboard" title={<span>{text.publications}{publications.state === "ready" ? <span className={entry.count}> {publications.value.length}</span> : null}</span>}
      actions={{ more: [{ id: "refresh", label: text.refresh, icon: "refresh", onSelect: onRetry }] }}>
    <div className={entry.publications} aria-live="polite">
      {publications.state === "loading" ? <p className={entry.meta}>{text.loading}</p> : null}
      {publications.state === "failed" ? <p className={entry.warning}>{text.reportsFailed}</p> : null}
      {publications.state === "ready" && !publications.value.length ? <p className={entry.meta}>{text.noPublications}</p> : null}
      {publications.state === "ready" ? publications.value.map(publication => {
        const rows = publicationText(publication.content), date = new Date(publication.createdAt);
        return <article key={publication.id} className={entry.publication}>
          <SectionHeader level={3} title={publication.content.capability === "account.visit.prepare" ? text.preparation : text.comparison}
            titleSuffix={<Tag tone={publication.current ? "success" : "warning"}>{publication.current ? text.current : text.historical}</Tag>}
            action={<Button size="md" variant="ghost" render={<Link href={href(publication.visitId)} />} nativeButton={false}>{text.source}<Icon name="arrow-right" size="xs"/></Button>}/>
          {rows[0] ? <p className={entry.preview}>{rows[0]}</p> : null}
          <div className={entry.publicationFooter}>
            {rows.length ? <details><summary>{text.expand}</summary><div className={entry.result}>{rows.map((row, i) => <p key={i}>{row}</p>)}</div></details> : null}
            {Number.isFinite(date.getTime()) ? <time className={entry.meta} dateTime={publication.createdAt}>{text.published} {new Intl.DateTimeFormat(locale, { timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit" }).format(date)}</time> : null}
          </div>
        </article>;
      }) : null}
    </div>
    </Section>
  </div>;
}
