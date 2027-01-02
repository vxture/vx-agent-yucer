"use client";

import Link from "next/link";
import { Button, EmptyState, Icon, type IconName } from "@vxture/design-ui";
import { useMessages } from "../lib/i18n/provider";
import { Section } from "./help-section";
import { ReconDiscuss, ReconHint, ReconMember } from "./recon-workspace";
import { demandPaths, type FunnelSnapshot } from "../../domains/shared/funnel-analysis";
import styles from "./funnel-workspace.module.css";
import common from "./recon-workspace.module.css";

export interface ReconModuleEntry { key: string; label: string; href: string; icon: IconName; locked: boolean; }
export function ReconOverview({ data, modules }: { readonly data: FunnelSnapshot; readonly modules: readonly ReconModuleEntry[] }) {
  const { FUNNEL_WORKSPACE_TEXT: T } = useMessages();
  const paths = demandPaths(data, data.leads), active = paths.filter(p => !["converted", "disqualified"].includes(p.lead.status));
  const counts: Record<string, number | null> = {
    campaign: data.errors.campaigns ? null : data.campaigns.filter(c => c.status === "running").length,
    signal: data.errors.signal ? null : data.signals.filter(s => ["new", "scored"].includes(s.status)).length,
    lead: data.errors.lead ? null : active.length,
    funnel: data.errors.lead ? null : data.leads.filter(l => l.status === "converted").length,
  };
  const labels: Record<string, string> = { campaign: T.runningCampaigns, signal: T.pendingSignals, lead: T.openLeads, funnel: T.converted };
  const tasks = (["unowned", "due", "qualified", "stalled"] as const).map(key => ({ key, rows: paths.filter(p => p.attention.includes(key)) }));
  const leadFailure = data.errors.lead === "denied" ? T.readDenied : data.errors.lead === "upgrade" ? T.readUpgrade : T.readUnavailable;
  const prompt = `${T.discuss}\n${data.errors.lead ? leadFailure : tasks.map(t => `${T[t.key]} ${t.key === "stalled" && data.stageAge === null ? "-" : t.rows.length}`).join(" | ")}`;
  return <div className={styles.workspace}>
    <div className={styles.moduleLinks}>{modules.map(m => <ReconHint key={m.key} asChild data={{ description: labels[m.key], rows: [{ label: labels[m.key], value: counts[m.key] === null ? m.locked ? T.readUpgrade : T.readUnavailable : String(counts[m.key]), emphasis: true }], note: m.key === "funnel" ? T.notNested : undefined }}><Link className={styles.moduleLink} href={m.href}><h3><Icon name={m.icon} size="sm"/>{m.label}<Icon name="arrow-right" size="xs"/></h3><p>{T.modules[m.key as keyof typeof T.modules]}</p><span className="flex items-baseline gap-sm"><strong>{counts[m.key] === null ? "-" : counts[m.key]}</strong><span className={common.muted}>{labels[m.key]}</span></span></Link></ReconHint>)}</div>
    <Section collapsible title={T.overviewActions} icon="target" actions={{ primary: <ReconDiscuss prompt={prompt} intent="primary"/> }}>
      {data.errors.lead ? <EmptyState title={leadFailure}/> : <div className={common.stack}>{tasks.filter(t => t.rows.length || t.key === "stalled" && data.stageAge === null).map(task => <section className={styles.path} key={task.key}><div className={styles.pathHeader}><h3>{T[task.key]} <span className="text-warning-text tabular-nums">{task.key === "stalled" && data.stageAge === null ? "-" : task.rows.length}</span></h3><Button render={<Link href={`/funnel?queue=${task.key}`} />} nativeButton={false} size="md" variant="ghost">{T.viewFunnel}<Icon name="arrow-right" size="sm"/></Button></div>
        {task.key === "stalled" && data.stageAge === null ? <p className={common.muted}>{T.stallUnknown}</p> : task.rows.slice(0, 3).map(p => <div className={common.entry} key={p.lead.id}><div><div>{p.lead.subject ?? T.noDemand}</div><div className={common.entryMeta}><span>{p.lead.companyName}</span><ReconMember sub={task.key === "stalled" ? p.opportunity?.ownerSub : p.lead.ownerSub} fallback={task.key === "stalled" ? T.noOwner : T.unowned}/>{task.key === "due" ? <span>{p.lead.nextFollowUpOn}</span> : null}</div></div><Button render={<Link href={task.key === "stalled" && p.opportunity ? `/pipeline/${encodeURIComponent(p.opportunity.id)}` : `/lead?focus=${encodeURIComponent(p.lead.id)}`} />} nativeButton={false} size="md" variant="ghost">{task.key === "stalled" ? T.openDeal : T.openLead}<Icon name="arrow-right" size="sm"/></Button></div>)}</section>)}{tasks.every(t => !t.rows.length) && data.stageAge !== null ? <p className={common.muted}>{T.noAttention}</p> : null}</div>}
    </Section>
  </div>;
}
