"use client";

import type { ComponentProps, ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ActionMenu, Button, Icon, type ActionMenuItem, type IconName } from "@vxture/design-ui";
import { useMessages } from "../lib/i18n/provider";
import styles from "./section-actions.module.css";
import controls from "./business-controls.module.css";

type SectionLinkAction = {
  readonly id: string;
  readonly label: ReactNode;
  readonly href: string;
  readonly icon?: IconName;
  readonly disabled?: boolean;
  readonly hint?: string;
  readonly separatorBefore?: boolean;
};
export type SectionMenuItem = ActionMenuItem | SectionLinkAction;
export interface SectionActions {
  readonly primary?: ReactNode;
  readonly secondary?: ReactNode;
  readonly more?: readonly SectionMenuItem[];
}

/** A section's operations have their own order, independent of page navigation. */
export function SectionActionRow({ context, primary, secondary, more, collapse, label, onAction }: SectionActions & {
  readonly context?: ReactNode;
  readonly label?: string;
  readonly onAction?: () => void;
  readonly collapse?: { readonly expanded: boolean; readonly onToggle: () => void; readonly controls: string };
}) {
  const { DS_LABELS, CHAIN_TEXT } = useMessages();
  const router = useRouter();
  const named = (text: string) => label ? `${text}: ${label}` : text;
  if (!context && !primary && !secondary && !more?.length && !collapse) return null;
  const items = more?.map((item): ActionMenuItem => {
    if ("href" in item) return { ...item, onSelect: () => { onAction?.(); router.push(item.href); } };
    if (item.danger === true && item.confirm) {
      const confirm = item.confirm;
      return { ...item, confirm: { ...confirm, onConfirm: () => { onAction?.(); return confirm.onConfirm(); } } };
    }
    return { ...item, onSelect: () => { onAction?.(); item.onSelect?.(); } };
  });
  return <div className={styles.row} data-business-section-actions role="group" aria-label={named(DS_LABELS.actionMenu)}>
    {context ? <div className={styles.context} data-section-action-slot="context">{context}</div> : null}
    {primary ? <div className={styles.slot} data-section-action-slot="primary" onClickCapture={onAction}>{primary}</div> : null}
    {secondary ? <div className={styles.slot} data-section-action-slot="secondary" onClickCapture={onAction}>{secondary}</div> : null}
    {items?.length ? <span className={controls.overflow} data-section-action-slot="more"><ActionMenu items={items} label={named(DS_LABELS.actionMenu)} /></span> : null}
    {collapse ? <Button type="button" variant="ghost" size="icon-md" data-section-action-slot="collapse"
      aria-expanded={collapse.expanded} aria-controls={collapse.controls}
      aria-label={named(collapse.expanded ? CHAIN_TEXT.collapse : CHAIN_TEXT.expand)}
      title={named(collapse.expanded ? CHAIN_TEXT.collapse : CHAIN_TEXT.expand)} onClick={collapse.onToggle}>
      <Icon name={collapse.expanded ? "chevron-up" : "chevron-down"} size="sm" aria-hidden="true" />
    </Button> : null}
  </div>;
}

export function SectionActionButton({ intent = "secondary", ...props }: Omit<
  Extract<ComponentProps<typeof Button>, { readonly confirmExempt?: never }>, "size" | "variant"
> & { readonly intent?: "primary" | "secondary" }) {
  return <Button {...props} type={props.type ?? "button"} size="default" variant={intent === "primary" ? "default" : "outline"}
    data-control-size="preserve" />;
}
