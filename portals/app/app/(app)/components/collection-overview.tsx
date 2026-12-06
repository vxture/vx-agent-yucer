"use client";

import { useState } from "react";
import { BarChart, NativeSelect } from "@vxture/design-ui";
import { Tag } from "./tag";
import { AnalysisTabs } from "./analysis-tabs";
import { useLocale, useMessages } from "../lib/i18n/provider";
import { formatCompactNumber } from "../lib/view-model";
import type { CollectionCurrencyGroup } from "../lib/collection-read";

export function CollectionOverview({ groups }: {
  readonly groups: readonly CollectionCurrencyGroup[];
}) {
  const { DELIVERY_TEXT, REVENUE_STATUS_LABEL } = useMessages();
  const locale = useLocale();
  const [currency, setCurrency] = useState(groups[0]?.currency ?? "");
  const group = groups.find(at => at.currency === currency) ?? groups[0];
  const money = (value: number) => formatCompactNumber(value, locale);
  const ageing = (group?.stats.ageing ?? []).map(bucket => ({
    key: bucket.key,
    label: bucket.band.kind === "late"
      ? bucket.band.to === null
        ? DELIVERY_TEXT.ageingOver(bucket.band.from - 1)
        : DELIVERY_TEXT.ageingBetween(bucket.band.from, bucket.band.to)
      : DELIVERY_TEXT.ageingBand[bucket.band.kind],
    value: bucket.amount,
  }));
  const byProject = (group?.stats.byProject ?? []).slice(0, 8).map(project => ({
    key: project.key, label: project.name, value: project.amount,
  }));
  const byStatus = (group?.byStatus ?? []).map(cell => ({
    ...cell, label: REVENUE_STATUS_LABEL[cell.key as keyof typeof REVENUE_STATUS_LABEL] ?? cell.key,
  }));
  const currencyLabel = locale === "zh-CN" ? "\u5206\u6790\u5e01\u79cd" : "Analysis currency";
  const chart = (data: readonly { key: string; label: string; value: number }[], why: string) =>
    <div className="flex min-w-0 flex-col gap-md">
      <p className="text-muted-foreground text-body-small">{why}{group ? ` \u00b7 ${group.currency}` : ""}</p>
      {data.length === 0
        ? <p className="text-muted-foreground text-body-small">{DELIVERY_TEXT.overviewEmpty}</p>
        : <BarChart data={[...data]} formatValue={money} peakLabel={DELIVERY_TEXT.chartPeak} />}
    </div>;

  return <AnalysisTabs id="collection-overview" contentSurface="card"
    title={DELIVERY_TEXT.overviewTitle} description={DELIVERY_TEXT.overviewWhy}
    action={groups.length > 1 ? <NativeSelect aria-label={currencyLabel}
      value={group?.currency ?? ""} onChange={event => setCurrency(event.target.value)}>
      {groups.map(at => <option key={at.currency} value={at.currency}>{at.currency}</option>)}
    </NativeSelect> : group ? <Tag>{group.currency}</Tag> : undefined}
    tabs={[
      { key: "status", label: DELIVERY_TEXT.byStatusTitle, content: chart(byStatus, DELIVERY_TEXT.byStatusWhy) },
      { key: "ageing", label: DELIVERY_TEXT.ageingTitle, content: chart(ageing, DELIVERY_TEXT.ageingWhy) },
      { key: "project", label: DELIVERY_TEXT.byProjectTitle, content: chart(byProject, DELIVERY_TEXT.byProjectWhy) },
    ]} />;
}
