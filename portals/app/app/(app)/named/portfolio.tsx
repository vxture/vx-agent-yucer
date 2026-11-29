"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button, Checkbox, Drawer, EmptyState, Input, useToast } from "@vxture/design-ui";
import { ModuleHeadline } from "../components/module-headline";
import { DeploymentCard } from "../components/deployment-card";
import { CollectionToolbar, collectionDrawerWidth } from "../components/collection-layout";
import { PageActionButton } from "../components/page-header-actions";
import { RowActions, SearchSlot } from "../components/table-fittings";
import { Tag } from "../components/tag";
import { ContactPreview } from "../components/contact-preview";
import { MemberName } from "../lib/member-names";
import { useLocale, useMessages } from "../lib/i18n/provider";
import { KeyCoverage, DecisionChains } from "./coverage";
import { focusHref } from "../lib/focus-workspace";
import { useXiaoyuPageState } from "../components/use-xiaoyu-page-state";
import type { FocusAccount } from "../../domains/planning/focus-model";
import type { readFocusPortfolio } from "../../domains/planning/focus-portfolio";
import { setGlobalFocusAccounts } from "./portfolio-actions";
import styles from "./portfolio.module.css";
import links from "../components/business-reference.module.css";

export function FocusPortfolioView({data,candidates}: {readonly data:Awaited<ReturnType<typeof readFocusPortfolio>>;readonly candidates:readonly FocusAccount[]}) {
  const {FOCUS_TEXT:T,POSITION_TEXT:P,ACCOUNT_TEXT:A,DS_LABELS} = useMessages();
  const locale=useLocale(),router=useRouter(),{toast}=useToast();
  const [query,setQuery]=useState(""),[adding,setAdding]=useState(false),[selected,setSelected]=useState<string[]>([]),[candidateQuery,setCandidateQuery]=useState("");
  const [busy,start]=useTransition();
  useXiaoyuPageState({query:query.slice(0,160),view:"global-focus"});
  const save=async(ids:readonly string[],active:boolean)=>{
    const result=await setGlobalFocusAccounts(ids,active);
    if(!result.ok){toast({tone:"danger",title:T.error});return false;}
    router.refresh();return true;
  };
  const rows=data.rows.filter(r=>`${r.name} ${r.accountNo}`.toLocaleLowerCase(locale).includes(query.trim().toLocaleLowerCase(locale)));
  const existing=new Set(data.rows.map(r=>r.id));
  const choices=candidates.filter(a=>!existing.has(a.id)&&`${a.name} ${a.accountNo}`.toLocaleLowerCase(locale).includes(candidateQuery.trim().toLocaleLowerCase(locale)));
  return <>
    <ModuleHeadline moduleKey="namedAccount" help={T.globalHelp} description={<span>{T.globalCount(data.rows.length)}</span>}
      pageActions={{primary:data.canManage?<PageActionButton intent="primary" onClick={()=>setAdding(true)}>{T.addGlobal}</PageActionButton>:undefined}}/>
    <CollectionToolbar title={T.globalRoster} icon="buildings" count={rows.length}
      search={<SearchSlot><Input value={query} onChange={e=>setQuery(e.target.value)} aria-label={T.search} placeholder={T.search}/></SearchSlot>}
      onReset={query?()=>setQuery(""):undefined}/>
    <div className={styles.list} data-global-focus-roster>
    {rows.map(r=><DeploymentCard key={r.id} title={r.name} icon="building" href={`/account/${r.id}`} meta={r.accountNo}
      tags={<Tag>{({strategic:P.tierStrategic,key:P.tierKey} as Record<string,string>)[r.tier] ?? P.tierStandard}</Tag>}
      actions={data.canManage?<RowActions label={T.globalActions} items={[{id:"remove",label:T.removeGlobal,danger:true,confirm:{verb:T.removeGlobal,target:r.name,consequence:T.removeGlobalHint,titleTemplate:DS_LABELS.confirmTitleTemplate,cancelLabel:DS_LABELS.confirmCancel,pendingLabel:DS_LABELS.confirmPending,onConfirm:async()=>{if(!await save([r.id],false))throw new Error("focus_save_failed");}}}]}/>:undefined}>
      <div className={styles.columns}>
        <dl className={styles.fields}>
          <div><dt>{A.contactsTitle}</dt><dd><ContactPreview accountId={r.id} summary={r.contacts}/></dd></div>
          <div><dt>{T.keyCoverage}</dt><dd><KeyCoverage coverage={r.coverage}/></dd></div>
          <div><dt>{T.decisionChains}</dt><dd><DecisionChains coverage={r.coverage}/></dd></div>
        </dl>
        <div className={styles.commitments}>
          <dl className={styles.fields}><div><dt>{T.accountOwner}</dt><dd><MemberName sub={r.ownerSub}/></dd></div></dl>
          {r.commitments.length?r.commitments.map(c=><div key={c.year} className={styles.commitment}>
            <span><span className="text-muted-foreground">Y{c.year} {T.revenue}</span>{" "}{c.revenue.length?c.revenue.map(v=>`${Number(v.amount).toLocaleString(locale)} ${v.currency}`).join(" / "):T.globalNoRevenue}</span>
            <Link className={links.textLink} href={focusHref({year:c.year,revisionId:c.revisionId,accountId:r.id})}>{T.goalsAndActions}</Link>
          </div>):<span className="text-body-small text-muted-foreground">{data.commitmentsState === "ready" ? T.globalNoCommitment : T.commitmentUnavailable}</span>}
        </div>
      </div>
    </DeploymentCard>)}
    {!rows.length?<EmptyState title={T.noGlobalCustomers} description={T.globalEmpty}/>:null}
    </div>
    <Drawer className="max-w-[100vw]" open={adding} onClose={()=>{if(!busy){setAdding(false);setSelected([]);}}} width={collectionDrawerWidth.standard} title={T.addGlobal} closeLabel={DS_LABELS.confirmCancel}
      footer={<Button disabled={busy||!selected.length} onClick={()=>start(async()=>{if(await save(selected,true)){setAdding(false);setSelected([]);}})}>{T.addGlobal} {selected.length||""}</Button>}>
      <Input value={candidateQuery} onChange={e=>setCandidateQuery(e.target.value)} placeholder={T.search} aria-label={T.search}/>
      <div className={styles.candidates}>{choices.map(a=><label key={a.id} className={styles.candidate}><Checkbox checked={selected.includes(a.id)} onCheckedChange={checked=>setSelected(ids=>checked?[...ids,a.id]:ids.filter(id=>id!==a.id))}/><span>{a.name}<span className="ml-sm text-body-small text-muted-foreground">{a.accountNo}</span></span></label>)}</div>
      {!choices.length?<EmptyState title={T.globalNoCandidates}/>:null}
    </Drawer>
  </>;
}
