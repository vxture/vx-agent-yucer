"use client";

import { Button, Icon, Popover, PopoverContent, PopoverTrigger, StatusBadge, Tooltip, TooltipTrigger, type StatusBadgeTone } from "@vxture/design-ui";
import type { AccountOverviewRecency } from "../../domains/account/overview-recency";
import { ACCOUNT_CONDITION_COPY } from "../lib/account-overview-copy";
import { contactCalendarDays, contactRecencyTone } from "../lib/account-overview-presentation";
import { useLocale, useMessages } from "../lib/i18n/provider";
import { healthTone } from "../lib/view-model";
import { BusinessTooltipContent } from "./business-tooltip";
import { Tag } from "./tag";
import styles from "./account-overview.module.css";

/** Identity-level business status and stored health score. */
const ACCOUNT_STATUS_TONE: Readonly<Record<string, StatusBadgeTone>> = { active: "success", prospect: "info", dormant: "warning", churned: "danger" };

export function AccountStatus({ status, score }: Readonly<{
  status?: string | null; score: number | null;
}>) {
  const locale = useLocale();
  const text = ACCOUNT_CONDITION_COPY[locale];
  const { ACCOUNT_STATUS_LABEL, ACCOUNT_TEXT } = useMessages();
  return <span className={styles.statusGroup}>
    <Tooltip>
      <TooltipTrigger asChild><span tabIndex={0} className={styles.statusValue} aria-label={status ? ACCOUNT_STATUS_LABEL[status] ?? status : text.unavailable}>
        {status ? <Tag tone={ACCOUNT_STATUS_TONE[status] ?? "neutral"} dot>{ACCOUNT_STATUS_LABEL[status] ?? status}</Tag> : <span className={styles.muted}>-</span>}
      </span></TooltipTrigger>
      <BusinessTooltipContent collisionPadding={16}>{text.statusBasis}</BusinessTooltipContent>
    </Tooltip>
    <Tooltip>
      <TooltipTrigger asChild><span tabIndex={0} className={styles.health} aria-label={`${text.health}: ${score ?? ACCOUNT_TEXT.unscored}`}>
        {score === null ? <span className={styles.muted}>-</span> : <StatusBadge tone={healthTone(score)} icon={false}>{score}</StatusBadge>}
      </span></TooltipTrigger>
      <BusinessTooltipContent collisionPadding={16}><p>{text.health}: {score ?? ACCOUNT_TEXT.unscored}</p><p>{text.healthBasis}</p></BusinessTooltipContent>
    </Tooltip>
  </span>;
}

export function AccountCondition({ status, score, buyerUnreachable, recency, asOf }: Readonly<{
  status?: string | null; score: number | null; buyerUnreachable: boolean;
  recency?: AccountOverviewRecency; asOf: string;
}>) {
  const locale = useLocale();
  const text = ACCOUNT_CONDITION_COPY[locale];
  const { ACCOUNT_STATUS_LABEL, ACCOUNT_TEXT } = useMessages();
  const at = recency?.state === "ready" ? recency.at : null;
  const days = contactCalendarDays(at, asOf);
  const recentTone = contactRecencyTone(days, recency?.state === "ready" ? recency.bands : null);
  const recent = recency?.state !== "ready" ? "-" : days === null ? text.noRecord
    : days === 0 ? text.today : days === 1 ? text.yesterday : text.daysAgo(days);
  const absoluteDate = at && days !== null ? new Intl.DateTimeFormat(locale, {
    timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false,
  }).format(new Date(at)) : null;
  return <div className={styles.condition}>
    <Tooltip>
      <TooltipTrigger asChild><span tabIndex={0} className={styles.recency} aria-label={`${text.recent}: ${recent}`}>
        <Tag tone={recentTone} icon="clock">{recent}</Tag>
      </span></TooltipTrigger>
      <BusinessTooltipContent collisionPadding={16}>
        <p>{text.recent}: {recency?.state !== "ready" ? text.unavailable : absoluteDate ?? text.noRecord}</p>
        <p>{absoluteDate ? text.recentBasis : recency?.state === "ready" ? text.noRecordBasis : text.unavailable}</p>
      </BusinessTooltipContent>
    </Tooltip>
    <Popover>
      <Tooltip>
        <TooltipTrigger asChild><PopoverTrigger asChild><Button variant="ghost" size="md" data-control-size="preserve" className={buyerUnreachable ? styles.attentionText : styles.attentionIcon} data-attention={buyerUnreachable || undefined} aria-label={buyerUnreachable ? ACCOUNT_TEXT.buyerUnreachable : text.details}>
          <Icon name={buyerUnreachable ? "warning" : "info"} size="xs" aria-hidden="true"/>
          {buyerUnreachable ? <span>{ACCOUNT_TEXT.buyerUnreachable}</span> : null}
        </Button></PopoverTrigger></TooltipTrigger>
        <BusinessTooltipContent collisionPadding={16} tone={buyerUnreachable ? "warn" : undefined}>{buyerUnreachable ? ACCOUNT_TEXT.buyerUnreachable : text.noAdditional}</BusinessTooltipContent>
      </Tooltip>
      <PopoverContent width="lg" align="end" collisionPadding={16} avoidCollisions className={styles.conditionPanel} aria-label={text.details}>
        <dl className="flex flex-col gap-sm text-body-small">
          <div><dt className="text-muted-foreground">{status ? ACCOUNT_STATUS_LABEL[status] ?? status : text.unavailable}</dt><dd>{text.statusBasis}</dd></div>
          <div><dt className="text-muted-foreground">{text.health}: {score ?? ACCOUNT_TEXT.unscored}</dt><dd>{text.healthBasis}</dd></div>
          <div><dt className="text-muted-foreground">{text.recent}: {recency?.state !== "ready" ? text.unavailable : absoluteDate ?? text.noRecord}</dt><dd>{absoluteDate ? text.recentBasis : text.noRecordBasis}</dd></div>
        </dl>
        <p className={`mt-sm text-body-small ${buyerUnreachable ? "text-warning-text" : "text-muted-foreground"}`}>{buyerUnreachable ? ACCOUNT_TEXT.buyerUnreachable : text.noAdditional}</p>
      </PopoverContent>
    </Popover>
  </div>;
}
