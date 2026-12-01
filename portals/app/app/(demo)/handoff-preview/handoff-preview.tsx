"use client";
import {useState} from "react";
import {Button,Card,Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription,DialogFooter,Icon,Textarea} from "@vxture/design-ui";
import {MessagesProvider,useMessages} from "../../(app)/lib/i18n/provider";
import {XiaoyuHandoffCard,XiaoyuHandoffReview} from "../../(app)/components/xiaoyu-handoff";
import {mergeForm} from "../../domains/copilot/lib/business-form";
import type {HandoffSelection} from "../../(app)/lib/xiaoyu-handoff-client";
import workspace from "../../(app)/components/xiaoyu-workspace.module.css";
import handoff from "../../(app)/components/xiaoyu-handoff.module.css";
import styles from "./handoff-preview.module.css";
const cases = [
 {key:"geo_platform",draftId:"00000000-0000-4000-8000-000000000001",form:{...mergeForm(null,"segment","00000000-0000-4000-8000-000000000011",{name:"\u5730\u7406\u4fe1\u606f\u8f6f\u4ef6\u96c6\u6210\u5546"}),baseline:{name:"\u6d4b\u7ed8\u5730\u4fe1\u8f6f\u4ef6\u4e0e\u96c6\u6210\u5546"}}},
 {key:"industry_platform",draftId:"00000000-0000-4000-8000-000000000002",form:{...mergeForm(null,"segment","00000000-0000-4000-8000-000000000012",{name:"\u884c\u4e1a\u5e73\u53f0\u8f6f\u4ef6\u5546"}),baseline:{name:"\u6d4b\u7ed8\u5730\u7406\u4fe1\u606f\u884c\u4e1a\u5e73\u53f0\u8f6f\u4ef6\u5ba2\u6237"}}},
] satisfies HandoffSelection["items"];
export function HandoffPreview(){return <MessagesProvider locale="zh-CN"><Preview/></MessagesProvider>;}
function Preview(){
 const {XIAOYU_HANDOFF:T}=useMessages();
 const [saved,setSaved]=useState<string[]>([]),[selected,setSelected]=useState<string[]|null>(null),[redo,setRedo]=useState(false),[feedback,setFeedback]=useState(""),[notice,setNotice]=useState("");
 const complete=saved.length===cases.length;
 return <main className={styles.page} data-business-fields>
  <header className={styles.header}><span><Icon name="sparkles" size="sm"/>{"\u5c0f\u807f\u4ea4\u63a5\u4f18\u5316"}</span><span>{"\u672c\u5730\u4ea4\u4e92\u9884\u89c8 \u00b7 \u6f14\u793a\u6570\u636e\uff0c\u4e0d\u4fdd\u5b58\u4e1a\u52a1"}</span><Button size="md" variant="ghost" onClick={()=>{setSaved([]);setNotice("");}}>{"\u91cd\u7f6e\u6f14\u793a"}</Button></header>
  <div className={styles.layout}>
   <section className={styles.board}>
    <h1>{"\u4e24\u9879\u540d\u79f0\u7cbe\u7b80"}</h1><p className="text-muted-foreground">{"\u5c0f\u807f\u51c6\u5907\u4fee\u6539\u540e\uff0c\u786e\u8ba4\u5165\u53e3\u4f1a\u56fa\u5b9a\u5728\u53f3\u4fa7\u8f93\u5165\u6846\u4e0a\u65b9\u3002\u9010\u9879\u63a5\u53d7\u65f6\uff0c\u53e6\u4e00\u9879\u4f1a\u7ee7\u7eed\u4fdd\u7559\u3002"}</p>
    {cases.map((item,index)=><Card key={item.key} className="gap-md p-lg"><div className="flex items-center gap-sm"><Icon name="clipboard" size="sm"/><h2 className="text-heading-3">{"\u4fee\u6539 "}{index+1}</h2><span className="ml-auto text-body-small text-muted-foreground">{saved.includes(item.key)?"\u5df2\u4fdd\u5b58\uff08\u6f14\u793a\uff09":"\u5f85\u4f60\u786e\u8ba4"}</span></div><div className={styles.comparison}><div><span>{"\u539f\u540d\u79f0"}</span><p>{item.form.baseline.name}</p></div><Icon name="arrow-right" size="sm"/><div><span>{"\u5efa\u8bae\u540d\u79f0"}</span><p>{String(item.form.fields.name)}</p></div></div><Button className="self-start" size="md" variant="secondary" disabled={saved.includes(item.key)} onClick={()=>setSelected([item.key])}>{"\u67e5\u770b\u4fee\u6539"}</Button></Card>)}
    <div className={styles.examples}><p>{"\u72b6\u6001\u9884\u89c8"}</p><Button size="md" variant="secondary" onClick={()=>{setSaved([cases[0].key]);setNotice("");}}>{"\u7b2c\u4e00\u9879\u5b8c\u6210\uff0c\u7b2c\u4e8c\u9879\u5f85\u786e\u8ba4"}</Button><Button size="md" variant="ghost" onClick={()=>{setSaved([cases[0].key]);setNotice("\u7b2c\u4e8c\u9879\u4fdd\u5b58\u7ed3\u679c\u6682\u672a\u6838\u5b9e\uff0c\u8bf7\u68c0\u67e5\u540e\u7ee7\u7eed\u3002");}}>{"\u90e8\u5206\u5b8c\u6210\uff0f\u7ed3\u679c\u5f85\u6838\u5b9e"}</Button></div>
   </section>
   <section className={styles.chat}>
    <header className={workspace.chatHeader}><Icon name="sparkles" size="sm"/><span>{"\u5c0f\u807f"}</span><span className="ml-auto text-body-small text-muted-foreground">{"\u9010\u9879\u786e\u8ba4"}</span></header>
    <div className={styles.messages}><p className={styles.user}>{"\u4f60\u6765\u6267\u884c\u4fee\u6b63"}</p><div className={styles.reply}><Icon name="sparkles" size="sm"/><p>{"\u4e24\u9879\u540d\u79f0\u7684\u4fee\u6539\u5df2\u51c6\u5907\u597d\u3002\u8bf7\u5728\u4e0b\u65b9\u67e5\u770b\u5e76\u786e\u8ba4\uff0c\u6211\u4f1a\u4fdd\u7559\u6bcf\u4e00\u9879\u7684\u8fdb\u5ea6\u3002"}</p></div><p className={styles.messageHint}>{"\u7b49\u5f85\u4f60\u786e\u8ba4\u540e\uff0c\u5c0f\u807f\u7ee7\u7eed\u5904\u7406\u3002"}</p></div>
    <XiaoyuHandoffCard label={T.label} title={complete?T.complete:T.title(2)} subtitle={complete?T.completeHint:saved.length?T.progress(saved.length,2):T.awaitingHint} complete={complete} saved={saved.length} total={2} notice={notice}
     items={cases.map(item=>({key:item.key,title:String(item.form.fields.name),saved:saved.includes(item.key),current:cases.find(c=>!saved.includes(c.key))?.key===item.key,status:saved.includes(item.key)?T.saved:T.status.review,disabled:saved.includes(item.key),onReview:()=>setSelected([item.key])}))}>
     <div className={handoff.actions}>{complete?<Button size="md" onClick={()=>setNotice("\u6f14\u793a\uff1a\u5df2\u5177\u5907\u7ee7\u7eed\u4e0b\u4e00\u6b65\u7684\u6761\u4ef6\u3002\u5b9e\u9645\u4efb\u52a1\u4f1a\u6839\u636e\u771f\u5b9e\u4fdd\u5b58\u7ed3\u679c\u7ee7\u7eed\u3002")}>{T.next}<Icon name="arrow-right" size="sm"/></Button>:<><Button size="md" onClick={()=>setSelected(cases.filter(item=>!saved.includes(item.key)).map(item=>item.key))}><Icon name="check" size="sm"/>{T.accept}</Button><Button size="md" variant="secondary" onClick={()=>setRedo(true)}>{T.redo}</Button><Button size="md" variant="ghost" onClick={()=>setNotice("\u6f14\u793a\uff1a\u5df2\u68c0\u67e5\u4fdd\u5b58\u72b6\u6001\u3002\u5b9e\u9645\u4efb\u52a1\u53ea\u8bfb\u53d6\u4fdd\u5b58\u7ed3\u679c\uff0c\u4e0d\u91cd\u590d\u63d0\u4ea4\u3002")}>{T.check}</Button></>}</div>
    </XiaoyuHandoffCard>
    <div className={workspace.composer}><Textarea rows={2} placeholder={"\u548c\u5c0f\u807f\u8bf4\u8bf4\uff0c\u63a5\u4e0b\u6765\u60f3\u505a\u4ec0\u4e48\u2026"}/><div className="mt-xs flex justify-end"><Button size="icon-md" aria-label={"\u6f14\u793a\u8f93\u5165\u6846"} disabled><Icon name="arrow-up" size="sm"/></Button></div></div>
   </section>
  </div>
  <Dialog open={!!selected} onOpenChange={open=>{if(!open)setSelected(null);}}><DialogContent className={handoff.reviewDialog} data-business-fields><DialogHeader><DialogTitle>{T.reviewTitle(selected?.length??0)}</DialogTitle><DialogDescription>{"\u6f14\u793a\u4fee\u6539\u5bf9\u7167\u3002\u6b64\u5904\u4ec5\u5207\u6362\u9884\u89c8\u72b6\u6001\uff0c\u4e0d\u5199\u5165\u4e1a\u52a1\u8bb0\u5f55\u3002"}</DialogDescription></DialogHeader><XiaoyuHandoffReview items={cases.filter(item=>selected?.includes(item.key))} catalogs={{}}/><DialogFooter><Button variant="ghost" size="md" onClick={()=>setSelected(null)}>{T.cancel}</Button><Button size="md" onClick={()=>{setSaved(previous=>[...new Set([...previous,...(selected??[])])]);setSelected(null);setNotice("");}}>{T.accept}</Button></DialogFooter></DialogContent></Dialog>
  <Dialog open={redo} onOpenChange={setRedo}><DialogContent data-business-fields><DialogHeader><DialogTitle>{T.redo}</DialogTitle><DialogDescription>{T.redoHint}</DialogDescription></DialogHeader><Textarea value={feedback} onChange={event=>setFeedback(event.target.value)} placeholder={T.feedbackPlaceholder}/><DialogFooter><Button size="md" variant="ghost" onClick={()=>setRedo(false)}>{T.cancel}</Button><Button size="md" disabled={!feedback.trim()} onClick={()=>{setRedo(false);setNotice("\u6f14\u793a\uff1a\u5df2\u6536\u5230\u8c03\u6574\u8981\u6c42\uff0c\u539f\u6709\u5f85\u786e\u8ba4\u9879\u7ee7\u7eed\u4fdd\u7559\u3002");}}>{T.sendRedo}</Button></DialogFooter></DialogContent></Dialog>
 </main>;
}
