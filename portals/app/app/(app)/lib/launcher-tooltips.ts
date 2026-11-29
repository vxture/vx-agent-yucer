import type { BoardModuleCard } from "./board";
import type { BusinessTooltipRow } from "./business-tooltip";
import type { Dictionary } from "./i18n/dictionary";
import { fromMinor, toMinor, type Money } from "../../domains/shared/money";

/** Navigation detail must not expose the old mixed-currency headline sum. */
export function opportunityAmountMetrics(deals: readonly {readonly amount: Money | null}[], label: string, locale: string) {
  const sums = new Map<string, number>();
  for (const {amount} of deals) if (amount) sums.set(amount.currency, (sums.get(amount.currency) ?? 0) + toMinor(amount.amount));
  return [...sums].sort(([a], [b]) => a.localeCompare(b)).map(([currency, minor]) => ({
    label: `${label} (${currency})`, value: fromMinor(minor).toLocaleString(locale, {minimumFractionDigits:2, maximumFractionDigits:2}),
  }));
}

/** Reuse facts already read by the board; tooltips never make their own reads. */
export function withLauncherTooltips(
  modules: Readonly<Record<string, BoardModuleCard>>,
  text: Dictionary["LAUNCHER_TOOLTIP_TEXT"],
  extra: Readonly<Record<string, readonly BusinessTooltipRow[]>> = {},
): Record<string, BoardModuleCard> {
  return Object.fromEntries(Object.entries(modules).map(([key, card]) => {
    if (card.tooltip || card.unavailable || (!card.metrics.length && !card.hint)) return [key, card];
    const description = text.rules[key as keyof typeof text.rules];
    if (!description) return [key, card];
    const label = text.labels[key as keyof typeof text.labels];
    const totalLabel = text.totals[key as keyof typeof text.totals];
    const rows: BusinessTooltipRow[] = card.metrics.map((metric, index) => ({
      label: index === 0 && label ? label : metric.label,
      value: metric.value,
      emphasis: index === 0 || ["planning", "attainment", "pipeline"].includes(key) || metric.tone === "warn" || metric.tone === "bad",
      ...(metric.tone === "warn" || metric.tone === "bad" || metric.tone === "good" ? {tone: metric.tone} : {}),
    }));
    if (card.metrics[0]?.total !== undefined && totalLabel) rows.splice(1, 0, {
      label: totalLabel, value: String(card.metrics[0].total),
    });
    rows.push(...(extra[key] ?? []));
    return [key, {...card, tooltip: {description: card.hint || description, rows, note: text.scope}}];
  }));
}
