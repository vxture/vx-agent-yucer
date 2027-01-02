"use client";
import { useXiaoyuPageState } from "./use-xiaoyu-page-state";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Drawer, EmptyState, Icon, Input, NativeSelect, Section, TableTitleCell, useListPagination, type FilterBarView, type DataTableColumn } from "@vxture/design-ui";
import { DataTable, FilterBar } from "./business-controls";
import { ModuleHeadline } from "./module-headline";
import { LifecycleControl } from "./lifecycle-control";
import { nextCampaignStatuses, type CampaignStatus } from "../../domains/strategy/lib/lifecycle";
import { formatMoney } from "../lib/view-model";
import { useMessages } from "../lib/i18n/provider";
import { totalsByCurrency } from "../../domains/shared/money";
import { campaignBacklog, filterCampaigns, type CampaignWorkspaceRow as Row } from "../lib/campaign-workspace";
import { PaginationFooter, SearchSlot, FilterSlot, useTableSort } from "./table-fittings";
import { ReconMember as MemberName, ReconField, ReconFilter, ReconHint, ReconDiscuss } from "./recon-workspace";
import { Tag } from "./tag";
import styles from "./recon-workspace.module.css";

const SORT_ON = { campaign: (row: Row) => row.name, budget: (row: Row) => row.budget };

