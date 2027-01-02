"use client";

import { useState } from "react";
import { Banner, Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Icon, Input, NativeSelect, Textarea } from "@vxture/design-ui";
import { TASK_BRIEF_KEY, readTaskBrief, type TaskBriefItem } from "../../domains/copilot/lib/task-brief";
import { readTaskResult } from "../../domains/copilot/lib/task-result";
import type { TaskObject } from "../../domains/copilot/lib/task-contract";
import { useLocale } from "../lib/i18n/provider";
import { continuityCopy } from "../lib/xiaoyu-continuity-copy";
import { CollapsibleSection } from "./collapsible-section";
import { useXiaoyu } from "./xiaoyu-provider";

const bodyText = { fontSize: "var(--body-font-size)", lineHeight: "var(--body-line-height)" };

const en = {
  title: "Task progress and decisions", edit: "Update progress", current: "Current step", decisions: "Confirmed decisions", remaining: "Remaining work",
  hint: "Record the next step and decisions you confirmed. These notes grant no business save or publish authority.",
  empty: "Record the current step, decisions and remaining work to keep a continuing task focused.",
  scope: "Applies to", whole: "Overall task", add: "Add item", remove: "Remove item", save: "Confirm and save", cancel: "Cancel", failed: "Could not save. Check the task status and try again.",
  result: "Keep analysis result", resultTitle: "Analysis title", resultHint: "Keeps this selected analysis as a private reference for later tasks. It is not a verified business fact or save receipt.",
  excerpt: "This excerpt contains up to 8,000 characters. The full analysis stays in the conversation.",
  kept: "Selected analysis references", viewOnly: "This task is read-only", noPlan: "Not recorded", resultDefault: "Selected analysis", private: "Private reference",
};
const zh: typeof en = {
  title: "\u4efb\u52a1\u8fdb\u5c55\u4e0e\u51b3\u5b9a", edit: "\u66f4\u65b0\u8fdb\u5c55", current: "\u5f53\u524d\u6b65\u9aa4", decisions: "\u5df2\u786e\u8ba4\u51b3\u5b9a", remaining: "\u5f85\u529e\u4e8b\u9879",
  hint: "\u8bb0\u4e0b\u5f53\u524d\u6b65\u9aa4\u548c\u4f60\u786e\u8ba4\u7684\u51b3\u5b9a\uff0c\u4fbf\u4e8e\u6301\u7eed\u63a8\u8fdb\u3002\u8fd9\u4e9b\u8bb0\u5f55\u4e0d\u4ee3\u66ff\u4e1a\u52a1\u4fdd\u5b58\u6216\u53d1\u5e03\u6388\u6743\u3002",
  empty: "\u8bb0\u5f55\u5f53\u524d\u6b65\u9aa4\u3001\u5df2\u786e\u8ba4\u51b3\u5b9a\u548c\u5f85\u529e\u4e8b\u9879\uff0c\u8ba9\u6301\u7eed\u4efb\u52a1\u4fdd\u6301\u805a\u7126\u3002",
  scope: "\u6240\u5c5e\u5bf9\u8c61", whole: "\u4efb\u52a1\u6574\u4f53", add: "\u6dfb\u52a0\u4e00\u9879", remove: "\u5220\u9664", save: "\u786e\u8ba4\u5e76\u4fdd\u5b58", cancel: "\u53d6\u6d88", failed: "\u6682\u65f6\u65e0\u6cd5\u4fdd\u5b58\uff0c\u8bf7\u6838\u5bf9\u4efb\u52a1\u72b6\u6001\u540e\u91cd\u8bd5\u3002",
  result: "\u4fdd\u7559\u5206\u6790\u6210\u679c", resultTitle: "\u6210\u679c\u540d\u79f0", resultHint: "\u5c06\u9009\u5b9a\u5206\u6790\u4fdd\u7559\u4e3a\u79c1\u6709\u53c2\u8003\uff0c\u53ef\u4f9b\u540e\u7eed\u4efb\u52a1\u9009\u7528\uff1b\u4e0d\u4ee3\u8868\u5df2\u6838\u5b9e\u7684\u4e1a\u52a1\u4e8b\u5b9e\u6216\u4fdd\u5b58\u56de\u6267\u3002",
  excerpt: "\u8fd9\u662f\u6700\u591a8,000\u5b57\u7684\u6458\u5f55\uff0c\u5b8c\u6574\u5206\u6790\u4ecd\u4fdd\u7559\u5728\u5bf9\u8bdd\u4e2d\u3002",
  kept: "\u5df2\u4fdd\u7559\u7684\u5206\u6790\u53c2\u8003", viewOnly: "\u5f53\u524d\u4efb\u52a1\u4ec5\u53ef\u67e5\u770b", noPlan: "\u5c1a\u672a\u8bb0\u5f55", resultDefault: "\u672c\u6b21\u5206\u6790", private: "\u79c1\u6709\u53c2\u8003",
};
const keyOf = (object: TaskObject) => `${object.kind}:${object.id}`;

