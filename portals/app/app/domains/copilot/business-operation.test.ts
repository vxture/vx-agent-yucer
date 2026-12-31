import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { randomUUID } from "node:crypto";
import { PERM_CODES } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import type { AppSession } from "../../(app)/lib/session";
import { InMemoryStrategyStore, type PlanRecord } from "../strategy/store";
import { setStrategyStore } from "../shared/registry";
import { businessOperationIntent } from "./lib/business-operation";
import { directBusinessIntent, creationReady, DIRECT_CREATION_RULE, type DirectCreation, type CreationResult } from "./lib/direct-creation";
import { directCreation, type DirectCreationDeps } from "./direct-creation-service";
import type { DirectCreationStore } from "./direct-creation-store";
import { resolveReferenceCreation } from "./reference-creation-domain";
import { writeDirectCreation, readDirectCreationResult } from "./direct-creation-domain";
import { readPlanningOperationResult } from "./planning-operation-domain";

afterEach(() => setStrategyStore(null));
function fixture() {
  const ws = randomUUID(), draft = randomUUID(), published = randomUUID(), store = new InMemoryStrategyStore();
  const record = (id: string, status: PlanRecord["status"], name: string, planNo: string): PlanRecord => ({ id, workspaceId: ws, name, planNo, period: "2027", status, objective: null, ownerSub: null, solutionIds: [], productIds: [], targetMarkets: [], approvedAt: null, editToken: 1, versionNo: status === "draft" ? null : 1 });
  store.seed({ plans: [record(draft, "draft", "Draft plan", "STR-2026-01"), record(published, "approved", "Published plan", "STR-2026-02")] }); setStrategyStore(store);
  const ctx = { workspaceId: ws, sub: "alice", holder: { permissions: new Set(PERM_CODES) }, entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: ws, product: "yucer", tier: "business" as const } };
  let live = ctx;
  const session = () => ({ workspaceId: live.workspaceId, user: { sub: live.sub }, authz: live.holder, entitlement: live.entitlement } as unknown as AppSession);
  const ledger = new Map<string, DirectCreation>(), key = (s: { workspaceId: string; actorSub: string }, id: string) => `${s.workspaceId}:${s.actorSub}:${id}`;
  const requests: DirectCreationStore = {
    async start(s,id,command,initial) { const old=ledger.get(key(s,id));if(old){if(old.command!==command)throw Error("creation_request_changed");return {created:false,state:structuredClone(old)};}const state={...initial,taskId:randomUUID()};ledger.set(key(s,id),structuredClone(state));return {created:true,state}; },
    async read(s,id) { return structuredClone(ledger.get(key(s,id)) ?? null); },
    async change(s,id,revision,work) { const state=ledger.get(key(s,id));if(!state)throw Error("creation_not_found");if(["succeeded","existing","cancelled"].includes(state.status))return structuredClone(state);if(state.revision!==revision)throw Error("creation_changed");const next={...await work(structuredClone(state)),revision:revision+1};ledger.set(key(s,id),structuredClone(next));return next; },
  };
  let writes=0;
  const deps: DirectCreationDeps = { store:requests, prepare:async()=>assert.fail("no model/history/context preparation"), resolve:state=>resolveReferenceCreation(session(),state), refresh:async()=>live, result:result=>readDirectCreationResult(session(),result), write:state=>{writes++;return writeDirectCreation(session(),state);} };
  const start=(text:string,requestId:string=randomUUID())=>directCreation(ctx,{action:"start",requestId,text},deps);
  const answer=(state:DirectCreation,text:string,fields?:Record<string,string>)=>directCreation(ctx,{action:"answer",requestId:state.requestId,revision:state.revision,text,...(fields?{fields}:{})},deps);
  return {ws,draft,published,store,ctx,deps,start,answer,writes:()=>writes,live:(value:typeof ctx)=>{live=value;}};
}

