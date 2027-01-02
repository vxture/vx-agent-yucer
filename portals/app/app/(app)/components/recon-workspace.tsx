"use client";

import { isValidElement, type ReactNode } from "react";
import { Button, Tooltip, TooltipTrigger } from "@vxture/design-ui";
import { BusinessTooltipContent, BusinessTooltipDetails } from "./business-tooltip";
import { SectionActionButton } from "./section-actions";
import type { BusinessTooltipData } from "../lib/business-tooltip";
import styles from "./recon-workspace.module.css";
import { MemberName, useMemberDirectory, useMemberName } from "../lib/member-names";
import { MemberPicker } from "./member-picker";
import { useMessages } from "../lib/i18n/provider";
import { useOptionalXiaoyuClient } from "./xiaoyu-provider";
import { useAssistantVisibility } from "./assistant-visibility";

export function ReconFilter({ children, active, tone, onClick }: {
  readonly children: ReactNode; readonly active: boolean;
  readonly tone?: "info" | "warning"; readonly onClick: () => void;
}) {
  return <Button size="md" variant="ghost" className={styles.filter} aria-pressed={active} data-tone={tone} onClick={onClick}>{children}</Button>;
}

export function ReconHint({ children, data, asChild = false }: { readonly children: ReactNode; readonly data: BusinessTooltipData; readonly asChild?: boolean }) {
  const trigger = asChild && isValidElement(children) ? children : <span tabIndex={0} className="inline-flex items-center gap-xs">{children}</span>;
  return <Tooltip><TooltipTrigger render={trigger}  />
    <BusinessTooltipContent><BusinessTooltipDetails data={data}/></BusinessTooltipContent></Tooltip>;
}

export function ReconField({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return <div className={styles.field}><dt>{label}</dt><dd>{children}</dd></div>;
}

export function ReconMember({ sub, fallback }: { readonly sub?: string | null; readonly fallback?: string }) {
  const nameOf = useMemberName(), { RECON_TEXT: T } = useMessages();
  if (sub && nameOf(sub) === sub) return <span className={styles.muted}>{T.unavailable}</span>;
  return <MemberName sub={sub} fallback={fallback}/>;
}

/** Keep unresolved saved identities editable without exposing internal keys. */
export function ReconMemberPicker(props: {
  readonly value: string; readonly onValueChange: (sub: string) => void;
  readonly label: string; readonly disabled?: boolean;
}) {
  const nameOf = useMemberName(), members = useMemberDirectory();
  const { RECON_TEXT: T } = useMessages();
  const options = members.filter(m => m.active !== false).map(m => ({ value: m.sub, label: m.name }));
  if (props.value && !options.some(m => m.value === props.value)) {
    const name = nameOf(props.value);
    options.push({ value: props.value, label: name && name !== props.value ? name : T.unavailable });
  }
  return <MemberPicker {...props} options={options}/>;
}

/** Prepare a question without sending, running a model or replacing a draft. */
export function ReconDiscuss({ prompt, intent }: { readonly prompt: string; readonly intent?: "primary" | "secondary" }) {
  const client = useOptionalXiaoyuClient(), visibility = useAssistantVisibility();
  const { RECON_TEXT: T } = useMessages();
  const discuss = () => {
    if (!client) return;
    const previous = client.getSnapshot().input.trim();
    client.setInput(previous ? `${previous}\n\n${prompt}` : prompt);
    visibility.open();
  };
  return intent ? <SectionActionButton intent={intent} disabled={!client} onClick={discuss}>{T.discuss}</SectionActionButton>
    : <Button size="md" variant="ghost" disabled={!client} onClick={discuss}>{T.discuss}</Button>;
}
