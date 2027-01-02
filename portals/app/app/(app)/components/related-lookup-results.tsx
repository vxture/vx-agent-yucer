"use client";
import Link from "next/link";
import { Button } from "@vxture/design-ui";
import type { LookupInput } from "../../domains/copilot/lib/basic-lookup";
import type { RelatedLookupPage, RelatedRow } from "../../domains/copilot/lib/related-lookup";
import { useLocale, useMessages } from "../lib/i18n/provider";

export function RelatedLookupResults({ page, detailRecordId, read }: {
  readonly page: RelatedLookupPage; readonly detailRecordId?: string;
  readonly read: (input: Pick<LookupInput, "offset" | "recordId" | "textOffset" | "version">) => void;
}) {
  const { RELATED_LOOKUP_TEXT: T, BASIC_LOOKUP_TEXT: B } = useMessages(), locale = useLocale();
  const value = (field: RelatedRow["fields"][number]) => field.value === null || field.value === "" ? T.notRecorded
    : field.key === "fit" && field.value === "met" ? T.fitMet
    : typeof field.value === "boolean" ? field.value ? T.yes : T.no
    : field.key === "occurredAt" || field.key === "dueAt" ? new Date(String(field.value)).toLocaleString(locale, { hour12: false })
    : ["title", "department", "email", "mobile", "wechat", "fitNote"].includes(field.key) ? String(field.value)
    : T.values[String(field.value) as keyof typeof T.values] ?? String(field.value);
  return <section className="flex min-w-0 flex-col gap-lg" data-related-lookup>
    <div className="flex flex-wrap items-center gap-sm"><h3 className="text-heading-3">{T.sections[page.section]}</h3>{page.total !== undefined ? <span className="text-body-small text-muted-foreground">{page.total}</span> : null}</div>
    {page.scope === "customer_roster" ? <p className="text-body-small text-muted-foreground">{T.roster}</p> : null}
    {page.state !== "available" ? <p role="status" className="text-body">{T[page.state]}</p> : null}
    {!["available", "empty"].includes(page.state) ? <Button size="sm" variant="secondary" className="self-start" onClick={() => read({})}>{B.retry}</Button> : null}
    {page.namesUnavailable ? <p role="status" className="text-body-small text-muted-foreground">{T.namesUnavailable}</p> : null}
    {page.rows.map(row => <article key={row.id} className="flex min-w-0 flex-col gap-sm border-t border-border pt-md">
      <div className="flex flex-wrap items-center gap-sm"><h4 className="text-body font-medium">{row.title || T.sourceTypes[row.source.kind]}</h4><Button render={<Link href={row.source.href} />} nativeButton={false} size="sm" variant="ghost" className="ml-auto">{T.source}</Button></div>
      <p className="text-body-small text-muted-foreground">{T.sourceTypes[row.source.kind]}{" / "}{row.source.opportunity ? <Link href={row.source.opportunity.href} className="underline">{row.source.opportunity.name}{" \u00b7 "}{row.source.opportunity.number}</Link> : T.customerSource}</p>
      <dl className="grid grid-cols-1 gap-sm sm:grid-cols-2">{row.fields.map(field => <div className="min-w-0" key={field.key}><dt className="text-body-small text-muted-foreground">{T.fields[field.key]}</dt><dd className="whitespace-pre-wrap break-words text-body">{value(field)}</dd></div>)}</dl>
      {row.text ? <div className="flex flex-col items-start gap-sm"><p className="text-body-small text-muted-foreground">{row.text.nextOffset !== null && !detailRecordId ? T.excerpt : T.textPart}{" "}{row.text.offset}{"\u2013"}{row.text.offset + row.text.value.length}{" / "}{row.text.totalLength}</p><p className="whitespace-pre-wrap break-words text-body">{row.text.value || T.notRecorded}</p>
        {row.text.nextOffset !== null ? <Button size="sm" variant="secondary" onClick={() => read({ recordId: row.id, textOffset: detailRecordId ? row.text!.nextOffset! : 0, version: page.version })}>{detailRecordId ? T.nextText : T.original}</Button> : null}
      </div> : null}
    </article>)}
    <div className="flex flex-wrap justify-end gap-sm">
      {detailRecordId ? <Button size="sm" variant="secondary" onClick={() => read({})}>{T.back}</Button> : <>
        {page.offset > 0 ? <Button size="sm" variant="secondary" onClick={() => read({ offset: Math.max(0, page.offset - 10), version: page.version })}>{T.previous}</Button> : null}
        {page.nextOffset !== null ? <Button size="sm" variant="secondary" onClick={() => read({ offset: page.nextOffset!, version: page.version })}>{T.more}</Button> : null}
      </>}
    </div>
    {page.section === "competition" || page.section === "buying_roles" ? <p className="text-body-small text-muted-foreground">{T.recordsHint}</p> : null}
  </section>;
}
