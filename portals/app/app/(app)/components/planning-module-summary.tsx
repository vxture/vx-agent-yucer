"use client";

import { BusinessTooltipContent as TooltipContent } from "./business-tooltip";

import { Tooltip, TooltipTrigger } from "@vxture/design-ui";
import type { ReactNode } from "react";
import { useLocale, useMessages } from "../lib/i18n/provider";
import { marketModuleSummary, productModuleSummary, solutionModuleSummary, strategyModuleSummary } from "../lib/planning-module-summary";
import styles from "./planning-module-summary.module.css";

function Figure({ children, hint, attention = false, onClick, label, selected = false }: { readonly children: ReactNode; readonly hint: string; readonly attention?: boolean; readonly onClick?: () => void; readonly label?: string; readonly selected?: boolean }) {
  return <Tooltip><TooltipTrigger aria-pressed={onClick ? selected : undefined} data-selected={selected || undefined} aria-label={label} onClick={onClick} className={`${styles.figure} ${onClick ? styles.action : ""} ${attention ? "bg-warning-muted text-foreground" : "bg-info-muted-hover text-foreground"}`} data-control-size="preserve">
    {children}
  </TooltipTrigger><TooltipContent className={styles.tooltip}>{hint}</TooltipContent></Tooltip>;
}

function ratioValue(total: number, value: number | null, empty: string, unknown: string, locale: string) {
  if (total === 0) return empty;
  if (value === null) return unknown;
  return `${value.toLocaleString(locale)}/${total.toLocaleString(locale)}`;
}

export function StrategyModuleSummary(props: { readonly plans: Parameters<typeof strategyModuleSummary>[0]; readonly period: string; readonly adoption: Parameters<typeof strategyModuleSummary>[2]; readonly filter?: string; readonly onFilter?: (value: string) => void }) {
  const { PLANNING_SUMMARY_TEXT: T, PLANNING_COMMITMENT_TEXT: C } = useMessages(), locale = useLocale();
  const s = strategyModuleSummary(props.plans, props.period, props.adoption);
  if (!s) return <span data-planning-summary="strategy">{T.sourceUnavailable}</span>;
  return <span className={styles.summary} data-planning-summary="strategy">
    <span>{T.totalLead} <Figure hint={T.currentTotalHint} selected={props.filter === "all"} onClick={()=>props.onFilter?.("all")}>{s.total.toLocaleString(locale)}</Figure> {T.itemUnit}</span>
    <span>{T.strategyLead} <Figure hint={T.strategyHint} selected={props.filter === "active"} onClick={()=>props.onFilter?.("active")}>{s.active.toLocaleString(locale)}</Figure> {T.itemUnit}</span>
    <span data-summary-pending>{T.draftLead} <Figure hint={T.draftHint} selected={props.filter === "draft"} attention={s.draft > 0} onClick={()=>props.onFilter?.("draft")}>{s.draft.toLocaleString(locale)}</Figure> {T.itemUnit}</span>
    <span>{C.acceptedAcrossYears} <Figure hint={C.adoptionYearHelp} selected={props.filter === "accepted"} onClick={s.accepted === null ? undefined : ()=>props.onFilter?.("accepted")}>{s.accepted === null ? T.unknown : s.accepted.toLocaleString(locale)}</Figure> {T.itemUnit}</span>
    {s.history > 0 && <span>{T.historyLead} <Figure hint={T.historyHint} selected={props.filter === "history"} onClick={()=>props.onFilter?.("history")}>{s.history.toLocaleString(locale)}</Figure> {T.itemUnit}</span>}
  </span>;
}

export function MarketModuleSummary({ markets, filter, onFilter }: { readonly markets: Parameters<typeof marketModuleSummary>[0]; readonly filter?: string; readonly onFilter?: (value: string) => void }) {
  const { PLANNING_SUMMARY_TEXT: T } = useMessages(), locale = useLocale();
  const s = marketModuleSummary(markets);
  if (!s) return <span data-planning-summary="segment">{T.sourceUnavailable}</span>;
  return <span className={styles.summary} data-planning-summary="segment">
    <span>{T.totalLead} <Figure hint={T.marketHint} selected={filter === "all"} onClick={()=>onFilter?.("all")}>{s.active.toLocaleString(locale)}</Figure> {T.marketUnit}</span>
    <span>{T.matchedLead} <Figure hint={T.matchedHint} selected={filter === "matched"} onClick={s.matched === null ? undefined : ()=>onFilter?.("matched")}>{s.matched === null ? T.unknown : s.matched.toLocaleString(locale)}</Figure> {s.matched !== null && T.customerUnit}</span>
    {s.active > 0 && <span>{s.withoutOfferings === 0 ? <Figure hint={T.offeringHint} selected={filter === "equipped"} onClick={()=>onFilter?.("equipped")}>{T.allOfferings}</Figure> : <><Figure hint={T.offeringHint} selected={filter === "unready"} onClick={()=>onFilter?.("unready")} attention>{s.withoutOfferings.toLocaleString(locale)}</Figure> {T.offeringTail}</>}</span>}
    {s.history > 0 && <span>{T.archivedLead} <Figure hint={T.historyHint} selected={filter === "history"} onClick={()=>onFilter?.("history")}>{s.history.toLocaleString(locale)}</Figure> {T.itemUnit}</span>}
  </span>;
}