test("strategy commands select one existing tool and never infer authority from help, materials or compound instructions",()=>{
  for(const text of ["发布战略 STR-2026-01","修订战略 STR-2026-02","放弃战略草稿 STR-2026-01","分析战略 STR-2026-01","战略 STR-2026-01 的目标改为 Focus"]){assert.ok(businessOperationIntent(text));assert.equal(directBusinessIntent(text)?.module,"strategy");}
  for(const text of ["怎么发布战略 STR-2026-01","不要发布战略 STR-2026-01","原文：发布战略 STR-2026-01","发布战略 STR-2026-01然后删除产品PRD-1"]){assert.equal(businessOperationIntent(text),null);}
});
test("new strategy asks only for the period, then creates the usable draft under the original instruction",async()=>{
  const f=fixture(), pending=await f.start("新建战略草稿 Regional growth");assert.equal(pending.status,"needs_input");assert.deepEqual(pending.missing,["period"]);assert.equal(f.writes(),0);
  const saved=await f.answer(pending,"2027");assert.equal(saved.status,"succeeded");assert.equal(saved.result?.name,"Regional growth");assert.equal(f.writes(),1);assert.equal((await f.store.getPlan(f.ws,saved.result!.id))?.status,"draft");
  const checked=await directCreation(f.ctx,{action:"check",requestId:saved.requestId},f.deps);assert.equal(checked.result?.id,saved.result?.id);assert.equal(f.writes(),1);
});
test("strategy edits, drafts, cancellation and analysis have distinct original business effects",async()=>{
  const f=fixture(), before=await f.store.getPlan(f.ws,f.draft);
  const draft=await f.start("战略 STR-2026-01 的目标改为 Focus retail，先不保存");assert.equal(draft.status,"draft");assert.equal(f.writes(),0);
  const saved=await f.answer(draft,"保存");assert.equal(saved.status,"succeeded");assert.equal((await f.store.getPlan(f.ws,f.draft))?.objective,"Focus retail");
  const analysis=await f.start("分析战略 STR-2026-01");assert.equal(analysis.status,"succeeded");assert.ok(analysis.result?.details?.some(row=>row.key==="objective"&&row.value==="Focus retail"));
  const pending=await f.start("战略 STR-2026-01 的名称改为 Changed，先不保存");const cancelled=await f.answer(pending,"取消");assert.equal(cancelled.status,"cancelled");assert.equal((await f.store.getPlan(f.ws,f.draft))?.name,before?.name);
});
test("publication and discard call exact-version native rules without synonymous confirmation",async()=>{
  const f=fixture(), published=await f.start("发布战略 STR-2026-01");assert.equal(published.status,"succeeded");assert.equal(published.answers.length,0);assert.equal((await f.store.getPlan(f.ws,f.draft))?.versionNo,1);
  const forbidden=await f.start("战略 STR-2026-01 的目标改为 Hidden change");assert.equal(forbidden.status,"needs_input");assert.equal(forbidden.error,"plan_settled");
  const revised=await f.start("修订战略 STR-2026-02");assert.equal(revised.status,"succeeded");assert.notEqual(revised.result?.id,f.published);assert.equal((await f.store.getPlan(f.ws,revised.result!.id))?.basePlanId,f.published);
});
test("fresh permission and workspace isolation apply to the current operation, not a mode flag",async()=>{
  const f=fixture(), draft=await f.start("战略 STR-2026-01 的目标改为 Changed，先不保存");f.live({...f.ctx,holder:{permissions:new Set()}});
  await assert.rejects(f.answer(draft,"保存"),/creation_denied/);assert.equal((await f.store.getPlan(f.ws,f.draft))?.objective,null);
  for(const extra of [{mode:"autonomous"},{authorized:true},{fields:{objective:"Hidden"}}])await assert.rejects(directCreation(f.ctx,{action:"start",requestId:randomUUID(),text:"战略 STR-2026-01 的目标改为 Explicit",...extra},f.deps),/invalid_creation_/);
});

test("marketing commands preserve the named action, parent facts and required values",()=>{
  for(const [text,key] of [["启动活动 CAM-1","campaign.transition"],["执行项 Invite 的状态改为 done；活动:CAM-1","execution.edit"],["登记信号 Intent；公司:Buyer；摘要:Upgrade；类型:intent；发现日期:2027-01-01","signal.register"],["线索 LEAD-1 的状态改为 qualified","lead.advance"],["转化线索 LEAD-1；需求:Upgrade","lead.convert"]])assert.equal(businessOperationIntent(text!)?.businessOperation.key,key);
  for(const text of ["怎么启动活动 CAM-1","不要删除线索 LEAD-1","原文:升级信号 123","启动活动CAM-1然后删除客户ACC-1"])assert.equal(businessOperationIntent(text),null);
});

