"use client";
import Link from "next/link";
import { useEffect,useState } from "react";
import { Button,Icon } from "@vxture/design-ui";
import type { VisitOptions } from "./contract";
import { V } from "./copy";
import { Tag } from "../tag";
import type { VisitAdvice } from "../../../domains/copilot/lib/visit-advice";
import styles from "../visit-ui/stages.module.css";
interface Publication {id:string;visitId:string;reportId:string;content:VisitAdvice;createdAt:string;current:boolean}
export function VisitEntry({accountId,opportunityId}:{readonly accountId:string;readonly opportunityId?:string}) {
 const [options,setOptions]=useState<VisitOptions|null>(null),[publications,setPublications]=useState<Publication[]>([]),[error,setError]=useState(false);
 useEffect(()=>{let active=true;setError(false);void Promise.all([fetch(`/api/visits?account=${accountId}`,{cache:"no-store"}),fetch(`/api/visits/publications?${opportunityId?`opportunity=${opportunityId}`:`account=${accountId}`}`,{cache:"no-store"})]).then(async([a,b])=>{if(!a.ok)throw Error("unavailable");const opts=await a.json() as VisitOptions;const pubs=b.ok?await b.json() as Publication[]:[];if(active){setOptions(opts);setPublications(pubs);}}).catch(()=>{if(active)setError(true);});return()=>{active=false;};},[accountId,opportunityId]);
 return <div className={styles.card}><header className={styles.cardHeader}><h3 className={styles.row}><Icon name="clipboard" size="sm"/>{V.boardLabel}</h3><Button size="md" variant="secondary" asChild><Link href={`/copilot?visit=new&account=${accountId}${opportunityId?`&opportunity=${opportunityId}`:""}`}><Icon name="plus" size="xs"/>{V.newVisit}</Link></Button></header>{error?<p className={styles.meta}>{V.error}</p>:options?.visits.length?<div className={styles.cardList}>{options.visits.slice(0,5).map(v=><div key={v.id} className={styles.cardHeader}><Link className="text-primary-text hover:underline" href={`/copilot?visit=${v.id}&account=${accountId}`}>{v.subject}</Link><Tag>{v.status==="occurred"?V.review:v.status==="scheduled"?V.confirmed:V.unconfirmed}</Tag></div>)}</div>:<p className={styles.meta}>{V.prepareHint}</p>}{publications.length?<div className={styles.cardList}><h3>{V.settle}</h3>{publications.map(p=><article key={p.id} className={styles.card}><Tag tone={p.current?"success":"warning"}>{p.current?V.published:V.historyReport}</Tag>{p.content.blocks.map(block=><p key={block.id}>{block.type==="goal-comparison"?block.summary:block.opening}</p>)}{p.content.capability==="account.visit.review"&&!p.content.blocks.length?[...p.content.positive,...p.content.gaps,...p.content.uncertain,...p.content.actions].map((row,i)=><p key={i}>{row.text}</p>):null}<Button size="md" variant="ghost" asChild><Link href={`/copilot?visit=${p.visitId}&account=${accountId}`}>{V.sources}</Link></Button></article>)}</div>:null}</div>;
}