export function SolutionModuleSummary({ input, filter, onFilter }: { readonly input: Parameters<typeof solutionModuleSummary>; readonly filter?: string; readonly onFilter?: (value: string) => void }) {
  const { PLANNING_SUMMARY_TEXT: T } = useMessages(), locale = useLocale();
  const s = solutionModuleSummary(...input);
  if (!s) return <span data-planning-summary="solution">{T.sourceUnavailable}</span>;
  return <span className={styles.summary} data-planning-summary="solution">
    <span>{T.totalLead} <Figure hint={T.solutionHint} selected={filter === "all"} onClick={()=>onFilter?.("all")}>{s.active.toLocaleString(locale)}</Figure> {T.solutionUnit}</span>
    <span>{T.productCoverLead} <Figure hint={T.productCoverHint} selected={filter === "covered"} onClick={()=>onFilter?.("covered")}>{s.covered.toLocaleString(locale)}</Figure> {T.productUnit}</span>
    {s.unready === null
      ? <span>{T.quoteUnknownLead} <Figure hint={T.quoteHint}>{T.unknown}</Figure></span>
      : s.active > 0 && <span>{s.unready === 0 ? <Figure hint={T.quoteHint} selected={filter === "ready"} onClick={()=>onFilter?.("ready")}>{T.allQuotes}</Figure> : <><Figure hint={T.quoteHint} selected={filter === "unready"} onClick={()=>onFilter?.("unready")} attention>{s.unready.toLocaleString(locale)}</Figure> {T.quoteTail}</>}</span>}
    {s.history > 0 && <span>{T.archivedLead} <Figure hint={T.historyHint} selected={filter === "history"} onClick={()=>onFilter?.("history")}>{s.history.toLocaleString(locale)}</Figure> {T.itemUnit}</span>}
  </span>;
}

export function ProductModuleSummary({ input, filter, onFilter }: { readonly input: Parameters<typeof productModuleSummary>; readonly filter?: string; readonly onFilter?: (value: string) => void }) {
  const { PLANNING_SUMMARY_TEXT: T } = useMessages(), locale = useLocale();
  const s = productModuleSummary(...input);
  if (!s) return <span data-planning-summary="catalog">{T.sourceUnavailable}</span>;
  return <span className={styles.summary} data-planning-summary="catalog">
    <span>{T.totalLead} <Figure hint={T.currentTotalHint} selected={filter === "all"} onClick={()=>onFilter?.("all")}>{s.total.toLocaleString(locale)}</Figure> {T.productUnit}</span>
    <span>{T.productLead} <Figure hint={T.productHint} selected={filter === "active"} onClick={()=>onFilter?.("active")}>{s.active.toLocaleString(locale)}</Figure> {T.productUnit}</span>
    <span>{T.pricingLead} <Figure hint={T.pricingHint} selected={filter === "priced"} onClick={s.priced === null ? undefined : ()=>onFilter?.("priced")} attention={s.priced !== null && s.priced < s.active}>{ratioValue(s.active, s.priced, T.noActive, T.unknown, locale)}</Figure></span>
    {s.total > 0 && <span>{s.active === s.total ? T.allOnSale : s.development > 0
      ? <><Figure hint={T.developmentHint} selected={filter === "development"} onClick={()=>onFilter?.("development")}>{s.development.toLocaleString(locale)}</Figure> {T.developmentTail}</>
      : <><Figure hint={T.otherProductsHint} selected={filter === "other"} onClick={()=>onFilter?.("other")}>{(s.total - s.active).toLocaleString(locale)}</Figure> {T.otherProductsTail}</>}</span>}
    {s.history > 0 && <span>{T.archivedLead} <Figure hint={T.historyHint} selected={filter === "history"} onClick={()=>onFilter?.("history")}>{s.history.toLocaleString(locale)}</Figure> {T.itemUnit}</span>}
  </span>;
}
