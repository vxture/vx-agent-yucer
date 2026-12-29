"use client";
import Link from "next/link";
import type { LookupComposition } from "../../domains/copilot/lib/catalog-lookup";
import { useMessages } from "../lib/i18n/provider";

export function CatalogLookupComposition({ value, href }: { readonly value: LookupComposition; readonly href: string }) {
  const { BASIC_LOOKUP_TEXT: T } = useMessages();
  return <section className="flex min-w-0 flex-col gap-sm">
    <h3 className="text-heading-3">{T.composition}</h3>
    {value.unavailable ? <p className="text-body text-muted-foreground">{T.notReadable}</p>
      : !value.total ? <p className="text-body text-muted-foreground">{T.noItems}</p>
      : <ul className="flex flex-col gap-md">{value.items.map((item, index) => <li key={index} className="min-w-0 break-words text-body">
        {item.href ? <Link className="text-primary underline" href={item.href}>{item.name} / {item.number}</Link> : T.notReadable}
        <span className="ml-sm text-body-small text-muted-foreground">{T.quantity}: {item.quantity} / {item.optional ? T.optional : T.required}</span>
        {item.note ? <p className="whitespace-pre-wrap text-body-small text-muted-foreground">{item.note}</p> : null}
      </li>)}</ul>}
    {value.total > value.items.length ? <Link className="text-body-small text-primary underline" href={href}>{T.moreItems(value.items.length, value.total)}</Link> : null}
  </section>;
}