export function CampaignWorkspace({ rows, canEdit, canExecute, canRegister, focusId, focusExecutionId, today, onMove }: {
  readonly rows: readonly Row[]; readonly canEdit: boolean; readonly canExecute: boolean; readonly canRegister: boolean;
  readonly focusId?: string; readonly focusExecutionId?: string; readonly today: string;
  readonly onMove: (id: string, to: string) => Promise<{ ok: boolean; error?: string }>;
}) {
  const { RECON_TEXT: T, CAMPAIGN_TEXT: C, CAMPAIGN_STATUS_LABEL: STATUS, DATA_TABLE_LABELS } = useMessages();
  const router = useRouter();
  const [scope, setScope] = useState("all"), [query, setQuery] = useState("");
  const [view, setView] = useState<FilterBarView>("cards");
  const [selected, setSelected] = useState<string | null>(focusId ?? null);
  useEffect(() => { setSelected(focusId ?? null); }, [focusId]);
  const filtered = filterCampaigns(rows, scope, query);
  const sorted = useTableSort(filtered, SORT_ON);
  const pagination = useListPagination(sorted.rows, 10);
  useXiaoyuPageState({status:scope,query,view},selected?[{kind:"campaign",id:selected}]:[]);
  const current = rows.find(r => r.id === selected);
  const reset = () => { setScope("all"); setQuery(""); pagination.resetPage(); };
  const selectScope = (next: string) => { setScope(next); pagination.resetPage(); };
  const count = (key: string) => key === "attention" && rows.some(r => !["completed", "cancelled"].includes(r.status) && r.total === null) ? null : filterCampaigns(rows, key, "").length;
  const budgets = totalsByCurrency(rows.filter(r => r.status !== "cancelled").flatMap(r => r.budget === null ? [] : [{ amount: r.budget, currency: r.currency }]));
  const moneyText = (amounts: readonly { amount: number; currency: string }[]) => amounts.map(m => formatMoney(m.amount, m.currency)).join(" / ");
  const unavailable = (r: Row) => r.detailError === "feature_not_in_tier" ? C.executionUpgrade : r.detailError === "permission_denied" ? C.executionDenied : C.executionUnavailable;
  const ended = (r: Row) => r.status === "completed" || r.status === "cancelled";
  const moves = (r: Row) => <LifecycleControl id={r.id} status={r.status} canChange={canEdit}
    options={nextCampaignStatuses(r.status as CampaignStatus)} label={{ scheduled: T.scheduleAction, running: r.status === "paused" ? T.resume : T.start, paused: T.pause, completed: T.complete, cancelled: T.cancel }} onChange={onMove}
    extraItems={[
      ...(canEdit && !ended(r) ? [{ id: "edit", label: T.edit, icon: "edit" as const, onSelect: () => router.push(`/campaign/create?no=${encodeURIComponent(r.campaignNo)}`) }] : []),
      ...(canExecute && !ended(r) ? [{ id: "execution", label: T.addExecution, icon: "plus" as const, onSelect: () => router.push(`/campaign/new?campaign=${encodeURIComponent(r.id)}`) }] : []),
    ]} />;
  const leadAction = (r: Row) => canRegister && r.status !== "draft" && r.status !== "cancelled" ? <Button render={<Link href={`/lead/new?campaign=${encodeURIComponent(r.id)}`} />} nativeButton={false} variant="secondary" size="md">{T.registerLead}</Button> : null;
  const progress = (r: Row) => r.total === 0 ? <span className={styles.muted}>{T.executionNone}</span> : r.total === null ? <span className={styles.muted}>{unavailable(r)}</span> : <ReconHint data={{ description: T.executionBasis, rows: [
    { label: T.completedTasks, value: String(r.done ?? 0) }, { label: T.skippedTasks, value: String(r.skipped ?? 0) }, { label: T.remaining, value: String(campaignBacklog(r)), tone: (campaignBacklog(r) ?? 0) > 0 ? "warn" : undefined },
  ] }}><span className={styles.progress}><span>{T.execution} {(r.done ?? 0) + (r.skipped ?? 0)}/{r.total}</span><span className={styles.progressTrack} aria-hidden="true"><span style={{ width: `${r.total ? ((r.done ?? 0) + (r.skipped ?? 0)) / r.total * 100 : 0}%` }}/></span></span></ReconHint>;
  const metric = (label: string, value: number | string | null) => <div className={styles.metric}><span>{label}</span><span>{value ?? "-"}</span></div>;
  const columns: readonly DataTableColumn<Row>[] = [
    { id: "campaign", header: C.columnName, sortable: true, cell: r => <Button size="md" variant="ghost" onClick={() => setSelected(r.id)}><TableTitleCell title={r.name} description={r.campaignNo}/></Button> },
    { id: "market", header: T.market, cell: r => r.segmentName ?? (r.segmentId ? T.readUnavailable : T.noMarket) },
    { id: "owner", header: T.owner, cell: r => <MemberName sub={r.ownerSub} fallback={T.noOwner}/> },
    { id: "progress", header: C.columnProgress, cell: progress },
    { id: "result", header: T.deals, cell: r => r.opportunities?.length ?? "-" },
    { id: "budget", header: C.columnBudget, sortable: true, align: "money", cell: r => formatMoney(r.budget, r.currency) },
    { id: "status", header: C.columnStatus, cell: r => <Tag tone={r.status === "running" ? "info" : "neutral"} dot>{STATUS[r.status]}</Tag> },
  ];
  return <>
    <ModuleHeadline moduleKey="campaign" create={canEdit ? { href: "/campaign/create", label: C.newCampaign } : undefined}
      description={<span className={styles.summary}><span>{T.active} <strong>{count("running")}</strong> {T.unitActivities}</span><span aria-hidden="true">|</span><span>{T.activitySummary} <strong>{budgets.length ? moneyText(budgets) : T.noBudget}</strong></span></span>}
      tags={<>{[["all", T.all], ["running", T.active], ["upcoming", T.upcoming], ["attention", T.attention]].map(([key, label]) => <ReconFilter key={key} active={scope === key} tone={key === "attention" ? "warning" : key === "running" ? "info" : undefined} onClick={() => { setQuery(""); selectScope(key); }}>{label} <strong>{count(key) ?? "-"}</strong></ReconFilter>)}</>} />
    <Section>
      <FilterBar heading={{ title: T.activityList, icon: "calendar" }} view={view} onViewChange={setView} count={C.rowCount(filtered.length)}
        search={<SearchSlot><Input type="search" aria-label={T.searchCampaign} placeholder={T.searchCampaign} value={query} onChange={e => { setQuery(e.target.value); pagination.resetPage(); }}/></SearchSlot>}
        onReset={scope !== "all" || query ? reset : undefined}>
        <FilterSlot><NativeSelect aria-label={T.filterStatus} value={scope} onChange={e => selectScope(e.target.value)}><option value="all">{T.allStatus}</option><option value="upcoming">{T.upcoming}</option><option value="attention">{T.attention}</option>{Object.entries(STATUS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</NativeSelect></FilterSlot>
      </FilterBar>
      {!filtered.length ? <EmptyState title={rows.length ? T.queryEmpty : C.emptyTitle} description={rows.length ? undefined : C.emptyDescription}/>
        : view === "list" ? <DataTable labels={DATA_TABLE_LABELS} sort={sorted.sort} onSortChange={sorted.onSortChange} columns={columns} rows={pagination.pageRows} indexStart={(pagination.page - 1) * pagination.pageSize + 1} rowKey={r => r.id} rowActions={moves}/>
        : <div className={styles.stack}>{pagination.pageRows.map(r => <article key={r.id} className={styles.card} data-campaign={r.id}>
          <div className={styles.identity}><div className="min-w-0"><div className={styles.titleRow}><Icon name="calendar" size="lg" className={styles.emblem}/><div className={styles.title}><h3><button type="button" data-control-kind="structural" className={styles.inlineLink} onClick={() => setSelected(r.id)}>{r.name}</button></h3><Tag tone={r.status === "running" ? "info" : "neutral"} dot>{STATUS[r.status]}</Tag></div></div><div className={`${styles.meta} ${styles.indented}`}><span>{r.campaignNo}</span><span>{r.channel ? C.channelLabel[r.channel] ?? r.channel : T.unspecified}</span><MemberName sub={r.ownerSub} fallback={T.noOwner}/><span>{r.startsAt || r.endsAt ? `${r.startsAt ?? "-"} ~ ${r.endsAt ?? "-"}` : T.notScheduled}</span></div></div>{moves(r)}</div>
          <div className={styles.body}><dl className={styles.fields}>
            <ReconField label={T.plan}>{r.planName ? <Link className={styles.inlineLink} href={`/strategy/${encodeURIComponent(r.planId!)}`}>{r.planName}</Link> : r.planId ? T.readUnavailable : T.noPlan}</ReconField>
            <ReconField label={T.market}>{r.segmentName ? <Link className={styles.inlineLink} href={`/segment/${encodeURIComponent(r.segmentId!)}`}>{r.segmentName}</Link> : r.segmentId ? T.readUnavailable : T.noMarket}</ReconField>
            <ReconField label={T.budget}><ReconHint data={{ description: T.budgetBasis, rows: [{ label: T.budget, value: formatMoney(r.budget, r.currency) }, ...r.wonAmounts.map(m => ({ label: T.revenue, value: formatMoney(m.amount, m.currency), emphasis: true }))], note: r.opportunities === null ? T.readUnavailable : r.missingWonAmounts ? T.outcomeMissing : r.returnOnBudget === null ? C.returnUnknown : `${T.returnRatio} ${r.returnOnBudget.toFixed(1)}x` }}>{formatMoney(r.budget, r.currency)}</ReconHint></ReconField>
          </dl><div className={styles.results}>{metric(T.leads, r.leads?.length ?? null)}{metric(T.deals, r.opportunities?.length ?? null)}{metric(T.revenue, r.opportunities === null || r.missingWonAmounts ? null : r.wonAmounts.length ? moneyText(r.wonAmounts) : formatMoney(0, r.currency))}</div></div>
          <div className={styles.footer}><div className="min-w-0">{progress(r)}</div><div className={styles.actions}><ReconDiscuss prompt={`${T.discussCampaign} ${r.name} (${r.campaignNo})`}/><Button size="md" variant="ghost" onClick={() => setSelected(r.id)}>{T.details}<Icon name="chevron-right" size="xs"/></Button>{leadAction(r)}</div></div>
        </article>)}</div>}
      {filtered.length ? <PaginationFooter pagination={pagination} total={rows.length} filteredTotal={filtered.length}/> : null}
    </Section>
    {current ? <Drawer className="max-w-[100vw]" open width="lg" title={current.name} description={current.campaignNo} onClose={() => setSelected(null)} footer={<div className={styles.actions}>{canExecute && !ended(current) ? <Button render={<Link href={`/campaign/new?campaign=${encodeURIComponent(current.id)}`} />} nativeButton={false} size="default" variant="outline">{T.addExecution}</Button> : null}{leadAction(current)}</div>}>
      <div className={styles.reading}>
        <section className={styles.section}><h3>{T.overview}</h3><dl className={styles.fields}><ReconField label={T.plan}>{current.planName ?? (current.planId ? T.readUnavailable : T.noPlan)}</ReconField><ReconField label={T.market}>{current.segmentName ?? (current.segmentId ? T.readUnavailable : T.noMarket)}</ReconField><ReconField label={T.owner}><MemberName sub={current.ownerSub} fallback={T.noOwner}/></ReconField><ReconField label={T.schedule}>{current.startsAt ?? "-"} ~ {current.endsAt ?? "-"}</ReconField><ReconField label={T.budget}>{formatMoney(current.budget, current.currency)}</ReconField><ReconField label={T.revenue}>{current.opportunities === null ? T.readUnavailable : current.missingWonAmounts ? T.outcomeMissing : current.wonAmounts.length ? moneyText(current.wonAmounts) : formatMoney(0, current.currency)}</ReconField></dl></section>
        <section className={styles.section}><div className="flex items-center justify-between gap-sm"><h3>{T.execution}</h3>{progress(current)}</div>
          {current.total === null ? <p className={styles.muted}>{unavailable(current)}</p> : !current.executions.length ? <p className={styles.muted}>{T.executionNone}</p> : <div>{current.executions.map(e => <div className={`${styles.entry}${e.id === focusExecutionId ? " border-l-2 border-primary pl-md" : ""}`} key={e.id} data-campaign-execution={e.id} ref={e.id === focusExecutionId ? node => { node?.scrollIntoView({ block: "center" }); } : undefined}><div><div className={styles.entryTitle}><span>{e.title}</span>{e.id === focusExecutionId ? <span className="text-body-small text-primary">{C.focusedExecution}</span> : null}<Tag tone={e.status === "done" ? "success" : e.dueAt && e.dueAt < today && e.status !== "skipped" ? "warning" : "neutral"}>{C.executionStatusLabel[e.status]}</Tag></div><div className={styles.entryMeta}><MemberName sub={e.assigneeSub} fallback={T.noOwner}/><span>{C.executionTypeLabel[e.actionType] ?? e.actionType}</span><span className={e.dueAt && e.dueAt < today && !["done", "skipped"].includes(e.status) ? "text-warning-text" : undefined}>{e.dueAt ?? T.notScheduled}</span></div></div>{canExecute && !ended(current) ? <Button render={<Link href={`/campaign/new?execution=${encodeURIComponent(e.id)}`} />} nativeButton={false} size="md" variant="ghost">{T.editExecution}</Button> : null}</div>)}</div>}
        </section>
        <section className={styles.section}><h3>{T.leads} {current.leads?.length ?? "-"}</h3>{current.leads === null ? <p className={styles.muted}>{T.readUnavailable}</p> : !current.leads.length ? <p className={styles.muted}>{T.noLeads}</p> : current.leads.map(l => <div key={l.id} className={styles.entry}><div><span>{l.name}</span><div className={styles.entryMeta}>{l.no}</div></div><Button render={<Link href={`/lead?search=${encodeURIComponent(l.no)}`} />} nativeButton={false} size="md" variant="ghost">{T.viewLead}</Button></div>)}</section>
        <section className={styles.section}><h3>{T.deals} {current.opportunities?.length ?? "-"}</h3>{current.opportunities === null ? <p className={styles.muted}>{T.readUnavailable}</p> : !current.opportunities.length ? <p className={styles.muted}>{T.noDeals}</p> : current.opportunities.map(o => <div key={o.id} className={styles.entry}><div><span>{o.name}</span><div className={styles.entryMeta}><span>{o.no}</span><MemberName sub={o.ownerSub} fallback={T.noOwner}/></div></div><Button render={<Link href={`/pipeline/${encodeURIComponent(o.id)}`} />} nativeButton={false} size="md" variant="ghost">{T.viewDeal}</Button></div>)}<p className={styles.muted}>{T.outcomeHint}</p></section>
      </div>
    </Drawer> : null}
  </>;
}
