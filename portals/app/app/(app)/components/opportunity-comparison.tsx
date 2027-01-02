"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Banner, Button, Card, CardContent, Checkbox, Field, FieldLabel, NativeSelect } from "@vxture/design-ui";
import type { LookupInput, LookupRecord } from "../../domains/copilot/lib/basic-lookup";
import type { CompareItem, CompareRecord, CompareSelection, OpportunityComparison } from "../../domains/copilot/lib/opportunity-compare";
import { RELATED_LOOKUP_SECTIONS, type RelatedLookupSection, type RelatedLookupPage } from "../../domains/copilot/lib/related-lookup";
import { lookupSignInHref, type requestBasicLookup } from "../lib/basic-lookup";
import { useMessages } from "../lib/i18n/provider";
import { RelatedLookupResults } from "./related-lookup-results";

function CompareDetails({ parent, record, read }: { readonly parent: LookupRecord; readonly record: CompareRecord; readonly read: typeof requestBasicLookup }) {
  const { COMPARE_LOOKUP_TEXT: C, BASIC_LOOKUP_TEXT: T, RELATED_LOOKUP_TEXT: R } = useMessages();
  const [section, setSection] = useState<RelatedLookupSection | "">(""), [page, setPage] = useState<RelatedLookupPage | null>(null);
  const [detailReadAt, setDetailReadAt] = useState<string | null>(null);
  const [loginRequired, setLoginRequired] = useState(false);
  const errorTitles: Readonly<Record<string, string>> = { login_required: T.loginRequired, denied: T.denied };
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null), [detail, setDetail] = useState<string | undefined>();
  const active = useRef<AbortController | null>(null), sequence = useRef(0);
  const stop = () => { sequence.current++; active.current?.abort(); active.current = null; setBusy(false); };
  useEffect(() => {
    const leave = () => { stop(); setPage(null); setDetailReadAt(null); setError(null); setLoginRequired(false); };
    const hide = () => { if (document.visibilityState === "hidden") leave(); };
    document.addEventListener("visibilitychange", hide); window.addEventListener("pagehide", leave);
    return () => { sequence.current++; active.current?.abort(); document.removeEventListener("visibilitychange", hide); window.removeEventListener("pagehide", leave); };
  }, []);
  const load = async (next: RelatedLookupSection | "", patch: Pick<LookupInput, "offset" | "recordId" | "textOffset" | "version"> = {}) => {
    stop(); setSection(next); setPage(null); setError(null); setLoginRequired(false); setDetailReadAt(null); setDetail(patch.recordId);
    if (!next) return;
    const run = ++sequence.current, controller = new AbortController(); active.current = controller; setBusy(true);
    try {
      const result = await read({ kind: "opportunity", mode: "compare", term: parent.number, id: parent.id, selections: [{ term: record.number, id: record.id }], section: next, ...patch }, controller.signal);
      if (run !== sequence.current || controller.signal.aborted) return;
      if (!result.ok) { setLoginRequired(result.error === "login_required"); setError(errorTitles[result.error] ?? T.unavailable); }
      else if (result.result.state === "comparison" && result.result.comparison.parent?.id === parent.id) {
        const item = result.result.comparison.items[0];
        if (item?.state === "found" && item.record?.id === record.id && item.related) { setPage(item.related); setDetailReadAt(result.result.readAt); }
        else setError(C.itemStates[item?.state === "unavailable" ? "unavailable" : "missing"]);
      } else setError(C.itemStates.missing);
    } catch { if (run === sequence.current && !controller.signal.aborted) setError(T.unavailable); }
    finally { if (run === sequence.current) { active.current = null; setBusy(false); } }
  };
  return <div className="flex min-w-0 flex-col gap-md border-t border-border pt-lg">
    <Field><FieldLabel htmlFor={`compare-section-${record.id}`}>{C.details}</FieldLabel><NativeSelect id={`compare-section-${record.id}`} value={section} onChange={event => void load(event.target.value as RelatedLookupSection | "")}><option value="">{C.notLoaded}</option>{RELATED_LOOKUP_SECTIONS.map(key => <option key={key} value={key}>{R.sections[key]}</option>)}</NativeSelect></Field>
    {busy ? <div className="flex items-center gap-sm"><span role="status" className="text-body-small">{T.working}</span><Button size="sm" variant="secondary" onClick={stop}>{T.stop}</Button></div> : null}
    {error ? <Banner tone="warning" title={error}/> : null}
    {loginRequired ? <Button render={<a href={lookupSignInHref()} />} nativeButton={false} variant="secondary">{T.signIn}</Button> : null}
    {section && !busy && !page ? <Button size="sm" variant="secondary" onClick={() => void load(section)}>{C.reload}</Button> : null}
    {detailReadAt ? <p className="text-body-small text-muted-foreground">{T.readAt}: {new Date(detailReadAt).toLocaleTimeString()}</p> : null}
    {page ? <RelatedLookupResults page={page} detailRecordId={detail} read={patch => void load(section, patch)}/> : null}
  </div>;
}

