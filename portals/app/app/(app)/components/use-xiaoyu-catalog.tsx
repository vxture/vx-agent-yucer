"use client";
import {createContext,useContext,useEffect,useState,type ReactNode} from "react";
import {useOptionalXiaoyu,useOptionalXiaoyuClient} from "./xiaoyu-provider";
import type {XiaoyuClient} from "../lib/xiaoyu-client";
import type {FormReviewCatalog} from "../../domains/copilot/lib/form-review";

type Catalogs=Record<string,FormReviewCatalog>;
const empty:Catalogs={};
const Context=createContext({catalogs:empty,available:false,failed:false,retry:()=>{}});

/** One current, scope-bound request shared by the board, chat and review card. */
export function XiaoyuCatalogProvider({children}:{readonly children:ReactNode}){
  const state=useOptionalXiaoyu(),client=useOptionalXiaoyuClient();
  const bundle=state?.bundle,busy=state?.busy;
  const taskId=bundle?.task.id,revision=bundle?.task.revision;
  const hasForms=!!bundle?.drafts.some(d=>d.contractVersion==="business-form/1");
  const [result,setResult]=useState<{client:XiaoyuClient;taskId:string;revision:number;catalogs:Catalogs;failed:boolean}|null>(null);
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    setResult(null);
    if(!client||!taskId||revision===undefined||busy||!hasForms)return;
    const abort=new AbortController();
    const timer=window.setTimeout(()=>{abort.abort();setResult({client,taskId,revision,catalogs:empty,failed:true});},30000);
    void fetch(`/api/copilot/tasks/${taskId}/forms`,{cache:"no-store",signal:abort.signal}).then(async response=>{
      if(!response.ok)throw Error("catalog_unavailable");
      const data=await response.json();
      if(abort.signal.aborted)return;
      if(data.revision!==revision)throw Error("catalog_changed");
      setResult({client,taskId,revision,catalogs:data.catalogs,failed:false});
    }).catch(()=>{if(!abort.signal.aborted)setResult({client,taskId,revision,catalogs:empty,failed:true});})
      .finally(()=>window.clearTimeout(timer));
    const refresh=()=>{setResult(null);setAttempt(n=>n+1);};
    window.addEventListener("focus",refresh);
    return()=>{abort.abort();window.clearTimeout(timer);window.removeEventListener("focus",refresh);};
  },[client,taskId,revision,busy,hasForms,attempt]);
  const current=!!result&&result.client===client&&result.taskId===taskId&&result.revision===revision&&!busy&&hasForms;
  return <Context.Provider value={{catalogs:current?result.catalogs:empty,available:current&&!result.failed,failed:current&&result.failed,
    retry:()=>{setResult(null);setAttempt(n=>n+1);}}}>{children}</Context.Provider>;
}
export function useXiaoyuCatalog(){return useContext(Context);}
