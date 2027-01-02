"use client";
import Link from "next/link";
import { Button, Card, CardContent } from "@vxture/design-ui";
import type { LookupResult, LookupRecord } from "../../domains/copilot/lib/basic-lookup";
import type { DeliveryLookupKind } from "../../domains/copilot/lib/delivery-lookup";
import type { Dictionary } from "../lib/i18n/dictionary";
import { useMessages, useLocale } from "../lib/i18n/provider";
type Fact = Extract<LookupResult, { state: "found" }>["fields"][number];
export function deliveryFieldText(field: Fact, t: Dictionary, locale: string): string | null {
  const D = t.DELIVERY_LOOKUP_TEXT, key = String(field.value);
  if (field.value === null) return null;
  if (field.key === "visitStatus") return D.visitStatus[key as keyof typeof D.visitStatus] ?? t.BASIC_LOOKUP_TEXT.notReadable;
  if (field.key === "contractStatus") return D.contractStatus[key as keyof typeof D.contractStatus] ?? t.BASIC_LOOKUP_TEXT.notReadable;
  if (field.key === "projectStatus") return t.PROJECT_STATUS_LABEL[key] ?? t.BASIC_LOOKUP_TEXT.notReadable;
  if (field.key === "revenueStatus") return t.REVENUE_STATUS_LABEL[key as keyof typeof t.REVENUE_STATUS_LABEL] ?? t.BASIC_LOOKUP_TEXT.notReadable;
  if (field.key === "visitPlanState") return D.planState[key as keyof typeof D.planState] ?? t.BASIC_LOOKUP_TEXT.notReadable;
  if (field.key === "contractOrigin") return D.contractOrigin[key as keyof typeof D.contractOrigin] ?? t.BASIC_LOOKUP_TEXT.notReadable;
  if (field.key === "engagementType") return D.engagement[key as keyof typeof D.engagement] ?? t.BASIC_LOOKUP_TEXT.notReadable;
  if (field.key === "visitFeedback" || field.key === "visitSource") return D.recorded;
  if (field.key === "registeredContractAmount" || field.key === "registeredProjectAmount" || field.key === "plannedRevenue" || field.key === "actualRevenue") return `${field.currency ?? ""} ${field.value}`;
  if (field.key === "visitPlannedAt") return new Date(key).toLocaleString(locale, { hour12: false });
  return null;
}
export function deliveryChoiceText(row: LookupRecord, kind: string, t: Dictionary, parent: boolean): string {
  if (!row.delivery) return "";
  const key = parent ? "projectStatus" : ({visit:"visitStatus",contract:"contractStatus",project:"projectStatus",instalment:"revenueStatus"} as const)[kind as DeliveryLookupKind];
  const status = key ? deliveryFieldText({ key, value: row.delivery.status }, t, "en-US") : null;
  return [status, row.delivery.dueAt?.slice(0, 10)].filter(Boolean).join(" / ");
}
/** Exact original-domain source destination, without assistant authorization. */
export function DeliveryRecordSource({ result }: { readonly result: Extract<LookupResult, { state: "found" }> }) {
  const t = useMessages(), locale = useLocale(), D = t.DELIVERY_LOOKUP_TEXT, T = t.BASIC_LOOKUP_TEXT;
  const name = result.kind === "instalment" ? D.sequence(result.record.name) : result.record.name;
  return <div className="flex min-w-0 flex-col gap-lg" data-delivery-record-source>
    <div className="flex flex-wrap items-center justify-between gap-md"><h1 className="text-heading-1">{name}</h1><Button render={<Link href="/account" />} nativeButton={false} variant="secondary">{D.back}</Button></div>
    <Card><CardContent className="flex flex-col gap-lg">{result.record.number ? <p className="text-body-small text-muted-foreground">{result.record.number}</p> : null}
      {result.kind === "contract" || result.kind === "instalment" ? <p className="text-body-small text-muted-foreground">{result.kind === "contract" ? D.contractHint : D.revenueHint}</p> : null}
      {result.parent ? <p className="text-body-small">{D.parent}: <Link href={result.parent.href} className="text-primary underline">{result.parent.name} / {result.parent.number}</Link></p> : null}
      <dl className="grid grid-cols-1 gap-lg md:grid-cols-2">{result.fields.map(f => <div className="min-w-0" key={f.key}><dt className="text-body-small text-muted-foreground">{T.fields[f.key]}</dt><dd className="whitespace-pre-wrap break-words text-body">{f.unavailable ? T.notReadable : deliveryFieldText(f, t, locale) ?? (f.value === null ? T.notRecorded : String(f.value))}</dd></div>)}</dl>
    </CardContent></Card>
  </div>;
}