test("management respects draft-only language and an explicitly empty nullable field",async()=>{
  const f=fixture();
  for(const suffix of ["先别提交","，不要提交","，别提交","，只要草稿","，wait for me"]){const state=await f.start("战略 STR-2026-01 的目标改为 Revised"+suffix);assert.equal(state.status,"draft");assert.equal(state.fields.objective,"Revised");}
  assert.equal(f.writes(),0);
  const clear=await f.start("战略 STR-2026-01 的目标改为，先不保存");const saved=await f.answer(clear,"保存",{objective:""});assert.equal(saved.status,"succeeded");assert.equal((await f.store.getPlan(f.ws,f.draft))?.objective,null);
});

test("explicit clear remains a short named edit, while required values still need a replacement",()=>{
  for(const [text,key,field] of [
    ["清空拜访 QA-U03-20261230-拜访(非真实) 的地点","visit.edit","location"],
    ["清空客户 ACC-1 的官网","account.edit","website"],
    ["清空线索 LEAD-1 的需求摘要","lead.edit","summary"],
    ["清空合同 HT-1 的金额","contract.edit","totalAmount"],
  ] as const){
    const intent=directBusinessIntent(text);assert.ok(intent?.businessOperation,text);assert.equal(intent.businessOperation.key,key);assert.equal(intent.fields?.[field],"");
    const state=creationReady({...intent,ruleVersion:DIRECT_CREATION_RULE,taskId:randomUUID(),sources:[],requestId:randomUUID(),revision:1,command:text,status:"draft",answers:[],missing:[],fields:{...intent.fields,targetId:randomUUID()}});
    assert.equal(state.status,"ready",text);assert.deepEqual(state.missing,[]);
    assert.equal(businessOperationIntent(text+"，先不保存")?.perform,false);
    for(const prefix of ["不要","如何","原文:"])assert.equal(businessOperationIntent(prefix+text),null);
  }
  const intent=directBusinessIntent("清空客户 ACC-1 的名称");assert.ok(intent?.businessOperation);
  const state=creationReady({...intent,ruleVersion:DIRECT_CREATION_RULE,taskId:randomUUID(),sources:[],requestId:randomUUID(),revision:1,command:"clear required name",status:"draft",answers:[],missing:[],fields:{...intent.fields,targetId:randomUUID()}});
  assert.equal(state.status,"needs_input");assert.deepEqual(state.missing,["name"]);
  assert.equal(businessOperationIntent("清空拜访 QA 的地点然后删除客户 ACC-1"),null);
  for(const text of ["清空发布战略 STR-1 的目标","清空新建战略草稿 QA 的目标；周期:2027"])assert.equal(businessOperationIntent(text),null);
  for(const text of ["清空拜访 的","清空的地点","清空","清空"+"x".repeat(3900)])assert.equal(businessOperationIntent(text),null);
  const parent=directBusinessIntent("清空联系人 QA 的职务；客户:ACC-1");assert.equal(parent?.fields?.companyName,"ACC-1");assert.equal(parent?.fields?.title,"");
  assert.equal(directBusinessIntent("清空拜访 QA的回访 的地点")?.fields?.targetRef,"QA的回访");
});

test("recovered forecast receipts open their original period and authorized reporting scope",async()=>{
  const f=fixture(),session={workspaceId:f.ws,user:{sub:"alice"},authz:f.ctx.holder,entitlement:f.ctx.entitlement,scope:{kind:"workspace"}} as unknown as AppSession;
  for(const [scope,expected] of [
    [{scopeType:"workspace",territoryId:null,ownerSub:null},"workspace"],
    [{scopeType:"owner",territoryId:null,ownerSub:"alice"},"owner:alice"],
    [{scopeType:"territory",territoryId:randomUUID(),ownerSub:null},null],
  ] as const){
    const receipt:CreationResult={kind:"forecast",id:randomUUID(),name:"Y2027",number:"Y2027",href:"/forecast",operation:"forecast.prepare",reportingScope:scope};
    const result=await readPlanningOperationResult(session,receipt);assert.ok(result);
    const link=new URL(result.href,"https://example.test");assert.equal(link.pathname,"/attainment");assert.equal(link.searchParams.get("period"),"Y2027");assert.equal(link.searchParams.get("view"),"review");assert.equal(link.searchParams.get("scope"),expected??`territory:${scope.territoryId}`);
    assert.deepEqual(result.reportingScope,receipt.reportingScope);assert.equal(receipt.href,"/forecast");
    assert.equal(await readPlanningOperationResult({...session,authz:{...session.authz,permissions:new Set()}},receipt),null);
  }
});
