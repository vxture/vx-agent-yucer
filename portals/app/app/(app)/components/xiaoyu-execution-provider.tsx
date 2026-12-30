"use client";

import { createContext, useCallback, useContext, useEffect, useEffectEvent, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { ExecutionReadPause, XiaoyuClient, XiaoyuState } from "../lib/xiaoyu-client";
import { XiaoyuHandoffClient, type HandoffSelection, type HandoffOutcome } from "../lib/xiaoyu-handoff-client";
import { XiaoyuExecutionRead } from "../lib/xiaoyu-execution-read";
import { taskFormHandoff, taskFormHandoffRecovery, type FormHandoffIdentity, type FormHandoffStep, type FormHandoffReceipt, type FormHandoffReadError } from "../lib/xiaoyu-form-handoff";
import { executionFailureDiagnostic, readExecutionDiagnostic } from "../../domains/copilot/lib/execution-diagnostic";
import type { AutonomyMode, OperationRisk } from "../../domains/copilot/lib/autonomy";

export type ExecutionStep = FormHandoffStep & { readonly risk?: OperationRisk };
export type ExecutionReceipt = FormHandoffReceipt;
type Grant = { delegationCurrent?: boolean; id: string; stepIds: string[]; confirmedIds: string[]; mode: AutonomyMode; expiresAt: string; revokedAt: string | null; remainingActions: number };
export type ExecutionState = { delegation?: import("../../domains/copilot/lib/delegation").DelegationView; canPrepare: boolean; completedCustomerDraftIds?: string[]; steps: ExecutionStep[]; receipts: ExecutionReceipt[]; grants: Grant[] };
type WorkResult = { autoSelect?: string; outcome?: "partial" } | void;
type Post = <T>(input: object) => Promise<T>;
type ExecutionWrite = { request: AbortController; pause: ExecutionReadPause; cancel: () => void };
type Value = {
  taskId: string;
  data: ExecutionState | null;
  readError: FormHandoffReadError | null;
  pending: boolean;
  outcome: "partial" | "unconfirmed" | null;
  selectedStep: string | null;
  handoffOutcome: HandoffOutcome["status"] | null;
  handoffFailure: HandoffOutcome["failure"] | null;
  view: ReturnType<typeof taskFormHandoff>;
  refresh: () => Promise<void>;
  work: (action: (post: Post) => Promise<WorkResult>) => Promise<void>;
  acceptAndSave: (selection: HandoffSelection) => Promise<HandoffOutcome | undefined>;
};
const Context = createContext<Value | null>(null);
const noSubscribe = () => () => {};
const noSnapshot = () => null;
async function syncForms() {
  const waits: Promise<void>[] = [];
  window.dispatchEvent(new CustomEvent("xiaoyu:sync-forms", { detail: waits }));
  await Promise.all(waits);
}

/** A single read/write owner for both the board and the persistent chat handoff. */
export function XiaoyuExecutionProvider({ client, children }: { readonly client: XiaoyuClient | null; readonly children: ReactNode }) {
  const state = useSyncExternalStore(client?.subscribe ?? noSubscribe, client?.getSnapshot ?? noSnapshot, noSnapshot);
  const taskId = (state?.loading || state?.revalidating) ? null : state?.bundle?.task.id ?? state?.recoveryTaskId;
  return <TaskExecution client={client} state={state} taskId={taskId ?? null}>{children}</TaskExecution>;
}

function TaskExecution({ client, state, taskId, children }: {
  readonly client: XiaoyuClient | null; readonly state: XiaoyuState | null; readonly taskId: string | null; readonly children: ReactNode;
}) {
  const revision = state?.bundle?.task.revision ?? null;
  const [snapshot, setSnapshot] = useState<{client: XiaoyuClient; taskId: string; revision: number | null; data: ExecutionState | null; readError: FormHandoffReadError | null} | null>(null);
  const currentSnapshot = snapshot?.taskId === taskId && snapshot.client === client && snapshot.revision === revision ? snapshot : null;
  const data = currentSnapshot?.data ?? null;
  const readError = currentSnapshot?.readError ?? null;
  const [pending, setPending] = useState(false);
  const [outcome, setOutcome] = useState<Value["outcome"]>(null);
  const [handoffOutcome, setHandoffOutcome] = useState<Value["handoffOutcome"]>(null);
  const [handoffFailure, setHandoffFailure] = useState<Value["handoffFailure"]>(null);
  const [selectedStep, setSelectedStep] = useState<string | null>(null);
  const [reading] = useState(() => new XiaoyuExecutionRead());
  const writing = useRef<AbortController | null>(null);
  const writePause = useRef<ExecutionReadPause | null>(null);
  const mounted = useRef(true);
  const known = useRef<{client: XiaoyuClient | null; taskId: string; identities: FormHandoffIdentity[]} | null>(null);
  useEffect(() => {
    if (state?.bundle) known.current = {client, taskId: state.bundle.task.id, identities: state.bundle.drafts.filter(d => d.contractVersion === "business-form/1").map(({key,id}) => ({key,draftId:id}))};
    else if (!taskId || known.current?.taskId !== taskId || known.current.client !== client) known.current = null;
  }, [client, state?.bundle, taskId]);
  const path = `/api/copilot/tasks/${taskId}/execution`;
  const [handoff] = useState(() => new XiaoyuHandoffClient({ fetch: (url, init) => fetch(url, init), sync: syncForms }));

  const refresh = useCallback(async (replace = true) => {
    if (!taskId || !client) return;
    const current = client.getSnapshot();
    if (current.loading || current.revalidating || (current.bundle?.task.id ?? current.recoveryTaskId) !== taskId) return;
    const revision = current.bundle?.task.revision ?? null;
    return reading.run(`${taskId}:${revision}`, async signal => {
      const isCurrent = () => {
        const now = client.getSnapshot();
        return !signal.aborted && mounted.current && !now.loading && !now.revalidating &&
          (now.bundle?.task.id ?? now.recoveryTaskId) === taskId && (now.bundle?.task.revision ?? null) === revision;
      };
      try {
        const response = await fetch(path, { cache: "no-store", signal });
        const next = await response.json().catch(() => null);
        if (!isCurrent()) return;
        if (!response.ok) {
          setSnapshot({client, taskId, revision, data: null, readError: [401, 403, 404].includes(response.status) || /_SOURCE_(?:CHANGED|UNAVAILABLE)$/.test(next?.code ?? "") ? "denied" : "unavailable"});
          return;
        }
        setSnapshot({client, taskId, revision, data: next as ExecutionState, readError: null});
      } catch {
        if (isCurrent()) setSnapshot({client, taskId, revision, data: null, readError: "unavailable"});
      }
    }, replace);
  }, [client, path, reading, taskId]);

  useEffect(() => {
    mounted.current = true;
    handoff.selectTask(taskId);
    writing.current = null;
    setSnapshot(null);
    setPending(false); setOutcome(null); setHandoffOutcome(null); setHandoffFailure(null); setSelectedStep(null);
    return () => { mounted.current = false; reading.abort(); writing.current?.abort(); writePause.current?.release(); writePause.current = null; handoff.selectTask(null); };
  }, [client, handoff, reading, taskId]);
  const hasContent = !!state?.recoveryTaskId || !!state?.bundle?.drafts.some(d => d.contractVersion === "business-form/1");
  const refreshOnBundle = useEffectEvent(() => {
    if (hasContent && !writing.current && !state?.busy) void refresh(false);
  });
  useEffect(() => { refreshOnBundle(); }, [state?.bundle, state?.recoveryTaskId, state?.busy]);
  useEffect(() => {
    if (!hasContent || !client) return;
    const check = () => { if (document.visibilityState === "visible" && !writing.current && !client.getSnapshot().busy) void refresh(false); };
    const businessUpdated = () => { if (document.visibilityState === "visible" && !writing.current && !client.getSnapshot().busy) void refresh(); };
    window.addEventListener("focus", check);
    window.addEventListener("yucer:business-updated", businessUpdated);
    window.addEventListener("xiaoyu:delegation-changed", businessUpdated);
    document.addEventListener("visibilitychange", check);
    const timer = window.setInterval(check, 15000);
    return () => { window.removeEventListener("focus", check); window.removeEventListener("yucer:business-updated", businessUpdated); window.removeEventListener("xiaoyu:delegation-changed", businessUpdated); document.removeEventListener("visibilitychange", check); window.clearInterval(timer); };
  }, [client, hasContent, refresh]);

  function beginWrite(): ExecutionWrite | null {
    if (!client || !taskId || writing.current || !data || client.getSnapshot().busy) return null;
    const pause = client.beginExecutionReadPause(taskId);
    if (!pause) return null;
    const request = new AbortController();
    const cancel = () => { request.abort(); handoff.selectTask(null); };
    pause.signal.addEventListener("abort", cancel, { once: true });
    writePause.current = pause;
    writing.current = request;
    reading.abort();
    setPending(true);
    return { request, pause, cancel };
  }
  async function finishWrite({ request, pause, cancel }: ExecutionWrite) {
    try {
      if (mounted.current && !request.signal.aborted) {
        await refresh();
        if (mounted.current && !request.signal.aborted && writing.current === request) {
          window.dispatchEvent(new Event("yucer:business-updated"));
        }
      }
    } finally {
      if (writing.current === request) {
        writing.current = null;
        if (mounted.current) setPending(false);
      }
      pause.signal.removeEventListener("abort", cancel);
      pause.release();
      if (writePause.current === pause) writePause.current = null;
    }
  }
  async function postExecution<T>(input: object, signal: AbortSignal): Promise<T> {
    signal.throwIfAborted();
    const response = await fetch(path, { method: "POST", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input), signal });
    if (!response.ok || readExecutionDiagnostic(response.headers)) {
      console.warn(`[xiaoyu-execution] ${JSON.stringify(executionFailureDiagnostic(response))}`);
    }
    if (!response.ok) throw new Error("execution_request_failed");
    const value = await response.json();
    signal.throwIfAborted();
    return value as T;
  }
  async function work(action: (post: Post) => Promise<WorkResult>) {
    const owner = beginWrite();
    if (!owner) return;
    const { request, pause } = owner;
    setOutcome(null);
    try {
      let businessWrite = false;
      const result = await action(async <T,>(input: object): Promise<T> => {
        if (["grant", "execute"].includes(String((input as {action?:string}).action))) businessWrite = true;
        return postExecution<T>(input, request.signal);
      });
      if (businessWrite) await pause.reconcile();
      if (!mounted.current || request.signal.aborted) return;
      if (result?.autoSelect) setSelectedStep(result.autoSelect);
      if (result?.outcome) setOutcome(result.outcome);
    } catch {
      if (mounted.current && !request.signal.aborted) setOutcome("unconfirmed");
    } finally {
      await finishWrite(owner);
    }
  }
  function showCustomerReceipt(selection: HandoffSelection, result: HandoffOutcome): boolean {
    if (!client || !taskId || !data || result.status !== "completed" || selection.items.length !== 1 || selection.items[0]!.form.module !== "account") return false;
    const now = client.getSnapshot();
    if (now.bundle?.task.id !== taskId || now.loading || now.revalidating) return false;
    // The atomic response contains the durable verified receipt. Show it
    // immediately; background readback still invalidates stale access.
    const savedDrafts = new Set(result.steps.map(step => step.draftId));
    const retained = data.steps.filter(step => !savedDrafts.has(step.draftId));
    const retainedIds = new Set(retained.map(step => step.id));
    setSnapshot({ client, taskId, revision: now.bundle.task.revision, readError: null,
      data: { ...data, steps: [...retained, ...result.steps], receipts: [...data.receipts.filter(receipt => retainedIds.has(receipt.stepId)), ...result.receipts] } });
    return true;
  }
  async function acceptAndSave(selection: HandoffSelection) {
    if (!client || !taskId || writing.current || !data?.canPrepare || client.getSnapshot().busy || selection.taskId !== taskId) return;
    const owner = beginWrite();
    if (!owner) return;
    const { request, pause } = owner;
    handoff.selectTask(taskId);
    setHandoffOutcome(null);
    setHandoffFailure(null);
    let reconciling = false;
    try {
      const result = await handoff.acceptAndSave(selection);
      if (!mounted.current || request.signal.aborted) return;
      setHandoffOutcome(result.status);
      setHandoffFailure(result.failure ?? null);
      if (showCustomerReceipt(selection, result)) {
        reconciling = true;
        void (async () => { try { await pause.reconcile(); } finally { await finishWrite(owner); } })().catch(() => {});
        return result;
      }
      // A version change requires another review; never approve its replacement.
      await pause.reconcile();
      return result;
    } finally {
      if (!reconciling) await finishWrite(owner);
    }
  }
  const recovery = !state?.bundle || (data !== null && !data.canPrepare);
  const view = recovery ? taskFormHandoffRecovery(known.current?.taskId === taskId && known.current.client === client ? known.current.identities : [], data, readError)
    : taskFormHandoff(state?.bundle?.drafts ?? [], data, readError);
  return <Context.Provider value={taskId ? { taskId, data, readError, pending, outcome, selectedStep, handoffOutcome, handoffFailure, view, refresh, work, acceptAndSave } : null}>{children}</Context.Provider>;
}

export function useXiaoyuExecution() { return useContext(Context); }
