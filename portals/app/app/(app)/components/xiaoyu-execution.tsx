"use client";
import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import {readableText,formReviewTitle,type FormReviewCatalog} from "../../domains/copilot/lib/form-review";
import {
  Banner,
  Button,
  Card,
  Checkbox,
  NativeSelect,
} from "@vxture/design-ui";
import { useXiaoyu } from "./xiaoyu-provider";
import { useMessages } from "../lib/i18n/provider";
import { ConfirmDestructive } from "./confirm-destructive";
import {
  readBusinessForm,
  type BusinessForm,
} from "../../domains/copilot/lib/business-form";
import { needsExecutionConfirmation } from "../../domains/copilot/execution-policy";
import { isConfirmedSaveBatch } from "../../domains/copilot/lib/execution-batch";
import type {
  AutonomyMode,
} from "../../domains/copilot/lib/autonomy";
import { useXiaoyuExecution, type ExecutionStep as Step, type ExecutionReceipt as Receipt } from "./xiaoyu-execution-provider";
type Selection = { ids: string[]; confirmed: boolean };
const emptySelection: Selection = { ids: [], confirmed: false };
function selectable(step: Step) {
  return !!step.form && (step.status === "pending" || step.status === "failed");
}
type DraftReceipts = ReadonlyMap<string, Receipt>;
type DraftRenderer = { renderDrafts: (saved: DraftReceipts) => ReactNode; catalogs?: Record<string,FormReviewCatalog> };
export function XiaoyuExecution({ renderDrafts, catalogs }: DraftRenderer) {
  const { bundle, recoveryTaskId } = useXiaoyu();
  const taskId = bundle?.task.id ?? recoveryTaskId;
  return taskId ? <ExecutionList key={taskId} renderDrafts={renderDrafts} catalogs={catalogs} /> : null;
}
function ExecutionList({ renderDrafts, catalogs }: DraftRenderer) {
  const { bundle, recoveryTaskId, busy, notesDirty, client } = useXiaoyu(),
    { XIAOYU_EXECUTION: T, XIAOYU_FORMS: F } = useMessages();
  const taskId = bundle?.task.id ?? recoveryTaskId;
  const execution = useXiaoyuExecution()!;
  const { data, readError, pending, outcome, refresh, work, selectedStep } = execution;
  const [selection, setSelection] = useState<Selection>(emptySelection),
    [mode, setMode] = useState<AutonomyMode>("ask_always"),
    [publish, setPublish] = useState<string | null>(null);
  useEffect(() => {
    const eligible = new Set(data?.steps.filter(selectable).map(step => step.id));
    setSelection(old => {
      const ids = old.ids.filter(id => eligible.has(id));
      if (selectedStep && eligible.has(selectedStep) && !ids.includes(selectedStep)) ids.push(selectedStep);
      return ids.length === old.ids.length && ids.every((id, index) => id === old.ids[index]) ? old : {ids, confirmed: false};
    });
  }, [data, selectedStep]);
  useEffect(() => { if (readError) setPublish(null); }, [readError]);
  function prepare(key: string, draftId: string, operation: "save" | "publish") {
    setSelection((old) => ({ ...old, confirmed: false }));
    return work(async (post) => {
      const waits: Promise<void>[] = [];
      window.dispatchEvent(new CustomEvent("xiaoyu:sync-forms", {detail: waits}));
      await Promise.all(waits);
      const response = await fetch(`/api/copilot/tasks/${taskId}`, {cache:"no-store"});
      if(!response.ok) throw Error("form_sync_failed");
      const latest = await response.json();
      const draft = latest.drafts.find((d: {key:string;id:string}) => d.key === key);
      if(!draft) throw Error("form_changed");
      const step = await post<{ id: string }>({ action: "propose", key, draftId: draft.id, operation });
      return { autoSelect: step.id };
    });
  }
  const drafts = (bundle?.drafts ?? []).filter((d) => d.contractVersion === "business-form/1");
  const titleFor=(form:BusinessForm,draftId:string)=>formReviewTitle(form,catalogs?.[drafts.find(draft=>draft.id===draftId)?.key??""]?.labels??{},F[form.module]);
  const steps = data?.steps ?? [];
  const receipts = new Map(data?.receipts.map((r) => [r.stepId, r]));
  const saved = new Map<string, Receipt>();
  for (const item of execution.view.items) {
    if (item.status === "saved" && item.receipt) saved.set(item.draftId, item.receipt);
  }
  const forms = (data?.canPrepare ? drafts : []).flatMap((draft) => {
    let form: BusinessForm;
    try { form = readBusinessForm(draft.text); } catch { return []; }
    const proposed = steps.filter((s) => s.draftId === draft.id);
    const reportPublication=form.module==="visit"&&form.fields.action==="publish_report";
    const save = !reportPublication&&!proposed.some((s) => s.operation === "save");
    const publish = !!form.targetId && (["strategy", "sales_plan"].includes(form.module)||reportPublication) &&
      !proposed.some((s) => s.operation === "publish");
    return save || publish ? [{ draft, form, save, publish }] : [];
  });
  if (!drafts.length && !steps.length && !recoveryTaskId && !outcome) return null;
  const selected = steps.filter((s) => selectable(s) && selection.ids.includes(s.id));
  const confirmed = selection.confirmed && selected.length === selection.ids.length;
  const requiresConfirmation = selected.some((s) =>
    needsExecutionConfirmation(mode, s.risk ?? "destructive"),
  );
  const activeGrant = data?.grants.find((g) =>
    selected.length > 0 &&
    !g.revokedAt &&
    new Date(g.expiresAt) > new Date() &&
    g.remainingActions >= selected.length &&
    (!isConfirmedSaveBatch(g, steps) || g.stepIds.every(id => selected.some(step => step.id === id))) &&
    selected.every((s) => g.stepIds.includes(s.id) &&
      (!needsExecutionConfirmation(g.mode, s.risk ?? "destructive") || g.confirmedIds.includes(s.id))),
  );
  const hint = readError === "denied" ? T.denied
    : readError ? T.unknown
    : outcome === "partial" ? T.partial
    : outcome === "unconfirmed" ? T.error : null;
  const publishDraft = drafts.find((d) => d.id === publish);
  return (
    <>
      {readError || (data !== null && !data.canPrepare) ? null : renderDrafts(saved)}
      {forms.length || steps.length || hint ? <Card className="@container gap-sm p-md">
        <div className="flex flex-wrap items-center gap-sm">
          <h3 className="text-label">{T.title}</h3>
          <Button
            className="ml-auto"
            size="md"
            variant="ghost"
            disabled={pending || busy}
            onClick={() => { void refresh(); }}
          >
            {T.refresh}
          </Button>
        </div>
        {data ? <p className="text-body-small text-muted-foreground">{T.scope}</p> : null}
        {forms.filter(f=>f.save).length>1 ? <Button size="md" variant="secondary" disabled={pending||busy} onClick={()=>void work(async post=>{
          const waits:Promise<void>[]=[];window.dispatchEvent(new CustomEvent("xiaoyu:sync-forms",{detail:waits}));await Promise.all(waits);
          const response=await fetch(`/api/copilot/tasks/${taskId}`,{cache:"no-store"});if(!response.ok)throw Error("form_sync_failed");
          const latest=await response.json();
          for(const {draft,save} of forms){if(!save)continue;const row=latest.drafts.find((d:{key:string;id:string})=>d.key===draft.key);if(!row)throw Error("form_changed");await post({action:"propose",key:row.key,draftId:row.id,operation:"save"});}
        })}>{T.prepareAll}</Button> : null}
        {forms.length ? <div className="space-y-sm">
          {forms.map(({ draft: d, form, save, publish: canPublish }) => (
              <div key={d.id} className="flex flex-wrap items-center gap-sm">
                <span className="min-w-0 flex-1 truncate text-body">
                  {titleFor(form,d.id)}
                </span>
                {save ? (
                  <Button
                    size="md"
                    variant="secondary"
                    disabled={pending || busy}
                    onClick={() => void prepare(d.key, d.id, "save")}
                  >
                    {T.prepare}
                  </Button>
                ) : null}
                {canPublish ? (
                  <Button
                    size="md"
                    variant="secondary"
                    disabled={pending || busy}
                    onClick={() => setPublish(d.id)}
                  >
                    {T.publish}
                  </Button>
                ) : null}
              </div>
          ))}
        </div> : null}
        {steps.length ? (
          <div className="space-y-xs border-t border-border pt-sm">
            <Button size="md" variant="ghost" disabled={pending||busy} onClick={()=>setSelection({ids:steps.filter(selectable).map(s=>s.id),confirmed:false})}>{T.selectAll}</Button>
            {steps.map((step) => {
              const receipt = receipts.get(step.id);
              return (
                <div key={step.id} className="flex flex-wrap items-center gap-x-sm gap-y-xs text-body">
                  <div className="flex min-w-0 flex-1 basis-full items-center gap-sm @md:basis-auto">
                    <Checkbox
                      checked={selected.some((s) => s.id === step.id)}
                      disabled={pending || busy || !selectable(step)}
                      aria-label={
                        step.form
                          ? titleFor(step.form,step.draftId)
                          : T[step.status]
                      }
                      onCheckedChange={(checked) => {
                        setSelection((old) => ({
                          ids: checked === true ? [...new Set([...old.ids, step.id])] : old.ids.filter((id) => id !== step.id),
                          confirmed: false,
                        }));
                      }}
                    />
                    <span className="min-w-0 flex-1 truncate">
                      {step.form
                        ? titleFor(step.form,step.draftId)
                        : T[step.status]}{" "}
                      {"\u00b7"} {step.operation === "save" ? T.save : T.publish}
                    </span>
                    <span className="shrink-0 text-body-small text-muted-foreground">
                      {receipt?.result.recordUpdated ? T.recordUpdated : T[step.status]}
                    </span>
                  </div>
                  {step.status==="failed" && step.lastError && step.lastError in T.failureReasons ? <p className="basis-full pl-lg text-body-small text-warning-text">{T.failureReasons[step.lastError as keyof typeof T.failureReasons]}</p> : null}
                  {receipt ? (
                    <div className="flex w-full flex-wrap items-center gap-xs pl-lg @md:w-auto @md:pl-0">
                      <Button asChild size="md" variant="ghost">
                        <Link href={receipt.result.href}>{T.open}</Link>
                      </Button>
                      {receipt.result.recordUpdated ? null : <Button
                        size="md"
                        variant="secondary"
                        disabled={pending || busy || notesDirty || (!!bundle && !execution.view.allSaved)}
                        onClick={() =>
                          void work(async (post) => {
                            const next = await post<{ taskId: string }>({
                              action: "continue",
                              receiptId: receipt.id,
                            });
                            await client.select(next.taskId);
                          })
                        }
                      >
                        {T.continue}
                      </Button>}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        ) : null}
        {selected.length && activeGrant ? (
          <div className="flex flex-wrap gap-sm">
            <Button
              size="md"
              disabled={pending || busy}
              onClick={() =>
                void work(async (post) => {
                  let failed=false;
                  // One request resumes the whole original atomic grant. The
                  // server enforces the same rule even for older clients.
                  const retry = isConfirmedSaveBatch(activeGrant, steps) ? selected.slice(0, 1) : selected;
                  for (const step of retry) {
                    try { await post({action:"execute",stepId:step.id,grantId:activeGrant.id}); }
                    catch { failed=true; }
                  }
                  if(failed)return {outcome:"partial"};
                })
              }
            >
              {T.execute}
            </Button>
            <Button
              size="md"
              variant="ghost"
              disabled={pending || busy}
              onClick={() =>
                void work(async (post) => {
                  await post({ action: "revoke", grantId: activeGrant.id });
                })
              }
            >
              {T.revoke}
            </Button>
          </div>
        ) : null}
        {selected.length && !activeGrant ? (
          <div className="space-y-sm">
            <NativeSelect
              value={mode}
              aria-label={T.mode}
              disabled={pending || busy}
              onChange={(e) => {
                setMode(e.target.value as AutonomyMode);
                setSelection((old) => ({ ...old, confirmed: false }));
              }}
            >
              {(["ask_always", "ask_high_risk", "autonomous"] as const).map((m) => (
                <option key={m} value={m}>{T[m]}</option>
              ))}
            </NativeSelect>
            <label className="flex items-start gap-sm text-body">
              <Checkbox
                checked={confirmed}
                onCheckedChange={(v) => setSelection((old) => ({ ...old, confirmed: v === true }))}
                disabled={pending || busy}
              />
              {T.confirm}
            </label>
            <Button
              size="md"
              disabled={pending || busy || (requiresConfirmation && !confirmed)}
              onClick={() =>
                void work(async (post) => {
                  const ids = selected.map((s) => s.id);
                  const result = await post<{ state: "succeeded" | "partial_or_waiting" }>({
                    action: "grant",
                    stepIds: ids,
                    confirmedIds: confirmed ? ids : [],
                    mode,
                  });
                  if (result.state === "partial_or_waiting") return { outcome: "partial" };
                })
              }
            >
              {T.grant}
            </Button>
          </div>
        ) : null}
        {hint ? (
          <div role="status">
            <Banner tone="warning" title={hint} />
          </div>
        ) : null}
        {publishDraft && data?.canPrepare ? (
          <ConfirmDestructive
            open
            onOpenChange={(open) => {
              if (!open) setPublish(null);
            }}
            verb={T.confirmPublish}
            target={readableText(String(readBusinessForm(publishDraft.text).fields.name ?? F[readBusinessForm(publishDraft.text).module]),{},F.referenceUnavailable)}
            consequence={T.publishing}
            onConfirm={async () => {
              await prepare(publishDraft.key, publishDraft.id, "publish");
              setPublish(null);
            }}
          />
        ) : null}
      </Card> : null}
    </>
  );
}
