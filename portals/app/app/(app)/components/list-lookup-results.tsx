"use client";
import Link from "next/link";
import { Button } from "@vxture/design-ui";
import type { LookupKind } from "../../domains/copilot/lib/basic-lookup";
import type { ListLookupFilters, ListLookupPage } from "../../domains/copilot/lib/list-lookup";
import { useMessages } from "../lib/i18n/provider";

export function ListLookupResults({ kind, page, read }: { readonly kind: LookupKind; readonly page: ListLookupPage; readonly read: (patch: { offset?: number; version?: string; filters?: ListLookupFilters }) => void }) {
  const { LIST_LOOKUP_TEXT: T } = useMessages();
  const f = page.filters, active = [T.statuses[f.status ?? (kind === "account" ? "all" : "open")], f.owner ? T.me : T.anyOwner, f.tier ? T.tiers[f.tier] : null, f.account ? `${T.account}: ${f.account}` : null, f.stage ? `${T.stage}: ${f.stage}` : null, page.query ? `${T.keyword}: ${page.query}` : null].filter(Boolean);
  const amount = (value: number | null | undefined) => value == null ? T.notRecorded : value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return <section className="flex min-w-0 flex-col gap-lg" data-list-lookup-results>
    <div className="flex flex-wrap items-center gap-sm"><h2 className="text-heading-3">{kind === "account" ? T.accounts : T.opportunities}</h2>{page.total !== undefined ? <span className="text-body-small text-muted-foreground">{T.total}: {page.total}</span> : null}<span className="ml-auto text-body-small text-muted-foreground">{T.order}</span></div>
    <p className="break-words text-body-small text-muted-foreground">{active.join(" / ")}</p>
    {page.parent ? <Link href={page.parent.href} prefetch={false} className="text-body underline">{page.parent.name}{" / "}{page.parent.number}</Link> : null}
    {page.state !== "available" ? <p role="status" className="text-body">{T.states[page.state]}</p> : null}
    {page.candidates?.map(row => <Button key={row.id} size="sm" variant="secondary" onClick={() => read({ filters: { ...f, accountId: row.id } })}>{row.name}{" / "}{row.number}</Button>)}
    {page.moreCandidates ? <p className="text-body-small text-muted-foreground">{T.moreCandidates}</p> : null}
    {page.stagesUnavailable ? <p role="status" className="text-body-small text-muted-foreground">{T.stagesUnavailable}</p> : null}
    {page.amounts?.length ? <section className="flex flex-col gap-sm"><h3 className="text-heading-3">{T.amounts}</h3><p className="text-body-small text-muted-foreground">{T.complete}</p><dl className="grid grid-cols-1 gap-md sm:grid-cols-2 lg:grid-cols-3">{page.amounts.map(item => <div key={item.currency} className="min-w-0"><dt className="text-body-small text-muted-foreground">{item.currency}</dt><dd className="break-words text-body font-medium">{item.total === null && item.knownCount > 0 ? T.sumUnavailable : amount(item.total)}</dd><dd className="text-body-small text-muted-foreground">{T.known}: {item.knownCount}{" / "}{T.missingAmount}: {item.missingCount}</dd></div>)}</dl></section> : null}
    {page.rows.map(row => <article key={row.id} className="flex min-w-0 flex-col gap-sm border-t border-border pt-md">
      <div className="flex flex-wrap items-center gap-sm"><Link href={row.href} prefetch={false} className="break-words text-body font-medium underline">{row.name}</Link><span className="text-body-small text-muted-foreground">{row.number}</span><span className="ml-auto text-body-small">{T.statuses[row.status as keyof typeof T.statuses] ?? T.notReadable}</span></div>
      {kind === "account" ? <p className="text-body-small text-muted-foreground">{T.tier}: {T.tiers[row.tier as keyof typeof T.tiers] ?? T.notReadable}</p> : <dl className="grid grid-cols-1 gap-sm sm:grid-cols-3"><div><dt className="text-body-small text-muted-foreground">{T.stage}</dt><dd className="text-body">{row.stage ?? T.notReadable}</dd></div><div><dt className="text-body-small text-muted-foreground">{T.amount}</dt><dd className="text-body">{row.currency}{" "}{amount(row.amount)}</dd></div><div><dt className="text-body-small text-muted-foreground">{T.closeDate}</dt><dd className="text-body">{row.expectedCloseAt ?? T.notRecorded}</dd></div></dl>}
    </article>)}
    <div className="flex flex-wrap items-center justify-end gap-sm">{page.total !== undefined && page.rows.length ? <span className="mr-auto text-body-small text-muted-foreground">{T.showing}: {page.offset + 1}{"\u2013"}{page.offset + page.rows.length}{" / "}{page.total}</span> : null}
      {page.state === "changed" ? <Button size="sm" variant="secondary" onClick={() => read({})}>{T.refresh}</Button> : null}
      {page.offset > 0 ? <Button size="sm" variant="secondary" onClick={() => read({ offset: Math.max(0, page.offset - 10), version: page.version })}>{T.previous}</Button> : null}
      {page.nextOffset !== null ? <Button size="sm" variant="secondary" onClick={() => read({ offset: page.nextOffset!, version: page.version })}>{T.more}</Button> : null}
    </div>
  </section>;
}
