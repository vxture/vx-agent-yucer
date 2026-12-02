"use client";

import { Section } from "./help-section";
import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { Card, Icon, StatusBadge } from "@vxture/design-ui";
import { SectionActionButton } from "./section-actions";
import { useMessages } from "../lib/i18n/provider";
import { explainModelPlaneError, isModelPlaneError } from "../lib/model-plane-error";
import type { ForecastBriefResult } from "../forecast/brief-action";
import { useRequestLifetime } from "./use-request-lifetime";

// 预测会简报 on 预测检视台 (deal batch 9e): one press, the admitted narrative
// over the board's own figures, and what to ask each owner - grouped by owner,
// each question linking to its deal when it names one.

export function ForecastBriefPanel({
  period,
  scopeKey,
  onBrief,
  planRevision,
}: {
  readonly period: string;
  readonly scopeKey: string;
  readonly onBrief: (period: string, scopeKey: string, planRevision?: string | null) => Promise<ForecastBriefResult>;
  readonly planRevision?: string | null;
}) {
  const { FORECAST_BRIEF_TEXT: T, FORECAST_BRIEF_ERROR, COPILOT_TEXT } = useMessages();
  const [pending, start] = useTransition();
  const inFlight = useRef(false);
  const lifetime = useRequestLifetime();
  const [result, setResult] = useState<Extract<ForecastBriefResult, { ok: true }> | null>(null);
  const [error, setError] = useState<string | null>(null);

  const byOwner = new Map<string, NonNullable<typeof result>["questions"][number][]>();
  for (const q of result?.questions ?? []) byOwner.set(q.owner, [...(byOwner.get(q.owner) ?? []), q]);

  return (
    <Section
      collapsible
      icon="sparkles"
      title={T.title}
      help={T.why}
      actions={{ primary:
        <SectionActionButton
          intent="primary"
          disabled={pending}
          onClick={() => {
            if (inFlight.current) return;
            inFlight.current = true;
            const signal = lifetime.current.signal;
            start(async () => {
              try {
              const r = await onBrief(period, scopeKey, planRevision);
              if (signal.aborted) return;
              if (r.ok) {
                setResult(r);
                setError(null);
              } else {
                setError(
                  isModelPlaneError(r.error)
                    ? explainModelPlaneError(r.error, COPILOT_TEXT)
                    : (FORECAST_BRIEF_ERROR[r.error] ?? FORECAST_BRIEF_ERROR.unknown ?? r.error),
                );
              }
              } catch { if (!signal.aborted) setError(FORECAST_BRIEF_ERROR.unknown); }
              finally { inFlight.current = false; }
            });
          }}
        >
          <Icon name="sparkles" size="xs" />
          {pending ? T.running : T.run}
        </SectionActionButton>
      }}
    >
      {error ? <StatusBadge tone="warning">{error}</StatusBadge> : null}
      {result ? (
        <Card className="flex flex-col gap-sm p-md text-body-small">
          {result.summary.length > 0 ? (
            <div className="flex flex-col gap-2xs">
              {result.summary.map((s) => (
                <p key={s} className="text-foreground">
                  {s}
                </p>
              ))}
            </div>
          ) : null}
          {byOwner.size > 0 ? (
            <div>
              <p className="text-muted-foreground">{T.questions}</p>
              <ul className="mt-2xs flex flex-col gap-xs">
                {[...byOwner].map(([owner, qs]) => (
                  <li key={owner}>
                    <span className="text-foreground font-medium">{owner}</span>
                    <ul className="ml-md list-disc">
                      {qs.map((q) => (
                        <li key={q.text}>
                          {q.text}
                          {q.dealId ? (
                            <>
                              {" "}
                              <Link href={`/pipeline/${q.dealId}`} className="text-primary hover:underline">
                                {q.dealName ?? q.dealId}
                              </Link>
                            </>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {result.dropped > 0 ? <p className="text-muted-foreground">{T.dropped(result.dropped)}</p> : null}
          {result.cached ? <p className="text-muted-foreground">{T.cached}</p> : null}
        </Card>
      ) : null}
    </Section>
  );
}
