"use client";
import { useXiaoyuPageState } from "./use-xiaoyu-page-state";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, Drawer, EmptyState, Field, FieldLabel, Icon, Input, NativeSelect, Section, Textarea, useListPagination, type DataTableColumn, type FilterBarView, type ActionMenuItem } from "@vxture/design-ui";
import { ActionMenu, DataTable, FilterBar } from "./business-controls";
import { applyAssignment } from "../lead/assign-actions";
import { ModuleHeadline } from "./module-headline";
import { RoutingAnalyseButton } from "./routing-analyse-button";
import { ReconDiscuss, ReconField, ReconFilter, ReconHint, ReconMember, ReconMemberPicker } from "./recon-workspace";
import { LeadFields, blankLead, useLeadError, type LeadDraft } from "./lead-fields";
import { filterLeads, leadActive, leadNext, type LeadWorkspaceRow as Row } from "../lib/lead-workspace";
import { editLeadDetails, actOnLead, claimLead, endLead, removeLead, convertLeadNow } from "../signal/lead-actions";
import { LEAD_DISQUALIFY_REASONS, LEAD_TERMINATE_REASONS, type ExitReason } from "../../domains/shared/funnel-exit";
import { PaginationFooter, SearchSlot, FilterSlot, useTableSort } from "./table-fittings";
import { useMessages } from "../lib/i18n/provider";
import { Tag } from "./tag";
import styles from "./recon-workspace.module.css";

const SORT_ON = { demand: (r: Row) => r.displaySubject ?? r.companyName, score: (r: Row) => r.score, date: (r: Row) => r.nextFollowUpOn ?? "9999" };
type Panel = { id: string; mode: "detail" | "edit" | "assign" | "convert" | "end" };