export function OpportunityComparisonResults({ page, selections, setSelections, search, read, readAt }: {
  readonly page: OpportunityComparison; readonly selections: CompareSelection[]; readonly setSelections: (next: CompareSelection[]) => void;
  readonly search: (patch: Partial<LookupInput>) => void; readonly read: typeof requestBasicLookup; readonly readAt: string;
}) {
  const { COMPARE_LOOKUP_TEXT: C, BASIC_LOOKUP_TEXT: T, LIST_LOOKUP_TEXT: L } = useMessages();
  const rowLabel = (r: CompareRecord) => [r.name, r.number, T.statuses[r.status as keyof typeof T.statuses] ?? T.notReadable].join(" / ");
  const change = (r: CompareRecord) => setSelections(selections.some(s => s.id === r.id) ? selections.filter(s => s.id !== r.id) : [...selections, { term: r.number, id: r.id }]);
  const choose = (item: CompareItem, index: number, r: CompareRecord) => search({ selections: page.items.map((x, n) => n === index ? { term: item.selection.term, id: r.id } : x.selection) });
  return <section className="flex min-w-0 flex-col gap-lg" data-opportunity-comparison>
    <div className="flex flex-wrap items-center gap-md"><h2 className="text-heading-3">{C.title}</h2>{page.parent ? <Link href={page.parent.href} prefetch={false} className="break-words text-body underline">{page.parent.name}{" / "}{page.parent.number}</Link> : null}<span className="ml-auto text-body-small text-muted-foreground">{T.readAt}: {new Date(readAt).toLocaleTimeString()}</span></div>
    <p className="text-body-small text-muted-foreground">{C.hint}</p>
    {page.state === "choose_parent" || page.state === "parent_missing" || page.state === "changed" ? <p role="status" className="text-body">{C.states[page.state]}</p> : null}
    {page.candidates?.map(r => <Button key={r.id} variant="secondary" onClick={() => { setSelections([]); search({ id: r.id }); }}>{r.name}{" / "}{r.number}</Button>)}
    {page.moreCandidates ? <p className="text-body-small text-muted-foreground">{L.moreCandidates}</p> : null}
    {page.state === "changed" ? <Button variant="secondary" onClick={() => { setSelections([]); search({ selections: undefined }); }}>{C.reload}</Button> : null}
    {page.state === "select" ? <Card><CardContent className="flex min-w-0 flex-col gap-md"><h3 className="text-heading-3">{C.select}</h3>{page.total === 0 ? <p role="status">{C.empty}</p> : null}
      <p className="text-body-small text-muted-foreground">{C.selected}: {selections.length} / 4{page.total !== undefined ? ` / ${C.total}: ${page.total}` : ""}</p>
      {selections.length ? <div className="flex flex-wrap gap-sm" aria-label={C.selected}>{selections.map((s, index) => <Button key={s.id ?? `${index}:${s.term}`} size="sm" variant="secondary" onClick={() => setSelections(selections.filter((_, n) => n !== index))}>{C.remove}: {s.term}</Button>)}</div> : null}
      {page.rows.map(r => <label key={r.id} className="flex min-w-0 items-start gap-md rounded border border-border p-md"><Checkbox aria-label={rowLabel(r)} className="mt-xs shrink-0" checked={selections.some(s => s.id === r.id)} disabled={selections.length === 4 && !selections.some(s => s.id === r.id)} onCheckedChange={() => change(r)}/><span className="min-w-0 break-words text-body">{rowLabel(r)}</span></label>)}
      <div className="flex flex-wrap justify-end gap-sm">{page.offset > 0 ? <Button size="sm" variant="secondary" onClick={() => search({ offset: Math.max(0, page.offset - 10), version: page.version })}>{L.previous}</Button> : null}{page.nextOffset !== null ? <Button size="sm" variant="secondary" onClick={() => search({ offset: page.nextOffset!, version: page.version })}>{L.more}</Button> : null}<Button disabled={selections.length < 2} onClick={() => search({ selections })}>{C.compare}</Button></div>
    </CardContent></Card> : null}
    {page.state === "available" ? <>
      <Button className="self-end" variant="secondary" onClick={() => search({ selections: undefined })}>{C.reselect}</Button>
      <div className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,20rem),1fr))] items-start gap-lg">{page.items.map((item, index) => <Card key={`${index}:${item.selection.term}`}><CardContent className="flex min-w-0 flex-col gap-lg">
        {item.state !== "found" || !item.record ? <><h3 className="break-words text-heading-3">{item.selection.term}</h3><p role="status" className="text-body">{C.itemStates[item.state === "found" ? "missing" : item.state]}</p>{item.candidates?.map(r => <Button key={r.id} variant="secondary" onClick={() => choose(item, index, r)}>{rowLabel(r)}</Button>)}{item.more ? <p className="text-body-small text-muted-foreground">{C.more}</p> : null}</> : <>
          <div className="flex flex-wrap items-center gap-sm"><h3 className="min-w-0 break-words text-heading-3">{item.record.name}</h3><Button render={<Link prefetch={false} href={item.record.href} />} nativeButton={false} size="sm" variant="secondary" className="ml-auto">{T.open}</Button></div>
          <p className="text-body-small text-muted-foreground">{item.record.number}</p>
          <dl className="flex min-w-0 flex-col gap-md">{(["status", "stage", "amount", "expectedCloseAt", "probability", "requirement"] as const).map(key => {
            const r = item.record!, v = r[key];
            const text = v === null || v === "" ? key === "stage" ? T.notReadable : T.notRecorded : key === "status" ? T.statuses[v as keyof typeof T.statuses] ?? T.notReadable : key === "amount" ? `${r.currency} ${v}` : key === "probability" ? `${v}%` : String(v);
            return <div key={key} className="min-w-0"><dt className="text-body-small text-muted-foreground">{T.fields[key]}</dt><dd className="whitespace-pre-wrap break-words text-body">{text}</dd>{key === "requirement" && r.requirementTruncated ? <p className="text-body-small text-muted-foreground">{T.excerpt}</p> : null}</div>;
          })}</dl>
          <CompareDetails key={`${readAt}:${item.record.id}`} parent={page.parent!} record={item.record} read={read}/>
        </>}
      </CardContent></Card>)}</div>
    </> : null}
  </section>;
}
