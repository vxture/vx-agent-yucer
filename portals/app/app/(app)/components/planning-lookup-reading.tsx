"use client";
import Link from "next/link";
import { Button, Card, CardContent } from "@vxture/design-ui";
import type { Dictionary } from "../lib/i18n/dictionary";
import { useMessages, useLocale } from "../lib/i18n/provider";
import type { LookupResult } from "../../domains/copilot/lib/basic-lookup";
import type { PlanningLookupDetails } from "../../domains/copilot/lib/planning-lookup";

type Fact = Extract<LookupResult, { state: "found" }>["fields"][number];
export function planningFieldText(f: Fact, messages: Dictionary, locale: string): string | null {
  const P = messages.PLANNING_LOOKUP_TEXT;
  if (f.key === "versionNo") return f.value === null ? P.draft : P.version(Number(f.value));
  if (f.value === null) return null;
  const key = String(f.value);
  if (f.key === "strategyStatus") return messages.PLAN_STATUS_LABEL[key] ?? messages.BASIC_LOOKUP_TEXT.notReadable;
  if (f.key === "planningState") return P.states[key as keyof typeof P.states] ?? messages.BASIC_LOOKUP_TEXT.notReadable;
  if (f.key === "publication") return P.publication[key as keyof typeof P.publication] ?? messages.BASIC_LOOKUP_TEXT.notReadable;
  if (f.key === "planningClosed") return P.closure[key as keyof typeof P.closure] ?? messages.BASIC_LOOKUP_TEXT.notReadable;
  if (f.key === "targetMetric") return messages.TARGET_METRIC_LABEL[key] ?? messages.BASIC_LOOKUP_TEXT.notReadable;
  if (f.key === "targetStatus") return messages.TARGET_STATUS_LABEL[key] ?? messages.BASIC_LOOKUP_TEXT.notReadable;
  if (f.key === "targetScope") return P.scope[key as keyof typeof P.scope] ?? messages.BASIC_LOOKUP_TEXT.notReadable;
  if (f.key === "targetSource") return P.source[key as keyof typeof P.source] ?? messages.BASIC_LOOKUP_TEXT.notReadable;
  if (f.key === "targetMoney") return `${f.currency ?? ""} ${f.value}`;
  if (f.key === "targetCount") return P.count(f.value);
  if (f.key === "approvedAt" || f.key === "effectiveAt") return new Date(key).toLocaleString(locale, { hour12: false });
  return null;
}

export function PlanningLookupReading({ value, selected, choose }: { readonly value: PlanningLookupDetails; readonly selected: string; readonly choose: (id: string) => void }) {
  const { PLANNING_LOOKUP_TEXT: P, TARGET_METRIC_LABEL: M, BASIC_LOOKUP_TEXT: T } = useMessages();
  return <div className="flex min-w-0 flex-col gap-lg">
    <div className="flex flex-col gap-sm"><h3 className="text-heading-3">{P.versions}</h3><div className="flex flex-wrap gap-sm">{value.versions.map(v => <Button key={v.id} type="button" variant={v.id === selected ? "default" : "secondary"} onClick={() => choose(v.id)} aria-pressed={v.id === selected}>{v.version === null ? P.draft : P.version(v.version)} / {P.states[v.state]}</Button>)}</div>{value.versions.length < value.versionTotal ? <p className="text-body-small text-muted-foreground">{P.moreLines(value.versions.length, value.versionTotal)}</p> : null}</div>
    <div className="flex flex-col gap-md"><h3 className="text-heading-3">{P.targets}</h3><p className="text-body-small text-muted-foreground">{P.planHint}</p>{!value.targetTotal ? <p>{P.noTargets}</p> : value.targets.map((line, i) => <div key={i} className="flex flex-wrap justify-between gap-sm border-b border-border pb-sm"><span>{line.period} / {M[line.metric] ?? T.notReadable} / {line.workspaceScope ? P.scope.workspace : line.scopeName ?? T.notReadable}</span><span>{line.target === null ? T.notRecorded : line.currency ? `${line.currency} ${line.target}` : P.count(line.target)}</span></div>)}{value.targets.length < value.targetTotal ? <p className="text-body-small text-muted-foreground">{P.moreLines(value.targets.length, value.targetTotal)}</p> : null}</div>
  </div>;
}

/** Native read destination for an exact effective target; no forecast expansion. */
export function PlanningTargetSource({ result }: { readonly result: Extract<LookupResult, { state: "found" }> }) {
  const messages = useMessages(), locale = useLocale(), T = messages.BASIC_LOOKUP_TEXT, P = messages.PLANNING_LOOKUP_TEXT;
  return <div className="flex flex-col gap-lg" data-planning-target-source>
    <div className="flex flex-wrap items-center justify-between gap-md"><h1 className="text-heading-1">{P.sales_target} / {result.record.name}</h1><Button asChild variant="secondary"><Link href="/planning">{P.back}</Link></Button></div>
    <Card><CardContent className="flex flex-col gap-lg"><p className="text-body-small text-muted-foreground">{P.planHint}</p><dl className="grid grid-cols-1 gap-lg md:grid-cols-2">{result.fields.map(f => <div key={f.key}><dt className="text-body-small text-muted-foreground">{T.fields[f.key]}</dt><dd className="break-words text-body">{f.unavailable ? T.notReadable : planningFieldText(f, messages, locale) ?? (f.value === null ? T.notRecorded : String(f.value))}</dd></div>)}</dl><p className="break-all text-body-small text-muted-foreground">{P.recordId}: {result.record.id}</p></CardContent></Card>
  </div>;
}
