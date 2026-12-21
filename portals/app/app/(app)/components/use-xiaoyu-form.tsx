"use client";
import { withTaskDraftWrite } from "../lib/task-draft-queue";
import { useTaskFormReview } from "./xiaoyu-form-review";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Banner, Button } from "@vxture/design-ui";
import { useMessages } from "../lib/i18n/provider";
import {
  readBusinessForm,
  mergeFormFields,
  type FormFields,
  type FormModule,
} from "../../domains/copilot/lib/business-form";
import type { TaskBundle } from "../../domains/copilot/task-store";
import { UUID } from "../../domains/copilot/lib/task-contract";
import { useOptionalXiaoyuClient } from "./xiaoyu-provider";
import { XiaoyuNativeSave,NATIVE_SAVE_EVENT,type NativeSaveEvent,type NativeSaveReceipt } from "../lib/xiaoyu-native-save";
import { nativeFormValuesSnapshot } from "../lib/xiaoyu-native-form-snapshot";
import { refreshTaskFormFields } from "../lib/xiaoyu-form-refresh";
type Binding = { taskId: string; key: string; revision: number };
const equal = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);
export function useXiaoyuForm(
  module: FormModule,
  targetId: string | null,
  values: FormFields,
  apply: (fields: FormFields) => void,
  explicit?: {taskId:string;key:string;publishContext?:boolean;draftId?:string},
) {
  const client = useOptionalXiaoyuClient();
  const review = useTaskFormReview();
  const params = useSearchParams(),
    taskId = explicit?.taskId ?? review?.taskId ?? params.get("xyTask"),
    key = explicit?.key ?? review?.key ?? params.get("xyForm");
  const current = useRef({ values, apply });
  current.current = { values, apply };
  const baseline = useRef<FormFields>({}),
    binding = useRef<Binding | null>(null),
    initialized = useRef<Binding | null>(null),
    generation = useRef(0),
    inflight = useRef<Promise<void> | null>(null);
  const [state, setState] = useState<
    "off" | "loading" | "ready" | "dirty" | "error"
  >("off");
  const [reload, setReload] = useState(0);
  const nativeSave=useRef<XiaoyuNativeSave|null>(null);
  const nativePageSnapshot=useRef<string|null>(null);
  if(!nativeSave.current)nativeSave.current=new XiaoyuNativeSave();
  const [nativePending,setNativePending]=useState(false);
  const fieldNames = JSON.stringify(Object.keys(values));
  const publishContext=explicit?.publishContext!==false, inTask=!!explicit;
  useEffect(() => {
    if(!publishContext)return;
    client?.setFormContext({ module, targetId, fields: JSON.parse(fieldNames) as string[], dirty: state === "dirty", ...(binding.current ? { revision: binding.current.revision } : {}) });
    return () => client?.setFormContext(null);
  }, [client, module, targetId, fieldNames, state, publishContext]);
  useEffect(() => {
    const id = ++generation.current;
    const previousBinding = initialized.current, previousBaseline = structuredClone(baseline.current);
    binding.current = null;
    if (
      !taskId ||
      !UUID.test(taskId) ||
      !key ||
      !/^[a-zA-Z0-9_-]{1,64}$/.test(key)
    ) {
      initialized.current = null;
      setState("off");
      return;
    }
    const before = structuredClone(current.current.values),
      abort = new AbortController();
    setState("loading");
    // The task surface already holds this scoped server bundle. Reuse it only
    // to initialize its own editor; writes still read the current revision and
    // run all server checks. A retry explicitly performs a new read.
    const state = inTask && reload === 0 ? client?.getSnapshot() : null;
    const existing = state && !state.busy && !state.loading && !state.revalidating && state.bundle?.task.id === taskId ? state.bundle : null;
    const read = existing ? Promise.resolve(existing) : fetch(`/api/copilot/tasks/${taskId}`, {
      cache: "no-store", signal: abort.signal,
    }).then(async response => {
      if (!response.ok) throw Error();
      return await response.json() as TaskBundle;
    });
    void read
      .then((b) => {
        if (id !== generation.current) return;
        const row = b.drafts.find(
          (d) => d.key === key && d.contractVersion === "business-form/1",
        );
        if (!row) throw Error();
        if (explicit?.draftId && row.id !== explicit.draftId) throw Error();
        const form = readBusinessForm(row.text);
        if (form.module !== module || form.targetId !== targetId) throw Error();
        if (inTask && previousBinding?.taskId === taskId && previousBinding.key === key) {
          const next = refreshTaskFormFields(current.current.values, previousBaseline, mergeFormFields(form.baseline ?? {}, form.fields));
          baseline.current = next.baseline;
          binding.current = { taskId, key, revision: b.task.revision };
          initialized.current = binding.current;
          current.current.apply(next.patch);
          setState(next.dirty ? "dirty" : "ready");
          return;
        }
        const patch = Object.fromEntries(
          Object.entries(form.fields).filter(([k]) =>
            equal(current.current.values[k], before[k]),
          ),
        );
        baseline.current = mergeFormFields(before, patch);
        binding.current = { taskId, key, revision: b.task.revision };
        initialized.current = binding.current;
        current.current.apply(patch);
        setState("ready");
      })
      .catch(() => {
        if (id === generation.current) setState("error");
      });
    return () => {
      generation.current++;
      binding.current = null;
      abort.abort();
    };
  }, [module, targetId, taskId, key, reload, client, inTask, explicit?.draftId]);
  const sync = useCallback(async () => {
    if(nativeSave.current?.snapshot)throw Error("native_save_unknown");
    // Drain edits made while the preceding request was in flight before allowing
    // a model turn to read the private form. Never swallow a failed sync.
    while (inflight.current) await inflight.current;
    const b = binding.current;
    if (!b) {
      if (taskId && key) throw Error("form_sync_failed");
      return;
    }
    const id = generation.current;
    const run = withTaskDraftWrite(b.taskId,async () => {
      try {
        for (let round = 0; round < 10; round++) {
          if (id !== generation.current) throw Error();
          const patch = Object.fromEntries(
            Object.entries(current.current.values).filter(
              ([k, v]) => !equal(v, baseline.current[k]),
            ),
          );
          if (!Object.keys(patch).length) {
            setState("ready");
            return;
          }
          const latest = await fetch(`/api/copilot/tasks/${b.taskId}`, {
            cache: "no-store",
          });
          if (!latest.ok) throw Error();
          const content = (await latest.json()) as TaskBundle;
          const r = await fetch(`/api/copilot/tasks/${b.taskId}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "business_form",
              revision: content.task.revision,
              key: b.key,
              fields: patch,
            }),
          });
          if (!r.ok) throw Error();
          const saved = (await r.json()) as TaskBundle;
          if (id !== generation.current) throw Error();
          binding.current = { ...b, revision: saved.task.revision };
          baseline.current = { ...baseline.current, ...patch };
        }
        throw Error();
      } catch {
        if (id === generation.current) setState("error");
        throw Error("form_sync_failed");
      }
    });
    inflight.current = run;
    try {
      await run;
    } finally {
      if (inflight.current === run) inflight.current = null;
    }
  }, [taskId, key]);
  const saveNative=useCallback(async():Promise<NativeSaveReceipt>=>{
    const before=structuredClone(current.current.values), id=generation.current;
    const pageSnapshot=nativeFormValuesSnapshot(before);
    const pending=nativeSave.current?.snapshot;
    if(pending&&(pending.taskId!==taskId||pending.key!==key||pending.module!==module||pending.targetId!==targetId||
      nativePageSnapshot.current!==pageSnapshot))throw Error("native_save_unknown");
    try{
      const result=await nativeSave.current!.save(async()=>{
        if(!binding.current||!taskId||!key)throw Error("native_binding_unavailable");
        await sync();
        if(id!==generation.current||pageSnapshot!==nativeFormValuesSnapshot(current.current.values))throw Error("native_form_changed");
        const b=await withTaskDraftWrite(taskId,async()=>{
          const response=await fetch(`/api/copilot/tasks/${taskId}`,{cache:"no-store"});
          if(!response.ok)throw Error("native_binding_unavailable");
          const latest=await response.json() as TaskBundle;
          const existing=latest.drafts.find(draft=>draft.key===key&&draft.contractVersion==="business-form/1");
          if(existing&&nativeFormValuesSnapshot(readBusinessForm(existing.text).fields)===pageSnapshot)return latest;
          const saved=await fetch(`/api/copilot/tasks/${taskId}`,{method:"PATCH",headers:{"content-type":"application/json"},
            body:JSON.stringify({action:"business_form",revision:latest.task.revision,key,fields:before})});
          if(!saved.ok)throw Error("native_form_changed");
          return await saved.json() as TaskBundle;
        });
        const row=b.drafts.find(d=>d.key===key&&d.contractVersion==="business-form/1");
        if(!row)throw Error("form_changed");
        const form=readBusinessForm(row.text);
        if(form.module!==module||form.targetId!==targetId||pageSnapshot!==nativeFormValuesSnapshot(current.current.values)||id!==generation.current)throw Error("native_form_changed");
        // Reject unrendered draft fields. The current page confirms only values
        // that it actually provided to its registered native binding.
        if(nativeFormValuesSnapshot(form.fields)!==pageSnapshot)throw Error("native_form_changed");
        nativePageSnapshot.current=pageSnapshot;
        return {taskId,key,draftId:row.id,module,targetId,fields:form.fields};
      });
      setNativePending(false);return result;
    }finally{const pending=!!nativeSave.current?.snapshot;if(!pending)nativePageSnapshot.current=null;setNativePending(pending);}
  },[taskId,key,module,targetId,sync]);
  useEffect(()=>{
    if(explicit||review||!taskId||!key)return;
    const save=(event:Event)=>{const detail=(event as CustomEvent<NativeSaveEvent>).detail;
      if(detail.taskId===taskId&&detail.key===key)detail.requests.push(saveNative);};
    window.addEventListener(NATIVE_SAVE_EVENT,save);
    return()=>window.removeEventListener(NATIVE_SAVE_EVENT,save);
  },[taskId,key,saveNative,explicit,review]);
  const register = review?.register;
  const registerRef = useRef(register); registerRef.current = register;
  useEffect(() => { registerRef.current?.(sync); return () => registerRef.current?.(null); }, [sync]);
  useEffect(()=>{
    if(state!=="dirty" && state!=="error")return;
    const beforeUnload=(event:BeforeUnloadEvent)=>{
      if(Object.entries(current.current.values).some(([key,value])=>!equal(value,baseline.current[key])))event.preventDefault();
    };
    window.addEventListener("beforeunload",beforeUnload);
    return ()=>window.removeEventListener("beforeunload",beforeUnload);
  },[state]);
  const signature = JSON.stringify(values);
  useEffect(() => {
    if(nativeSave.current?.snapshot)return;
    if (!binding.current) return;
    if (Object.entries(values).every(([k, v]) => equal(v, baseline.current[k])))
      return;
    setState("dirty");
    const timer = setTimeout(() => {
      void sync().catch(() => {});
    }, 750);
    return () => clearTimeout(timer);
  }, [signature, sync]);
  useEffect(() => {
    const before = (event: Event) => {
      (event as CustomEvent<Promise<void>[]>).detail.push(sync());
    };
    const refresh = () => setReload((n) => n + 1);
    window.addEventListener("xiaoyu:sync-forms", before);
    window.addEventListener("xiaoyu:refresh-forms", refresh);
    return () => {
      window.removeEventListener("xiaoyu:sync-forms", before);
      window.removeEventListener("xiaoyu:refresh-forms", refresh);
    };
  }, [sync]);
  return { state, sync, saveNative, nativePending, retry: () => setReload((n) => n + 1) };
}
export function XiaoyuFormNotice({
  binding,
}: {
  binding: ReturnType<typeof useXiaoyuForm>;
}) {
  const { XIAOYU_FORMS: T } = useMessages();
  if (binding.state === "off") return null;
  if(binding.nativePending)return <Banner tone="warning" title={T.nativeUnknown}/>;
  return (
    <div className="mb-md">
      <Banner
        tone={binding.state === "error" ? "warning" : "info"}
        title={
          binding.state === "error"
            ? T.unavailable
            : binding.state === "dirty"
              ? T.syncing
              : T.notSaved
        }
      />
      {binding.state === "error" ? (
        <Button size="md" variant="secondary" onClick={binding.retry}>
          {T.retry}
        </Button>
      ) : null}
    </div>
  );
}