export function LeadList({ rows, accounts, initialQuery = "", focusId, canTriage, canConvert, canCreateAccount, today }: {
  readonly rows: readonly Row[]; readonly accounts: readonly { id: string; name: string }[];
  readonly initialQuery?: string; readonly focusId?: string; readonly canTriage: boolean; readonly canConvert: boolean; readonly canCreateAccount: boolean; readonly today: string;
}) {
  const { LEAD_WORKSPACE_TEXT: T, LEAD_TEXT: L, LEAD_STATUS_LABEL: STATUS, EXIT_REASON_LABEL, DATA_TABLE_LABELS } = useMessages();
  const router = useRouter(), errorText = useLeadError();
  const [scope, setScope] = useState("all"), [query, setQuery] = useState(initialQuery), [view, setView] = useState<FilterBarView>("cards");
  const [panel, setPanel] = useState<Panel | null>(focusId ? { id: focusId, mode: "detail" } : null);
  const [draft, setDraft] = useState<LeadDraft>(blankLead), [requirement, setRequirement] = useState(""), [oppName, setOppName] = useState("");
  const [reason, setReason] = useState<ExitReason>("not_a_fit"), [note, setNote] = useState("");
  const [error, setError] = useState(""), [notice, setNotice] = useState(""), [receipt, setReceipt] = useState<{ id: string; no: string } | null>(null);
  const [pending, start] = useTransition();
  const filtered = filterLeads(rows, scope, query, today), sorted = useTableSort(filtered, SORT_ON), pagination = useListPagination(sorted.rows, 10);
  const current = rows.find(r => r.id === panel?.id);
  useEffect(() => { setPanel(focusId ? { id: focusId, mode: "detail" } : null); }, [focusId]);
  useEffect(() => { setQuery(initialQuery); }, [initialQuery]);
  useXiaoyuPageState({status:scope,query,view},panel?[{kind:"lead",id:panel.id}]:[]);
  const reset = () => { setScope("all"); setQuery(""); pagination.resetPage(); };
  const choose = (s: string) => { setScope(s); setQuery(""); pagination.resetPage(); };
  const count = (s: string) => filterLeads(rows, s, "", today).length;
  function open(r: Row, mode: Panel["mode"]) {
    setError(""); setPanel({ id: r.id, mode });
    setDraft({ ...blankLead, companyName: r.companyName, contactName: r.contactName, accountId: r.accountId, ownerSub: r.ownerSub,
      subject: r.displaySubject ?? "", summary: r.displaySummary ?? "", contactId: r.contactId ?? null, nextFollowUpOn: r.nextFollowUpOn ?? null });
    setRequirement([r.displaySubject, r.displaySummary].filter(Boolean).join("\n")); setOppName(r.displaySubject ?? ""); setReason(r.status === "new" ? "not_a_fit" : "no_budget"); setNote("");
  }
  function run(fn: () => Promise<{ ok: boolean; error?: string }>, close = false) {
    setError(""); start(async () => {
      try { const result = await fn(); if (!result.ok) { setError(errorText(result.error)); return; }
        setNotice(T.saved); if (close) setPanel(null); router.refresh();
      } catch { setError(T.saveFailed); }
    });
  }
  const due = (r: Row) => leadActive(r) && !!r.nextFollowUpOn && r.nextFollowUpOn <= today;
  const source = (r: Row) => r.sourceHref ? <Link className={`${styles.inlineLink} inline-flex items-center gap-xs`} href={r.sourceHref}>{r.sourceLabel}<Icon name="arrow-right" size="sm"/></Link> : r.sourceLabel;
  const status = (r: Row) => <Tag tone={r.status === "qualified" ? "info" : r.status === "converted" ? "success" : "neutral"} dot>{STATUS[r.status]}</Tag>;
  const primary = (r: Row) => !leadActive(r) ? r.opportunityVisible && r.convertedOpportunityId ? <Button render={<Link href={`/pipeline/${r.convertedOpportunityId}`} />} nativeButton={false} size="md" variant="secondary">{T.opportunity}</Button> : null
    : canTriage && (!r.ownerSub || !r.accountId || !r.displaySubject) ? <Button size="md" variant="secondary" onClick={() => open(r, !r.ownerSub ? "assign" : "edit")}>{!r.ownerSub ? T.assign : T.edit}</Button>
    : r.status === "qualified" && canConvert && !!r.accountId && !!r.ownerSub ? <Button size="md" variant="secondary" onClick={() => open(r, "convert")}>{T.convert}</Button>
    : canTriage && r.status === "new" ? <Button size="md" variant="secondary" disabled={pending} onClick={() => run(() => actOnLead(r.id, "work"))}>{T.start}</Button>
    : canTriage && r.status === "working" ? <Button size="md" variant="secondary" disabled={pending} onClick={() => run(() => actOnLead(r.id, "qualify"))}>{T.qualify}</Button> : null;
  const menu = (r: Row) => {
    const items: ActionMenuItem[] = [{ id: "detail", label: T.detail, icon: "file-text", onSelect: () => open(r, "detail") }];
    if (canTriage) items.push({ id: "edit", label: T.edit, icon: "edit", onSelect: () => open(r, "edit") });
    if (canTriage && leadActive(r)) {
      items.push({ id: "assign", label: T.assign, onSelect: () => open(r, "assign") });
      if (!r.ownerSub) items.push({ id: "claim", label: L.claim, onSelect: () => run(() => claimLead(r.id)) });
      items.push({ id: "end", label: T.end, onSelect: () => open(r, "end") });
    }
    if (canTriage && r.status !== "converted") items.push({ id: "delete", label: T.remove, danger: true, separatorBefore: true,
      confirm: { verb: T.remove, target: r.displaySubject ?? r.companyName, consequence: T.deleteConfirm, cancelLabel: T.cancel,
        onConfirm: async () => {
          try {
            const result = await removeLead(r.id);
            if (!result.ok) { const message = errorText(result.error); setError(message); throw new Error(message); }
            setNotice(T.saved); setPanel(null); router.refresh();
          } catch (err) { setError(err instanceof Error ? err.message : T.saveFailed); throw err; }
        } } });
    return <ActionMenu label={T.detail} disabled={pending} items={items}/>;
  };
  const columns: readonly DataTableColumn<Row>[] = [
    { id: "demand", header: T.subject, sortable: true, cell: r => <Button size="md" variant="ghost" onClick={() => open(r, "detail")}>{r.displaySubject ?? T.missingSubject}</Button> },
    { id: "account", header: T.company, cell: r => r.accountName ?? r.companyName },
    { id: "owner", header: T.owner, cell: r => <ReconMember sub={r.ownerSub} fallback={T.noOwner}/> },
    { id: "date", header: T.followUp, sortable: true, cell: r => <span className={due(r) ? "text-warning-text" : ""}>{r.nextFollowUpOn ?? T.none}</span> },
    { id: "source", header: T.source, cell: source },
    { id: "status", header: L.columnStatus, cell: status },
  ];
  return <>
    <ModuleHeadline moduleKey="lead" create={canTriage ? { href: "/lead/new", label: L.addLead } : undefined}
      pageActions={canTriage ? { secondary: <RoutingAnalyseButton/> } : undefined}
      description={<span className={styles.summary}>{T.demandMissing} <strong>{rows.filter(r => leadActive(r) && !r.displaySubject).length}</strong><span aria-hidden="true">|</span>{T.customerMissing} <strong>{rows.filter(r => leadActive(r) && !r.accountId).length}</strong></span>}
      tags={<>{[["all", T.all], ["open", T.open], ["unowned", T.unowned], ["due", T.due], ["qualified", T.qualified], ["converted", T.converted]].map(([key, label]) => <ReconFilter key={key} active={scope === key} tone={key === "due" || key === "unowned" ? "warning" : key === "qualified" ? "info" : undefined} onClick={() => choose(key)}>{label} <strong>{count(key)}</strong></ReconFilter>)}</>} />
    {notice || receipt ? <div role="status" className={styles.notice}>{receipt ? <><span>{T.created} {receipt.no}</span><Link className="text-body-small text-primary-text" href={`/pipeline/${receipt.id}`}>{T.opportunity}</Link></> : notice}</div> : null}
    {error && !panel ? <p role="alert" className="text-body-small text-danger-text">{error}</p> : null}
    <Section><FilterBar heading={{ title: T.list, icon: "target" }} view={view} onViewChange={setView} count={`${filtered.length} ${T.rows}`} onReset={scope !== "all" || query ? reset : undefined}
      search={<SearchSlot><Input type="search" aria-label={T.search} placeholder={T.search} value={query} onChange={e => { setQuery(e.target.value); pagination.resetPage(); }}/></SearchSlot>}>
      <FilterSlot><NativeSelect aria-label={T.allStatus} value={scope} onChange={e => { setScope(e.target.value); pagination.resetPage(); }}><option value="all">{T.allStatus}</option>{["open", "unowned", "due"].map(k => <option key={k} value={k}>{T[k as "open"]}</option>)}{Object.entries(STATUS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</NativeSelect></FilterSlot>
    </FilterBar>
    {!filtered.length ? <EmptyState title={rows.length ? T.queryEmpty : T.empty}/> : view === "list" ? <DataTable labels={DATA_TABLE_LABELS} columns={columns} rows={pagination.pageRows} rowKey={r => r.id} indexStart={(pagination.page - 1) * pagination.pageSize + 1} sort={sorted.sort} onSortChange={sorted.onSortChange} rowActions={menu}/>
      : <div className={styles.stack}>{pagination.pageRows.map(r => <article key={r.id} className={styles.card} data-lead={r.id}>
        <div className={styles.identity}><div className="min-w-0"><div className={styles.titleRow}><Icon name="target" size="lg" className={styles.emblem}/><div className={styles.title}><h3><Button size="md" variant="ghost" className={styles.titleLink} onClick={() => open(r, "detail")}>{r.displaySubject ?? T.missingSubject}</Button></h3>{status(r)}{due(r) ? <Tag tone="warning">{T.due}</Tag> : null}</div></div>
          <div className={`${styles.meta} ${styles.indented}`}><span className="mono">{r.leadNo}</span><span>{r.accountName ?? r.companyName}</span>{r.region ? <span>{r.region}</span> : null}</div></div>{menu(r)}</div>
        <div className={styles.body}><dl className={styles.fields}><ReconField label={T.summary}>{r.displaySummary ?? <span className={styles.muted}>{T.missingSummary}</span>}</ReconField><ReconField label={T.contact}>{r.contactName ?? T.none}</ReconField><ReconField label={T.source}>{source(r)}{r.sourceDerived ? <ReconHint data={{ description: T.sourceDerived, rows: [] }}><Icon name="info" size="sm"/></ReconHint> : null}</ReconField></dl>
          <dl className={styles.fields}><ReconField label={T.owner}><ReconMember sub={r.ownerSub} fallback={T.noOwner}/></ReconField><ReconField label={T.followUp}><span className={due(r) ? "text-warning-text" : ""}>{r.nextFollowUpOn ?? T.noDate}</span></ReconField><ReconField label={T.next}>{r.exitReason ?? T[leadNext(r)]}</ReconField></dl></div>
        <div className={styles.footer}><Button size="md" variant="ghost" onClick={() => open(r, "detail")}>{T.detail}</Button><div className={styles.actions}><ReconDiscuss prompt={`${T.discuss}\n${r.displaySubject ?? T.missingSubject}\n${r.companyName}\n${r.displaySummary ?? ""}\n${T.next}: ${T[leadNext(r)]}`}/>{primary(r)}</div></div>
      </article>)}</div>}
    {filtered.length ? <PaginationFooter pagination={pagination} total={rows.length} filteredTotal={filtered.length}/> : null}</Section>
    <Drawer open={!!current} onClose={() => { if (!pending) { setPanel(null); setError(""); } }} title={panel?.mode === "assign" ? T.assign : panel?.mode === "edit" ? T.edit : panel?.mode === "convert" ? T.convert : panel?.mode === "end" ? T.end : T.detail} width="lg" className="max-w-[100vw]">
      {current ? <div className={styles.reading}>
        <div><h2 className="text-heading-3">{current.displaySubject ?? T.missingSubject}</h2><div className={styles.meta}><span className="mono">{current.leadNo}</span>{status(current)}</div></div>
        {panel?.mode === "detail" ? <>
          <dl className={`${styles.fields} ${styles.section}`}><ReconField label={T.company}>{current.accountName ?? current.companyName}</ReconField><ReconField label={T.summary}>{current.displaySummary ?? T.missingSummary}</ReconField><ReconField label={T.contact}>{current.contactName ?? T.none}</ReconField><ReconField label={T.owner}><ReconMember sub={current.ownerSub} fallback={T.noOwner}/></ReconField><ReconField label={T.followUp}>{current.nextFollowUpOn ?? T.none}</ReconField><ReconField label={T.next}>{current.exitReason ?? T[leadNext(current)]}</ReconField></dl>
          <section className={styles.section}><h3>{T.source}</h3><p>{source(current)}</p><p className={styles.muted}>{T.sourceLocked}</p>{current.attribution ? <ReconField label={T.attribution}>{current.attribution}</ReconField> : null}<p className={styles.muted}>{T.age} {new Date(current.createdAt).toISOString().slice(0, 10)}</p></section>
          <div className={styles.actions}>{canTriage ? <Button variant="ghost" size="md" onClick={() => open(current, "edit")}>{T.edit}</Button> : null}{primary(current)}</div>
        </> : panel?.mode === "edit" ? <>{!leadActive(current) ? <p className={styles.muted}>{T.terminalHint}</p> : null}<LeadFields value={draft} onChange={setDraft} accounts={accounts} canCreateAccount={canCreateAccount} disabled={pending} linksDisabled={!leadActive(current)}/><div className={styles.actions}><Button variant="ghost" size="md" onClick={() => setPanel(null)} disabled={pending}>{T.cancel}</Button><Button size="md" disabled={pending || !draft.subject?.trim() || !draft.companyName.trim()} onClick={() => run(() => editLeadDetails(current.id, draft), true)}>{T.save}</Button></div></>
        : panel?.mode === "assign" ? <><Field><FieldLabel>{T.owner}</FieldLabel><ReconMemberPicker label={T.owner} value={draft.ownerSub ?? ""} onValueChange={sub => setDraft({ ...draft, ownerSub: sub || null })} disabled={pending}/></Field><div className={styles.actions}><Button size="md" disabled={pending || !draft.ownerSub || draft.ownerSub === current.ownerSub} onClick={() => run(() => applyAssignment({ leadId: current.id, ownerSub: draft.ownerSub! }), true)}>{T.assign}</Button></div></>
        : panel?.mode === "convert" ? <><p className={styles.muted}>{T.convertHint}</p><Field><FieldLabel htmlFor="convert-name">{T.opportunityName}</FieldLabel><Input id="convert-name" value={oppName} maxLength={255} onChange={e => setOppName(e.target.value)}/></Field><Field><FieldLabel htmlFor="convert-requirement">{T.requirement}</FieldLabel><Textarea id="convert-requirement" value={requirement} onChange={e => setRequirement(e.target.value)} rows={5}/></Field>{current.attribution ? <ReconField label={T.attribution}>{current.attribution}</ReconField> : null}<div className={styles.actions}><Button size="md" disabled={pending || !oppName.trim() || !requirement.trim()} onClick={() => {
          setError(""); start(async () => { try { const r = await convertLeadNow(current.id, requirement, oppName); if (!r.ok) { setError(errorText(r.error)); return; } if (r.opportunityId && r.opportunityNo) setReceipt({ id: r.opportunityId, no: r.opportunityNo }); setPanel(null); router.refresh(); } catch { setError(T.saveFailed); } });
        }}>{T.convertConfirm}</Button></div></>
        : <><Field><FieldLabel htmlFor="lead-end-reason">{T.reason}</FieldLabel><NativeSelect id="lead-end-reason" value={reason} onChange={e => setReason(e.target.value as ExitReason)}>{(current.status === "new" ? LEAD_DISQUALIFY_REASONS : LEAD_TERMINATE_REASONS).map(k => <option key={k} value={k}>{EXIT_REASON_LABEL[k]}</option>)}</NativeSelect></Field><Field><FieldLabel htmlFor="lead-end-note">{T.note}</FieldLabel><Textarea id="lead-end-note" value={note} onChange={e => setNote(e.target.value)}/></Field><div className={styles.actions}><Button size="md" variant="secondary" disabled={pending || reason === "other" && !note.trim()} onClick={() => run(() => endLead(current.id, reason, note.trim() || null), true)}>{T.endConfirm}</Button></div></>}
        {error ? <p role="alert" className="text-body-small text-danger-text">{error}</p> : null}
      </div> : null}
    </Drawer>
  </>;
}
