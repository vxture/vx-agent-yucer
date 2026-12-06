"use client";

import { Tooltip, TooltipTrigger } from "@vxture/design-ui";
import { BusinessTooltipContent } from "./business-tooltip";
import styles from "./object-dossier-title.module.css";

/** The owning DS section supplies the heading level, type and action slots. */
export function ObjectDossierTitle({ name, number }: {
  readonly name: string;
  readonly number: string;
}) {
  return <span className={styles.title}>
    <Tooltip>
      <TooltipTrigger asChild><span className={styles.name} tabIndex={0}>{name}</span></TooltipTrigger>
      <BusinessTooltipContent>{name}</BusinessTooltipContent>
    </Tooltip>
    <span className={`${styles.number} text-muted-foreground text-body-small font-normal`}>{number}</span>
  </span>;
}
