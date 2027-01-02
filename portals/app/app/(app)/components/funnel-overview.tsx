"use client";
import { OPPORTUNITY_ICON } from "../lib/business-icons";
import { useXiaoyuPageState } from "./use-xiaoyu-page-state";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Button, Drawer, EmptyState, Icon, Input, NativeSelect, Tabs, TabsTrigger, useListPagination, type DataTableColumn } from "@vxture/design-ui";
import { ActionMenu, DataTable, FilterBar, TabsList } from "./business-controls";
import { ModuleHeadline } from "./module-headline";
import { Section } from "./help-section";
import { Tag } from "./tag";
import { ReconDiscuss, ReconField, ReconFilter, ReconHint, ReconMember } from "./recon-workspace";
import { useMemberDirectory, useMemberName } from "../lib/member-names";
import { useMessages } from "../lib/i18n/provider";
import { formatMoney } from "../lib/view-model";
import { PaginationFooter, SearchSlot, FilterSlot } from "./table-fittings";
import { ALL_COHORT, cohortAnalysis, cohortPeriod, demandPaths, inventoryAnalysis, leadSource, type AttentionKind, type DemandPath, type FunnelSnapshot, type ReadFailure } from "../../domains/shared/funnel-analysis";
import { FUNNEL_STAGES, type FunnelStage } from "../../domains/shared/funnel-exit";
import { currentExitRecords, type StageInput } from "../../domains/shared/funnel";
import { totalsByCurrency } from "../../domains/shared/money";
import type { BusinessTooltipData } from "../lib/business-tooltip";
import common from "./recon-workspace.module.css";
import styles from "./funnel-workspace.module.css";

const stageHref: Record<FunnelStage, string> = { signal: "/signal", lead: "/lead", opportunity: "/pipeline", project: "/delivery", revenue: "/collection" };
const stageIcon = { signal: "lightbulb", lead: "target", opportunity: OPPORTUNITY_ICON, project: "cube", revenue: "wallet" } as const;
const fateTone = (fate: DemandPath["fate"]) => ["won", "delivered", "collected"].includes(fate) ? "success" as const : ["qualified", "openDeal", "delivering"].includes(fate) ? "info" as const : "neutral" as const;

