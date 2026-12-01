"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button, Drawer, Icon } from "@vxture/design-ui";
import type { AccountOverviewSummary } from "../../domains/account/overview-read";
import { loadAccountOpportunities } from "../account/overview-actions";
import { ACCOUNT_OPPORTUNITY_COPY } from "../lib/account-overview-copy";
import { useLocale, useMessages } from "../lib/i18n/provider";
import { MemberName } from "../lib/member-names";
import { collectionDrawerWidth } from "./collection-layout";
import { Tag } from "./tag";

type Reply = Awaited<ReturnType<typeof loadAccountOpportunities>>;

export function AccountOpportunityPreview({ accountId, summary }: Readonly<{
  accountId: string; summary?: AccountOverviewSummary["opportunities"];
}>) {
  const text = ACCOUNT_OPPORTUNITY_COPY[useLocale()];
  const [open, setOpen] = useState(false);
  if (summary?.state !== "ready") return <span className="text-body text-muted-foreground">{text.unavailable}</span>;
  return <>
    <Button variant="ghost" size="md" data-control-size="preserve" className="max-w-full justify-start gap-xs text-body" onClick={() => setOpen(true)} aria-label={text.summary(summary.open, summary.total)}>
      <Icon name="kanban" size="sm" aria-hidden="true" />
      <span className="whitespace-nowrap">{text.open} <span className="tabular-nums">{summary.open}</span></span>
      <span className="whitespace-nowrap text-body-small text-muted-foreground">{text.total(summary.total)}</span>
    </Button>
    {open ? <OpportunityDrawer accountId={accountId} onClose={() => setOpen(false)} /> : null}
  </>;
}

function OpportunityDrawer({ accountId, onClose }: Readonly<{ accountId: string; onClose: () => void }>) {
  const text = ACCOUNT_OPPORTUNITY_COPY[useLocale()];
  const { STAGE_LABEL } = useMessages();
  const [reply, setReply] = useState<Reply | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setReply(null);
    void loadAccountOpportunities(accountId).then(result => { if (active) setReply(result); })
      .catch(() => { if (active) setReply({ ok: false }); });
    return () => { active = false; };
  }, [accountId, attempt]);
  return <Drawer open width={collectionDrawerWidth.standard} title={text.title} closeLabel={text.close} onClose={onClose}>
    <div className="flex min-w-0 flex-col gap-lg text-body">
      <p className="text-body-small text-muted-foreground">{text.basis}</p>
      {!reply ? <output>{text.loading}</output> : null}
      {reply && !reply.ok ? <><output>{text.unavailable}</output><Button variant="secondary" onClick={() => setAttempt(n => n + 1)}>{text.retry}</Button></> : null}
      {reply?.ok ? <>
        <p>{reply.data.accountName}</p>
        {!reply.data.items.length ? <p className="text-muted-foreground">{text.empty}</p> : null}
        {(["open", "ended"] as const).map(group => {
          const items = reply.data.items.filter(item => group === "open" ? item.status === "open" : item.status !== "open");
          if (!items.length) return null;
          return <section key={group} className="flex flex-col gap-sm">
            <h3 className="text-body font-medium">{text[group]} <span className="tabular-nums text-muted-foreground">{items.length}</span></h3>
            {items.map(item => <article key={item.id} className="flex min-w-0 flex-col gap-xs border-b border-border py-sm">
              <Link href={`/pipeline/${item.id}`} className="inline-flex items-start gap-xs text-body no-underline hover:text-primary-text focus-visible:text-primary-text"><Icon name="kanban" size="sm" className="shrink-0" aria-hidden="true" /><span className="min-w-0 break-words">{item.name}</span></Link>
              <div className="flex flex-wrap items-center gap-sm text-body-small text-muted-foreground">
                <span>{item.opportunityNo}</span><span>{item.stageName ?? STAGE_LABEL[item.stage] ?? item.stage}</span>
                <Tag tone={item.status === "won" ? "success" : item.status === "lost" ? "danger" : "neutral"}>{text.status[item.status]}</Tag>
                <MemberName sub={item.ownerSub} />
              </div>
            </article>)}
          </section>;
        })}
      </> : null}
    </div>
  </Drawer>;
}
