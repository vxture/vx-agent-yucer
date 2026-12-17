"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Banner, Button, Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, Icon, Textarea } from "@vxture/design-ui";
import { useXiaoyu } from "./xiaoyu-provider";
import { useXiaoyuExecution } from "./xiaoyu-execution-provider";
import { useXiaoyuCatalog } from "./use-xiaoyu-catalog";
import { useMessages } from "../lib/i18n/provider";
import { formChanges, readBusinessForm } from "../../domains/copilot/lib/business-form";
import { readableText, reviewValue, formReviewTitle, type FormReviewCatalog } from "../../domains/copilot/lib/form-review";
import type { HandoffSelection } from "../lib/xiaoyu-handoff-client";
import styles from "./xiaoyu-handoff.module.css";

/** A persistent decision surface, driven by versioned drafts and real receipts. */
export function XiaoyuHandoff() {
  const execution = useXiaoyuExecution();
  return execution ? <TaskHandoff key={execution.taskId}/> : null;
}
function TaskHandoff() {
  const execution = useXiaoyuExecution();
  const { bundle, busy, loading, notesDirty, input, pending: turnPending, client } = useXiaoyu();
  const { XIAOYU_HANDOFF: T, XIAOYU_FORMS: F, XIAOYU_EXECUTION: E } = useMessages();
  const { catalogs } = useXiaoyuCatalog();
  const [review, setReview] = useState<HandoffSelection | null>(null);
  const [redo, setRedo] = useState(false), [feedback, setFeedback] = useState("");
  const [opening, setOpening] = useState(false), [checking, setChecking] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  if (!execution || (!execution.view.total && !execution.readError && !bundle?.drafts.some(d => {
    if(d.contractVersion!=="business-form/1")return false;
    try{const form=readBusinessForm(d.text);return !(form.module==="visit"&&form.fields.action==="publish_report");}catch{return true;}
  }))) return null;
  const { view, taskId, pending, handoffOutcome } = execution;
  const recordUpdated = view.items.some(item => item.receipt?.result.recordUpdated);
  const actionBlocked = busy || loading || pending || opening || !!turnPending || notesDirty;
  const disabled = actionBlocked || (!!bundle && bundle.task.status !== "active");
  const outstanding = view.items.filter(item => item.form && ["review", "pending", "failed"].includes(item.status));
  const checkingResults = view.availability === "loading";
  let title = T.title(view.total), subtitle = T.awaitingHint;
  if (checkingResults) { title = T.checkingShort; subtitle = T.checking; }
  else if (view.allSaved) { title = T.complete; subtitle = recordUpdated ? E.recordUpdatedHint : T.completeHint; }
  else if (view.failedCount) { title = T.failedTitle; subtitle = T.failedHint; }
  else if (view.savedCount) subtitle = T.progress(view.savedCount, view.total);
  if (view.readError || view.unavailableCount > 0 && !view.canPrepare) title = T.unavailable;
  const currentReview = review?.taskId === taskId && view.canPrepare ? review : null;
  const reviewStale = !!currentReview && currentReview.items.some(item => !view.items.some(now => now.key === item.key && now.draftId === item.draftId && now.status !== "saved"));
  async function openReview(key?: string) {
    if (!execution || disabled) return;
    setOpening(true); setNotice(null);
    try {
      const waits: Promise<void>[] = [];
      window.dispatchEvent(new CustomEvent("xiaoyu:sync-forms", {detail: waits}));
      await Promise.all(waits);
      await client.refresh();
      const fresh = client.getSnapshot();
      if (fresh.bundle?.task.id !== taskId || fresh.bundle.task.status !== "active") throw Error("task_changed");
      const keys = new Set(key ? [key] : outstanding.slice(0, 20).map(item => item.key));
      const items = fresh.bundle.drafts.filter(d => keys.has(d.key) && d.contractVersion === "business-form/1")
        .sort((a,b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0)
        .map(d => ({key: d.key, draftId: d.id, form: readBusinessForm(d.text)}));
      if (items.length !== keys.size || !items.length) throw Error("form_changed");
      setReview({taskId, items});
    } catch { setNotice(T.changed); }
    finally { setOpening(false); }
  }
  async function checkSaved() {
    if (!execution || checking || pending) return;
    setChecking(true); setNotice(T.checking);
    try { await execution.refresh(); setNotice(T.checked); }
    finally { setChecking(false); }
  }
  async function requestRedo() {
    if (disabled || !feedback.trim() || input.trim() || !bundle || bundle.task.id !== taskId) return;
    const titles = outstanding.map(item => item.form ? formReviewTitle(item.form,catalogs[item.key]?.labels??{},F[item.form.module]) : readableText(item.title || (item.module ? F[item.module] : F.fields), {}, F.referenceUnavailable));
    client.setInput(T.redoRequest(titles.join(" / "), feedback.trim()));
    setRedo(false); setFeedback("");
    await client.send();
  }
  const failed = view.items.find(item => item.status === "failed" && item.lastError);
  const failureCode = failed?.lastError ?? execution.handoffFailure;
  const failureHint = failureCode && failureCode in E.failureReasons ? E.failureReasons[failureCode as keyof typeof E.failureReasons] : null;
  const hint = failureHint ?? notice ?? (!view.canPrepare && view.unavailableCount > 0 ? T.recoveryHint : handoffOutcome === "changed" ? T.changed : handoffOutcome === "unknown" ? T.unknown : handoffOutcome === "partial" ? T.partial : null);
  return <>
    <XiaoyuHandoffCard title={title} subtitle={subtitle}
      complete={view.allSaved} failed={view.failedCount>0} saved={view.savedCount} total={view.total} label={view.failedCount?T.failedTitle:T.label} notice={hint}
      items={view.items.map((item,index) => ({key:item.key,title:item.form?formReviewTitle(item.form,catalogs[item.key]?.labels??{},F[item.form.module]):readableText(item.title || (item.module ? F[item.module] : T.item(index+1)), catalogs[item.key]?.labels, F.referenceUnavailable),
        saved:item.status === "saved",current:item.key === view.nextKey, status:item.receipt?.result.recordUpdated ? E.recordUpdated : T.status[item.status], href:item.status === "saved" ? item.receipt?.result.href : undefined,
        disabled:disabled || !item.form || item.status === "unavailable" || item.status === "checking",onReview:() => void openReview(item.key)}))}>
      {view.allSaved ? recordUpdated ? null : <div className={styles.actions}>
        <Button size="md" disabled={actionBlocked || !!input.trim()} onClick={() => {
          const receipt = view.items.at(-1)?.receipt;
          if (!receipt) return;
          void execution.work(async post => {
            const next = await post<{taskId:string}>({action:"continue",receiptId:receipt.id,receiptIds:view.items.flatMap(item=>item.receipt?[item.receipt.id]:[])});
            await client.select(next.taskId);
          });
        }}>{T.next}<Icon name="arrow-right" size="sm" /></Button>
      </div> : <div className={styles.actions}>
        <Button size="md" disabled={disabled || !view.canPrepare || !outstanding.length} onClick={() => void openReview()}>
          <Icon name={pending || opening ? "spinner" : "check"} size="sm" className={pending || opening ? "animate-spin" : undefined}/>{pending ? T.saving : opening ? T.preparing : view.failedCount ? T.retrySave : T.accept}
        </Button>
        <Button size="md" variant="secondary" disabled={disabled || !outstanding.length} onClick={() => {setRedo(true); setNotice(null);}}>{T.redo}</Button>
        <Button size="md" variant="ghost" disabled={pending || checking || busy} onClick={() => void checkSaved()}>{checking ? T.checkingShort : T.check}</Button>
      </div>}
    </XiaoyuHandoffCard>
    <Dialog open={!!currentReview} onOpenChange={open => {if (!open && !pending) setReview(null);}}>
      <DialogContent className={styles.reviewDialog} data-business-fields onInteractOutside={event => {if(pending) event.preventDefault();}} onEscapeKeyDown={event => {if(pending) event.preventDefault();}}>
        <DialogHeader><DialogTitle>{T.reviewTitle(currentReview?.items.length ?? 0)}</DialogTitle><DialogDescription>{T.reviewHint}</DialogDescription></DialogHeader>
        <XiaoyuHandoffReview items={currentReview?.items ?? []} catalogs={catalogs}/>
        {reviewStale ? <Banner tone="warning" title={T.changed}/> : null}
        {failureHint || view.failedCount ? <Banner tone="danger" title={failureHint??T.failedHint}/> : null}
        <DialogFooter><Button size="md" variant="ghost" disabled={pending} onClick={() => setReview(null)}>{T.cancel}</Button><Button size="md" disabled={disabled || reviewStale || !currentReview || view.availability !== "ready"} onClick={async () => {
          if (!currentReview || !execution || reviewStale) return;
          const result=await execution.acceptAndSave(currentReview);
          if(result?.status==="completed")setReview(null);
        }}>{pending ? T.saving : T.accept}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
    <Dialog open={redo && !!bundle && bundle.task.id === taskId} onOpenChange={setRedo}>
      <DialogContent data-business-fields><DialogHeader><DialogTitle>{T.redo}</DialogTitle><DialogDescription>{T.redoHint}</DialogDescription></DialogHeader>
        <Textarea aria-label={T.feedback} placeholder={T.feedbackPlaceholder} rows={4} maxLength={1500} value={feedback} onChange={event => setFeedback(event.target.value)}/>
        {input.trim() ? <p className="text-body-small text-warning-text">{T.unsent}</p> : null}
        <DialogFooter><Button size="md" variant="ghost" onClick={() => setRedo(false)}>{T.cancel}</Button><Button size="md" disabled={disabled || !feedback.trim() || !!input.trim()} onClick={() => void requestRedo()}>{T.sendRedo}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  </>;
}


/** Reusable card atom; preview and connected surfaces share the same layout. */
export function XiaoyuHandoffCard({ title, subtitle, complete, failed, saved, total, label, notice, items, children }: {
  readonly title: string; readonly subtitle: string; readonly complete: boolean; readonly saved: number; readonly total: number; readonly label: string;
  readonly notice?: string | null; readonly children: ReactNode;
  readonly failed?: boolean;
  readonly items: readonly {key:string;title:string;saved:boolean;current:boolean;status:string;href?:string;disabled?:boolean;onReview?:()=>void}[];
}) {
  return <section className={styles.handoff} data-business-fields data-xiaoyu-handoff data-state={complete ? "complete" : failed ? "failed" : "waiting"} aria-label={label}>
    <div className={styles.heading}>
      <span className={styles.mark}><Icon name={complete ? "check-circle" : failed ? "warning" : "clipboard"} size="sm"/></span>
      <div className={styles.headingText}><h3 aria-live="polite" aria-atomic="true">{title}</h3><p>{subtitle}</p></div>
      {total ? <span className={styles.count}>{saved}/{total}</span> : null}
    </div>
    {items.length ? <ol className={styles.queue}>{items.map((item,index) => <li key={item.key} data-current={item.current} data-saved={item.saved}>
      <span className={styles.itemNumber}>{item.saved ? <Icon name="check" size="xs"/> : index+1}</span>
      <span className={styles.itemTitle}>{item.title}</span>
      {item.saved && item.href ? <Link className={styles.statusLink} href={item.href}>{item.status}</Link> : <Button size="md" variant="ghost" className={styles.itemAction} disabled={item.disabled} onClick={item.onReview}>{item.status}</Button>}
    </li>)}</ol> : null}
    {notice ? <p className={styles.notice} role="status">{notice}</p> : null}
    {children}
  </section>;
}


export function XiaoyuHandoffReview({items,catalogs}: {readonly items:HandoffSelection["items"]; readonly catalogs:Record<string,FormReviewCatalog>}) {
  const {XIAOYU_HANDOFF:T,XIAOYU_FORMS:F}=useMessages();
  return (
<div className={styles.reviewBody}>
          {items.map(item => {
            const catalog = catalogs[item.key];
            const labels = {...F.values, ...catalog?.labels};
            const copy = {empty:F.empty,unavailable:F.referenceUnavailable,yes:F.yes,no:F.no,entries:F.structured};
            const changes = formChanges(item.form).filter(change => change.changed);
            return <article key={item.key} className={styles.reviewItem}>
              <h4><span>{F[item.form.module]}</span>{formReviewTitle(item.form,labels,F[item.form.module])}</h4>
              <dl>{changes.map(change => <div key={change.path} className={styles.change}>
                <dt>{F.labels[change.path.split(".").at(-1) as keyof typeof F.labels] ?? F.labels[change.path.split(".")[0] as keyof typeof F.labels] ?? F.fields}</dt>
                <dd><span className={styles.before}>{F.before}: {reviewValue(change.before,labels,copy,0,change.path.split(".").at(-1))}</span><span className={styles.after}>{F.after}: {reviewValue(change.after,labels,copy,0,change.path.split(".").at(-1))}</span></dd>
              </div>)}</dl>
              {!changes.length ? <p>{T.noChanges}</p> : null}
            </article>;
          })}
        </div>
  );
}