export function FunnelOverview({ data }: { readonly data: FunnelSnapshot }) {
  const { FUNNEL_WORKSPACE_TEXT: T, EXIT_REASON_LABEL, LEAD_STATUS_LABEL, DATA_TABLE_LABELS, PROJECT_STATUS_LABEL } = useMessages();
  const params = useSearchParams(), nameOf = useMemberName(), members = useMemberDirectory();
  const mode = params.get("view") === "inventory" ? "inventory" : "cohort";
  const filter = { ...ALL_COHORT, period: params.get("period") ?? "all", source: params.get("source") ?? "all", owner: params.get("owner") ?? "all", region: params.get("region") ?? "all" };
  const attention = params.get("queue") ?? "all";
  const [query, setQuery] = useState("");
  const setAttention = (key: string) => {
    const next = new URLSearchParams(window.location.search);
    if (key === "all") next.delete("queue"); else next.set("queue", key);
    window.history.replaceState(null, "", `${window.location.pathname}${next.size ? `?${next}` : ""}`);
  };
  const [pathId, setPathId] = useState<string | null>(null), [stage, setStage] = useState<{ stage: FunnelStage; part?: keyof StageInput; reason?: string } | null>(null);
  const batch = useMemo(() => cohortAnalysis(data, filter), [data, filter.period, filter.source, filter.owner, filter.region]);
  useXiaoyuPageState({...filter,view:mode,queue:attention,query},pathId?[{kind:"lead",id:pathId}]:[]);
  const inventory = useMemo(() => inventoryAnalysis(data), [data]);
  const currentYear = Number(data.today.slice(0, 4));
  const years = [...new Set([currentYear, ...data.leads.map(l => Number(new Intl.DateTimeFormat("en", { timeZone: "Asia/Shanghai", year: "numeric" }).format(new Date(l.createdAt))))])].filter(Number.isFinite).sort((a, b) => b - a);
  const chosenYear = filter.period === "all" ? String(currentYear) : filter.period.replace(/^Y/, "").slice(0, 4);
  const update = (values: Record<string, string | null>) => {
    const next = new URLSearchParams(window.location.search);
    next.delete("queue");
    Object.entries(values).forEach(([key, value]) => { if (!value || value === "all" || key === "view" && value === "cohort") next.delete(key); else next.set(key, value); });
    window.history.replaceState(null, "", `${window.location.pathname}${next.size ? `?${next}` : ""}`);
    setQuery(""); pagination.resetPage();
  };
  const failure = (key: ReadFailure | undefined) => key === "denied" ? T.readDenied : key === "upgrade" ? T.readUpgrade : T.readUnavailable;
  const moneyText = (rows: readonly { amount: number; currency: string }[]) => rows.length ? rows.map(m => formatMoney(m.amount, m.currency)).join(" / ") : T.noAmount;
  const allPaths = useMemo(() => demandPaths(data, data.leads), [data]);
  const current = [...batch.paths, ...allPaths].find(p => p.lead.id === pathId);
  const accounts = new Map(data.accounts.map(a => [a.id, a]));
  const campaigns = new Map(data.campaigns.map(c => [c.id, c]));
  const signals = new Map(data.signals.map(s => [s.id, s]));
  const sourceText = (path: DemandPath) => path.lead.campaignId ? campaigns.get(path.lead.campaignId)?.name ?? T[leadSource(path.lead)] : T[leadSource(path.lead)];
  const paths = batch.paths.filter(p => (attention === "all" || p.attention.includes(attention as AttentionKind) || attention === "converted" && p.lead.status === "converted" || attention === "won" && p.opportunity?.status === "won" || attention === "delivered" && p.projects.some(r => ["delivered", "closed"].includes(r.status)) || attention === "collected" && p.instalments.some(i => i.status === "settled" && (i.actualAmount?.amount ?? 0) > 0)) &&
    (!query.trim() || [p.lead.subject, p.lead.companyName, p.lead.leadNo, p.opportunity?.name, p.opportunity?.opportunityNo].some(s => s?.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())))).sort((a, b) => {
    const rank = (p: DemandPath) => p.attention.includes("due") ? 0 : p.attention.includes("unowned") ? 1 : p.attention.includes("qualified") ? 2 : p.attention.includes("stalled") ? 3 : ["new", "working", "openDeal"].includes(p.fate) ? 4 : 5;
    return rank(a) - rank(b) || (a.lead.nextFollowUpOn ?? "9999").localeCompare(b.lead.nextFollowUpOn ?? "9999");
  });
  const pagination = useListPagination(paths, 10);
  const selectAttention = (key: string) => { setAttention(attention === key ? "all" : key); pagination.resetPage(); };
  const filtersActive = Object.values(filter).some(v => v !== "all");
  const sourceValues = ["all", "manual", "signal", "campaign", "signal_campaign"];
  const owners = [...new Set(data.leads.flatMap(l => l.ownerSub ? [l.ownerSub] : []))];
  const regions = [...new Set(data.accounts.flatMap(a => a.region ? [a.region] : []))].sort((a, b) => a.localeCompare(b));
  const invalidFilter = !cohortPeriod(filter.period) ||
    !sourceValues.includes(filter.source) && !data.campaigns.some(c => filter.source === `campaign:${c.id}`) ||
    filter.owner !== "all" && filter.owner !== "unowned" && !owners.includes(filter.owner) ||
    filter.region !== "all" && filter.region !== "unknown" && (!regions.includes(filter.region) || !!data.errors.accounts);
  const viewLead = (p: DemandPath) => <Button render={<Link href={`/lead?focus=${encodeURIComponent(p.lead.id)}`} />} nativeButton={false} size="md" variant="ghost">{T.openLead}<Icon name="arrow-right" size="sm"/></Button>;
  const rowColumns: readonly DataTableColumn<DemandPath>[] = [
    { id: "demand", header: T.demand, cell: p => <div className="min-w-0"><Button size="md" variant="ghost" className={common.titleLink} onClick={() => setPathId(p.lead.id)}>{p.lead.subject ?? signals.get(p.lead.signalId ?? "")?.subject ?? T.noDemand}</Button><div className={common.meta}>{p.lead.leadNo}</div></div> },
    { id: "customer", header: T.customer, cell: p => accounts.get(p.lead.accountId ?? "")?.name ?? p.lead.companyName },
    { id: "source", header: T.source, cell: sourceText },
    { id: "owner", header: T.owner, cell: p => <ReconMember sub={p.lead.ownerSub} fallback={p.lead.status === "converted" || p.lead.status === "disqualified" ? T.noOwner : T.unowned}/> },
    { id: "outcome", header: T.outcome, cell: p => p.attention.includes("stalled") && p.opportunity ? <ReconHint data={{ description: T.stallHint, rows: [{ label: T.stageDays, value: `${data.stageAge![p.opportunity.id].days} ${T.days}`, tone: "warn" }, { label: T.stallLimit, value: `${data.stageAge![p.opportunity.id].limit} ${T.days}` }] }}><Tag tone="warning">{T.stalled}</Tag></ReconHint> : <Tag tone={fateTone(p.fate)}>{T.fates[p.fate]}</Tag> },
    { id: "followup", header: T.followUp, cell: p => <span className={p.attention.includes("due") ? "text-warning-text" : "text-muted-foreground"}>{p.lead.nextFollowUpOn ?? T.noDate}</span> },
  ];
  const statistic = (key: string, count: number | null, hint: BusinessTooltipData) => {
    const partial = batch.unknownLinks > 0 && ["won", "delivered", "collected"].includes(key);
    return <article className={styles.kpi} key={key}>
    <ReconHint data={partial ? { ...hint, note: T.partialOutcome, noteTone: "warn" } : hint}><span>{T[key as "batch"]}</span><Icon name="info" size="xs"/></ReconHint>
    <Button size="md" variant="ghost" disabled={count === null} aria-label={`${T[key as "batch"]} ${count ?? "-"}`} aria-pressed={attention === (key === "batch" ? "all" : key)} onClick={() => { setAttention(key === "batch" ? "all" : attention === key ? "all" : key); pagination.resetPage(); }}><span className={styles.number}>{count === null ? "-" : `${partial ? "\u2265" : ""}${count}`}</span></Button>
    <div className={styles.track}><span style={{ width: `${count === null || !batch.paths.length ? 0 : count / batch.paths.length * 100}%` }}/></div>
    <div className={styles.kpiMeta}><span>{T.rows}</span><span>{count === null || !batch.paths.length ? "-" : `${partial ? "\u2265" : ""}${Math.round(count / batch.paths.length * 100)}%`}</span></div>
  </article>;
  };
  const reasons = batch.reasons;
  const reasonSummary = FUNNEL_STAGES.flatMap(s => {
    const stageReasons = reasons.filter(r => r.stage === s), counts = new Map<string, number>();
    stageReasons.forEach(r => counts.set(r.reasonCode, (counts.get(r.reasonCode) ?? 0) + 1));
    return [...counts].map(([code, n]) => ({ stage: s, code, n }));
  });
  const failures = Object.entries(data.errors);
  const summary = `${T.batch} ${batch.paths.length} | ${T.converted} ${batch.converted} | ${T.qualified} ${batch.paths.filter(p => p.lead.status === "qualified").length}`;
  const conversation = `${T.discuss}\n${T.period}: ${filter.period === "all" ? T.allTime : filter.period}\n${T.source}: ${sourceValues.includes(filter.source) ? T[filter.source === "all" ? "allSources" : filter.source as "manual"] : campaigns.get(filter.source.slice(9))?.name ?? T.sourceUnknown}\n${T.owner}: ${filter.owner === "all" ? T.allOwners : filter.owner === "unowned" ? T.unowned : nameOf(filter.owner) === filter.owner ? T.unknownOwner : nameOf(filter.owner)}\n${T.region}: ${filter.region === "all" ? T.allRegions : filter.region === "unknown" ? T.unknownRegion : filter.region}\n${summary}\n${batch.paths.slice(0, 12).map(p => `${p.lead.leadNo} ${p.lead.subject ?? T.noDemand} | ${p.lead.companyName} | ${T.fates[p.fate]}`).join("\n")}`;
  return <div className={styles.workspace}>
    <ModuleHeadline moduleKey="funnel" description={mode === "cohort" ? data.errors.lead ? failure(data.errors.lead) : summary : T.inventoryHint}
      help={mode === "cohort" ? T.cohortHint : T.inventoryHint}
      pageActions={{ view: <Tabs value={mode} onValueChange={v => update({ view: v })}><TabsList><TabsTrigger value="cohort">{T.cohort}</TabsTrigger><TabsTrigger value="inventory">{T.inventory}</TabsTrigger></TabsList></Tabs>,
        context: mode === "cohort" ? <div className={styles.period}><NativeSelect aria-label={T.year} value={chosenYear} onChange={e => update({ period: `Y${e.target.value}` })}>{years.map(y => <option key={y} value={y}>{y}</option>)}</NativeSelect><Tabs value={filter.period} onValueChange={v => update({ period: v })}><TabsList aria-label={T.period}>{["all", `Y${chosenYear}`, ...[1, 2, 3, 4].map(q => `${chosenYear}Q${q}`)].map(v => <TabsTrigger key={v} value={v}>{v === "all" ? T.allTime : v.startsWith("Y") ? T.yearPeriod : v.slice(-2)}</TabsTrigger>)}</TabsList></Tabs></div> : undefined }} />
    {failures.length ? <div className={common.notice}><ReconHint data={{ description: T.partial, rows: failures.map(([key, value]) => ({ label: key === "accounts" ? T.region : key === "campaigns" ? T.source : key === "exits" ? T.reasons : T.stages[key as FunnelStage], value: failure(value), tone: "warn" })) }}><Icon name="info" size="sm"/><span className="text-body-small text-muted-foreground">{T.coverage} {FUNNEL_STAGES.filter(s => !data.errors[s]).length}/5</span></ReconHint></div> : null}
    {mode === "cohort" ? <>
      <div className={styles.filters}><FilterSlot width="w-[12rem]"><NativeSelect aria-label={T.source} value={filter.source} disabled={!!data.errors.lead} onChange={e => update({ source: e.target.value })}>{sourceValues.map(s => <option key={s} value={s}>{s === "all" ? T.allSources : T[s as "manual"]}</option>)}{data.campaigns.filter(c => data.leads.some(l => l.campaignId === c.id)).map(c => <option key={c.id} value={`campaign:${c.id}`}>{c.name}</option>)}</NativeSelect></FilterSlot>
        <FilterSlot width="w-[10rem]"><NativeSelect aria-label={T.owner} value={filter.owner} disabled={!!data.errors.lead} onChange={e => update({ owner: e.target.value })}><option value="all">{T.allOwners}</option><option value="unowned">{T.unowned}</option>{owners.map(sub => <option key={sub} value={sub}>{members.find(m => m.sub === sub)?.name ?? (nameOf(sub) !== sub ? nameOf(sub) : T.unknownOwner)}</option>)}</NativeSelect></FilterSlot>
        <FilterSlot width="w-[10rem]"><NativeSelect aria-label={T.region} value={filter.region} disabled={!!data.errors.accounts || !!data.errors.lead} onChange={e => update({ region: e.target.value })}><option value="all">{T.allRegions}</option><option value="unknown">{T.unknownRegion}</option>{regions.map(r => <option key={r} value={r}>{r}</option>)}</NativeSelect></FilterSlot>
        {filtersActive ? <Button size="md" variant="ghost" onClick={() => update({ ...ALL_COHORT })}>{T.reset}</Button> : null}
        <ReconHint data={{ description: T.dateHint, rows: [{ label: T.asOf, value: new Date(data.asOf).toLocaleString(undefined, { timeZone: "Asia/Shanghai", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }) }], note: T.notQualifiedTime }}><Icon name="info" size="sm"/></ReconHint>
      </div>
      {invalidFilter ? <p role="alert" className="text-body-small text-warning-text">{T.invalidFilter}</p> : null}
      {data.errors.lead ? <EmptyState title={failure(data.errors.lead)}/> : <>
        <div className={styles.kpis}>
          {statistic("batch", batch.paths.length, { description: T.cohortHint, rows: [{ label: T.registered, value: filter.period === "all" ? T.allTime : filter.period }] })}
          {statistic("converted", batch.converted, { description: T.convertedHint, rows: [{ label: T.linkedCount, value: `${batch.linked} ${T.rows}` }, { label: T.stages.opportunity, value: `${batch.opportunities.length} ${T.units.opportunity}` }], note: batch.unknownLinks ? `${T.linksUnknown} ${batch.unknownLinks}` : undefined, noteTone: "warn" })}
          {statistic("won", data.errors.opportunity ? null : batch.won, { description: T.wonHint, rows: [{ label: T.wonAmount, value: moneyText(batch.amounts.won), emphasis: true }] })}
          {statistic("delivered", data.errors.opportunity || data.errors.project ? null : batch.delivered, { description: T.deliveredHint, rows: [{ label: T.projects, value: `${batch.projects.filter(p => ["delivered", "closed"].includes(p.status)).length}/${batch.projects.length}` }] })}
          {statistic("collected", data.errors.opportunity || data.errors.project || data.errors.revenue ? null : batch.collected, { description: T.collectedHint, rows: [{ label: T.receivedAmount, value: moneyText(batch.amounts.received), emphasis: true }, { label: T.instalments, value: `${batch.instalments.filter(i => i.status === "settled").length}/${batch.instalments.length}` }] })}
        </div>
        <Section collapsible title={T.attention} icon="target" actions={{ primary: <ReconDiscuss prompt={conversation} intent="primary"/> }}><div className={styles.attention}>{(["unowned", "due", "qualified", "stalled"] as const).map(key => <ReconHint key={key} asChild data={{ description: key === "due" ? T.dueHint : key === "stalled" ? T.stallHint : T[key], rows: [] }}><Button className={styles.attentionItem} size="md" variant="ghost" aria-pressed={attention === key} disabled={key === "stalled" && (!data.stageAge || !!data.errors.opportunity)} onClick={() => selectAttention(key)}>{T[key]}<strong>{key === "stalled" && (!data.stageAge || data.errors.opportunity) ? "-" : batch.paths.filter(p => p.attention.includes(key)).length}</strong></Button></ReconHint>)}</div></Section>
        <Section collapsible title={T.list} icon="list"><FilterBar count={`${paths.length} / ${batch.paths.length}`} scope={<ReconFilter active={attention === "all"} onClick={() => { setAttention("all"); setQuery(""); pagination.resetPage(); }}>{T.clear}</ReconFilter>}
          search={<SearchSlot><Input type="search" aria-label={T.search} placeholder={T.search} value={query} onChange={e => { setQuery(e.target.value); pagination.resetPage(); }}/></SearchSlot>} onReset={query || attention !== "all" ? () => { setQuery(""); setAttention("all"); pagination.resetPage(); } : undefined}/>
          {paths.length ? <><DataTable labels={DATA_TABLE_LABELS} columns={rowColumns} rows={pagination.pageRows} rowKey={p => p.lead.id} indexStart={(pagination.page - 1) * pagination.pageSize + 1} rowActions={p => <ActionMenu label={T.details} items={[{ id: "detail", label: T.details, icon: "file-text", onSelect: () => setPathId(p.lead.id) }]}/>}/><PaginationFooter pagination={pagination} total={batch.paths.length} filteredTotal={paths.length}/></> : <EmptyState title={T.empty} description={T.emptyHint}/>}
        </Section>
        <div className={styles.money}><ReconHint data={{ description: T.amountHint, rows: [{ label: T.stages.opportunity, value: String(batch.opportunities.length) }, { label: T.instalments, value: String(batch.instalments.length) }], note: batch.missingAmounts ? `${T.missingAmounts} ${batch.missingAmounts}` : undefined }}><Icon name="info" size="sm"/>{T.amounts}</ReconHint>{(["open", "won", "received"] as const).map(key => <span key={key}>{T[`${key}Amount`]}<strong>{data.errors.opportunity || key === "received" && (data.errors.project || data.errors.revenue) ? "-" : moneyText(batch.amounts[key])}</strong></span>)}</div>
        {batch.unknownLinks || batch.sharedLinks ? <p className={common.muted}>{batch.unknownLinks ? `${T.linksUnknown} ${batch.unknownLinks}` : ""}{batch.unknownLinks && batch.sharedLinks ? " | " : ""}{batch.sharedLinks ? T.sameDeal : ""}</p> : null}
        <Section collapsible title={T.reasons} help={T.reasonsHint} icon="info">{data.errors.exits ? <p className={common.muted}>{failure(data.errors.exits)}</p> : <div className={styles.reasons}>{reasonSummary.map(r => <Button size="md" variant="ghost" key={`${r.stage}:${r.code}`} onClick={() => setStage({ stage: r.stage, reason: r.code })}>{T.stages[r.stage]} &middot; {EXIT_REASON_LABEL[r.code] ?? T.endedMissing} {r.n}</Button>)}{batch.missingReasons.map(r => <Button size="md" variant="ghost" key={r.stage} onClick={() => setStage({ stage: r.stage, reason: "unrecorded" })}>{T.stages[r.stage]} &middot; {T.endedMissing} {r.count}</Button>)}{!batch.hasEnded ? <span className={common.muted}>{T.noExits}</span> : null}</div>}</Section>
      </>}
    </> : <Section collapsible title={T.stageList} help={T.stageHint} icon="chart-bar"><div className={styles.stageList}>{inventory.stages.map(s => <article className={styles.stage} key={s.stage}><div><h3><Icon name={stageIcon[s.stage]} size="sm"/>{T.stages[s.stage]}</h3><div className={styles.stageCount}><strong>{data.errors[s.stage] ? "-" : s.reached}</strong><span className={common.muted}>{T.units[s.stage]}</span></div></div>
      <div>{data.errors[s.stage] ? <span className={common.muted}>{failure(data.errors[s.stage])}</span> : <><div className={styles.track}>{(["advanced", "open", "exited"] as const).map(k => <span key={k} style={{ width: `${s.reached ? s[k] / s.reached * 100 : 0}%`, background: k === "advanced" ? "var(--level-3)" : k === "open" ? "var(--level-1)" : "var(--muted-foreground)", opacity: k === "exited" ? .25 : 1 }}/>)}</div><div className={styles.stageParts}>{(["open", "advanced", "exited"] as const).map(k => <Button size="md" variant="ghost" key={k} onClick={() => setStage({ stage: s.stage, part: k })}>{T[k]} <strong>{s[k]}</strong></Button>)}<span>{T.advanceRate} {s.passRate === null ? "-" : `${Math.round(s.passRate * 100)}%`}</span></div><div className={styles.stageReasons}>{data.errors.exits ? <span>{T.reasonUnavailable}</span> : <>{s.reasons.map(r => <Button size="md" variant="ghost" key={r.code} onClick={() => setStage({ stage: s.stage, reason: r.code })}>{EXIT_REASON_LABEL[r.code] ?? T.endedMissing} {r.count}</Button>)}{s.unexplained ? <Button size="md" variant="ghost" onClick={() => setStage({ stage: s.stage, reason: "unrecorded" })}>{T.endedMissing} {s.unexplained}</Button> : null}</>}</div></>}</div><Button size="md" variant="ghost" disabled={!!data.errors[s.stage]} onClick={() => setStage({ stage: s.stage })}>{T.record}<Icon name="chevron-right" size="sm"/></Button></article>)}</div></Section>}
    <Drawer open={!!current} onClose={() => setPathId(null)} width="lg" className="max-w-[100vw]" title={current?.lead.subject ?? T.details}>
      {current ? <div className={common.reading}><div><Tag tone={fateTone(current.fate)}>{T.fates[current.fate]}</Tag><div className={common.meta}>{current.lead.leadNo} &middot; {current.lead.companyName}</div></div><dl className={common.fields}><ReconField label={T.owner}><ReconMember sub={current.lead.ownerSub} fallback={current.lead.status === "converted" || current.lead.status === "disqualified" ? T.noOwner : T.unowned}/></ReconField><ReconField label={T.source}>{sourceText(current)}</ReconField><ReconField label={T.registered}>{new Intl.DateTimeFormat(undefined, { timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(current.lead.createdAt))}</ReconField><ReconField label={T.followUp}>{current.lead.nextFollowUpOn ?? T.noDate}</ReconField></dl>
        <section className={common.section}><h3>{T.linkedObjects}</h3><div className={styles.path}><div className={styles.pathStep}><span>{T.stages.lead}</span><div>{LEAD_STATUS_LABEL[current.lead.status]}<div>{viewLead(current)}</div></div></div>
          <div className={styles.pathStep}><span>{T.stages.opportunity}</span><div>{current.opportunity ? <Link className={common.inlineLink} href={`/pipeline/${encodeURIComponent(current.opportunity.id)}`}>{current.opportunity.name}<Icon name="arrow-right" size="sm"/><div className={common.meta}>{current.opportunity.opportunityNo} &middot; {formatMoney(current.opportunity.amount?.amount ?? null, current.opportunity.currency)}</div></Link> : current.lead.status === "converted" ? T.linkUnavailable : T.noLink}</div></div>
          <div className={styles.pathStep}><span>{T.stages.project}</span><div>{data.errors.project ? failure(data.errors.project) : current.projects.length ? current.projects.map(p => <div key={p.id}><Tag>{PROJECT_STATUS_LABEL[p.status] ?? T.businessState}</Tag><Link className={common.inlineLink} href={`/delivery/project?id=${encodeURIComponent(p.id)}`}>{p.name}<Icon name="arrow-right" size="sm"/></Link><div className={common.meta}>{p.projectNo}</div></div>) : T.noLink}</div></div>
          <div className={styles.pathStep}><span>{T.stages.revenue}</span><div>{data.errors.revenue ? failure(data.errors.revenue) : current.instalments.length ? <><span>{T.settled} {current.instalments.filter(i => i.status === "settled").length}/{current.instalments.length} {T.instalments}</span><div>{moneyText(totalsByCurrency(current.instalments.filter(i => i.status === "settled").flatMap(i => i.actualAmount ? [i.actualAmount] : [])))}</div></> : T.noLink}</div></div>
        </div></section><div className={common.actions}><ReconDiscuss prompt={`${T.discuss}\n${current.lead.leadNo} ${current.lead.subject ?? T.noDemand}\n${current.lead.companyName}\n${T.fates[current.fate]}\n${current.attention.map(a => T[a]).join(" / ")}`}/>{viewLead(current)}</div></div> : null}
    </Drawer>
    <Drawer open={!!stage} onClose={() => setStage(null)} width="lg" className="max-w-[100vw]" title={stage ? T.stages[stage.stage] : T.inventoryRecords}>{stage ? <InventoryRecords key={`${stage.stage}:${stage.part}:${stage.reason}`} selection={stage} data={data} cohortIds={mode === "cohort" ? [...(batch.ended.get(stage.stage) ?? [])] : undefined} onDemand={id => { setStage(null); setPathId(id); }}/>: null}</Drawer>
  </div>;
}

