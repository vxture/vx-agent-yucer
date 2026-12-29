"use client";

import { isDeliveryLookupKind, DELIVERY_LOOKUP_TERM_LIMIT } from "../../domains/copilot/lib/delivery-lookup";
import { deliveryFieldText, deliveryChoiceText } from "./delivery-lookup-reading";
import { OpportunityComparisonResults } from "./opportunity-comparison";
import type { CompareSelection } from "../../domains/copilot/lib/opportunity-compare";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "next/navigation";
import { Banner, Button, Card, CardContent, Field, FieldLabel, Input, NativeSelect } from "@vxture/design-ui";
import { basicLookupFromInput, type LookupInput, type LookupKind, type LookupResult } from "../../domains/copilot/lib/basic-lookup";
import { PLANNING_LOOKUP_TERM_LIMIT, isPlanningLookupKind } from "../../domains/copilot/lib/planning-lookup";
import { PlanningLookupReading, planningFieldText } from "./planning-lookup-reading";
import { MARKETING_LOOKUP_TERM_LIMIT, isMarketingLookupKind } from "../../domains/copilot/lib/marketing-lookup";
import { DEMAND_LOOKUP_TERM_LIMIT, isDemandLookupKind } from "../../domains/copilot/lib/demand-lookup";
import { CatalogLookupComposition } from "./catalog-lookup-composition";
import { ListLookupControls } from "./list-lookup-controls";
import { ListLookupResults } from "./list-lookup-results";
import type { ListLookupFilters } from "../../domains/copilot/lib/list-lookup";
import { RelatedLookupResults } from "./related-lookup-results";
import { RELATED_LOOKUP_SECTIONS, type RelatedLookupSection } from "../../domains/copilot/lib/related-lookup";
import { readBasicLookupSeed, requestBasicLookup, lookupSignInHref } from "../lib/basic-lookup";
import { useLocale, useMessages } from "../lib/i18n/provider";
import { usePageAssistantSlot } from "./form-assist-slot";
import { useAssistantVisibility } from "./assistant-visibility";

