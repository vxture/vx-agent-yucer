"use client";
import { useXiaoyuPageState } from "./use-xiaoyu-page-state";

import Link from "next/link";
import { SignalDiscoverySettings, type SignalDiscoveryView } from "./signal-discovery-settings";
import type { DiscoveryProfile, DiscoveryRelation } from "../../domains/signal/lib/discovery";
import type { SignalRecord } from "../../domains/signal/store";
import discoveryStyles from "./signal-discovery.module.css";
import { OfficialSourceStatus, useOfficialFeedRefresh } from "./official-source-status";
import { SignalAcquisitionStatus } from "./signal-acquisition-status";
import { acquisitionFingerprint, summarizeAcquisition, type AcquisitionRequest } from "../lib/signal-acquisition";
import { officialPromotionBlock } from "../../domains/signal/lib/official-notice";
import type { SourceSummary, NoticeKind } from "../../platform/official-feed/types";
import type { ArdaSourceStatus } from "../../platform/arda/run-status";
import { useEffect, type ReactNode, useMemo, useState, useTransition } from "react";
import { Button, SearchSelect, Drawer, Field, FieldLabel, Icon, Input, NativeSelect,
  Textarea, useListPagination } from "@vxture/design-ui";
import { Section } from "./help-section";
import { SectionActionButton } from "./section-actions";
import { formatNumber } from "@vxture/shared";
import { ActionMenu, FilterBar } from "./business-controls";
import { ModuleHeadline } from "./module-headline";
import { ReconField, ReconFilter, ReconHint, ReconDiscuss } from "./recon-workspace";
import styles from "./recon-workspace.module.css";
import { PaginationFooter, SearchSlot, FilterSlot } from "./table-fittings";
import { Tag } from "./tag";
import { useLocale, useMessages } from "../lib/i18n/provider";
import { filterSignalInbox, type QueueSignal, type SignalScope } from "../lib/signal-inbox";
import { isPendingSignal, SIGNAL_INPUT_LIMITS, signalSourceUrl, signalSourceUrls, signalText, type SignalRegistration } from "../../domains/signal/lib/intelligence";
import { SIGNAL_TYPES } from "../../domains/signal/lib/scoring";
import { SIGNAL_DISMISS_REASONS, type ExitReason } from "../../domains/shared/funnel-exit";
import type { SignalActionResult } from "../signal/actions";
import { proposeAccountMatches, type AccountMatchProposal } from "../../domains/signal/lib/scout";

export type { QueueSignal } from "../lib/signal-inbox";
export type SignalAction = "duplicate" | "rescore";
type Account = { id: string; name: string };
type LeadLink = { id: string; name: string; no: string };
type Dialog = { kind: "register" | "promote" | "match" | "dismiss"; signal?: QueueSignal; suggestedId?: string };

export interface SignalQueueProps {
  readonly rawItems: readonly QueueSignal[];
  readonly fetchAvailable: boolean;
  readonly groups: readonly { key: string; title: string; why: string; items: readonly QueueSignal[] }[];
  readonly accounts: readonly Account[];
  readonly leadBySignal: Readonly<Record<string, LeadLink>>;
  readonly campaignNames: Readonly<Record<string, string>>;
  readonly relatedReadFailed: boolean;
  readonly focusBySignal: Readonly<Record<string, DiscoveryRelation>>;
  readonly copiesBySignal: Readonly<Record<string, readonly SignalRecord[]>>;
  readonly discovery: SignalDiscoveryView;
  readonly onSaveDiscovery: (profile: DiscoveryProfile, revision: number) => Promise<SignalActionResult>;
  readonly focusAvailable: boolean;
  readonly canTriage: boolean;
  readonly canPromote: boolean;
  readonly canRescore: boolean;
  readonly rescoreDenial?: string;
  readonly syncDenial?: string;
  readonly canSync: boolean;
  readonly feedConfigured: boolean;
  readonly sourceStatus?: ArdaSourceStatus;
  readonly officialSources?: readonly SourceSummary[];
  readonly focusId?: string;
  readonly onAct: (id: string, action: SignalAction) => Promise<SignalActionResult>;
  readonly onPromote: (id: string, companyName: string) => Promise<SignalActionResult>;
  readonly onDismiss: (id: string, reason: ExitReason, note: string | null) => Promise<SignalActionResult>;
  readonly onRegister: (input: SignalRegistration) => Promise<SignalActionResult>;
  readonly onMatch: (id: string, accountId: string) => Promise<SignalActionResult>;
  readonly onSync: () => Promise<SignalActionResult>;
}