function InventoryRecords({ selection, data, cohortIds, onDemand }: { readonly selection: { stage: FunnelStage; part?: keyof StageInput; reason?: string }; readonly data: FunnelSnapshot; readonly cohortIds?: readonly string[]; readonly onDemand: (id: string) => void }) {
  const { FUNNEL_WORKSPACE_TEXT: T, SIGNAL_STATUS_LABEL, LEAD_STATUS_LABEL, STAGE_LABEL, WAR_ROOM_TEXT, PROJECT_STATUS_LABEL, REVENUE_STATUS_LABEL, EXIT_REASON_LABEL } = useMessages();
  const { stage, part, reason } = selection;
  const candidates = stage === "signal" ? data.signals.map(s => ({ id: s.id, title: s.subject, no: "", status: SIGNAL_STATUS_LABEL[s.status], part: s.status === "promoted" ? "advanced" : ["dismissed", "duplicate"].includes(s.status) ? "exited" : "open", href: `/signal?focus=${encodeURIComponent(s.id)}` }))
    : stage === "lead" ? data.leads.map(l => ({ id: l.id, title: l.subject ?? T.noDemand, no: l.leadNo, status: LEAD_STATUS_LABEL[l.status], part: l.status === "converted" ? "advanced" : l.status === "disqualified" ? "exited" : "open", href: "" }))
    : stage === "opportunity" ? data.opportunities.map(o => ({ id: o.id, title: o.name, no: o.opportunityNo, status: o.status === "open" ? STAGE_LABEL[o.stage] : WAR_ROOM_TEXT.stageTerminal(o.status), part: o.status === "won" ? "advanced" : o.status === "open" ? "open" : "exited", href: `/pipeline/${encodeURIComponent(o.id)}` }))
    : stage === "project" ? data.projects.map(p => ({ id: p.id, title: p.name, no: p.projectNo, status: PROJECT_STATUS_LABEL[p.status] ?? T.businessState, part: ["delivered", "closed"].includes(p.status) ? "advanced" : p.status === "cancelled" ? "exited" : "open", href: `/delivery/project?id=${encodeURIComponent(p.id)}` }))
    : data.instalments.map(i => { const project = data.projects.find(p => p.id === i.projectId); return { id: i.id, title: `${project?.name ?? T.stages.project} \u00b7 ${i.sequence}`, no: formatMoney(i.plannedAmount.amount, i.plannedAmount.currency), status: REVENUE_STATUS_LABEL[i.status], part: i.status === "settled" ? "advanced" : i.status === "written_off" ? "exited" : "open", href: project ? `/delivery/project?id=${encodeURIComponent(project.id)}` : "" }; });
  const ended = new Map([[stage, new Set(candidates.filter(r => r.part === "exited").map(r => r.id))]]);
  const latestReasons = currentExitRecords(data.exits, ended);
  const reasonIds = new Set(reason === "unrecorded" ? candidates.filter(r => r.part === "exited" && !latestReasons.some(e => e.subjectId === r.id)).map(r => r.id) : latestReasons.filter(r => r.reasonCode === reason).map(r => r.subjectId));
  const rows = candidates.filter(r => (!cohortIds || cohortIds.includes(r.id)) && (!part || r.part === part) && (!reason || reasonIds.has(r.id)));
  const pagination = useListPagination(rows, 12);
  return <div className={common.reading}><p className={common.muted}>{part ? T[part] : reason ? EXIT_REASON_LABEL[reason] ?? T.endedMissing : T.total} {rows.length} {T.units[stage]}</p>{!rows.length ? <EmptyState title={T.noRecords}/> : pagination.pageRows.map(r => <div className={common.entry} key={r.id}><div><div className={common.entryTitle}>{r.title}<Tag>{r.status}</Tag></div><div className={common.meta}>{r.no}</div></div>{stage === "lead" ? <Button size="md" variant="ghost" onClick={() => onDemand(r.id)}>{T.details}</Button> : r.href ? <Button render={<Link href={r.href} />} nativeButton={false} size="md" variant="ghost">{T.view}<Icon name="arrow-right" size="sm"/></Button> : null}</div>)}{rows.length ? <PaginationFooter pagination={pagination} total={rows.length} filteredTotal={rows.length}/> : null}<Button render={<Link href={stageHref[stage]} />} nativeButton={false} size="md" variant="secondary">{T.record}<Icon name="arrow-right" size="sm"/></Button></div>;
}
