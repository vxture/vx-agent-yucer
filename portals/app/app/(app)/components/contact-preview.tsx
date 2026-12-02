"use client";
import { useEffect, useState } from "react";
import { Button, Drawer, HoverCard, HoverCardContent, HoverCardTrigger, Icon, Tooltip, TooltipTrigger, UserAvatar } from "@vxture/design-ui";
import type { ContactRosterSummary, ContactSummary } from "../../domains/account/contact-read";
import { loadContactRoster, loadContactView } from "../contact/read-actions";
import { useMessages } from "../lib/i18n/provider";
import { MemberName } from "../lib/member-names";
import { BusinessTooltipContent } from "./business-tooltip";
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
  const [rosterOpen, setRosterOpen] = useState(false);
  const readingRoster = hover || rosterOpen;
  const [roster, setRoster] = useState<RosterReply | null>(null), [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!readingRoster) return;
    let active = true; setRoster(null);
    void loadContactRoster(accountId).then(result => { if (active) setRoster(result); }).catch(() => { if (active) setRoster({ ok: false }); });
    return () => { active = false; };
  }, [accountId, readingRoster, attempt]);
  if (summary.state !== "ready") return <span className="text-muted-foreground">{layout === "overview" ? O.contactsUnavailable : T.summaryUnavailable}</span>;
  const first = summary.first;
  if (layout === "compact" && !first) return <span className="text-warning-text">{T.none}</span>;
  const open = (id: string) => { setHover(false); setSelected(id); if (layout === "overview") setRosterOpen(true); };
  const panel = <ContactRosterPanel reply={roster} total={summary.total} onOpen={open} onRetry={() => setAttempt(value => value + 1)}/>;
  return <>
    {layout === "overview" ? first ? <div className={styles.overview}>
      <HoverCard open={hover && !rosterOpen} onOpenChange={value => setHover(value && !rosterOpen)} openDelay={200} closeDelay={180}>
        <HoverCardTrigger asChild>
          <Button variant="ghost" size="sm" data-control-size="preserve" className={styles.overviewTrigger} onFocus={() => { if (!rosterOpen) setHover(true); }} onClick={() => { setHover(false); setSelected(null); setRosterOpen(true); }} aria-label={T.openSummary(first.name, summary.total)}>
            <ContactIdentity contact={first} extra={Math.max(0, summary.total - 1)} showRole={false}/>
          </Button>
        </HoverCardTrigger>
        <HoverCardContent align="start" side="bottom" sideOffset={8} collisionPadding={16} avoidCollisions className={styles.panel} aria-label={A.contactsTitle}>
          {panel}
        </HoverCardContent>
      </HoverCard>
    </div> : <Tooltip><TooltipTrigger asChild><span className={styles.empty} tabIndex={0} aria-label={T.none}>{"\u2014"}</span></TooltipTrigger><BusinessTooltipContent>{T.none}</BusinessTooltipContent></Tooltip> : first ? <HoverCard open={hover && !selected} onOpenChange={value => setHover(value && !selected)} openDelay={200} closeDelay={180}>
      <HoverCardTrigger asChild><Button variant="ghost" size="sm" className="max-w-full min-w-0" onFocus={() => setHover(true)} onClick={() => open(first.id)} aria-label={T.openSummary(first.name, summary.total)}><MemberName name={first.name}/>{first.status !== "active" ? <span className="shrink-0 text-body-small text-muted-foreground">{A.contactStatusLabel[first.status] ?? T.unknownStatus}</span> : null}<span className="shrink-0 text-body-small text-muted-foreground">{T.total(summary.total)}</span></Button></HoverCardTrigger>
      <HoverCardContent align="start" side="bottom" collisionPadding={16} avoidCollisions className={styles.panel}>
        {panel}
      </HoverCardContent>
    </HoverCard> : null}
    {rosterOpen && layout === "overview" ? <Drawer open width={collectionDrawerWidth.standard} title={selected ? T.detail : A.contactsTitle} closeLabel={T.close} onClose={() => { setRosterOpen(false); setSelected(null); }}>
      <div className="flex min-w-0 flex-col gap-lg">
        {selected ? <><div><Button variant="ghost" size="sm" onClick={() => setSelected(null)}><Icon name="arrow-left" size="sm"/>{A.contactsTitle}</Button></div><ContactPreviewBody key={`${accountId}:${selected}`} accountId={accountId} contactId={selected}/></> : panel}
      </div>
    </Drawer> : null}
    {selected && layout === "compact" ? <ContactPreviewDrawer key={`${accountId}:${selected}`} accountId={accountId} contactId={selected} onClose={() => setSelected(null)}/> : null}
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

function ContactIdentity({ contact: c, extra = 0, showRole = true }: Readonly<{ contact: ContactSummary; extra?: number; showRole?: boolean }>) {
  const { ACCOUNT_TEXT: A, CONTACT_VIEW_TEXT: T } = useMessages();
  const role = showRole ? [c.title, c.department].filter(Boolean).join(" / ") : "";
  return <span className={styles.identity} data-two-lines={Boolean(role)}>
    <UserAvatar alt="" aria-hidden="true" className={styles.avatar}/>
    <span className={styles.personName}>
      <span className={styles.name}>{c.name}</span>
      {extra > 0 ? <span className={styles.extra}>+{extra}</span> : null}
      {c.status !== "active" ? <span className={styles.status}>{A.contactStatusLabel[c.status] ?? T.unknownStatus}</span> : null}
    </span>
    {role ? <span className={styles.role}>{role}</span> : null}
  </span>;
}

function ContactRosterItem({ contact: c, onOpen }: Readonly<{ contact: ContactSummary; onOpen: (id: string) => void }>) {
  return <Button variant="ghost" size="sm" data-control-size="preserve" className={styles.rosterItem} onClick={() => onOpen(c.id)}>
    <ContactIdentity contact={c}/>
  </Button>;
}

function ContactPreviewDrawer({ accountId, contactId, onClose }: Readonly<{ accountId: string; contactId: string; onClose: () => void }>) {
  const { CONTACT_VIEW_TEXT: T } = useMessages();
  return <Drawer open width={collectionDrawerWidth.standard} title={T.detail} closeLabel={T.close} onClose={onClose}><ContactPreviewBody accountId={accountId} contactId={contactId}/></Drawer>;
}

function ContactPreviewBody({ accountId, contactId }: Readonly<{ accountId: string; contactId: string }>) {
  const { CONTACT_VIEW_TEXT: T } = useMessages();
  const [reply, setReply] = useState<DetailReply | null>(null), [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true; setReply(null);
    void loadContactView(accountId, contactId).then(result => { if (active) setReply(result); }).catch(() => { if (active) setReply({ ok: false }); });
    return () => { active = false; };
  }, [accountId, contactId, attempt]);
  return <div className="flex min-w-0 flex-col gap-lg">
      {!reply ? <output className="text-body text-muted-foreground">{T.loading}</output> : null}
      {reply?.ok ? <><ContactDetails accountId={accountId} {...reply.data}/><div className="flex justify-end"><ContactFullLink accountId={accountId} contactId={contactId}/></div></> : null}
      {reply && !reply.ok ? <><output className="text-body text-muted-foreground">{T.unavailable}</output><Button variant="secondary" onClick={() => setAttempt(value => value + 1)}><Icon name="refresh" size="sm"/>{T.retry}</Button></> : null}
    </div>;
}
