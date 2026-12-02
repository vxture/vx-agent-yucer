"use client";

import { useEffect, useId, useState, type ComponentProps, type ReactNode } from "react";
import { Section as DSSection, SectionHeader as DSSectionHeader } from "@vxture/design-ui";
import { TitleHelp } from "./title-help";
import { SectionActionRow, type SectionActions } from "./section-actions";
import styles from "./section-actions.module.css";

type WithHelp = { readonly help?: ReactNode };

export function SectionHeader({ help, titleSuffix, className, ...props }: ComponentProps<typeof DSSectionHeader> & WithHelp) {
  return <DSSectionHeader {...props} className={[styles.header, className].filter(Boolean).join(" ")} titleSuffix={help ? <span className="inline-flex items-center gap-xs">
    <TitleHelp topic={typeof props.title === "string" ? props.title : undefined}>{help}</TitleHelp>
    {titleSuffix}
  </span> : titleSuffix} />;
}

// The DS Section has no titleSuffix slot; use its own heading above the body.
export function Section({ help, collapsible = false, actions, reveal = false, revealKey, ...props }: ComponentProps<typeof DSSection> & WithHelp & {
  readonly collapsible?: boolean;
  readonly actions?: SectionActions;
  readonly reveal?: boolean;
  readonly revealKey?: string | number | null;
}) {
  const uniqueId = useId();
  const [expanded, setExpanded] = useState(true);
  useEffect(() => { if (reveal) setExpanded(true); }, [reveal, revealKey]);
  if (!props.title || (!help && !collapsible && !actions && !props.action)) return <DSSection {...props} />;
  const { title, level, icon, action, description, children, ...body } = props;
  const bodyId = `${props.id ?? uniqueId}-body`;
  const controls = actions || collapsible ? <SectionActionRow {...actions} context={action}
    onAction={collapsible ? () => setExpanded(true) : undefined}
    label={typeof title === "string" ? title : props["aria-label"]}
    collapse={collapsible ? { expanded, onToggle: () => setExpanded(value => !value), controls: bodyId } : undefined} /> : action;
  return <DSSection {...body} className={[body.className, !expanded ? "gap-2xs" : ""].filter(Boolean).join(" ")}>
    <SectionHeader title={title} level={level} icon={icon} action={controls} description={description} help={help} divider={expanded} />
    <div id={collapsible ? bodyId : undefined} hidden={!expanded} inert={!expanded} className={expanded ? "flex min-w-0 flex-col gap-md" : "hidden"}>{children}</div>
  </DSSection>;
}
