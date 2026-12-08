"use client";

import { createContext, useCallback, useContext, useEffect, useEffectEvent, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { XiaoyuClient, XiaoyuState } from "../lib/xiaoyu-client";
import { XiaoyuHandoffClient, type HandoffSelection, type HandoffOutcome } from "../lib/xiaoyu-handoff-client";
import { taskFormHandoff, taskFormHandoffRecovery, type FormHandoffIdentity, type FormHandoffStep, type FormHandoffReceipt, type FormHandoffReadError } from "../lib/xiaoyu-form-handoff";
import type { AutonomyMode, OperationRisk } from "../../domains/copilot/lib/autonomy";

export type ExecutionStep = FormHandoffStep & { readonly risk?: OperationRisk };
export type ExecutionReceipt = FormHandoffReceipt;
type Grant = { id: string; stepIds: string[]; confirmedIds: string[]; mode: AutonomyMode; expiresAt: string; revokedAt: string | null; remainingActions: number };
export type ExecutionState = { canPrepare: boolean; steps: ExecutionStep[]; receipts: ExecutionReceipt[]; grants: Grant[] };
type WorkResult = { autoSelect?: string; outcome?: "partial" } | void;
type Post = <T>(input: object) => Promise<T>;
type Value = {
  taskId: string;
  data: ExecutionState | null;
  readError: FormHandoffReadError | null;
  pending: boolean;
  outcome: "partial" | "unconfirmed" | null;
  selectedStep: string | null;
  handoffOutcome: HandoffOutcome["status"] | null;
  view: ReturnType<typeof taskFormHandoff>;
  refresh: () => Promise<void>;
  work: (action: (post: Post) => Promise<WorkResult>) => Promise<void>;
  acceptAndSave: (selection: HandoffSelection) => Promise<void>;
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
  const [snapshot, setSnapshot] = useState<{client: XiaoyuClient; taskId: string; data: ExecutionState | null; readError: FormHandoffReadError | null} | null>(null);
  const data = snapshot?.taskId === taskId && snapshot.client === client ? snapshot.data : null;
  const readError = snapshot?.taskId === taskId && snapshot.client === client ? snapshot.readError : null;
  const [pending, setPending] = useState(false);
  const [outcome, setOutcome] = useState<Value["outcome"]>(null);
  const [handoffOutcome, setHandoffOutcome] = useState<Value["handoffOutcome"]>(null);
  const [selectedStep, setSelectedStep] = useState<string | null>(null);
  const reading = useRef<AbortController | null>(null);
  const writing = useRef<AbortController | null>(null);
  const mounted = useRef(true);
  const known = useRef<{client: XiaoyuClient | null; taskId: string; identities: FormHandoffIdentity[]} | null>(null);
  useEffect(() => {
    if (state?.bundle) known.current = {client, taskId: state.bundle.task.id, identities: state.bundle.drafts.filter(d => d.contractVersion === "business-form/1").map(({key,id}) => ({key,draftId:id}))};
    else if (!taskId || known.current?.taskId !== taskId || known.current.client !== client) known.current = null;
  }, [client, state?.bundle, taskId]);
  const path = `/api/copilot/tasks/${taskId}/execution`;
  const [handoff] = useState(() => new XiaoyuHandoffClient({ fetch: (url, init) => fetch(url, init), sync: syncForms }));

  const refresh = useCallback(async () => {
    if (!taskId || !client) return;
    reading.current?.abort();
    const request = new AbortController();
    reading.current = request;
    try {
      const response = await fetch(path, { cache: "no-store", signal: request.signal });
      const next = await response.json().catch(() => null);
      const now = client.getSnapshot();
      if (request.signal.aborted || !mounted.current || (now.bundle?.task.id ?? now.recoveryTaskId) !== taskId) return;
      if (!response.ok) {
        setSnapshot({client, taskId, data: null, readError: [401, 403, 404].includes(response.status) || /_SOURCE_(?:CHANGED|UNAVAILABLE)$/.test(next?.code ?? "") ? "denied" : "unavailable"});
        return;
      }
      setSnapshot({client, taskId, data: next as ExecutionState, readError: null});
    } catch {
      if (!request.signal.aborted && mounted.current) setSnapshot({client, taskId, data: null, readError: "unavailable"});
    } finally {
      if (reading.current === request) reading.current = null;
    }
  }, [client, path, taskId]);

  useEffect(() => {
    mounted.current = true;
    handoff.selectTask(taskId);
    writing.current = null;
    setPending(false); setOutcome(null); setHandoffOutcome(null); setSelectedStep(null);
    return () => { mounted.current = false; reading.current?.abort(); writing.current?.abort(); handoff.selectTask(null); };
  }, [client, handoff, taskId]);
  const hasContent = !!state?.recoveryTaskId || !!state?.bundle?.drafts.some(d => d.contractVersion === "business-form/1");
  const refreshOnBundle = useEffectEvent(() => {
    if (hasContent && !writing.current && !state?.busy) void refresh();
  });
  useEffect(() => { refreshOnBundle(); }, [state?.bundle, state?.recoveryTaskId]);
  useEffect(() => {
    if (!hasContent || !client) return;
    const check = () => { if (document.visibilityState === "visible" && !writing.current && !client.getSnapshot().busy) void refresh(); };
    window.addEventListener("focus", check);
    window.addEventListener("yucer:business-updated", check);
    document.addEventListener("visibilitychange", check);
    // A slow read may outlast one tick. Active refresh events still replace it.
    const timer = window.setInterval(() => { if (!reading.current) check(); }, 15000);
    return () => { window.removeEventListener("focus", check); window.removeEventListener("yucer:business-updated", check); document.removeEventListener("visibilitychange", check); window.clearInterval(timer); };
  }, [client, hasContent, refresh]);

  async function work(action: (post: Post) => Promise<WorkResult>) {
    if (!client || !taskId || writing.current || !data || client.getSnapshot().busy) return;
    const request = new AbortController();
    writing.current = request;
    reading.current?.abort();
    setPending(true); setOutcome(null);
    try {
      let businessWrite = false;
      const result = await action(async <T,>(input: object): Promise<T> => {
        request.signal.throwIfAborted();
        if (["grant", "execute"].includes(String((input as {action?:string}).action))) businessWrite = true;
        const response = await fetch(path, { method: "POST", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input), signal: request.signal });
        if (!response.ok) throw Error("execution_request_failed");
        const value = await response.json();
        request.signal.throwIfAborted();
        return value as T;
      });
      if (businessWrite) await client.refresh(false);
      if (!mounted.current || request.signal.aborted) return;
      if (result?.autoSelect) setSelectedStep(result.autoSelect);
      if (result?.outcome) setOutcome(result.outcome);
    } catch {
      if (mounted.current && !request.signal.aborted) setOutcome("unconfirmed");
    } finally {
      if (mounted.current && !request.signal.aborted) {
        await refresh();
        if (mounted.current && !request.signal.aborted && writing.current === request) {
          window.dispatchEvent(new Event("yucer:business-updated"));
          setPending(false);
        }
      }
      if (writing.current === request) writing.current = null;
    }
  }
  async function acceptAndSave(selection: HandoffSelection) {
    if (!client || !taskId || writing.current || !data?.canPrepare || client.getSnapshot().busy || selection.taskId !== taskId) return;
    const request = new AbortController();
    writing.current = request;
    reading.current?.abort();
    setPending(true); setHandoffOutcome(null);
    try {
      const result = await handoff.acceptAndSave(selection);
      if (!mounted.current || request.signal.aborted) return;
      setHandoffOutcome(result.status);
      // A version change requires another review; never approve its replacement.
      await client.refresh(false);
    } finally {
      if (mounted.current && !request.signal.aborted) {
        await refresh();
        if (mounted.current && !request.signal.aborted && writing.current === request) {
          window.dispatchEvent(new Event("yucer:business-updated"));
          setPending(false);
        }
      }
      if (writing.current === request) writing.current = null;
    }
  }
  const recovery = !state?.bundle || (data !== null && !data.canPrepare);
  const view = recovery ? taskFormHandoffRecovery(known.current?.taskId === taskId && known.current.client === client ? known.current.identities : [], data, readError)
    : taskFormHandoff(state?.bundle?.drafts ?? [], data, readError);
  return <Context.Provider value={taskId ? { taskId, data, readError, pending, outcome, selectedStep, handoffOutcome, view, refresh, work, acceptAndSave } : null}>{children}</Context.Provider>;
}

export function useXiaoyuExecution() { return useContext(Context); }
