"use client";

import Link from "next/link";
import { Button } from "@vxture/design-ui";
import { useLocale, useMessages } from "../lib/i18n/provider";
import { ActionCard } from "./action-card";
import type { BriefTone } from "../../domains/pipeline/lib/brief";

// Settlement belongs to the canonical list, where met requires actual evidence
// and missed/waived retain their own rules. This card only opens that workflow.

export function CommitmentActionCard({
  statement,
  severity,
  reason,
}: {
  readonly statement: string;
  readonly severity: BriefTone;
  readonly reason: string;
}) {
  const { WAR_ROOM_TEXT } = useMessages();
  const handleLabel = useLocale() === "zh-CN" ? "\u5904\u7406\u627f\u8bfa" : "Handle commitment";
  return (
    <ActionCard severity={severity} title={WAR_ROOM_TEXT.settleTitle(statement)} reason={reason}>
      <Button size="default" variant="outline" render={<Link href="#deal-commitments" />} nativeButton={false}>{handleLabel}</Button>
    </ActionCard>
  );
}
