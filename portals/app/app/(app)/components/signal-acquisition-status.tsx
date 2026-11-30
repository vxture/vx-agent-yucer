"use client";
import { Icon } from "@vxture/design-ui";
import { ReconHint } from "./recon-workspace";
import { summarizeAcquisition, type AcquisitionRequest } from "../lib/signal-acquisition";
import { useLocale, useMessages } from "../lib/i18n/provider";
import type { SignalRecord } from "../../domains/signal/store";
import type { SourceSummary } from "../../platform/official-feed/types";
import type { ArdaSourceStatus } from "../../platform/arda/run-status";
import styles from "./signal-discovery.module.css";

export function SignalAcquisitionStatus({ sources, signals, arda, request }: {
  readonly sources: readonly SourceSummary[]; readonly signals: readonly SignalRecord[];
  readonly arda?: ArdaSourceStatus; readonly request?: AcquisitionRequest | null;
}) {
  const { SIGNAL_WORKSPACE_TEXT: W, OFFICIAL_FEED_TEXT: O, RECON_TEXT: R } = useMessages(), locale = useLocale();
  const A = W.acquisition, summary = summarizeAcquisition(sources, signals, arda, request);
  const active = ["requesting", "running", "queued", "partial"].includes(summary.state);
  const updated = summary.updatedAt ? new Date(summary.updatedAt).toLocaleString(locale, {
    month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false,
  }) : A.never;
  return <ReconHint data={{
    description: A.timeBasis,
    rows: [
      { label: R.runStatus, value: A.states[summary.state], tone: summary.warning ? "warn" : undefined },
      { label: A.updated, value: updated },
      ...(["ccgp", "ggzy"] as const).flatMap(source => {
        const rows = sources.filter(s => s.source === source);
        if (!rows.length) return [];
        const status = summarizeAcquisition(rows, []);
        return [{ label: O[source], value: status.state === "idle" ? O.states[rows[0].state] : A.states[status.state],
          tone: status.warning ? "warn" as const : undefined }];
      }),
      ...(arda ? [{ label: R.sourcePanel, value: ({ disabled: R.feedOff, unknown: R.runUnknown, unavailable: R.runUnavailable,
        updated: R.runUpdated, empty: R.runEmpty, failed: R.runFailed, incomplete: R.runIncomplete })[arda.state] }] : []),
    ],
    note: summary.requestError ?? (summary.state === "deferred" ? O.deferred : undefined),
    noteTone: summary.requestError ? "warn" : undefined,
  }}>
    <span className={styles.acquisitionStatus} data-tone={summary.warning ? "warning" : active ? "info" : undefined}
      role="status" aria-live="polite" aria-atomic="true">
      <Icon name={summary.warning ? "info" : active ? "refresh" : "clock"} size="xs"/>
      {active || summary.state === "requestFailed" ? A.states[summary.state]
        : <>{A.updated} {summary.updatedAt ? <time dateTime={summary.updatedAt}>{updated}</time> : A.never}</>}
    </span>
  </ReconHint>;
}