export function SignalQueue(props: SignalQueueProps) {
  const { RECON_TEXT: R, SIGNAL_TEXT: T, SIGNAL_WORKSPACE_TEXT: W, SIGNAL_TYPE_LABEL, SIGNAL_ACTION_ERROR: ERR, TABLE_TOOLBAR_TEXT, OFFICIAL_FEED_TEXT: O, SIGNAL_DISCOVERY_TEXT: D } = useMessages();
  const all = useMemo(() => props.groups.flatMap(g => g.items), [props.groups]);
  const names = useMemo(() => Object.fromEntries(props.accounts.map(a => [a.id, a.name])), [props.accounts]);
  const suggestions = useMemo(() => proposeAccountMatches(props.rawItems.map(({ record }) => ({ ...record,
    companyName: signalText(record.payload, "company_name", "companyName") })), props.accounts), [props.rawItems, props.accounts]);
  const focus = props.rawItems.find(s => s.record.id === props.focusId);
  const [scope, setScope] = useState<SignalScope>(focus && !isPendingSignal(focus.record) ? "all" : "pending");
  const [query, setQuery] = useState("");
  const [type, setType] = useState("");
  const [match, setMatch] = useState("");
  const [focusScope, setFocusScope] = useState("");
  const [sourceOpen, setSourceOpen] = useState(false);
  const [scopeOpen, setScopeOpen] = useState(false);
  const [rawOpen, setRawOpen] = useState(!!focus && !all.some(s => s.record.id === focus.record.id));
  const filtered = useMemo(() => filterSignalInbox(all, { scope, query, type, match }, names).filter(s => !focusScope || props.focusBySignal[s.record.id]?.kind === focusScope), [all, scope, query, type, match, names, focusScope, props.focusBySignal]);
  const shown = new Set(filtered.map(s => s.record.id));
  const [openId, setOpenId] = useState(props.focusId ?? "");
  const [dialog, setDialog] = useState<Dialog | null>(null);
  useXiaoyuPageState({status:scope,query,type,filter:match,level:focusScope},openId?[{kind:"signal",id:openId}]:[]);
  const [pending, start] = useTransition();
  const [fetchPending, startFetch] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<SignalActionResult | null>(null);
  const [acquisitionRequest, setAcquisitionRequest] = useState<AcquisitionRequest | null>(null);
  const acquisition = summarizeAcquisition(props.officialSources ?? [], props.rawItems.map(s => s.record), props.sourceStatus, acquisitionRequest);
  useOfficialFeedRefresh(props.officialSources ?? [], true, acquisition.waiting);
  function errorText(code?: string) {
    const special: Record<string, string> = { signal_input_invalid: W.inputInvalid, company_required: W.companyRequired,
      signal_changed: W.signalChanged, signal_feed_disabled: W.syncDisabled, signal_sync_failed: W.syncFailed, official_notice_not_actionable: O.nonActionable, official_notice_expired: O.expired, official_event_already_promoted: D.alreadyPromoted };
    return special[code ?? ""] ?? ERR[code ?? "save_failed"] ?? W.saveFailed;
  }
  function run(work: () => Promise<SignalActionResult>, done?: () => void) {
    setError(null); setReceipt(null);
    start(async () => {
      try {
        const result = await work();
        if (result.recorded !== undefined) setReceipt(result);
        if (result.ok) { setReceipt(result); done?.(); }
        else setError(errorText(result.error));
      } catch { setError(W.saveFailed); }
    });
  }
  const fetchUpdates = (): Promise<SignalActionResult> => {
    const baseline = acquisitionFingerprint(props.officialSources ?? [], props.sourceStatus);
    setError(null); setReceipt(null);
    setAcquisitionRequest({ state: "requesting", baseline });
    return new Promise(resolve => startFetch(async () => {
      try {
        const result = await props.onSync();
        setAcquisitionRequest({ state: !result.ok ? "failed" : result.queued ? "queued" : result.deferred ? "deferred" : "completed",
          baseline, error: result.ok ? undefined : errorText(result.error) });
        resolve(result);
      } catch {
        setAcquisitionRequest({ state: "failed", baseline, error: W.saveFailed });
        resolve({ ok: false, error: "save_failed" });
      }
    }));
  };
  const renderRow = (s: QueueSignal) => <SignalRow key={s.record.id} signal={s} props={props} names={names}
    suggestion={suggestions.find(m => m.signalId === s.record.id)} open={openId === s.record.id} pending={pending}
    onToggle={() => setOpenId(openId === s.record.id ? "" : s.record.id)}
    onDialog={kind => openDialog({ kind, signal: s, suggestedId: suggestions.find(m => m.signalId === s.record.id)?.accountId })}
    onAct={action => run(() => props.onAct(s.record.id, action))}/>;
  const pendingCount = all.filter(s => isPendingSignal(s.record)).length;
  const openDialog = (next: Dialog) => { setRawOpen(false); setError(null); setDialog(next); };
  const reset = () => { setScope("all"); setQuery(""); setType(""); setMatch(""); setFocusScope(""); };
  const changeScope = (value: SignalScope) => { reset(); setScope(value); };
  return <>
    <ModuleHeadline moduleKey="signal"
      description={<span className={styles.summary}><span>{R.summaryPending} <strong>{pendingCount}</strong> {R.unitSignals}</span><span aria-hidden="true">|</span><span>{R.summaryRecent} <strong>{all.filter(s => s.ageDays <= 7).length}</strong> {R.unitSignals}</span></span>}
      tags={<><ReconFilter active={scope === "all" && !match} onClick={reset}>{R.all} <strong>{all.length}</strong></ReconFilter><ReconFilter active={scope === "pending" && !match} tone="info" onClick={() => { setMatch(""); changeScope("pending"); }}>{R.pending} <strong>{pendingCount}</strong></ReconFilter><ReconFilter active={scope === "processed"} onClick={() => { setMatch(""); changeScope("processed"); }}>{R.processed} <strong>{all.length - pendingCount}</strong></ReconFilter><ReconFilter active={match === "unmatched"} tone="warning" onClick={() => { reset(); setScope("pending"); setMatch("unmatched"); }}>{R.summaryUnmatched} <strong>{all.filter(s => isPendingSignal(s.record) && !s.record.accountId).length}</strong></ReconFilter></>}
      pageActions={{ primary: props.canTriage ? <Button size="default" disabled={pending} onClick={() => openDialog({ kind: "register" })}><Icon name="plus" size="xs"/>{W.register}</Button> : undefined,
        context: <SignalAcquisitionStatus sources={props.officialSources ?? []} signals={props.rawItems.map(s => s.record)} arda={props.sourceStatus} request={acquisitionRequest}/>,
        secondary: <ReconHint asChild data={{
          description: !props.feedConfigured ? W.syncDisabled : props.officialSources?.some(s => s.state !== "disabled") ? O.hint : R.sourceHint,
          rows: [{ label: R.feedStatus, value: props.feedConfigured ? R.feedConfigured : R.feedOff, tone: props.feedConfigured ? undefined : "warn" },
            { label: R.manualCount, value: String(props.rawItems.filter(s => s.record.source === "manual").length) },
            { label: R.ingestCount, value: String(props.rawItems.filter(s => ["arda", "ccgp", "ggzy"].includes(s.record.source)).length) }],
          note: !props.canSync ? props.syncDenial : undefined,
        }}><span className="inline-flex" tabIndex={pending || fetchPending || !props.feedConfigured || !props.canSync ? 0 : undefined}>
          <Button size="default" variant="outline" disabled={pending || fetchPending || !props.feedConfigured || !props.canSync} onClick={() => props.discovery.revision ? void fetchUpdates() : setScopeOpen(true)}><Icon name="refresh" size="xs"/>{W.sync}</Button>
        </span></ReconHint>,
        more: <ActionMenu label={R.sourceScope} items={[{ id: "scope", icon: "target", label: D.title, onSelect: () => setScopeOpen(true) }, { id: "source", icon: "info", label: R.sourceScope, onSelect: () => setSourceOpen(true) }]}/> }} />
    <Section>
    <FilterBar heading={{ title: TABLE_TOOLBAR_TEXT.signals, icon: "newspaper" }} count={filtered.length}
      search={<SearchSlot><Input type="search" value={query} placeholder={W.search} aria-label={W.search}
        onChange={e => { setQuery(e.target.value); }} /></SearchSlot>}
      onReset={query || type || match || focusScope || scope !== "all" ? reset : undefined}>
      <FilterSlot><NativeSelect value={type} aria-label={W.allTypes} onChange={e => { setType(e.target.value); }}>
        <option value="">{W.allTypes}</option>{SIGNAL_TYPES.map(t => <option key={t} value={t}>{SIGNAL_TYPE_LABEL[t]}</option>)}
      </NativeSelect></FilterSlot>
      <FilterSlot><NativeSelect value={match} aria-label={W.allAccounts} onChange={e => { setMatch(e.target.value); }}>
        <option value="">{W.allAccounts}</option><option value="unmatched">{W.unmatched}</option><option value="matched">{W.matched}</option>
      </NativeSelect></FilterSlot>
      <FilterSlot><NativeSelect value={focusScope} aria-label={R.focusScope} disabled={!props.focusAvailable} onChange={e => { setFocusScope(e.target.value); }}><option value="">{R.focusAll}</option><option value="account">{D.groups.account}</option><option value="market">{D.groups.market}</option><option value="expansion">{D.groups.expansion}</option></NativeSelect></FilterSlot>
    </FilterBar>
    {!props.focusAvailable ? <p className={`${styles.notice} ${styles.muted}`}>{R.focusUnavailable}</p> : null}
    {props.relatedReadFailed ? <p role="status" className="text-body-small text-muted-foreground">{W.dataUnavailable}</p> : null}
    {error && !dialog ? <p role="alert" className="text-body-small text-destructive">{error}</p> : null}
    {receipt?.leadId ? <p role="status" className="flex items-center gap-sm text-body-small text-success-text">{W.promoteSuccess}
      <Button render={<Link href={`/lead?search=${encodeURIComponent(receipt.leadNo ?? "")}`} />} nativeButton={false} size="default" variant="outline">{W.openLead}</Button></p> : null}
    {receipt?.recorded !== undefined ? <p role="status" className="text-body-small text-muted-foreground">{W.sync} +{receipt.recorded} / {T.markDuplicate} {receipt.duplicates ?? 0}</p> : null}
    {receipt?.ok && !receipt.queued && !receipt.deferred && !receipt.leadId && receipt.recorded === undefined ? <p role="status" className="text-body-small text-success-text">{R.saved}</p> : null}
    <div className={styles.stack}>{props.groups.filter(g => !focusScope || g.key === focusScope).map(g => (
      <SignalResultGroup key={JSON.stringify([g.key, scope, query, type, match, focusScope])} group={{ ...g, items: g.items.filter(s => shown.has(s.record.id)) }} focusId={props.focusId}
        onEdit={() => setScopeOpen(true)} render={renderRow}/>
    ))}</div>
    {props.discovery.rawCount ? <div className={styles.notice}><ReconHint data={{ rows: [
      { label: D.raw, value: String(props.discovery.rawCount) }, { label: D.dedup, value: String(props.discovery.merged) },
      { label: D.outside, value: String(props.discovery.outside) }, { label: D.more, value: String(props.discovery.expansionMore) },
    ], note: D.scopeNote }}><Button size="md" variant="ghost" onClick={() => setRawOpen(true)}><Icon name="info" size="xs"/>{D.viewRaw}</Button></ReconHint></div> : null}
    {scopeOpen ? <SignalDiscoverySettings view={props.discovery} canFetch={props.fetchAvailable && props.canSync}
      onClose={() => setScopeOpen(false)} onSave={props.onSaveDiscovery} onFetch={fetchUpdates}/> : null}
    <Drawer className="max-w-[100vw]" open={rawOpen} width="xl" title={D.viewRaw} onClose={() => setRawOpen(false)}>
      <SignalResultGroup group={{ key: "raw", title: D.raw, why: D.scopeNote, items: props.rawItems }} render={renderRow} focusId={props.focusId}/>
    </Drawer>
    {dialog ? <SignalDialog key={`${dialog.kind}-${dialog.signal?.record.id ?? "new"}`} dialog={dialog} accounts={props.accounts}
      pending={pending} error={error} onClose={() => { if (!pending) { setDialog(null); setError(null); } }}
      onSubmit={input => run(() => dialog.kind === "register" ? props.onRegister(input)
        : dialog.kind === "promote" ? props.onPromote(dialog.signal!.record.id, input.companyName)
        : dialog.kind === "match" ? props.onMatch(dialog.signal!.record.id, input.accountId!)
        : props.onDismiss(dialog.signal!.record.id, input.reason as ExitReason, input.note || null), () => setDialog(null))} /> : null}
    </Section>
    <Drawer className="max-w-[100vw]" open={sourceOpen} width="md" title={R.sourceScope} onClose={() => setSourceOpen(false)}>
      <div className={styles.reading}>
        {props.officialSources?.length ? <OfficialSourceStatus sources={props.officialSources}/> : null}
        <section className={styles.section}><h3>{R.sourcePanel}</h3><dl className={styles.fields}>
        <ReconField label={R.feedStatus}>{props.feedConfigured ? R.feedConfigured : R.feedOff}</ReconField>
        {props.sourceStatus ? <>
          <ReconField label={R.runStatus}><span className={props.sourceStatus.state === "failed" || props.sourceStatus.state === "incomplete" ? "text-warning-text" : undefined}>{({disabled:R.feedOff,unknown:R.runUnknown,unavailable:R.runUnavailable,updated:R.runUpdated,empty:R.runEmpty,failed:R.runFailed,incomplete:R.runIncomplete})[props.sourceStatus.state]}</span></ReconField>
          {"finishedAt" in props.sourceStatus ? <><ReconField label={R.lastRun}>{new Date(props.sourceStatus.finishedAt).toLocaleString()}</ReconField><ReconField label={R.runCounts}>{props.sourceStatus.recorded} / {props.sourceStatus.duplicates}</ReconField>{props.sourceStatus.unmapped ? <ReconField label={R.runUnmapped}>{props.sourceStatus.unmapped}</ReconField> : null}</> : null}
        </> : null}
        <ReconField label={R.manualCount}>{all.filter(s => s.record.source === "manual").length}</ReconField>
        <ReconField label={R.ingestCount}>{all.filter(s => ["arda", "ccgp", "ggzy"].includes(s.record.source)).length}</ReconField>
        <ReconField label={R.latestEvidence}>{all.filter(s => ["arda", "ccgp", "ggzy"].includes(s.record.source)).map(s => s.record.detectedAt.toISOString().slice(0, 10)).sort().at(-1) ?? R.dateUnknown}</ReconField>
      </dl>{props.sourceStatus ? <p className={styles.muted}>{R.runNote}</p> : null}<p className={styles.muted}>{props.officialSources?.some(s => s.state !== "disabled") ? O.hint : R.sourceHint}</p>
      {!props.canSync ? <p className={styles.muted}>{props.syncDenial}</p> : null}</section>
      <section className={styles.section}><h3>{R.focusScope}</h3><p>{D.scopeNote}</p><p className={styles.muted}>{R.sourceHistory}</p><div className={styles.actions}><Button render={<Link href="/named" />} nativeButton={false} size="md" variant="secondary">{R.namedLink}</Button><Button render={<Link href="/segment" />} nativeButton={false} size="md" variant="secondary">{R.marketLink}</Button></div></section></div>
    </Drawer>
  </>;
}

