"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@vxture/design-ui";
import { Tag } from "./tag";
import { useLocale, useMessages } from "../lib/i18n/provider";
import type { SourceSummary } from "../../platform/official-feed/types";
import styles from "./official-source-status.module.css";

export function OfficialSourceStatus({ sources }: { readonly sources: readonly SourceSummary[] }) {
  const { OFFICIAL_FEED_TEXT: T } = useMessages(), locale = useLocale();
  return <section className={styles.section} aria-label={T.title}>
    <header><Icon name="globe" size="md"/><h3>{T.title}</h3></header>
    <p className={styles.muted}>{T.scope}</p>
    {sources.map(s => <article key={s.source + s.keyword} className={styles.source}>
      <div className={styles.row}><strong>{T[s.source]}</strong><Tag dot tone={s.state === "updated" ? "success" : ["failed", "blocked", "unavailable"].includes(s.state) ? "warning" : s.state === "running" || s.state === "queued" ? "info" : "neutral"}>{T.states[s.state]}</Tag></div>
      {s.keyword ? <div className={styles.row}><span className={styles.muted}>{T.keyword}</span><span>{s.keyword}</span></div> : null}
      <div className={styles.row}><span>{T.counts(s.recorded, s.duplicates)}</span>{s.page ? <span className={styles.muted}>{T.progress(s.page, s.pages)}</span> : null}</div>
      <div className={styles.row}><span className={styles.muted}>{T.lastSuccess}</span><time>{s.succeededAt ? new Date(s.succeededAt).toLocaleString(locale, { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }) : T.never}</time></div>
      {s.error ? <p className={styles.warning} role="status">{T.errors[s.error]}</p> : null}
      {s.nextAttemptAt && !["queued", "running"].includes(s.state) ? <div className={styles.row}><span className={styles.muted}>{T.nextAttempt}</span><time>{new Date(s.nextAttemptAt).toLocaleString(locale, { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })}</time></div> : null}
    </article>)}
    <p className={styles.muted}>{sources.every(s => s.state === "disabled") ? T.disabled : T.note}</p>
  </section>;
}

export function useOfficialFeedRefresh(sources: readonly SourceSummary[], observe: boolean, awaitingRequest = false) {
  const router = useRouter();
  const active = awaitingRequest || sources.some(s => s.state === "queued" || s.state === "running");
  useEffect(() => {
    if (!observe || !active) return;
    const timer = setInterval(() => { if (document.visibilityState === "visible") router.refresh(); }, 15_000);
    return () => clearInterval(timer);
  }, [observe, active, router]);
}
