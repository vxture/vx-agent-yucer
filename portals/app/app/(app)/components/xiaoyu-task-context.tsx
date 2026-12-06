"use client";
import { useEffect, useRef, useState } from "react";
import { Banner, Button, Checkbox, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger, Icon, Textarea } from "@vxture/design-ui";
import { useLocale, useMessages } from "../lib/i18n/provider";
import { continuityCopy } from "../lib/xiaoyu-continuity-copy";
import type { TaskInheritancePreview } from "../lib/xiaoyu-client";
import { readableText } from "../../domains/copilot/lib/form-review";
import type { TaskObject } from "../../domains/copilot/lib/task-contract";
import { useXiaoyu, useXiaoyuContinuity } from "./xiaoyu-provider";

export function XiaoyuTaskContext({ labels = {} }: { readonly labels?: Record<string, string> }) {
  const s = useXiaoyu(), continuity = useXiaoyuContinuity();
  const { DOMAIN_LABEL } = useMessages(), C = continuityCopy(useLocale());
  const objectNames = { ...s.bundle?.sourceLabels, ...s.bundle?.referenceLabels };
  const names = { ...labels, ...objectNames, ...Object.fromEntries(Object.entries(objectNames).map(([key, value]) => [key.split(":").at(-1)!, value])) };
  const name = (object: TaskObject) => names[`${object.kind}:${object.id}`] ?? `${C.kinds[object.kind]} (${C.unavailableName})`;
  const targets = s.bundle?.references.filter(reference => reference.role === "target") ?? [];
  const page = s.pageContext;
  const pageName = page ? `${DOMAIN_LABEL[page.module] ?? C.page} / ${C.views[page.view]}` : C.noFocus;
  const focusName = s.focus.mode === "manual" ? name(s.focus.object)
    : s.focus.mode === "none" ? C.noFocus : `${C.followPage}${page ? `: ${page.object ? name(page.object) : pageName}` : ""}`;
  const disabled = s.busy || s.loading || s.revalidating || !!s.forkPending;
  return <div className="space-y-sm border-b border-border px-md py-sm" data-task-context-layers>
    <dl className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-sm gap-y-xs text-body">
      <dt className="text-body-small text-muted-foreground">{C.task}</dt>
      <dd className="min-w-0"><p className="line-clamp-2 break-words" title={s.bundle ? readableText(s.bundle.task.goal, names, C.unavailableName) : undefined}>
        {s.bundle ? readableText(s.bundle.task.goal, names, C.unavailableName) : C.emptyTask}</p>
        {targets.length ? <p className="truncate text-body-small text-muted-foreground" title={targets.map(name).join(" / ")}>{C.targets}: {targets.map(name).join(" / ")}</p>
          : s.bundle ? <p className="text-body-small text-muted-foreground">{C.noTargets}</p> : null}
        {continuity?.carried ? <div data-task-carried><p className="text-body-small text-primary">{C.carried}</p><p className="text-body-small text-muted-foreground">{C.carryHint}</p></div> : null}
      </dd>
      <dt className="text-body-small text-muted-foreground">{C.page}</dt>
      <dd className="min-w-0 truncate">{pageName}{page?.selection?.length ? ` / ${C.selected(page.selection.length)}` : ""}</dd>
      <dt className="text-body-small text-muted-foreground">{C.focus}</dt>
      <dd className="min-w-0" data-xiaoyu-focus><DropdownMenu>
        <DropdownMenuTrigger asChild><Button type="button" variant="ghost" size="md" className="max-w-full justify-start px-0" aria-label={`${C.focus}: ${focusName}`}>
          <Icon name="map-pin" size="sm" /><span className="truncate">{focusName}</span><Icon name="chevron-down" size="xs" />
        </Button></DropdownMenuTrigger>
        <DropdownMenuContent align="start" width="md">
          <DropdownMenuItem onSelect={() => s.client.setFocus({ mode: "auto" })}>{C.followPage}</DropdownMenuItem>
          {page?.object ? <DropdownMenuItem onSelect={() => s.client.setFocus({ mode: "manual", object: page.object! })}>{C.currentObject}: {name(page.object)}</DropdownMenuItem> : null}
          {targets.map(reference => <DropdownMenuItem key={reference.referenceId} onSelect={() => s.client.setFocus({ mode: "manual", object: { kind: reference.kind, id: reference.id } })}>{name(reference)}</DropdownMenuItem>)}
          <DropdownMenuItem onSelect={() => s.client.setFocus({ mode: "none" })}>{C.noFocus}</DropdownMenuItem>
          {page?.object && s.bundle?.task.status === "active" && !targets.some(reference => reference.kind === page.object!.kind && reference.id === page.object!.id) ? <>
            <DropdownMenuSeparator /><DropdownMenuItem disabled={disabled} onSelect={() => void s.client.change({ action: "link", object: page.object })}>{C.addTarget}</DropdownMenuItem>
          </> : null}
        </DropdownMenuContent>
      </DropdownMenu></dd>
    </dl>
    <div className="flex flex-wrap items-center gap-xs" data-task-continuity-actions>
      {s.bundle && !continuity?.carried ? <Button size="default" disabled={disabled} onClick={continuity?.carry}><Icon name="arrow-right" size="sm" />{C.carry}</Button> : null}
      {continuity?.carried ? <Button size="default" variant="outline" onClick={continuity.returnToBoard}>{C.returnToBoard}</Button> : null}
      {s.bundle || s.recoveryTaskId ? <InheritanceDialog key={`${continuity?.scope}:${s.bundle?.task.id ?? s.recoveryTaskId}:${!!s.bundle}`} /> : null}
    </div>
  </div>;
}