export function TaskBriefPanel() {
  const { bundle } = useXiaoyu();
  return bundle ? <BriefEditor key={bundle.task.id} /> : null;
}
function BriefEditor() {
  const state = useXiaoyu(), { bundle, client } = state;
  const locale = useLocale(), C = locale.startsWith("en") ? en : zh, objects = continuityCopy(locale);
  const [dialog, setDialog] = useState<"brief" | "result" | null>(null), [error, setError] = useState(false);
  const [currentStep, setCurrentStep] = useState(""), [decisions, setDecisions] = useState<TaskBriefItem[]>([]), [remaining, setRemaining] = useState<TaskBriefItem[]>([]);
  const [briefId, setBriefId] = useState<string | null>(null);
  const [resultTitle, setResultTitle] = useState(C.resultDefault), [messageId, setMessageId] = useState<string | null>(null);
  if (!bundle) return null;
  const saved = readTaskBrief(bundle.drafts.find(draft => draft.key === TASK_BRIEF_KEY)?.text ?? "");
  const targets = bundle.references.filter(ref => ref.role === "target");
  const label = (object: TaskObject | null) => object ? bundle.referenceLabels?.[keyOf(object)] ?? objects.kinds[object.kind] : C.whole;
  const editable = bundle.task.status === "active" || bundle.task.status === "paused";
  const disabled = !editable || state.busy || state.loading || state.revalidating || !!state.pending || !!state.forkPending || state.notesDirty;
  const latest = [...bundle.messages].reverse().find(message => message.role === "assistant" && bundle.turns.some(turn => turn.status === "succeeded" && turn.assistantMessageId === message.id));
  const chosenMessage = bundle.messages.find(message => message.id === messageId);
  const results = bundle.drafts.filter(draft => draft.key.startsWith("result_")).map(draft => readTaskResult(draft.text)).filter(Boolean);
  function openBrief() {
    setBriefId(bundle!.drafts.find(draft => draft.key === TASK_BRIEF_KEY)?.id ?? null);
    setCurrentStep(saved?.currentStep ?? ""); setDecisions(structuredClone(saved?.decisions ?? [])); setRemaining(structuredClone(saved?.remaining ?? []));
    setError(false); setDialog("brief");
  }
  async function save() {
    const taskId = bundle!.task.id;
    setError(false);
    await client.change(dialog === "brief" ? { action: "brief", currentStep, decisions, remaining, briefId } : { action: "result", messageId, title: resultTitle });
    const now = client.getSnapshot();
    if (now.bundle?.task.id !== taskId) return;
    if (now.error) setError(true); else setDialog(null);
  }
  const rows = (name: string, entries: TaskBriefItem[], update: (items: TaskBriefItem[]) => void) => <fieldset className="flex min-w-0 flex-col gap-sm">
    <legend className="mb-sm text-body font-medium">{name}</legend>
    {entries.map((entry, index) => <div key={index} className="flex min-w-0 flex-col gap-sm sm:flex-row">
      <Textarea style={bodyText} aria-label={`${name} ${index + 1}`} maxLength={300} value={entry.text} disabled={state.busy} rows={2} className="min-w-0 flex-1 text-body"
        onChange={event => update(entries.map((item, at) => at === index ? { ...item, text: event.target.value } : item))} />
      <div className="flex items-start gap-xs"><NativeSelect aria-label={`${C.scope} ${name} ${index + 1}`} value={entry.object ? keyOf(entry.object) : ""} disabled={state.busy}
        onChange={event => update(entries.map((item, at) => at === index ? { ...item, object: targets.find(target => keyOf(target) === event.target.value) ? { kind: targets.find(target => keyOf(target) === event.target.value)!.kind, id: targets.find(target => keyOf(target) === event.target.value)!.id } : null } : item))}>
        <option value="">{C.whole}</option>{targets.map(target => <option key={keyOf(target)} value={keyOf(target)}>{label(target)}</option>)}
      </NativeSelect><Button type="button" variant="ghost" size="icon-md" aria-label={`${C.remove} ${name} ${index + 1}`} disabled={state.busy} onClick={() => update(entries.filter((_, at) => at !== index))}><Icon name="trash" size="sm" /></Button></div>
    </div>)}
    <Button type="button" variant="ghost" size="md" className="self-start" disabled={state.busy || entries.length >= 10} onClick={() => update([...entries, { text: "", object: null }])}><Icon name="plus" size="sm" />{C.add}</Button>
  </fieldset>;
  return <>
    <CollapsibleSection title={C.title} summary={saved?.currentStep || C.empty} level={2} contentSurface="card" actions={{
      primary: <Button type="button" size="md" disabled={disabled} onClick={openBrief}>{C.edit}</Button>,
      secondary: <Button type="button" size="md" variant="outline" disabled={disabled || !latest} onClick={() => { setError(false); setMessageId(latest!.id); setResultTitle(C.resultDefault); setDialog("result"); }}>{C.result}</Button>,
    }}>
      {saved ? <div className="flex flex-col gap-md text-body">
        <p><span className="text-muted-foreground">{C.current}: </span>{saved.currentStep || C.noPlan}</p>
        <div className="grid gap-lg md:grid-cols-2">{[[C.decisions, saved.decisions], [C.remaining, saved.remaining]].map(([name, items]) => <div key={String(name)} className="space-y-sm">
          <h3 className="text-body font-medium">{String(name)}</h3>{(items as TaskBriefItem[]).length ? <ul className="space-y-sm">{(items as TaskBriefItem[]).map((item, index) => <li key={index} className="flex gap-sm"><Icon name="arrow-right" size="sm" className="mt-2xs shrink-0 text-muted-foreground" /><span className="min-w-0 break-words">{item.text}{item.object ? <span className="ml-sm text-muted-foreground">{label(item.object)}</span> : null}</span></li>)}</ul> : <p className="text-muted-foreground">{C.noPlan}</p>}
        </div>)}</div>
      </div> : <p className="text-body text-muted-foreground">{C.empty}</p>}
      {results.length ? <div className="mt-md space-y-sm border-t border-border pt-md"><h3 className="text-body font-medium">{C.kept}</h3>{results.map(result => <p key={result!.messageId} className="text-body">{result!.title}<span className="ml-sm text-body-small text-muted-foreground">{C.private}{result!.excerpt ? ` \u00b7 ${C.excerpt}` : ""}</span></p>)}</div> : null}
    </CollapsibleSection>
    <Dialog open={dialog !== null} disablePointerDismissal={state.busy} onOpenChange={(open, details) => { if (!open && state.busy) { details.cancel(); return; } if (!open) setDialog(null); }}>
      <DialogContent width="lg">
        <DialogHeader><DialogTitle>{dialog === "brief" ? C.title : C.result}</DialogTitle><DialogDescription>{dialog === "brief" ? C.hint : C.resultHint}</DialogDescription></DialogHeader>
        {error ? <Banner tone="warning" title={C.failed} /> : null}
        <div className="flex max-h-[60vh] min-w-0 flex-col gap-lg overflow-y-auto">
          {dialog === "brief" ? <>
            <label className="flex flex-col gap-sm text-body">{C.current}<Textarea style={bodyText} className="text-body" maxLength={300} rows={2} value={currentStep} disabled={state.busy} onChange={event => setCurrentStep(event.target.value)} /></label>
            {rows(C.decisions, decisions, setDecisions)}{rows(C.remaining, remaining, setRemaining)}
          </> : <>
            <label className="flex flex-col gap-sm text-body">{C.resultTitle}<Input style={bodyText} className="text-body" maxLength={100} value={resultTitle} disabled={state.busy} onChange={event => setResultTitle(event.target.value)} /></label>
            {chosenMessage && chosenMessage.content.length > 8000 ? <Banner tone="info" title={C.excerpt} /> : null}
            <p className="whitespace-pre-wrap break-words text-body text-muted-foreground">{chosenMessage?.content.slice(0, 8000)}</p>
          </>}
        </div>
        <DialogFooter><Button type="button" size="md" variant="ghost" disabled={state.busy} onClick={() => setDialog(null)}>{C.cancel}</Button>
          <Button type="button" size="md" disabled={disabled || (dialog === "result" ? !resultTitle.trim() || !messageId : [...decisions, ...remaining].some(item => !item.text.trim()))} onClick={() => void save()}>{C.save}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  </>;
}
