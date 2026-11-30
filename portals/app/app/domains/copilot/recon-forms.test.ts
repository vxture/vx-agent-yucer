import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { randomUUID } from "node:crypto";
import type { AppSession } from "../../(app)/lib/session";
import { PERM_CODES } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { InMemoryAuthzStore, setAuthzStore } from "../../authz/store";
import { InMemoryAccountStore } from "../account/store";
import { InMemorySignalStore } from "../signal/store";
import { InMemoryStrategyStore, type CampaignRecord } from "../strategy/store";
import { setStrategyStore, setCatalogStore } from "../shared/registry";
import { InMemoryCatalogStore } from "../catalog/store";
import { businessBindings, businessRecords } from "../../api/copilot/tasks/business";
import { formReviewCatalog } from "../../api/copilot/tasks/form-review";
import { readTaskSource } from "../../api/copilot/tasks/context";
import { mergeForm, fieldsFor, formHref } from "./lib/business-form";
import { writeBusinessForm } from "./execution-domain";
import { routePageContext, isTaskPageContext } from "./lib/page-context";
import type { TaskBundle } from "./task-store";

afterEach(()=>{setAuthzStore(null);setStrategyStore(null);setCatalogStore(null);});
function fixture() {
  const workspaceId=randomUUID(),campaignId=randomUUID(),signalId=randomUUID(),executionId=randomUUID();
  const strategy=new InMemoryStrategyStore(),signal=new InMemorySignalStore(),account=new InMemoryAccountStore(),members=new InMemoryAuthzStore();
  members.seed(workspaceId,"alice",["sales_leader"]);
  setAuthzStore(members);setStrategyStore(strategy);setCatalogStore(new InMemoryCatalogStore());
  const campaign:CampaignRecord={id:campaignId,workspaceId,campaignNo:"CAM-001",name:"Industry exchange",status:"running",planId:null,segmentId:null,channel:"Forum",budgetAmount:{amount:10000,currency:"CNY"},currency:"CNY",ownerSub:"alice",startsAt:new Date("2026-11-01"),endsAt:new Date("2026-12-01")};
  strategy.seed({campaigns:[campaign],executions:[{id:executionId,workspaceId,campaignId,title:"Send invitation",actionType:"outreach",assigneeSub:"alice",dueAt:new Date("2026-11-30"),status:"pending"}]});
  signal.seed({signals:[{id:signalId,workspaceId,source:"manual",sourceRef:"fact",signalType:"intent",subject:"New facility",payload:{summary:"Source evidence"},detectedAt:new Date(),accountId:null,score:null,status:"new",targeting:null}]});
  const session={workspaceId,user:{sub:"alice"},scope:{kind:"workspace"},authz:{permissions:new Set(PERM_CODES)},entitlement:{...EMPTY_ENTITLEMENT,workspace_id:workspaceId,product:"yucer",tier:"enterprise"},stores:{signal:()=>signal,account:()=>account}} as unknown as AppSession;
  const bindings=businessBindings(session,o=>readTaskSource(session,o));
  return {session,bindings,strategy,signal,account,campaign,campaignId,executionId,signalId};
}
test("recon page contexts carry focus, filters, selection and native form metadata",()=>{
  for(const [path,search,kind] of [["/signal","focus=","signal"],["/lead/new","id=","lead"],["/campaign/create","id=","campaign"],["/campaign/new","execution=","execution"]]){
    const id=randomUUID(),context=routePageContext(path!,`?${search}${id}&query=facility`)!;
    assert.equal(context.object?.kind,kind);assert.equal(context.object?.id,id);assert.equal(context.filters?.query,"facility");assert.equal(isTaskPageContext(context),true);
  }
  const ctx=routePageContext("/campaign/new")!;
  assert.ok(isTaskPageContext({...ctx,form:{module:"execution",fields:["title","dueAt"],dirty:true}}));
  assert.equal(isTaskPageContext({...ctx,form:{module:"lead",fields:["subject"],dirty:true}}),false);
});
test("private recon drafts protect human edits and refuse state/attribution injection",()=>{
  const human=mergeForm(null,"lead",null,{subject:"Human demand"},true);
  assert.equal(mergeForm(human,"lead",null,{subject:"Model overwrite",summary:"Evidence"}).fields.subject,"Human demand");
  for(const [module,fields] of [["campaign",{status:"running"}],["lead",{signalId:randomUUID()}],["lead",{score:99}],["execution",{dueAt:"2026-02-30"}],["campaign",{budgetAmount:-1}],["lead",{accountId:"ACC-1"}] ] as const)assert.throws(()=>fieldsFor(module,fields));
  assert.match(formHref(mergeForm(null,"execution",randomUUID(),{campaignId:randomUUID()}),randomUUID(),"action"),/^\/campaign\/new\?.*execution=/);
});
test("signal evidence and execution reads obey permission, tier and workspace gates",async()=>{
  const f=fixture();
  const evidence=await f.bindings.query({kind:"signal",id:f.signalId,fields:["payload.summary"]});
  assert.equal((evidence.records[0]!.record as Record<string,unknown>)["payload.summary"],"Source evidence");
  assert.equal((await f.bindings.query({kind:"execution",id:f.executionId})).returnedCount,1);
  assert.ok(await readTaskSource(f.session,{kind:"execution",id:f.executionId}));
  const foreign={...f.session,workspaceId:randomUUID()};assert.equal((await businessRecords(foreign,"signal")).length,0);
  f.session.authz={...f.session.authz,permissions:new Set()};
  for(const kind of ["signal","execution"])await assert.rejects(businessRecords(f.session,kind));
  await assert.rejects(f.bindings.contract("lead"),/permission_denied/);
  f.session.authz={...f.session.authz,permissions:new Set(PERM_CODES)};f.session.entitlement={...f.session.entitlement,tier:"starter"};
  await assert.rejects(businessRecords(f.session,"execution"));
});
test("preparation normalizes existing fields without writing and rejects changed anchors",async()=>{
  const f=fixture();
  const prepared=await f.bindings.prepare(mergeForm(null,"campaign",f.campaignId,{name:"Updated"}));
  assert.equal(prepared.baseline!.budgetAmount,10000);assert.equal(prepared.baseline!.startsAt,"2026-11-01");
  assert.equal((await f.strategy.getCampaign(f.session.workspaceId,f.campaignId))!.name,"Industry exchange");
  await assert.rejects(f.bindings.prepare(mergeForm(null,"campaign",f.campaignId,{campaignNo:"DIFFERENT"})),/invalid_form_relation/);
  await assert.rejects(f.bindings.prepare(mergeForm(null,"execution",f.executionId,{campaignId:randomUUID()})),/invalid_form_relation/);
  const incomplete=await f.bindings.prepare(mergeForm(null,"lead",null,{companyName:"Company"}));
  await assert.rejects(writeBusinessForm(f.session,incomplete,"save",randomUUID()),/invalid_form_fields/);
  await assert.rejects(f.bindings.prepare(mergeForm(null,"lead",null,{companyName:"Company",subject:"Need",ownerSub:"departed"})),/invalid_form_owner/);
  await assert.rejects(f.bindings.prepare(mergeForm(null,"lead",null,{companyName:"Company",subject:"Need",contactId:randomUUID()})),/invalid_form_relation/);
});
test("confirmed recon writes use native services, preserve omitted values and reject terminal edits",async()=>{
  const f=fixture();
  const form=await f.bindings.prepare(mergeForm(null,"campaign",f.campaignId,{name:"Reviewed exchange"}));
  await writeBusinessForm(f.session,form,"save",randomUUID());
  const edited=(await f.strategy.getCampaign(f.session.workspaceId,f.campaignId))!;
  assert.equal(edited.name,"Reviewed exchange");assert.equal(edited.budgetAmount?.amount,10000);assert.equal(edited.status,"running");
  const action=await f.bindings.prepare(mergeForm(null,"execution",f.executionId,{status:"done"}));
  await writeBusinessForm(f.session,action,"save",randomUUID());
  assert.equal((await f.strategy.listExecutions(f.session.workspaceId,f.campaignId))[0]!.status,"done");
  const leadForm=await f.bindings.prepare(mergeForm(null,"lead",null,{companyName:"North Systems",subject:"Facility design",campaignId:f.campaignId,ownerSub:"alice"}));
  const lead=await writeBusinessForm(f.session,leadForm,"save",randomUUID());
  assert.equal((await f.signal.getLead(f.session.workspaceId,lead.id))!.campaignId,f.campaignId);
  assert.equal((await f.signal.getLead(f.session.workspaceId,lead.id))!.signalId,null);
  await assert.rejects(writeBusinessForm(f.session,form,"publish",randomUUID()),/operation_not_registered/);
  f.strategy.seed({campaigns:[{...edited,status:"cancelled"}]});
  await assert.rejects(writeBusinessForm(f.session,action,"save",randomUUID()),/campaign_completed/);
  f.session.authz={...f.session.authz,permissions:new Set()};await assert.rejects(writeBusinessForm(f.session,form,"save",randomUUID()),/permission_denied/);
});
test("review resolves active contacts per form and keeps unavailable references unreadable",async()=>{
  const f=fixture(),accountId=randomUUID(),contactId=randomUUID();
  f.account.seed({accounts:[{id:accountId,workspaceId:f.session.workspaceId,accountNo:"ACC-1",name:"North Systems",ownerSub:"alice",tier:"standard",status:"active"} as never],contacts:[{id:contactId,workspaceId:f.session.workspaceId,accountId,name:"Casey",status:"active"} as never]});
  const form=mergeForm(null,"lead",null,{accountId,contactId,subject:"Demand",companyName:"North Systems"});
  const catalog=await formReviewCatalog(f.session,{drafts:[{key:"lead",contractVersion:"business-form/1",text:JSON.stringify(form)}]} as TaskBundle);
  assert.equal(catalog.lead!.labels[accountId],"North Systems");assert.equal(catalog.lead!.labels[contactId],"Casey");
  assert.equal(catalog.lead!.options.contacts?.length,1);
});