function InheritanceDialog() {
  const s = useXiaoyu(), C = continuityCopy(useLocale());
  const names = Object.fromEntries(Object.entries({ ...s.bundle?.sourceLabels, ...s.bundle?.referenceLabels }).map(([key, value]) => [key.split(":").at(-1)!, value]));
  const [open, setOpen] = useState(false), [preview, setPreview] = useState<TaskInheritancePreview | null>(null);
  const [goal, setGoal] = useState(""), [draftIds, setDraftIds] = useState<string[]>([]), [targetKeys, setTargetKeys] = useState<string[]>([]);
  const [checking, setChecking] = useState(false), [failed, setFailed] = useState(false);
  const [creationFailed, setCreationFailed] = useState(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const taskId = s.bundle?.task.id ?? s.recoveryTaskId;
  useEffect(() => { setOpen(false); setPreview(null); setGoal(""); setDraftIds([]); setTargetKeys([]); setFailed(false); setCreationFailed(false); }, [taskId, s.bundle?.task.id, s.recoveryTaskId]);
  async function check() {
    setChecking(true); setFailed(false); setCreationFailed(false);
    const next = await s.client.previewInheritance();
    if (!mounted.current) return;
    setChecking(false);
    if (!next) { setFailed(true); return; }
    setPreview(next); setGoal(next.mode === "fresh_sources" ? "" : next.goal);
    setDraftIds([]); setTargetKeys(next.targets.slice(0, 20).map(target => `${target.kind}:${target.id}`));
  }
  const locked = s.busy || checking || !!s.forkPending;
  async function create() {
    if (!preview && !s.forkPending) return;
    setCreationFailed(false);
    const pending = s.forkPending;
    const request = pending ?? { mode: preview!.mode, parentRevision: preview!.parentRevision, goal: goal.trim(), draftIds,
      targetRefs: preview!.targets.filter(target => targetKeys.includes(`${target.kind}:${target.id}`)).map(({ kind, id }) => ({ kind, id })) };
    const created = await s.client.inheritTask(request);
    if (!mounted.current) return;
    if (created) { setOpen(false); s.client.openTaskWorkspace(created.id); }
    else setCreationFailed(true);
  }
  return <Dialog open={open} onOpenChange={value => { if (s.busy) return; setOpen(value); if (value && !s.forkPending) void check(); }}>
    <Button type="button" size="default" variant="ghost" disabled={s.busy || s.loading || s.revalidating || s.notesDirty} title={s.notesDirty ? C.saveNotes : undefined}
      onClick={() => { setOpen(true); if (!s.forkPending) void check(); }}>{C.fork}</Button>
    <DialogContent width="md" data-task-inheritance onInteractOutside={event => { if (s.busy) event.preventDefault(); }} onEscapeKeyDown={event => { if (s.busy) event.preventDefault(); }}>
      <DialogHeader><DialogTitle>{C.forkTitle}</DialogTitle><DialogDescription>{preview?.mode === "fresh_sources" ? C.freshHint : C.forkHint}</DialogDescription></DialogHeader>
      {checking ? <p role="status" className="text-body text-muted-foreground">{C.loading}</p> : null}
      {failed ? <Banner tone="warning" title={C.previewFailed} /> : null}
      {creationFailed && !s.forkPending ? <Banner tone="warning" title={C.createFailed} /> : null}
      {s.forkPending ? <Banner tone="warning" title={C.unknown} /> : null}
      {preview?.mode === "fresh_sources" && preview.sourceState ? <p className="text-body-small text-muted-foreground">{C.sourceCounts(preview.sourceState.changed, preview.sourceState.unavailable)}</p> : null}
      {preview || s.forkPending ? <div className="max-h-[55vh] space-y-md overflow-y-auto">
        <label className="block space-y-xs text-body"><span>{C.newGoal}</span><Textarea style={{ fontSize: "var(--body-font-size)", lineHeight: "var(--body-line-height)" }} className="text-body" value={s.forkPending?.goal ?? goal} disabled={locked} maxLength={1000} rows={3} onChange={event => setGoal(event.target.value)} /></label>
        {preview && !s.forkPending ? <>
          <fieldset className="space-y-sm"><legend className="mb-xs text-body text-muted-foreground">{C.objects} ({targetKeys.length}/20)</legend>
            {preview.targets.map(target => { const key = `${target.kind}:${target.id}`; return <label key={key} className="flex items-center gap-sm text-body">
              <Checkbox checked={targetKeys.includes(key)} disabled={locked || (!targetKeys.includes(key) && targetKeys.length >= 20)} onCheckedChange={checked => setTargetKeys(current => checked === true ? [...current, key] : current.filter(value => value !== key))} />{target.label || C.kinds[target.kind]}
            </label>; })}
          </fieldset>
          <fieldset className="space-y-sm"><legend className="mb-xs text-body text-muted-foreground">{C.materials} ({draftIds.length}/19)</legend>
            {preview.drafts.length ? preview.drafts.map(draft => <label key={draft.id} className="flex items-start gap-sm text-body">
              <Checkbox checked={draftIds.includes(draft.id)} disabled={locked || (!draftIds.includes(draft.id) && draftIds.length >= 19)} onCheckedChange={checked => setDraftIds(current => checked === true ? [...current, draft.id] : current.filter(value => value !== draft.id))} />
              <span className="min-w-0"><span>{draft.kind === "material" || draft.kind === "result" ? readableText(draft.label, names, C.unavailableName) : C.draftKinds[draft.kind]}</span>
                {draft.preview ? <span className="mt-xs block line-clamp-3 break-words text-body-small text-muted-foreground">{readableText(draft.preview, names, C.unavailableName)}</span> : null}
              </span>
            </label>) : <p className="text-body-small text-muted-foreground">{C.emptyMaterials}</p>}
          </fieldset>
        </> : null}
      </div> : null}
      <DialogFooter><Button type="button" size="default" variant="ghost" disabled={s.busy} onClick={() => setOpen(false)}>{C.cancel}</Button>
        {failed || (s.error && !s.forkPending) ? <Button type="button" size="default" variant="outline" disabled={locked} onClick={() => void check()}>{C.retryPreview}</Button> : null}
        <Button type="button" size="default" disabled={s.busy || checking || (!s.forkPending && (!preview || !goal.trim()))} onClick={() => void create()}>
          {s.busy ? C.creating : s.forkPending ? C.retry : C.create}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}