/** The result is a fresh page read, not a saved task or a reusable grant. */
export function BasicLookup({ scope, read = requestBasicLookup }: {
  readonly scope: string; readonly read?: typeof requestBasicLookup;
}) {
  const messages = useMessages();
  const { COMPARE_LOOKUP_TEXT: C, DELIVERY_LOOKUP_TEXT: D, PLANNING_LOOKUP_TEXT: P, TARGET_METRIC_LABEL, TARGET_STATUS_LABEL, BASIC_LOOKUP_TEXT: T, RELATED_LOOKUP_TEXT: R, LIST_LOOKUP_TEXT: L, SIGNAL_TYPE_LABEL, SIGNAL_STATUS_LABEL, LEAD_STATUS_LABEL, SIGNAL_PANEL_TEXT, CAMPAIGN_TEXT, CAMPAIGN_STATUS_LABEL } = messages, slot = usePageAssistantSlot(), { isOpen } = useAssistantVisibility();
  const locale = useLocale();
  const dateText = (value: string) => new Date(value).toLocaleString(locale, { hour12: false });
  const seedId = useSearchParams().get("start"), applied = useRef<string | null>(null);
  const [kind, setKind] = useState<LookupKind>("account"), [term, setTerm] = useState("");
  const [parentTerm, setParentTerm] = useState(""), [parentId, setParentId] = useState<string | undefined>();
  const [section, setSection] = useState<RelatedLookupSection | "list" | "compare" | "">("");
  const [compareSelections, setCompareSelections] = useState<CompareSelection[]>([]);
  const compareQuery = useRef<LookupInput | null>(null), lastInput = useRef<LookupInput | null>(null);
  const [filters, setFilters] = useState<ListLookupFilters>({});
  const [detailRecordId, setDetailRecordId] = useState<string | undefined>();
  const [result, setResult] = useState<LookupResult | null>(null), [error, setError] = useState<"denied" | "login_required" | "unavailable" | null>(null), [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null), sequence = useRef(0), mounted = useRef(true);
  const stop = () => { sequence.current++; request.current?.abort(); request.current = null; setBusy(false); };
  const search = async (input: LookupInput) => {
    stop();
    const run = ++sequence.current, controller = new AbortController(); request.current = controller;
    lastInput.current = input;
    compareQuery.current = input.mode === "compare" ? input : null;
    if (input.mode === "compare" && input.selections) setCompareSelections(input.selections);
    setParentTerm(input.parentTerm ?? ""); setParentId(input.mode === "compare" ? input.id : input.parentId);
    setKind(input.kind); setTerm(input.term); setSection(input.mode === "compare" ? "compare" : input.mode === "list" ? "list" : input.section ?? ""); setFilters(input.filters ?? {}); setDetailRecordId(input.recordId); setResult(null); setError(null); setBusy(true);
    try {
      const answer = await read(input, controller.signal);
      if (sequence.current !== run || controller.signal.aborted) return;
      if (answer.ok) setResult(answer.result);
      else if (answer.error === "login_required" || answer.error === "denied") setError(answer.error);
      else setError("unavailable");
    } catch { if (sequence.current === run && !controller.signal.aborted) setError("unavailable"); }
    finally { if (sequence.current === run) { request.current = null; setBusy(false); } }
  };
  useEffect(() => {
    const seed = readBasicLookupSeed(scope, seedId);
    if (!seed || applied.current === seedId) return;
    applied.current = seedId;
    const input = basicLookupFromInput(seed.text);
    if (input) { setCompareSelections(input.selections ?? []); void search(input); }
    // A seed starts once, never after result/field rerenders.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope, seedId]);
  useEffect(() => {
    mounted.current = true;
    const hide = () => { if (document.visibilityState === "hidden") { stop(); setResult(null); setError(null); } };
    const leave = () => { stop(); setResult(null); setError(null); };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", leave);
    return () => { mounted.current = false; document.removeEventListener("visibilitychange", hide); window.removeEventListener("pagehide", leave); queueMicrotask(() => { if (!mounted.current) { sequence.current++; request.current?.abort(); } }); };
  }, []);
  const edit = () => { stop(); setResult(null); setError(null); };
  const errorTitles = { login_required: T.loginRequired, denied: T.denied, unavailable: T.unavailable };
  let termLabel: string = T.term, termHint: string = T.placeholder, termLimit = 200;
  if (section === "compare") { termLabel = C.customer; termHint = C.customerHint; }
  else if (kind === "instalment") { termLabel = D.term; termHint = D.termHint; }
  else if (kind === "sales_plan") { termLabel = P.year; termHint = P.yearHint; }
  else if (kind === "sales_target") { termLabel = P.targetTerm; termHint = P.targetHint; }
  else if (section === "list") { termLabel = L.keyword; termHint = L.keywordHint; }
  if (isDeliveryLookupKind(kind)) termLimit = DELIVERY_LOOKUP_TERM_LIMIT;
  else if (isPlanningLookupKind(kind)) termLimit = PLANNING_LOOKUP_TERM_LIMIT;
  else if (isMarketingLookupKind(kind)) termLimit = MARKETING_LOOKUP_TERM_LIMIT;
  else if (isDemandLookupKind(kind)) termLimit = DEMAND_LOOKUP_TERM_LIMIT;
  const changeTerm = (value: string) => {
    edit(); setTerm(value);
    if (kind !== "execution" && kind !== "instalment") { setParentId(undefined); }
    setCompareSelections([]);
  };
  const controls = <form className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] items-end gap-md" onSubmit={event => { event.preventDefault(); if (section === "compare") setCompareSelections([]); if (section === "list" || term.trim()) void search({ kind, term: term.trim(), ...((kind === "execution" || kind === "instalment") && parentTerm.trim() ? { parentTerm: parentTerm.trim(), ...(parentId ? { parentId } : {}) } : {}), ...(section === "compare" ? { mode: "compare" as const } : section === "list" ? { mode: "list" as const, filters } : section ? { section } : {}) }); }} data-basic-lookup-input>
    <Field><FieldLabel htmlFor="basic-lookup-kind">{T.kind}</FieldLabel><NativeSelect id="basic-lookup-kind" value={kind} onChange={event => { edit(); setKind(event.target.value as LookupKind); setSection(""); setCompareSelections([]); setParentTerm(""); setParentId(undefined); setFilters({}); }}><option value="account">{T.account}</option><option value="opportunity">{T.opportunity}</option><option value="product">{T.product}</option><option value="solution">{T.solution}</option><option value="segment">{T.segment}</option><option value="lead">{T.lead}</option><option value="signal">{T.signal}</option><option value="campaign">{T.campaign}</option><option value="execution">{T.execution}</option><option value="strategy">{P.strategy}</option><option value="sales_plan">{P.sales_plan}</option><option value="sales_target">{P.sales_target}</option><option value="visit">{D.visit}</option><option value="contract">{D.contract}</option><option value="project">{D.project}</option><option value="instalment">{D.instalment}</option></NativeSelect></Field>
    {kind === "execution" || kind === "instalment" ? <Field><FieldLabel htmlFor="basic-lookup-parent">{kind === "instalment" ? D.parent : T.parentCampaign}</FieldLabel><Input id="basic-lookup-parent" value={parentTerm} maxLength={MARKETING_LOOKUP_TERM_LIMIT} placeholder={kind === "instalment" ? D.parentHint : T.parentHint} onChange={event => { edit(); setParentTerm(event.target.value); setParentId(undefined); }}/></Field> : null}
    <Field><FieldLabel htmlFor="basic-lookup-term">{termLabel}</FieldLabel><Input id="basic-lookup-term" value={term} maxLength={termLimit} placeholder={termHint} onChange={event => changeTerm(event.target.value)}/></Field>
    {(kind === "account" || kind === "opportunity") ? <Field><FieldLabel htmlFor="basic-lookup-section">{R.section}</FieldLabel><NativeSelect id="basic-lookup-section" value={section} onChange={event => { edit(); setSection(event.target.value as RelatedLookupSection | "list" | "compare" | ""); setFilters({}); setCompareSelections([]); setParentId(undefined); }}><option value="">{R.basic}</option><option value="list">{L.mode}</option>{kind === "opportunity" ? <option value="compare">{C.title}</option> : null}{RELATED_LOOKUP_SECTIONS.map(key => <option key={key} value={key}>{R.sections[key]}</option>)}</NativeSelect></Field> : null}
    <div className="flex justify-end gap-sm">{busy ? <Button type="button" variant="secondary" onClick={stop}>{T.stop}</Button> : null}<Button type="submit" disabled={section !== "list" && !term.trim() || busy}>{T.search}</Button></div>
    {section === "list" ? <ListLookupControls kind={kind} filters={filters} change={next => { edit(); setFilters(next); }}/> : null}
  </form>;
  const valueText = (field: Extract<LookupResult, { state: "found" }>["fields"][number]) => {
    if (field.unavailable) return field.key === "subindustry" ? T.unsupported : T.notReadable;
    const delivery = deliveryFieldText(field, messages, locale);
    if (delivery !== null) return delivery;
    const planned = planningFieldText(field, messages, locale);
    if (planned !== null) return planned;
    if (field.value === null || field.value === "") return T.notRecorded;
    if (field.key === "tier") return T.tiers[field.value as keyof typeof T.tiers] ?? T.notReadable;
    if (field.key === "status") return T.statuses[field.value as keyof typeof T.statuses] ?? T.notReadable;
    if (field.key === "createdAt" || field.key === "detectedAt") return dateText(String(field.value));
    if (field.key === "leadOrigin") return T.leadOrigins[field.value as keyof typeof T.leadOrigins] ?? T.notReadable;
    if (field.key === "leadStatus") return LEAD_STATUS_LABEL[String(field.value)] ?? T.notReadable;
    if (field.key === "signalStatus") return SIGNAL_STATUS_LABEL[String(field.value)] ?? T.notReadable;
    if (field.key === "signalType") return SIGNAL_TYPE_LABEL[field.value as keyof typeof SIGNAL_TYPE_LABEL] ?? T.notReadable;
    if (field.key === "signalSource") return SIGNAL_PANEL_TEXT.sourceLabel[String(field.value)] ?? String(field.value);
    if (field.key === "novelty") return T.novelties[field.value as keyof typeof T.novelties] ?? T.notReadable;
    if (field.key === "probability") return `${field.value}%`;
    if (field.key === "campaignStatus") return CAMPAIGN_STATUS_LABEL[String(field.value)] ?? T.notReadable;
    if (field.key === "executionStatus") return CAMPAIGN_TEXT.executionStatusLabel[field.value as keyof typeof CAMPAIGN_TEXT.executionStatusLabel] ?? T.notReadable;
    if (field.key === "actionType") return CAMPAIGN_TEXT.executionTypeLabel[field.value as keyof typeof CAMPAIGN_TEXT.executionTypeLabel] ?? T.notReadable;
    if (field.key === "channel") return CAMPAIGN_TEXT.channelLabel[String(field.value)] ?? String(field.value);
    if (field.key === "amount" || field.key === "budgetAmount") return `${field.currency ?? ""} ${field.value}`;
    return String(field.value);
  };
  return <div className="flex flex-col gap-lg" data-basic-lookup>
    {slot && isOpen ? createPortal(controls, slot) : <Card><CardContent>{controls}</CardContent></Card>}
    {busy ? <output role="status" className="text-body text-muted-foreground">{T.working}</output> : null}
    {error ? <div className="flex flex-col items-start gap-md"><Banner tone="warning" title={errorTitles[error]}/>{error === "login_required" ? <Button asChild variant="secondary"><a href={lookupSignInHref()}>{T.signIn}</a></Button> : null}{lastInput.current ? <Button variant="secondary" onClick={() => void search(lastInput.current!)}>{T.retry}</Button> : null}</div> : null}
    {!result && !busy && !error ? <p className="text-body text-muted-foreground">{section === "compare" ? C.ready : section === "list" ? L.ready : T.empty}</p> : null}
    {result?.state === "need_parent" ? <Banner tone="info" title={result.kind === "instalment" ? D.parentRequired : T.parentRequired}/> : null}
    {result?.state === "missing" ? <Banner tone="warning" title={result.missingParent ? result.kind === "instalment" ? D.parentMissing : T.parentMissing : T.missing} description={T.missingHint}/> : null}
    {result?.state === "choose" ? <Card><CardContent className="flex flex-col items-start gap-md"><p>{result.selection === "parent" ? result.kind === "instalment" ? D.chooseParent : T.chooseParent : T.choose}</p>{result.candidates.map(row => <Button key={row.id} type="button" variant="secondary" onClick={() => void search({ kind: result.kind, term, ...(result.selection === "parent" ? { parentTerm, parentId: row.id } : { id: row.id, ...((kind === "execution" || kind === "instalment") ? { parentTerm, ...(parentId ? { parentId } : {}) } : {}) }), ...(section && section !== "list" && section !== "compare" ? { section } : {}) })}>{[row.name, row.number, row.delivery ? deliveryChoiceText(row, result.kind, messages, result.selection === "parent") : "", row.strategyVersion !== undefined ? row.strategyVersion === null ? P.draft : P.version(row.strategyVersion) : "", row.target ? [TARGET_METRIC_LABEL[row.target.metric] ?? T.notReadable, P.scope[row.target.scopeType as keyof typeof P.scope] ?? T.notReadable, row.target.scopeName, TARGET_STATUS_LABEL[row.target.status] ?? T.notReadable, row.target.currency ? `${row.target.currency} ${row.target.amount}` : P.count(row.target.amount), `${P.recordId} ${row.id.slice(-8)}`].filter(Boolean).join(" / ") : "", row.evidence ? `${SIGNAL_PANEL_TEXT.sourceLabel[row.evidence.source] ?? row.evidence.source} / ${dateText(row.evidence.detectedAt)}` : "", row.execution ? `${CAMPAIGN_TEXT.executionStatusLabel[row.execution.status as keyof typeof CAMPAIGN_TEXT.executionStatusLabel] ?? T.notReadable} / ${CAMPAIGN_TEXT.executionTypeLabel[row.execution.actionType as keyof typeof CAMPAIGN_TEXT.executionTypeLabel] ?? T.notReadable} / ${row.execution.dueAt ?? T.notRecorded}` : ""].filter(Boolean).join(" / ")}</Button>)}{result.more ? <p className="text-body-small text-muted-foreground">{isDeliveryLookupKind(kind) ? D.more : kind === "sales_target" ? P.moreTargets : kind === "signal" ? T.moreSignals : kind === "execution" && result.selection !== "parent" ? T.moreExecutions : T.more}</p> : null}</CardContent></Card> : null}
    {result?.state === "comparison" ? <OpportunityComparisonResults page={result.comparison} selections={compareSelections} setSelections={setCompareSelections} read={read} readAt={result.readAt} search={patch => { const input = { ...compareQuery.current!, ...(result.comparison.parent ? { id: result.comparison.parent.id } : {}), ...patch }; if (Object.hasOwn(patch, "selections")) { delete input.offset; delete input.version; delete input.recordId; delete input.textOffset; } void search(input); }}/> : null}
    {result?.state === "list" ? <Card><CardContent className="flex flex-col gap-lg"><ListLookupResults kind={result.kind} page={result.page} read={patch => void search({ kind: result.kind, term, mode: "list", filters, ...patch })}/><p className="text-body-small text-muted-foreground">{T.readAt}: <time dateTime={result.readAt}>{new Date(result.readAt).toLocaleTimeString()}</time></p></CardContent></Card> : null}
    {result?.state === "found" ? <Card><CardContent className="flex flex-col gap-lg">
      <div className="flex flex-wrap items-center gap-sm"><h2 className="text-heading-3">{result.kind === "instalment" ? `${D.instalment} / ${D.sequence(result.record.name)}` : result.kind === "sales_plan" ? `${P.sales_plan} ${result.record.name}` : result.kind === "sales_target" ? `${P.sales_target} ${result.record.name}` : result.record.name}</h2>{result.record.number ? <span className="text-body-small text-muted-foreground">{result.record.number}</span> : null}<Button asChild variant="secondary" className="ml-auto"><Link href={result.record.href}>{T.open}</Link></Button></div>
      {result.parent ? <p className="text-body-small text-muted-foreground">{result.kind === "instalment" ? D.parent : T.parentCampaign}: <Link className="text-primary underline" href={result.parent.href}>{result.parent.name} / {result.parent.number}</Link></p> : null}
      {result.kind === "contract" || result.kind === "instalment" ? <p className="text-body-small text-muted-foreground">{result.kind === "contract" ? D.contractHint : D.revenueHint}</p> : null}
      {result.related ? <RelatedLookupResults page={result.related} detailRecordId={detailRecordId} read={patch => void search({ kind: result.kind, term, id: result.record.id, section: result.related!.section, ...patch })}/> : <dl className="grid grid-cols-1 gap-lg md:grid-cols-2">{result.fields.map(field => <div key={field.key} className="min-w-0"><dt className="text-body-small text-muted-foreground">{T.fields[field.key]}</dt><dd className="whitespace-pre-wrap break-words text-body">{valueText(field)}{field.truncated ? <p className="text-body-small text-muted-foreground">{T.excerpt}</p> : null}</dd></div>)}</dl>}
      {result.planning ? <PlanningLookupReading value={result.planning} selected={result.record.id} choose={id => void search({ kind: result.kind, term, id })}/> : null}
      {result.composition ? <CatalogLookupComposition value={result.composition} href={result.record.href}/> : null}
      <p className="text-body-small text-muted-foreground">{T.readAt}: <time dateTime={result.readAt}>{new Date(result.readAt).toLocaleTimeString()}</time></p>
    </CardContent></Card> : null}
  </div>;
}
