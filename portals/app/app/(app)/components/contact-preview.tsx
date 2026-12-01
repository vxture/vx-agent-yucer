"use client";
import { useEffect, useRef, useState } from "react";
import { Button, Drawer, HoverCard, HoverCardContent, HoverCardTrigger, Icon, Popover, PopoverContent, PopoverTrigger } from "@vxture/design-ui";
import type { ContactRosterSummary, ContactSummary } from "../../domains/account/contact-read";
import { loadContactRoster, loadContactView } from "../contact/read-actions";
import { useMessages } from "../lib/i18n/provider";
import { MemberName } from "../lib/member-names";
import { ContactDetails, ContactFullLink } from "./contact-details";
import { collectionDrawerWidth } from "./collection-layout";
import styles from "./contact-preview.module.css";

type RosterReply = Awaited<ReturnType<typeof loadContactRoster>>;
type DetailReply = Awaited<ReturnType<typeof loadContactView>>;

export function ContactPreview({ accountId, summary, layout = "compact" }: Readonly<{
  accountId: string;
  summary: ContactRosterSummary;
  layout?: "compact" | "overview";
}>) {
  const { CONTACT_VIEW_TEXT: T, ACCOUNT_TEXT: A, ACCOUNT_OVERVIEW_TEXT: O } = useMessages();
  const [hover, setHover] = useState(false), [selected, setSelected] = useState<string | null>(null);
  const openingDetail = useRef(false);
  const [roster, setRoster] = useState<RosterReply | null>(null), [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!hover) return;
    let active = true; setRoster(null);
    void loadContactRoster(accountId).then(result => { if (active) setRoster(result); }).catch(() => { if (active) setRoster({ ok: false }); });
    return () => { active = false; };
  }, [accountId, hover, attempt]);
  if (summary.state !== "ready") return <span className="text-muted-foreground">{layout === "overview" ? O.contactsUnavailable : T.summaryUnavailable}</span>;
  const first = summary.first;
  if (layout === "compact" && !first) return <span className="text-warning-text">{T.none}</span>;
  const open = (id: string) => { openingDetail.current = true; setHover(false); setSelected(id); };
  const panel = <ContactRosterPanel reply={roster} total={summary.total} onOpen={open} onRetry={() => setAttempt(value => value + 1)}/>;
  return <>
    {layout === "overview" ? <div className={styles.overview}>
      <Popover open={hover} onOpenChange={setHover}>
        <PopoverTrigger asChild>
          <Button variant="ghost" size="sm" data-control-size="preserve" className={styles.count} aria-label={`${A.contactsTitle} / ${T.total(summary.total)}`}>
            {summary.total}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" side="bottom" sideOffset={8} collisionPadding={16} avoidCollisions width="lg" className={styles.panel} aria-label={A.contactsTitle} onCloseAutoFocus={event => { if (openingDetail.current) event.preventDefault(); }}>
          {panel}
        </PopoverContent>
      </Popover>
      {first ? <div className={styles.person}>
        <Button variant="ghost" size="sm" data-control-size="preserve" className={styles.personName} onClick={() => open(first.id)}>
          <MemberName name={first.name}/>
          {first.status !== "active" ? <span className={styles.status}>{A.contactStatusLabel[first.status] ?? T.unknownStatus}</span> : null}
        </Button>
        {first.title || first.department ? <span className={styles.role}>{[first.title, first.department].filter(Boolean).join(" / ")}</span> : null}
      </div> : <span className={styles.empty}>{T.none}</span>}
    </div> : first ? <HoverCard open={hover} onOpenChange={setHover} openDelay={200} closeDelay={180}>
      <HoverCardTrigger asChild><Button variant="ghost" size="sm" className="max-w-full min-w-0" onFocus={() => setHover(true)} onClick={() => open(first.id)} aria-label={T.openSummary(first.name, summary.total)}><MemberName name={first.name}/>{first.status !== "active" ? <span className="shrink-0 text-body-small text-muted-foreground">{A.contactStatusLabel[first.status] ?? T.unknownStatus}</span> : null}<span className="shrink-0 text-body-small text-muted-foreground">{T.total(summary.total)}</span></Button></HoverCardTrigger>
      <HoverCardContent align="start" side="bottom" collisionPadding={16} avoidCollisions className={styles.panel}>
        {panel}
      </HoverCardContent>
    </HoverCard> : null}
    {selected ? <ContactPreviewDrawer key={`${accountId}:${selected}`} accountId={accountId} contactId={selected} onClose={() => { openingDetail.current = false; setSelected(null); }}/> : null}
  </>;
}

function ContactRosterPanel({ reply, total, onOpen, onRetry }: Readonly<{ reply: RosterReply | null; total: number; onOpen: (id: string) => void; onRetry: () => void }>) {
  const { CONTACT_VIEW_TEXT: T, ACCOUNT_TEXT: A } = useMessages();
  return <div className={styles.roster}>
    <span className={styles.rosterHeading}>{A.contactsTitle} / {T.total(reply?.ok ? reply.data.contacts.length : total)}</span>
    {!reply ? <output>{T.loading}</output> : null}
    {reply?.ok ? <div className={styles.rosterList}>{reply.data.contacts.length ? reply.data.contacts.map(c => <ContactRosterItem key={c.id} contact={c} onOpen={onOpen}/>) : <span>{T.none}</span>}</div> : null}
    {reply && !reply.ok ? <><output className="text-muted-foreground">{T.unavailable}</output><Button variant="secondary" size="sm" onClick={onRetry}>{T.retry}</Button></> : null}
  </div>;
}

function ContactRosterItem({ contact: c, onOpen }: Readonly<{ contact: ContactSummary; onOpen: (id: string) => void }>) {
  const { ACCOUNT_TEXT: A, CONTACT_VIEW_TEXT: T } = useMessages();
  return <Button variant="ghost" size="sm" data-control-size="preserve" className={styles.rosterItem} onClick={() => onOpen(c.id)}>
    <span className={styles.person}>
      <span className={styles.rosterName}><MemberName name={c.name}/>{c.status !== "active" ? <span className={styles.status}>{A.contactStatusLabel[c.status] ?? T.unknownStatus}</span> : null}</span>
      {c.title || c.department ? <span className={styles.role}>{[c.title, c.department].filter(Boolean).join(" / ")}</span> : null}
    </span>
  </Button>;
}

function ContactPreviewDrawer({ accountId, contactId, onClose }: Readonly<{ accountId: string; contactId: string; onClose: () => void }>) {
  const { CONTACT_VIEW_TEXT: T } = useMessages();
  const [reply, setReply] = useState<DetailReply | null>(null), [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true; setReply(null);
    void loadContactView(accountId, contactId).then(result => { if (active) setReply(result); }).catch(() => { if (active) setReply({ ok: false }); });
    return () => { active = false; };
  }, [accountId, contactId, attempt]);
  return <Drawer open width={collectionDrawerWidth.standard} title={T.detail} closeLabel={T.close} onClose={onClose}>
    <div className="flex min-w-0 flex-col gap-lg">
      {!reply ? <output className="text-body text-muted-foreground">{T.loading}</output> : null}
      {reply?.ok ? <><ContactDetails accountId={accountId} {...reply.data}/><div className="flex justify-end"><ContactFullLink accountId={accountId} contactId={contactId}/></div></> : null}
      {reply && !reply.ok ? <><output className="text-body text-muted-foreground">{T.unavailable}</output><Button variant="secondary" onClick={() => setAttempt(value => value + 1)}><Icon name="refresh" size="sm"/>{T.retry}</Button></> : null}
    </div>
  </Drawer>;
}
