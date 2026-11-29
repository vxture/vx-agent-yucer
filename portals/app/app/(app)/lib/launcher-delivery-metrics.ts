import type { collectionNavigationStats, deliveryNavigationStats } from "../../domains/delivery/lib/navigation-summary";
import type { Dictionary } from "./i18n/dictionary";
import type { BoardModuleCard } from "./board";
import { launcherCount } from "./launcher-metrics";

type Text = Dictionary["LAUNCHER_DELIVERY_TEXT"];
export function deliveryLauncherCard(s: ReturnType<typeof deliveryNavigationStats>, t: Text, locale: string): BoardModuleCard {
  const n = (v: number) => v.toLocaleString(locale);
  return {metrics: [launcherCount(s.open, t.deliveryRatio, {total:s.total, kind:"active"})], tooltip: {
    description: t.deliveryRule,
    rows: [
      {label:t.unfinished, value:n(s.open), emphasis:true}, {label:t.validProjects, value:n(s.total)},
      {label:t.planning, value:n(s.planning)}, {label:t.active, value:n(s.active)}, {label:t.onHold, value:n(s.onHold)},
      {label:t.delayed, value:n(s.delayed), ...(s.delayed ? {tone:"warn" as const, emphasis:true} : {})},
      {label:t.atRisk, value:n(s.atRisk), ...(s.atRisk ? {tone:"warn" as const, emphasis:true} : {})},
    ], note:t.deliveryNote,
  }};
}

export function collectionLauncherCard(s: ReturnType<typeof collectionNavigationStats>, t: Text, locale: string): BoardModuleCard {
  const n = (v: number) => v.toLocaleString(locale);
  const amount = (v: number, currency: string) => `${v.toLocaleString(locale, {minimumFractionDigits:2, maximumFractionDigits:2})} ${currency}`;
  return {metrics: [launcherCount(s.open, t.collectionRatio, {total:s.total, kind:"pending", overdue:s.overdue > 0})], tooltip: {
    description:t.collectionRule,
    rows: [
      {label:t.outstanding, value:n(s.open), emphasis:true}, {label:t.validInstalments, value:n(s.total)},
      {label:t.overdue, value:n(s.overdue), ...(s.overdue ? {tone:"bad" as const, emphasis:true} : {})},
      ...s.amounts.flatMap(m => [
        {label:t.outstandingAmount, value:amount(m.outstanding, m.currency), emphasis:true},
        {label:t.overdueAmount, value:amount(m.overdue, m.currency), ...(m.overdue > 0 ? {tone:"bad" as const, emphasis:true} : {})},
      ]),
      ...(s.undated ? [{label:t.undated, value:n(s.undated), tone:"warn" as const, emphasis:true}] : []),
    ], note:t.collectionNote,
  }};
}
