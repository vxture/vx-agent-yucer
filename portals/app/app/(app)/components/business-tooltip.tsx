"use client";

import { TooltipContent } from "@vxture/design-ui";
import type { ComponentProps } from "react";
import type { BusinessTooltipData, BusinessTooltipTone } from "../lib/business-tooltip";
import styles from "./business-tooltip.module.css";

/** Product content and hierarchy; DS owns the surface, placement and interaction. */
export function BusinessTooltipContent({ className, variant = "surface", tone, ...props }: ComponentProps<typeof TooltipContent> & {readonly tone?: BusinessTooltipTone}) {
  return <TooltipContent {...props} variant={variant} className={`${styles.surface} ${className ?? ""}`} data-business-tooltip data-business-tone={tone} />;
}

export function BusinessTooltipDetails({ data }: { readonly data: BusinessTooltipData }) {
  return <div className={styles.details}>
    {data.description ? <p className={styles.description}>{data.description}</p> : null}
    {data.rows.length ? <dl className={styles.rows}>{data.rows.map((row, index) => <div key={`${row.label}:${index}`} data-tone={row.tone}>
      <dt>{row.label}</dt><dd data-emphasis={row.emphasis || undefined}>{row.value}</dd>
    </div>)}</dl> : null}
    {data.note ? <p className={styles.note} data-tone={data.noteTone}>{data.note}</p> : null}
  </div>;
}
