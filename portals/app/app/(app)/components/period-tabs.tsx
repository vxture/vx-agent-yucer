"use client";

import { TabsList } from "./business-controls";

import { useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { Tabs, TabsTrigger } from "@vxture/design-ui";

import { useMessages } from "../lib/i18n/provider";
// The page's top-level filter: which period everything below is reported for.
//
// A page-level dataset selector, kept beside the period and scope context.
// The shared business TabsList supplies compact navigation without a full
// width track; this selector does not belong to an individual card's title.
//
// IT WRITES TO THE URL, not to component state. A forecast is a thing people
// send each other - "look at Q4" has to survive being pasted into a message,
// and a reload has to land back on the period being read. State in a component
// survives neither. It also keeps the fetching on the server: the page reads
// the param and queries for that period, rather than filtering a payload the
// client already holds.

export interface PeriodTabsProps {
  readonly value: string;
  /** Quarters, then the year. Passed in so the surface does not own the calendar. */
  readonly periods: readonly string[];
  readonly yearLabel: string;
  readonly yearText?: string;
  readonly compact?: boolean;
  readonly allLabel?: string;
  readonly resetParams?: readonly string[];
}

export function PeriodTabs({
  value,
  periods,
  yearLabel,
  yearText,
  compact = false,
  allLabel,
  resetParams = [],
}: PeriodTabsProps) {
  const { PIPELINE_TEXT } = useMessages();
  const router = useRouter();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();

  const select = (next: string) => {
    const q = new URLSearchParams(params.toString());
    for (const name of resetParams) q.delete(name);
    q.set("period", next);
    startTransition(() => router.push(`?${q.toString()}`, { scroll: false }));
  };

  return (
    <Tabs value={value} onValueChange={select}>
      <TabsList aria-label={PIPELINE_TEXT.periodLabel}>
        {(allLabel
          ? ["all", yearLabel, ...periods]
          : compact
            ? [yearLabel, ...periods]
            : [...periods, yearLabel]
        ).map((p) => (
          <TabsTrigger
            key={p}
            value={p}
            disabled={pending}
            className={compact ? "text-body-small font-medium px-xs" : undefined}
          >
            {p === "all"
              ? allLabel
              : p === yearLabel && yearText
                ? yearText
                : compact &&
                    p.startsWith(yearLabel.replace(/^Y/, "")) &&
                    p.includes("Q")
                  ? p.slice(-2)
                  : p}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
