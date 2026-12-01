"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, Icon } from "@vxture/design-ui";
import type { VisitOptions } from "./contract";
import { V } from "./copy";
import { Tag } from "../tag";
import type { VisitAdvice } from "../../../domains/copilot/lib/visit-advice";
import styles from "../visit-ui/stages.module.css";

interface Publication { id: string; visitId: string; reportId: string; content: VisitAdvice; createdAt: string; current: boolean }
type ReadState<T> = { state: "loading" } | { state: "failed" } | { state: "ready"; value: T };
interface EntryReads { key: string; options: ReadState<VisitOptions>; publications: ReadState<Publication[]> }
const loading = { state: "loading" } as const;

async function readJson<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { cache: "no-store", signal });
  if (!response.ok) throw Error("visit_entry_unavailable");
  return response.json() as Promise<T>;
}

export function VisitEntry({ accountId, opportunityId, allowNew = true }: { readonly accountId: string; readonly opportunityId?: string; readonly allowNew?: boolean }) {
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
    const query = new URLSearchParams({ visit: visitId, account: accountId });
    if (opportunityId) query.set("opportunity", opportunityId);
    return `/copilot?${query}`;
  };
  const failed = options.state === "failed" || publications.state === "failed";
  return <div className={styles.card}>
    <header className={styles.cardHeader}>
      <h3 className={styles.row}><Icon name="clipboard" size="sm" />{V.boardLabel}</h3>
      <div className={styles.actions}>
        {failed ? <Button size="md" variant="ghost" onClick={() => setAttempt(value => value + 1)}><Icon name="refresh" size="xs" />{V.refresh}</Button> : null}
        {allowNew && options.state === "ready" && options.value.canWrite ? <Button size="md" variant="secondary" asChild><Link href={href("new")}><Icon name="plus" size="xs" />{V.newVisit}</Link></Button> : null}
      </div>
    </header>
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
    <div className={styles.cardList} aria-live="polite">
      <h3>{V.publications}</h3>
      {publications.state === "loading" ? <p className={styles.meta}>{V.loading}</p> : null}
      {publications.state === "failed" ? <p className={styles.warning}>{V.error}</p> : null}
      {publications.state === "ready" && !publications.value.length ? <p className={styles.meta}>{V.noPublications}</p> : null}
      {publications.state === "ready" ? publications.value.map(publication => <article key={publication.id} className={styles.card}>
        <Tag tone={publication.current ? "success" : "warning"}>{publication.current ? V.published : V.historyReport}</Tag>
        {publication.content.blocks.map(block => <p key={block.id}>{block.type === "goal-comparison" ? block.summary : block.opening}</p>)}
        {publication.content.capability === "account.visit.review" && !publication.content.blocks.length ? [...publication.content.positive, ...publication.content.gaps, ...publication.content.uncertain, ...publication.content.actions].map((row, i) => <p key={i}>{row.text}</p>) : null}
        <Button size="md" variant="ghost" asChild><Link href={href(publication.visitId)}>{V.sources}</Link></Button>
      </article>) : null}
    </div>
  </div>;
}