function SignalRow({ signal: s, props, names, suggestion, open, pending, onToggle, onDialog, onAct }: {
  signal: QueueSignal; props: SignalQueueProps; names: Readonly<Record<string, string>>; suggestion?: AccountMatchProposal;
  open: boolean; pending: boolean; onToggle: () => void;
  onDialog: (kind: "match" | "promote" | "dismiss") => void; onAct: (action: SignalAction) => void;
}) {
  const { RECON_TEXT: R, SIGNAL_TEXT: T, SIGNAL_WORKSPACE_TEXT: W, SIGNAL_STATUS_LABEL, SIGNAL_TYPE_LABEL, SIGNAL_PANEL_TEXT, OFFICIAL_FEED_TEXT: O, SIGNAL_DISCOVERY_TEXT: D } = useMessages();
  const locale = useLocale();
  const r = s.record, active = isPendingSignal(r);
  const score = r.score === null ? null : s.recomputed;
  const publishedDay = signalText(r.payload, "published_at")?.slice(0, 10) ?? r.detectedAt.toISOString().slice(0, 10);
  const brief = signalText(r.payload, "summary", "abstract", "description", "brief");
  const company = (r.accountId ? names[r.accountId] : null) ?? signalText(r.payload, "company_name", "companyName");
  const sourceUrl = signalSourceUrl(r);
  const sourceLinks = [...new Map([r, ...(props.copiesBySignal[r.id] ?? [])].flatMap(copy =>
    signalSourceUrls(copy).map(url => [url, { url, label: copy.source === "ccgp" ? O.ccgp
      : copy.source === "ggzy" ? O.ggzy : new URL(url).hostname }] as const))).values()];
  const blocked = officialPromotionBlock(r);
  const kind = typeof r.payload.notice_kind === "string" && r.payload.notice_kind in O.kinds ? r.payload.notice_kind as NoticeKind : null;
  const sourceName = r.source === "ccgp" ? O.ccgp : r.source === "ggzy" ? O.ggzy : r.source === "manual" ? W.manual : r.source === "campaign" ? props.campaignNames[r.sourceRef ?? ""] ?? SIGNAL_PANEL_TEXT.sourceLabel.campaign
    : sourceUrl ? new URL(sourceUrl).host : SIGNAL_PANEL_TEXT.sourceLabel[r.source] ?? W.evidence;
  const amount = r.payload.amount ?? r.payload.budget;
  const deadline = signalText(r.payload, "deadline", "bid_deadline");
  const deadlineText = deadline && ["ccgp", "ggzy"].includes(r.source) && Number.isFinite(Date.parse(deadline))
    ? new Intl.DateTimeFormat(locale, { timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(deadline)) : deadline;
  const lead = props.leadBySignal[r.id], focus = props.focusBySignal[r.id];
  const needsScore = r.status !== "scored" || r.score === null;
  return <article id={`signal-${r.id}`} data-signal={r.id} className={styles.card}>
    <div className={[styles.identity, styles.signalIdentity].join(" ")}>
      <div className="min-w-0"><div className={styles.titleRow}><Icon name="newspaper" size="lg" className={styles.emblem}/><div className={styles.title}>
        <h3>{r.subject}</h3>
        <ReconHint data={{ description: R.scoreHint, rows: [{ label: R.currentScore, value: String(score ?? "-") }, { label: R.savedScore, value: String(r.score ?? "-") }, { label: R.evidenceAge, value: String(Math.floor(s.ageDays)) }], note: score === null ? R.unscored : T.scoreExplain(s.baseWeight, s.decay, s.bonus) }}>
          <span className={styles.signalRating}><Tag tone={active ? "info" : "neutral"} dot>{SIGNAL_STATUS_LABEL[r.status]}</Tag>
            {score !== null ? <span className={styles.score}>{R.referenceOnly}<strong>{score}</strong></span> : null}
          </span>
        </ReconHint>
      </div></div><div className={`${styles.meta} ${styles.indented}`}>
        {company ? r.accountId && names[r.accountId] ? <Link className={styles.inlineLink} href={`/account/${encodeURIComponent(r.accountId)}`}>{company}</Link> : <span>{company}</span> : r.accountId ? <span>{W.accountUnavailable}</span> : null}
        <Tag>{T.columnType}{": "}{kind ? O.kinds[kind] : SIGNAL_TYPE_LABEL[r.signalType]}</Tag>
        {focus ? <ReconHint data={{ description: focus.kind === "account" ? focus.confirmed ? D.confirmed : D.exactBuyer : D.basis[focus.kind], rows: [
          ...focus.marketNames.map(name => ({ label: D.matchedMarket, value: name })),
          ...(focus.terms.length ? [{ label: D.matchBasis, value: focus.terms.join(" / ") }] : []),
        ] }}><Tag tone="info">{focus.kind === "market" ? D.newCustomer : D.groups[focus.kind]}</Tag></ReconHint> : null}
        {!r.accountId && active ? <span className="text-warning-text">{W.unmatched}</span> : null}
      </div></div>
    </div>
    <div className={styles.signalBody}>
      {brief ? <p className={styles.brief}>{brief}</p> : null}
      {blocked ? <p className="text-body-small text-warning-text">{blocked === "official_notice_expired" ? O.expired : O.nonActionable}</p> : null}
      <div className={styles.signalMeta}><span>{publishedDay}<span aria-hidden="true">{" \u00b7 "}</span>{sourceName}</span>{deadlineText ? <span title={deadline ?? undefined}>{T.fieldDeadline(deadlineText)}</span> : null}{typeof amount === "number" && Number.isFinite(amount) ? <span>{T.fieldAmount(formatNumber(amount, locale))} {signalText(r.payload, "currency") ?? ""}</span> : null}</div>
      {suggestion && active ? <div className={styles.signalMeta}><span>{T.scoutMatch(suggestion.accountName)}</span><Button size="md" variant="secondary" disabled={pending || !props.canTriage} onClick={() => onDialog("match")}>{T.scoutMatchAccept}</Button></div> : null}
    </div>
    <div className={styles.footer}><Button size="md" variant="ghost" aria-expanded={open} onClick={onToggle}>{R.evidenceTitle}{(props.copiesBySignal[r.id]?.length ?? 0) > 1 ? ` +${props.copiesBySignal[r.id].length - 1}` : ""}<Icon name={open ? "chevron-up" : "chevron-down"} size="xs"/></Button><div className={styles.actions}><ReconDiscuss prompt={`${R.discussSignal} ${r.subject}\n${company ?? ""}\n${brief ?? ""}\n${sourceUrl ?? sourceName}`}/>
      {active ? <>
        <Button size="md" variant="ghost" disabled={pending || !props.canTriage} onClick={() => onDialog("dismiss")}>{T.dismiss}</Button>
        <Button size="md" variant="secondary" disabled={pending || !props.canPromote || !!blocked} title={blocked ? blocked === "official_notice_expired" ? O.expired : O.nonActionable : !props.canPromote ? W.promoteNoPermission : needsScore ? W.manualPromotionHint : undefined} onClick={() => onDialog("promote")}>{R.decide}</Button>
        <ActionMenu label={T.rowMenu} align="end" items={[
          { id: "match", label: W.match, icon: "users", disabled: pending || !props.canTriage || !props.accounts.length, onSelect: () => onDialog("match") },
          { id: "duplicate", label: T.markDuplicate, icon: "copy", hint: R.duplicateHint, disabled: pending || !props.canTriage, onSelect: () => onAct("duplicate") },
          { id: "rescore", label: T.rescore, icon: "refresh", disabled: pending || !props.canRescore, hint: props.canRescore ? undefined : props.rescoreDenial ?? T.noRescorePermission, onSelect: () => onAct("rescore") },
        ]}/>
      </> : lead ? <Button render={<Link href={`/lead?search=${encodeURIComponent(lead.no)}`} />} nativeButton={false} size="md" variant="secondary">{W.openLead}</Button> : <span className={styles.muted}>{W.completed}</span>}
    </div></div>
    {open ? <div className={styles.evidence}>
      <dl><ReconField label={R.evidenceBrief}>{brief ?? W.evidenceMissing}</ReconField><ReconField label={R.evidenceSource}>{sourceName}</ReconField><ReconField label={R.evidenceDate}>{publishedDay}</ReconField>
        <ReconField label={W.originalLink}>{sourceLinks.length ? <div className="flex flex-wrap gap-sm">{sourceLinks.map(link =>
          <a key={link.url} className={styles.inlineLink} href={link.url} title={link.url} target="_blank" rel="noopener noreferrer">{sourceLinks.length === 1 ? O.original : link.label}<Icon name="external-link" size="xs" className="ml-xs inline"/></a>
        )}</div> : <span className="text-warning-text">{r.source === "manual" ? W.manualSourcePending : W.sourcePending}</span>}</ReconField>
        {signalText(r.payload, "publisher") && signalText(r.payload, "publisher") !== r.source ? <ReconField label={O.publisher}>{signalText(r.payload, "publisher")}</ReconField> : null}
        {signalText(r.payload, "project_number") ? <ReconField label={O.project}>{signalText(r.payload, "project_number")}</ReconField> : null}
        <ReconField label={R.focusScope}>{focus?.name ?? (props.focusAvailable ? R.focusNoRelation : R.focusUnavailable)}</ReconField>
        {r.targeting && r.targeting !== "none" ? <ReconField label={R.focusOriginal}>{r.targeting === "named_account" ? T.groupNamed : T.groupDomain}</ReconField> : null}
      </dl>
    </div> : null}
  </article>;
}

type DialogInput = SignalRegistration & { reason: string; note: string };
function SignalDialog({ dialog, accounts, pending, error, onClose, onSubmit }: {
  dialog: Dialog; accounts: readonly Account[]; pending: boolean; error: string | null;
  onClose: () => void; onSubmit: (input: DialogInput) => void;
}) {
  const { DS_LABELS, RECON_TEXT: R, SIGNAL_WORKSPACE_TEXT: W, SIGNAL_TEXT: T, SIGNAL_TYPE_LABEL, EXIT_REASON_LABEL } = useMessages();
  const [form, setForm] = useState<DialogInput>(() => ({
    requestId: crypto.randomUUID(), subject: "", signalType: "intent", summary: "",
    companyName: accounts.find(a => a.id === dialog.signal?.record.accountId)?.name ?? signalText(dialog.signal?.record.payload ?? {}, "company_name", "companyName") ?? "",
    accountId: dialog.signal?.record.accountId ?? dialog.suggestedId ?? "", detectedAt: new Date().toISOString().slice(0, 10), reason: "", note: "",
  }));
  const update = <K extends keyof DialogInput>(key: K, value: DialogInput[K]) => setForm(f => ({ ...f, [key]: value }));
  const titles = { register: W.register, promote: W.promoteTitle, match: W.matchTitle, dismiss: T.dismiss };
  const descriptions = { register: W.registerHint, promote: dialog.signal?.record.status === "new" ? W.manualPromotionHint : W.promoteHint, match: W.matchHint, dismiss: T.dismissWhy };
  const labels = { register: W.register, promote: R.confirmPromote, match: W.matchConfirm, dismiss: T.dismiss };
  const count = (value: string, max: number) => <span className="text-body-small text-muted-foreground tabular-nums">{value.length}/{max}</span>;
  const disabled = pending || (dialog.kind === "match" ? !form.accountId : dialog.kind === "dismiss" ? !form.reason || (form.reason === "other" && !form.note.trim()) : !form.companyName.trim());
  return <Drawer className="max-w-[100vw]" open width="md" title={titles[dialog.kind]} description={descriptions[dialog.kind]} onClose={onClose}
    footer={<div className="flex items-center justify-end gap-sm pb-[calc(var(--space-6xl)-var(--space-lg)+env(safe-area-inset-bottom,0px))]">
      <Button size="default" variant="secondary" disabled={pending} onClick={onClose}>{DS_LABELS.confirmCancel}</Button>
      {dialog.kind === "dismiss" ? <Button size="default" type="submit" form="signal-decision-form" disabled={disabled}
        variant="destructive" confirmExempt={descriptions.dismiss}>{pending ? DS_LABELS.confirmPending : labels.dismiss}</Button>
        : <Button size="default" type="submit" form="signal-decision-form" disabled={disabled}>{pending ? DS_LABELS.confirmPending : labels[dialog.kind]}</Button>}
    </div>}>
    <form id="signal-decision-form" data-business-fields className="flex flex-col gap-md pb-[calc(var(--space-6xl)+env(safe-area-inset-bottom,0px))]" onSubmit={e => { e.preventDefault(); if (!disabled) onSubmit(form); }}>
    {error ? <p role="alert" className="text-body-small text-destructive">{error}</p> : null}
    {dialog.kind === "register" || dialog.kind === "match" ? <Field><FieldLabel>{W.account}</FieldLabel>
      <SearchSelect items={[{ value: "", label: W.chooseAccount }, ...accounts.map(a => ({ value: a.id, label: a.name }))]}
        value={form.accountId ?? ""} placeholder={W.chooseAccount} onValueChange={id => {
          setForm(f => ({ ...f, accountId: id, companyName: accounts.find(a => a.id === id)?.name ?? f.companyName }));
        }} /></Field> : null}
    {dialog.kind === "register" || dialog.kind === "promote" ? <Field>
      <FieldLabel className="flex justify-between">{W.company} * {count(form.companyName, SIGNAL_INPUT_LIMITS.companyName)}</FieldLabel>
      <Input required maxLength={SIGNAL_INPUT_LIMITS.companyName} value={form.companyName} aria-label={W.company} onChange={e => update("companyName", e.target.value)} />
    </Field> : null}
    {dialog.kind === "register" ? <>
      <Field><FieldLabel className="flex justify-between">{W.subject} * {count(form.subject, SIGNAL_INPUT_LIMITS.subject)}</FieldLabel>
        <Input required maxLength={SIGNAL_INPUT_LIMITS.subject} value={form.subject} aria-label={W.subject} onChange={e => update("subject", e.target.value)} /></Field>
      <div className="grid grid-cols-2 gap-md">
        <Field><FieldLabel>{T.columnType}</FieldLabel><NativeSelect value={form.signalType} aria-label={T.columnType} onChange={e => update("signalType", e.target.value as SignalRegistration["signalType"])}>
          {SIGNAL_TYPES.map(type => <option key={type} value={type}>{SIGNAL_TYPE_LABEL[type]}</option>)}</NativeSelect></Field>
        <Field><FieldLabel>{W.detectedAt} *</FieldLabel><Input required type="date" value={form.detectedAt} aria-label={W.detectedAt} onChange={e => update("detectedAt", e.target.value)} /></Field>
      </div>
      <Field><FieldLabel className="flex justify-between">{W.summary} * {count(form.summary, SIGNAL_INPUT_LIMITS.summary)}</FieldLabel>
        <Textarea required rows={3} maxLength={SIGNAL_INPUT_LIMITS.summary} value={form.summary} aria-label={W.summary} onChange={e => update("summary", e.target.value)} /></Field>
      <Field><FieldLabel>{W.sourceUrl}</FieldLabel><Input type="url" maxLength={SIGNAL_INPUT_LIMITS.sourceUrl} value={form.sourceUrl ?? ""} aria-label={W.sourceUrl} onChange={e => update("sourceUrl", e.target.value)} /></Field>
      <div className="grid grid-cols-2 gap-md">
        <Field><FieldLabel>{W.deadline}</FieldLabel><Input type="date" value={form.deadline ?? ""} aria-label={W.deadline} onChange={e => update("deadline", e.target.value)} /></Field>
        <Field><FieldLabel>{W.amount}</FieldLabel><Input type="number" min="0" step="0.01" value={form.amount ?? ""} aria-label={W.amount} onChange={e => update("amount", e.target.value)} /></Field>
      </div>
    </> : null}
    {dialog.kind === "dismiss" ? <>
      <Field><FieldLabel>{T.dismissReason} *</FieldLabel><NativeSelect required value={form.reason} aria-label={T.dismissReason} onChange={e => update("reason", e.target.value)}>
        <option value="">{T.dismissReasonPick}</option>{SIGNAL_DISMISS_REASONS.map(reason => <option key={reason} value={reason}>{EXIT_REASON_LABEL[reason]}</option>)}</NativeSelect></Field>
      <Field><FieldLabel className="flex justify-between">{T.dismissNote}{count(form.note, 500)}</FieldLabel><Textarea rows={2} maxLength={500} required={form.reason === "other"}
        value={form.note} aria-label={T.dismissNote} onChange={e => update("note", e.target.value)} /></Field>
    </> : null}
    </form>
  </Drawer>;
}

function SignalResultGroup({ group, render, onEdit, focusId }: {
  group: { key: string; title: string; why: string; items: readonly QueueSignal[] };
  render: (s: QueueSignal) => ReactNode; onEdit?: () => void; focusId?: string;
}) {
  const { SIGNAL_DISCOVERY_TEXT: D } = useMessages();
  const pagination = useListPagination(group.items, 20);
  const focusIndex = group.items.findIndex(s => s.record.id === focusId);
  useEffect(() => {
    if (focusIndex >= 0) pagination.onPageChange(Math.floor(focusIndex / pagination.pageSize) + 1);
  }, [focusIndex, pagination.pageSize]);
  useEffect(() => {
    if (focusIndex < 0 || !pagination.pageRows.some(s => s.record.id === focusId)) return;
    const timer = window.setTimeout(() => document.querySelector(`[data-signal="${CSS.escape(focusId!)}"]`)?.scrollIntoView({ block: "nearest" }), 100);
    return () => window.clearTimeout(timer);
  }, [focusId, focusIndex, pagination.page]);
  return <Section collapsible reveal={focusIndex >= 0} revealKey={focusId} className={discoveryStyles.group} aria-label={group.title}
    title={<span className="inline-flex min-w-0 items-center gap-sm"><span>{group.title}</span><span className="text-body-small font-normal tabular-nums text-muted-foreground">{group.items.length}</span></span>}
    icon={group.key === "account" ? "users" : group.key === "market" ? "target" : "globe"} help={group.why}
    actions={{ primary: onEdit ? <SectionActionButton intent="primary" onClick={onEdit}>{D.edit}</SectionActionButton> : undefined }}>
    {group.items.length ? pagination.pageRows.map(render) : <p className={discoveryStyles.empty}>{D.empty}</p>}
    {group.items.length > pagination.pageSize ? <PaginationFooter pagination={pagination} total={group.items.length} filteredTotal={group.items.length}/> : null}
  </Section>;
}
