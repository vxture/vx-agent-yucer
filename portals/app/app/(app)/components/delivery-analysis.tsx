"use client";

import { useState } from "react";
import { BarChart, NativeSelect } from "@vxture/design-ui";
import { AnalysisTabs } from "./analysis-tabs";
import { useLocale, useMessages } from "../lib/i18n/provider";
import { formatCompactNumber, formatMoney } from "../lib/view-model";
import { deliveryStats, type DeliveryCurrencyStats } from "../../domains/delivery/lib/delivery-stats";

// Currency controls the unit of every chart and amount in this section.
export function DeliveryAnalysis({ groups }: {
  readonly groups: readonly DeliveryCurrencyStats[];
}) {
  const { DELIVERY_TEXT, PROJECT_STATUS_LABEL, HEALTH_LABEL } = useMessages();
  const locale = useLocale();
  const zh = locale === "zh-CN";
  const [selected, setSelected] = useState(groups[0]?.currency ?? "");
  const group = groups.find(item => item.currency === selected) ?? groups[0];
  const stats = group?.stats ?? deliveryStats([]);
  const currency = group?.currency ?? "";
  const money = (value: number) => formatCompactNumber(value, locale);
  const byStage = stats.byStage.filter(bucket => bucket.knownAmounts > 0).map(bucket => ({
    key: bucket.key,
    label: PROJECT_STATUS_LABEL[bucket.key] ?? bucket.key,
    value: bucket.amount,
  }));
  const byHealth = stats.byHealth.filter(bucket => bucket.knownAmounts > 0).map(bucket => ({
    key: bucket.key,
    label: HEALTH_LABEL[bucket.key] ?? bucket.key,
    value: bucket.amount,
  }));
  const byProject = stats.byProject.slice(0, 8).map(project => ({
    key: project.key,
    label: project.name,
    value: project.amount,
  }));
  const empty = stats.projectCount === 0
    ? DELIVERY_TEXT.analysisEmpty
    : zh ? "\u5f53\u524d\u89c6\u56fe\u6682\u65e0\u53ef\u5c55\u793a\u91d1\u989d" : "No amounts to display in this view";
  const chart = (data: readonly { key: string; label: string; value: number }[], why: string) => (
    <div className="flex min-w-0 flex-col gap-md">
      <p className="text-muted-foreground text-body-small">{why}{currency ? ` \u00b7 ${zh ? "\u6309\u5df2\u767b\u8bb0\u91d1\u989d" : "Recorded amount"} \u00b7 ${currency}` : ""}</p>
      {data.length === 0 ? <p className="text-muted-foreground text-body-small">{empty}</p> : (
        <BarChart data={[...data]} formatValue={money} peakLabel={DELIVERY_TEXT.chartPeak} />
      )}
    </div>
  );

  return (
    <AnalysisTabs
      id="delivery-analysis"
      title={DELIVERY_TEXT.analysisTitle}
      description={DELIVERY_TEXT.analysisWhy}
      contentSurface="card"
      action={groups.length > 1 ? (
        <NativeSelect
          aria-label={zh ? "\u5206\u6790\u5e01\u79cd" : "Analysis currency"}
          value={currency}
          onChange={event => setSelected(event.target.value)}
        >
          {groups.map(item => <option key={item.currency} value={item.currency}>{item.currency}</option>)}
        </NativeSelect>
      ) : undefined}
      summary={stats.projectCount > 0 ? (
        <div className="flex flex-wrap items-center gap-x-lg gap-y-xs text-body-small text-muted-foreground">
          <span>{zh ? "\u9879\u76ee" : "Projects"} <span className="tabular-nums text-foreground">{stats.projectCount}</span></span>
          <span>{zh ? "\u5df2\u767b\u8bb0\u91d1\u989d" : "Recorded value"} <span className="tabular-nums text-foreground">{formatMoney(stats.contractTotal, currency)}</span></span>
          {stats.unknownAmounts > 0 ? <span>{zh ? "\u91d1\u989d\u672a\u767b\u8bb0" : "Amount missing"} <span className="tabular-nums">{stats.unknownAmounts}</span></span> : null}
          {stats.unknownHealth > 0 ? <span className="text-(color:--warning-text)">{zh ? "\u5065\u5eb7\u8bfb\u53d6\u4e0d\u53ef\u7528" : "Health unavailable"} <span className="tabular-nums">{stats.unknownHealth}</span></span> : null}
        </div>
      ) : undefined}
      tabs={[
        { key: "stage", label: DELIVERY_TEXT.byStageTitle, content: chart(byStage, DELIVERY_TEXT.byStageWhy) },
        { key: "health", label: DELIVERY_TEXT.byHealthTitle, content: chart(byHealth, DELIVERY_TEXT.byHealthWhy) },
        { key: "project", label: DELIVERY_TEXT.byProjectTitleDelivery, content: chart(byProject, DELIVERY_TEXT.byProjectWhyDelivery) },
      ]}
    />
  );
}
