import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { scopeAccountStore, scopePipelineStore, scopeSignalStore } from "../../authz/scoped-stores";
import type { DataScope } from "../../authz/scope";
import { PERM_CODES } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import type { AppSession } from "../../(app)/lib/session";
import { getPrismaClient } from "../../lib/db";
import { getAccountStore, getPipelineStore, getSignalStore, getStrategyStore, getPlanningStore, getDeliveryStore, getFieldStore, getVisitStore, getCatalogStore } from "../shared/registry";
import { directCreation, type DirectCreationDeps } from "./direct-creation-service";
import { PrismaDirectCreationStore } from "./direct-creation-prisma-store";
import { resolveReferenceCreation } from "./reference-creation-domain";
import { writeDirectCreation, readDirectCreationResult } from "./direct-creation-domain";
import { runDirectBusinessRequest } from "../../api/copilot/create/run";
import { readTaskSource } from "../../api/copilot/tasks/context";
import { creationSourceObject, type DirectCreation } from "./lib/direct-creation";

const url=process.env.DATABASE_URL;
test("explicit management tools commit through the original service role and request receipt",{skip:url?false:"no DATABASE_URL"},async t=>{
  const admin=new Client({connectionString:process.env.TEST_ADMIN_DATABASE_URL??url});await admin.connect();
  const service=new URL(url!);service.username="yucer_svc";service.password="";process.env.DATABASE_URL=service.href;
  const db=await getPrismaClient(),ws=randomUUID(),foreign=randomUUID(),store=new PrismaDirectCreationStore();
  const ctx={workspaceId:ws,sub:"alice",holder:{permissions:new Set(PERM_CODES)},entitlement:{...EMPTY_ENTITLEMENT,workspace_id:ws,product:"yucer",tier:"business" as const}};
  let live=ctx,rollback=false,preparations=0;let dataScope:DataScope={kind:"workspace"};
  const session=()=>({workspaceId:live.workspaceId,user:{sub:live.sub},authz:live.holder,entitlement:live.entitlement,scope:dataScope,stores:{account:()=>scopeAccountStore(getAccountStore(),dataScope),pipeline:()=>scopePipelineStore(getPipelineStore(),dataScope,live.sub),signal:()=>scopeSignalStore(getSignalStore(),dataScope)}} as unknown as AppSession);
  const deps:DirectCreationDeps={store,prepare:async()=>{preparations++;assert.fail("no preparation or model");},refresh:async()=>live,resolve:state=>resolveReferenceCreation(session(),state),result:result=>readDirectCreationResult(session(),result),write:async state=>{
    const before=state.businessOperation?.key==="target.delete"?await readTaskSource(session(),{kind:"sales_target",id:state.fields.targetId!}):null;
    const saved=await writeDirectCreation(session(),state);if("issue" in saved)return saved;if(rollback)throw Error("qa_receipt_failure");
    if(state.businessOperation)return saved;
    const source=saved.result.removed?before:await readTaskSource(session(),creationSourceObject(saved.result));assert.ok(source);return {result:{...saved.result,version:source.version}};
  }};
  const start=(text:string,id:string=randomUUID())=>directCreation(live,{action:"start",requestId:id,text},deps);
  const answer=(state:DirectCreation,text:string,fields?:Record<string,string>)=>directCreation(live,{action:"answer",requestId:state.requestId,revision:state.revision,text,...(fields?{fields}:{})},deps);
  const tasks:DirectCreation[]=[];
  try {
    for(const id of [ws,foreign])await admin.query("INSERT INTO local_authz.member(workspace_id,sub,status) VALUES($1,'alice','active'),($1,'bob','active')",[id]);
    const role=(await db.$queryRaw<Array<{current_user:string;rolsuper:boolean;rolbypassrls:boolean}>>`SELECT current_user,rolsuper,rolbypassrls FROM pg_roles WHERE rolname=current_user`)[0]!;assert.equal(role.current_user,"yucer_svc");assert.equal(role.rolsuper,false);assert.equal(role.rolbypassrls,false);
    await t.test("strategy create, content edit and publication are real, exact and do not ask a second operation permission",async()=>{
      const pending=await start("新建战略草稿 Regional growth");assert.deepEqual(pending.missing,["period"]);
      const created=await answer(pending,"2027");tasks.push(created);assert.equal(created.status,"succeeded");assert.equal(created.answers.length,1);
      const plan=(await getStrategyStore().getPlan(ws,created.result!.id))!;assert.equal(plan.status,"draft");
      const edited=await start(`战略 ${plan.planNo} 的目标改为 Grow retail`);assert.equal(edited.status,"succeeded");assert.equal((await getStrategyStore().getPlan(ws,plan.id))?.objective,"Grow retail");
      const published=await start(`发布战略 ${plan.planNo}`);assert.equal(published.status,"succeeded");assert.equal(published.answers.length,0);assert.equal((await getStrategyStore().getPlan(ws,plan.id))?.versionNo,1);
      const revised=await start(`修订战略 ${plan.planNo}`);assert.equal(revised.status,"succeeded");assert.notEqual(revised.result?.id,plan.id);assert.equal((await getStrategyStore().getPlan(ws,revised.result!.id))?.basePlanId,plan.id);
      const reviewed=await start(`分析战略 ${plan.planNo}`);assert.equal(reviewed.status,"needs_input");assert.equal(reviewed.choices?.targetId?.length,2);
      const selected=await answer(reviewed,"选择",{targetId:revised.result!.id});assert.equal(selected.status,"succeeded");assert.ok(selected.result?.details);
      const discard=await start(`放弃战略草稿 ${plan.planNo}`);assert.equal(discard.status,"needs_input");const discarded=await answer(discard,"选择",{targetId:revised.result!.id});assert.equal(discarded.status,"succeeded");assert.equal((await getStrategyStore().getPlan(ws,revised.result!.id))?.status,"archived");
    });
    await t.test("target create/update/delete use actual target identity and preserve scope and currency",async()=>{
      const created=await start("新增销售目标；周期:2026；指标:revenue；范围:workspace；数值:100；币种:CNY");assert.equal(created.status,"succeeded",JSON.stringify(created));
      const record=(await getPlanningStore().getTarget(ws,created.result!.id))!;assert.equal(record.targetValue.amount,100);
      const changed=await start("销售目标 2026 的数值改为 120");assert.equal(changed.status,"succeeded",JSON.stringify(changed));
      assert.deepEqual(await getPlanningStore().getTarget(ws,record.id),{...record,targetValue:{...record.targetValue,amount:120}});
      const removed=await start("删除销售目标 2026");assert.equal(removed.status,"succeeded");assert.equal(removed.result?.removed,true);assert.equal(await getPlanningStore().getTarget(ws,record.id),null);
      const checked=await directCreation(ctx,{action:"check",requestId:removed.requestId},deps);assert.equal(checked.result?.removed,true);
    });
    await t.test("annual planning saves a useful draft and edits one company target before publishing the exact draft",async()=>{
      const created=await start("新建销售规划草稿 2027");assert.equal(created.status,"succeeded",JSON.stringify(created));
      const changed=await start("调整销售规划 2027；周期:2027；指标:revenue；数值:100");assert.equal(changed.status,"succeeded",JSON.stringify(changed));
      const held=await start("发布销售规划 2027；原因:Approved annual goal");assert.equal(held.status,"needs_input");assert.equal(held.error,"allocation_note_required");
      const released=await answer(held,"Company target intentionally remains unallocated");assert.equal(released.status,"succeeded",JSON.stringify(released));
      const replay=await start(released.command,released.requestId);assert.deepEqual(replay.result,released.result);
    });
    await t.test("forecast uses original scoped totals and target basis; one submission has one immutable snapshot",async()=>{
      const prepared=await start("准备销售预测 2027；范围:workspace");assert.equal(prepared.status,"succeeded",JSON.stringify(prepared));assert.ok(prepared.result?.details?.some(row=>row.key==="closedAmount"&&row.value===0));
      assert.equal(prepared.result?.href,"/attainment?period=Y2027&scope=workspace&view=review");
      const submitted=await start("报送销售预测 2027；范围:workspace");assert.equal(submitted.status,"succeeded",JSON.stringify(submitted));
      const snapshots=await getPipelineStore().listForecastSnapshots(ws,{period:"Y2027",scopeType:"workspace"});assert.equal(snapshots.length,1);assert.equal(snapshots[0]?.id,submitted.requestId);
      const replay=await start(submitted.command,submitted.requestId);assert.deepEqual(replay.result,submitted.result);assert.equal((await getPipelineStore().listForecastSnapshots(ws,{period:"Y2027",scopeType:"workspace"})).length,1);
    });
    await t.test("campaign start asks for the missing date only; execution edits and completion retain original lifecycle",async()=>{
      const { createCampaign, upsertExecution } = await import("../strategy/service");
      const c={workspaceId:ws,sub:ctx.sub,holder:ctx.holder,entitlement:ctx.entitlement,store:getStrategyStore()};
      const created=await createCampaign(c,{campaignNo:"CAM-U06-1",name:"U06 Event",planId:null,segmentId:null,channel:"event",budgetAmount:100,currency:"CNY",ownerSub:null,startsAt:null,endsAt:null});assert.ok(created.ok);if(!created.ok)return;
      const renamed=await start("\u6d3b\u52a8 CAM-U06-1 \u7684\u540d\u79f0\u6539\u4e3a U06 Event revised");assert.equal(renamed.status,"succeeded",JSON.stringify(renamed));
      assert.equal(renamed.result?.name,"U06 Event revised");assert.equal((await c.store.getCampaign(ws,created.value.id))?.name,renamed.result?.name);
      const restored=await directCreation(ctx,{action:"check",requestId:renamed.requestId},deps);assert.equal(restored.result?.name,renamed.result?.name);
      const pending=await start("启动活动 CAM-U06-1");assert.equal(pending.error,"start_required",JSON.stringify(pending));assert.deepEqual(pending.missing,["startsAt"]);
      const running=await answer(pending,"2027-01-02");assert.equal(running.status,"succeeded",JSON.stringify(running));assert.equal((await c.store.getCampaign(ws,created.value.id))?.status,"running");
      const budget=await start("\u6d3b\u52a8 CAM-U06-1 \u7684\u9884\u7b97\u6539\u4e3a 120");assert.equal(budget.status,"succeeded",JSON.stringify(budget));assert.equal(budget.result?.name,"U06 Event revised");
      const invalidWindow=await start("\u6d3b\u52a8 CAM-U06-1 \u7684\u7ed3\u675f\u65e5\u671f\u6539\u4e3a 2027-01-01");assert.equal(invalidWindow.status,"needs_input");assert.equal(invalidWindow.error,"window_inverted");assert.equal(invalidWindow.result,undefined);
      assert.equal((await c.store.getCampaign(ws,created.value.id))?.endsAt,null);assert.equal((await c.store.getCampaign(ws,created.value.id))?.budgetAmount?.amount,120);
      const item=await upsertExecution(c,created.value.id,{title:"Invite buyers",actionType:"outreach",assigneeSub:null,dueAt:null,status:"pending"});assert.ok(item.ok);if(!item.ok)return;
      const edit=await start("执行项 Invite buyers 的状态改为 done；活动:CAM-U06-1");assert.equal(edit.status,"succeeded",JSON.stringify(edit));
      const report=await start("分析活动 CAM-U06-1");assert.equal(report.status,"succeeded",JSON.stringify(report));assert.ok(report.result?.details?.some(row=>row.key==="executionDone"&&row.value===1));
      const done=await start("完成活动 CAM-U06-1");assert.equal(done.status,"succeeded",JSON.stringify(done));
      const refused=await start("删除执行项 Invite buyers；活动:CAM-U06-1");assert.equal(refused.status,"needs_input");assert.equal((await c.store.listExecutions(ws,created.value.id)).length,1);
    });
    await t.test("signal registration, score, promotion and lead conversion use real identities and one atomic native conversion",async()=>{
      const { createAccount }=await import("../account/service");
      const a=await createAccount({workspaceId:ws,sub:ctx.sub,holder:ctx.holder,entitlement:ctx.entitlement,store:getAccountStore()},{name:"U06 Buyer",region:null,province:null,industryId:null,segmentId:null,customerTypeId:null,customerSizeId:null,customerNatureId:null,creditCode:null,website:null,employeeCount:null});assert.ok(a.ok);
      const signal=await start(`登记信号 U06 Buying intent；公司:U06 Buyer；摘要:Replace inventory system；类型:intent；发现日期:${new Date().toISOString().slice(0,10)}`);assert.equal(signal.status,"succeeded",JSON.stringify(signal));
      const scored=await start(`评分信号 ${signal.result!.id}`);assert.equal(scored.status,"succeeded",JSON.stringify(scored));
      const matched=await start(`关联信号 ${signal.result!.id}；公司:U06 Buyer`);assert.equal(matched.status,"succeeded",JSON.stringify(matched));
      const lead=await start(`升级信号 ${signal.result!.id}`);assert.equal(lead.status,"succeeded",JSON.stringify(lead));assert.equal(lead.result?.kind,"lead");
      const changed=await start(`线索 ${lead.result!.number} 的需求摘要改为 Buy replacement`);assert.equal(changed.status,"succeeded",JSON.stringify(changed));
      const advance=await start(`推进线索 ${lead.result!.number}；状态:qualified`);assert.equal(advance.status,"succeeded",JSON.stringify(advance));
      const converted=await start(`转化线索 ${lead.result!.number}；需求:Replace inventory`);assert.equal(converted.status,"succeeded",JSON.stringify(converted));assert.equal(converted.result?.kind,"opportunity");
      const original=await getSignalStore().getLead(ws,lead.result!.id);assert.equal(original?.convertedOpportunityId,converted.result!.id);
      assert.deepEqual((await start(converted.command,converted.requestId)).result,converted.result);
    });
    await t.test("customer edits, contact edits and real follow-up commitments preserve unrelated facts",async()=>{
      const a=(await getAccountStore().listAccounts(ws)).find(row=>row.name==="U06 Buyer")!;assert.ok(a);
      const before=await getAccountStore().getAccount(ws,a.id);
      const changed=await start(`客户 ${a.accountNo} 的官网改为 https://example.com`);assert.equal(changed.status,"succeeded",JSON.stringify(changed));
      assert.equal((await getAccountStore().getAccount(ws,a.id))?.website,"https://example.com");assert.equal((await getAccountStore().getAccount(ws,a.id))?.ownerSub,before?.ownerSub);
      const {upsertContact}=await import("../account/service");
      const person=await upsertContact({workspaceId:ws,sub:ctx.sub,holder:ctx.holder,entitlement:ctx.entitlement,store:getAccountStore()},a.id,{name:"Buyer Person",title:"Director",department:"IT",email:null,mobile:null,wechat:null,status:"active"});assert.ok(person.ok);if(!person.ok)return;
      const contact=await start(`联系人 Buyer Person 的邮箱改为 buyer@example.com；客户:${a.accountNo}`);assert.equal(contact.status,"succeeded",JSON.stringify(contact));
      const current=(await getAccountStore().listContacts(ws,a.id)).find(p=>p.id===person.value.id)!;assert.equal(current.email,"buyer@example.com");assert.equal(current.title,"Director");
      const at=new Date(Date.now()-60000).toISOString();
      const follow=await start(`记录客户跟进 ${a.accountNo}；原文:Buyer confirmed delivery；发生时间:${at}；渠道:phone`);assert.equal(follow.status,"succeeded",JSON.stringify(follow));
      const note=(await getFieldStore().listInteractions(ws,{accountId:a.id}))[0]!;assert.equal(note.rawNote,"Buyer confirmed delivery");
      const promise=await start(`登记客户约定 ${a.accountNo}；内容:Send proposal；截止时间:2027-01-15T12:00:00Z；方向:we_owe`);assert.equal(promise.status,"succeeded",JSON.stringify(promise));
      const held=await start(`认定客户约定 ${a.accountNo}；约定:Send proposal；状态:met`);assert.deepEqual(held.missing,["interactionId"]);
      const met=await answer(held,note.id);assert.equal(met.status,"succeeded",JSON.stringify(met));assert.equal((await getFieldStore().listCommitments(ws,{accountId:a.id}))[0]?.status,"met");
      const health=await start(`重算客户健康度 ${a.accountNo}`);assert.equal(health.status,"succeeded",JSON.stringify(health));
      const refused=await start(`删除客户 ${a.accountNo}`);assert.equal(refused.status,"needs_input");assert.equal(refused.error,"account_not_empty");
    });
    await t.test("compound customer facts and designation share the actual service-role receipt transaction", async () => {
      const row = (await getAccountStore().listAccounts(ws)).find(row => row.name === "U06 Buyer")!;
      const saved = await start(`客户 ${row.accountNo} 的级别改为关键级，省份填写为陕西省`);
      assert.equal(saved.status, "succeeded", JSON.stringify(saved));
      assert.equal(saved.answers.length, 0); assert.equal(saved.result?.changes?.length, 2);
      const after = await getAccountStore().getAccount(ws, row.id);
      assert.equal(after?.tier, "key"); assert.equal(after?.province, "陕西省"); assert.equal(after?.website, row.website);
      assert.deepEqual((await start(saved.command, saved.requestId)).result, saved.result);
      const bad = await start(`客户 ${row.accountNo} 的级别改为普通级，省份填写为不存在省`);
      assert.equal(bad.status, "needs_input"); assert.equal(bad.error, "province_unknown");
      assert.deepEqual(await getAccountStore().getAccount(ws, row.id), after);
      rollback = true;
      try { await assert.rejects(start(`客户 ${row.accountNo} 的级别改为普通级，省份填写为北京市`), /qa_receipt_failure/); }
      finally { rollback = false; }
      assert.deepEqual(await getAccountStore().getAccount(ws, row.id), after);
      const current = await directCreation(live, { action: "start", requestId: randomUUID(), text: "把当前客户的级别改为普通级，省份填写为北京市", target: { kind: "account", id: row.id } }, deps);
      assert.equal(current.status, "succeeded", JSON.stringify(current));
      assert.equal((await getAccountStore().getAccount(ws, row.id))?.province, "北京市");
      const invalidCount = await start(`客户 ${row.accountNo} 的员工人数改为2.5，省份填写为北京市`);
      assert.equal(invalidCount.status, "needs_input"); assert.equal(invalidCount.error, "employee_count_invalid");
      assert.equal((await getAccountStore().getAccount(ws, row.id))?.province, "北京市");
      const basicFields = await start(`客户 ${row.accountNo} 的名称改为U06 Buyer，员工人数改为40`);
      assert.equal(basicFields.status, "succeeded", JSON.stringify(basicFields));
      assert.equal((await getAccountStore().getAccount(ws, row.id))?.employeeCount, 40);
      const strategic = await start(`客户 ${row.accountNo} 的级别改为战略级，周期填写为2029，经营目标金额填写为100000，回访天数填写为30，执行天数填写为7`);
      assert.equal(strategic.status, "succeeded", JSON.stringify(strategic));
      assert.equal((await getAccountStore().getAccountPlanForPeriod(ws, row.id, "2029"))?.targetAmount, 100000);
      const liveSession = session();
      const input = { action: "start", requestId: randomUUID(), text: "把当前客户的级别改为关键级，省份填写为陕西省", target: { kind: "account", id: row.id } };
      const native = await runDirectBusinessRequest(liveSession, input, AbortSignal.timeout(5000), async () => liveSession);
      assert.equal(native.status, "succeeded", JSON.stringify(native));
      assert.equal(native.result?.changes?.length, 2);
      assert.deepEqual((await runDirectBusinessRequest(liveSession, input, AbortSignal.timeout(5000), async () => liveSession)).result, native.result);
      assert.equal((await getAccountStore().getAccount(ws, row.id))?.province, "陕西省");
      const deniedSession = { ...liveSession, authz: { ...liveSession.authz, permissions: new Set<never>() } };
      await assert.rejects(runDirectBusinessRequest(liveSession, { ...input, requestId: randomUUID() }, AbortSignal.timeout(5000), async () => deniedSession), /creation_denied/);

    });
    await t.test("opportunity terms, buying role, evidence and competition have separate native effects",async()=>{
      const opp=(await getPipelineStore().listOpportunities(ws,{}))[0]!;assert.ok(opp);const before=await getPipelineStore().getOpportunity(ws,opp.id);
      const amount=await start(`商机 ${opp.opportunityNo} 的金额改为 300`);assert.equal(amount.status,"succeeded",JSON.stringify(amount));assert.equal((await getPipelineStore().getOpportunity(ws,opp.id))?.amount?.amount,300);assert.equal((await getPipelineStore().getOpportunity(ws,opp.id))?.stage,before?.stage);
      const role=await start(`设置采购角色 ${opp.opportunityNo}；联系人:Buyer Person；角色:technical；影响力:80`);assert.equal(role.status,"succeeded",JSON.stringify(role));
      const evidence=await start(`登记商机证据 ${opp.opportunityNo}；槽位:pain；内容:Inventory delays confirmed`);assert.equal(evidence.status,"succeeded",JSON.stringify(evidence));
      const competitor=await start(`登记商机竞争 ${opp.opportunityNo}；对手:Known rival`);assert.equal(competitor.status,"succeeded",JSON.stringify(competitor));
      const criterion=await start(`登记决策标准 ${opp.opportunityNo}；内容:Implementation speed`);assert.equal(criterion.status,"succeeded",JSON.stringify(criterion));
      assert.equal((await getPipelineStore().getOpportunity(ws,opp.id))?.status,"open");
    });
    await t.test("visit confirmation, feedback, action and action result retain exact original revisions",async()=>{
      const a=(await getAccountStore().listAccounts(ws)).find(row=>row.name==="U06 Buyer")!,person=(await getAccountStore().listContacts(ws,a.id))[0]!;
      const {createVisit}=await import("../account/visit-service");
      const created=await createVisit({workspaceId:ws,sub:ctx.sub,holder:ctx.holder,entitlement:ctx.entitlement,store:getVisitStore(),accountStore:getAccountStore(),pipelineStore:getPipelineStore(),fieldStore:getFieldStore()},{requestId:randomUUID(),accountId:a.id,subject:"U06 Visit",plan:{schemaVersion:1,opportunityIds:[],goals:[{id:randomUUID(),text:"Understand rollout",opportunityId:null,expectation:"full",expectedResult:"Agree scope"}],attendees:[{contactId:person.id,externalName:null,roleAtTime:null}],plannedAt:"2027-01-03T10:00:00+08:00",timeZone:"Asia/Shanghai",durationMinutes:60,mode:"solo",partners:[],location:null}});assert.ok(created.ok);if(!created.ok)return;
      const no=created.value.visit.visitNo;
      const edited=await start(`拜访 ${no} 的地点改为 Customer office`);assert.equal(edited.status,"succeeded",JSON.stringify(edited));
      const cleared=await start(`清空拜访 ${no} 的地点`);assert.equal(cleared.status,"succeeded",JSON.stringify(cleared));assert.equal(cleared.answers.length,0);
      const clearedVisit=await getVisitStore().load(ws,created.value.visit.id);assert.ok(clearedVisit);
      assert.equal(clearedVisit.plans.find(plan=>plan.id===clearedVisit.visit.currentPlanId)?.content.location,null);
      const replay=await directCreation(ctx,{action:"check",requestId:cleared.requestId},deps);assert.deepEqual(replay.result,cleared.result);
      const confirmed=await start(`确认拜访计划 ${no}`);assert.equal(confirmed.status,"succeeded",JSON.stringify(confirmed));
      const at=new Date(Date.now()-60000).toISOString();
      const feedback=await start(`记录拜访反馈 ${no}；原文:Agreed rollout scope；发生时间:${at}；渠道:meeting；联系人:Buyer Person`);assert.equal(feedback.status,"succeeded",JSON.stringify(feedback));
      const action=await start(`安排拜访行动 ${no}；内容:Send scope；负责人:me；截止时间:2027-01-10T12:00:00Z`);assert.equal(action.status,"succeeded",JSON.stringify(action));
      const done=await start(`记录拜访行动结果 ${no}；行动:Send scope；结果:Sent；发生时间:${at}`);assert.equal(done.status,"succeeded",JSON.stringify(done));
      const read=await getVisitStore().load(ws,created.value.visit.id);assert.equal(read?.actions[0]?.result?.result,"Sent");assert.equal(read?.feedback.length,1);
    });
    await t.test("contracts, project milestones and collection transitions preserve real commercial history",async()=>{
      const {upsertContract,createProject,upsertMilestone,createInstalment}=await import("../delivery/service");
      const a=(await getAccountStore().listAccounts(ws)).find(row=>row.name==="U06 Buyer")!,c={workspaceId:ws,sub:ctx.sub,holder:ctx.holder,entitlement:ctx.entitlement,store:getDeliveryStore()};
      const contract=await upsertContract(c,{contractNo:"CTR-U06-1",name:"U06 Agreement",accountId:a.id,opportunityId:null,totalAmount:1000,currency:"CNY",termStart:null,termEnd:null,noticeDays:30,status:"draft",signedAt:null});assert.ok(contract.ok);if(!contract.ok)return;
      const edit=await start("合同 CTR-U06-1 的名称改为 U06 Agreement revised");assert.equal(edit.status,"succeeded",JSON.stringify(edit));
      assert.equal(edit.result?.name,"U06 Agreement revised");assert.equal((await getDeliveryStore().getContract(ws,contract.value.id))?.name,edit.result?.name);
      assert.equal((await directCreation(ctx,{action:"check",requestId:edit.requestId},deps)).result?.name,edit.result?.name);
      const invalidNotice=await start("\u5408\u540c CTR-U06-1 \u7684\u901a\u77e5\u5929\u6570\u6539\u4e3a 366");assert.equal(invalidNotice.status,"needs_input");assert.equal(invalidNotice.error,"notice_out_of_range");assert.equal(invalidNotice.result,undefined);
      assert.equal((await getDeliveryStore().getContract(ws,contract.value.id))?.noticeDays,30);
      const project=await createProject(c,{projectNo:"PRJ-U06-1",name:"U06 Delivery",accountId:a.id,opportunityId:null,managerSub:null,contractAmount:1000,currency:"CNY",endsAt:null,engagementType:"one_off"},{accountFound:true});assert.ok(project.ok);if(!project.ok)return;
      const pe=await start("交付项目 PRJ-U06-1 的名称改为 U06 Delivery revised");assert.equal(pe.status,"succeeded",JSON.stringify(pe));
      assert.equal(pe.result?.name,"U06 Delivery revised");assert.equal((await getDeliveryStore().getProject(ws,project.value.id))?.name,pe.result?.name);
      assert.equal((await directCreation(ctx,{action:"check",requestId:pe.requestId},deps)).result?.name,pe.result?.name);
      const manager=await start("\u4ea4\u4ed8\u9879\u76ee PRJ-U06-1 \u7684\u8d1f\u8d23\u4eba\u6539\u4e3a me");assert.equal(manager.status,"succeeded",JSON.stringify(manager));assert.equal(manager.result?.name,"U06 Delivery revised");
      assert.equal((await getDeliveryStore().getProject(ws,project.value.id))?.managerSub,ctx.sub);
      const clearedAmount=await start("\u6e05\u7a7a\u4ea4\u4ed8\u9879\u76ee PRJ-U06-1 \u7684\u5408\u540c\u91d1\u989d");assert.equal(clearedAmount.status,"succeeded",JSON.stringify(clearedAmount));assert.equal(clearedAmount.result?.name,"U06 Delivery revised");
      const ends=await start("\u4ea4\u4ed8\u9879\u76ee PRJ-U06-1 \u7684\u7ed3\u675f\u65e5\u671f\u6539\u4e3a 2027-12-31");assert.equal(ends.status,"succeeded",JSON.stringify(ends));assert.equal((await getDeliveryStore().getProject(ws,project.value.id))?.contractAmount,null);
      const gate=await upsertMilestone(c,project.value.id,{sequence:1,name:"Delivery gate",dueAt:null,completedAt:null,status:"pending",baselineDueAt:null,acceptance:null});assert.ok(gate.ok);if(!gate.ok)return;
      const held=await start("里程碑 Delivery gate 的状态改为 done；项目:PRJ-U06-1");assert.deepEqual(held.missing,["completedAt"]);
      const done=await answer(held,new Date().toISOString().slice(0,10));assert.equal(done.status,"succeeded",JSON.stringify(done));
      const date=new Date().toISOString().slice(0,10),accepted=await start(`里程碑 Delivery gate 的验收日期改为 ${date}；项目:PRJ-U06-1；验收人:Buyer Person`);assert.equal(accepted.status,"succeeded",JSON.stringify(accepted));
      const missingReason=await start("\u91cc\u7a0b\u7891 Delivery gate \u7684\u540d\u79f0\u6539\u4e3a Verified delivery gate\uff1b\u9879\u76ee:PRJ-U06-1");assert.equal(missingReason.status,"needs_input");assert.equal(missingReason.error,"change_reason_required");assert.equal(missingReason.result,undefined);
      assert.equal((await getDeliveryStore().listMilestones(ws,project.value.id))[0]?.name,"Delivery gate");
      const renamed=await answer(missingReason,"Correct recorded label");assert.equal(renamed.status,"succeeded",JSON.stringify(renamed));
      assert.equal(renamed.result?.name,"Verified delivery gate");assert.equal((await getDeliveryStore().listMilestones(ws,project.value.id))[0]?.name,renamed.result?.name);
      assert.equal((await directCreation(ctx,{action:"check",requestId:renamed.requestId},deps)).result?.name,renamed.result?.name);
      const scheduled=await createInstalment(c,{projectId:project.value.id,milestoneId:gate.value.id,plannedAmount:1000,currency:"CNY",dueAt:null});assert.ok(scheduled.ok);if(!scheduled.ok)return;
      const invoice=await start("更新回款状态 1；项目:PRJ-U06-1；状态:invoiced");assert.equal(invoice.status,"succeeded",JSON.stringify(invoice));
      const pending=await start("更新回款状态 1；项目:PRJ-U06-1；状态:settled");assert.deepEqual(pending.missing,["actualAmount"]);
      const paid=await answer(pending,"980");assert.equal(paid.status,"succeeded",JSON.stringify(paid));assert.equal(paid.result?.kind,"instalment");assert.equal(paid.result?.id,scheduled.value.id);assert.ok(paid.result?.details?.some(row=>row.key==="actualAmount"&&row.value===980));
      const row=(await getDeliveryStore().listInstalments(ws,project.value.id))[0]!;assert.equal(row.actualAmount?.amount,980);assert.equal(row.plannedAmount.amount,1000);
      const refused=await start("删除回款计划 1；项目:PRJ-U06-1");assert.equal(refused.status,"needs_input");assert.equal((await getDeliveryStore().listInstalments(ws,project.value.id)).length,1);
      const closed=await createProject(c,{projectNo:"PRJ-U06-CLOSED",name:"Historical delivery",accountId:a.id,opportunityId:null,managerSub:null,contractAmount:null,currency:"CNY",endsAt:null,engagementType:"one_off"},{accountFound:true});assert.ok(closed.ok);if(!closed.ok)return;
      const cancelled=await start("\u53d6\u6d88\u4ea4\u4ed8\u9879\u76ee PRJ-U06-CLOSED");assert.equal(cancelled.status,"succeeded",JSON.stringify(cancelled));
      const blockedRename=await start("\u4ea4\u4ed8\u9879\u76ee PRJ-U06-CLOSED \u7684\u540d\u79f0\u6539\u4e3a Disallowed rewrite");assert.equal(blockedRename.status,"needs_input");assert.equal(blockedRename.error,"project_settled");assert.equal(blockedRename.result,undefined);
      assert.equal((await getDeliveryStore().getProject(ws,closed.value.id))?.name,"Historical delivery");
    });
    await t.test("customer organization, collaborators, operating plan, contact affiliation and empty-shell deletion use exact native effects",async()=>{
      const a=(await getAccountStore().listAccounts(ws)).find(row=>row.name==="U06 Buyer")!,base={workspaceId:ws,sub:ctx.sub,holder:ctx.holder,entitlement:ctx.entitlement,store:getAccountStore()};
      const {createAccount}=await import("../account/service");const parent=await createAccount(base,{name:"U06 Parent",region:null,province:null,industryId:null,segmentId:null,customerTypeId:null,customerSizeId:null,customerNatureId:null,creditCode:null,website:null,employeeCount:null});assert.ok(parent.ok);if(!parent.ok)return;
      const related=await start(`客户设置上级 ${a.accountNo}；公司:${parent.value.accountNo}`);assert.equal(related.status,"succeeded",JSON.stringify(related));assert.equal((await getAccountStore().getAccount(ws,a.id))?.parentId,parent.value.id);
      const collaborator=await start(`添加客户协作者 ${a.accountNo}；负责人:bob`);assert.equal(collaborator.status,"succeeded",JSON.stringify(collaborator));
      const remove=await start(`移除客户协作者 ${a.accountNo}；负责人:bob`);assert.equal(remove.status,"succeeded",JSON.stringify(remove));
      const plan=await start(`安排重点客户 ${a.accountNo}；级别:key；周期:2027；计划金额:500；回访天数:30；执行天数:60`);assert.equal(plan.status,"succeeded",JSON.stringify(plan));
      const closed=await start(`关闭客户经营计划 ${a.accountNo}；周期:2027；原因:Completed review`);assert.equal(closed.status,"succeeded",JSON.stringify(closed));
      const reopened=await start(`重开客户经营计划 ${a.accountNo}；周期:2027`);assert.equal(reopened.status,"succeeded",JSON.stringify(reopened));
      const linked=await start(`关联已有联系人 ${parent.value.accountNo}；联系人:Buyer Person`);assert.equal(linked.status,"succeeded",JSON.stringify(linked));
      const unlinked=await start(`解除联系人任职 ${parent.value.accountNo}；联系人:Buyer Person`);assert.equal(unlinked.status,"succeeded",JSON.stringify(unlinked));
      const empty=await createAccount(base,{name:"U06 Empty",region:null,province:null,industryId:null,segmentId:null,customerTypeId:null,customerSizeId:null,customerNatureId:null,creditCode:null,website:null,employeeCount:null});assert.ok(empty.ok);if(!empty.ok)return;
      const deleted=await start(`删除客户 ${empty.value.accountNo}`);assert.equal(deleted.status,"succeeded",JSON.stringify(deleted));assert.equal(deleted.result?.removed,true);
    });
    await t.test("quotes keep every unnamed line, require original approval authority, and stage/outcome stay independent",async()=>{
      const {upsertProduct,listProductUnits,setPrice}=await import("../catalog/service"),catalog=getCatalogStore(),cc={workspaceId:ws,sub:ctx.sub,holder:ctx.holder,entitlement:ctx.entitlement,store:catalog};
      const units=await listProductUnits(cc);assert.ok(units.ok);if(!units.ok)return;
      const product=await upsertProduct(cc,{productCode:"PRD-U06-1",name:"U06 Product",unitId:units.value[0]!.id,typeId:null});assert.ok(product.ok);if(!product.ok)return;
      const priced=await setPrice(cc,{productId:product.value.id,currency:"CNY",listPrice:100,floorPrice:80,minPrice:50,effectiveAt:new Date("2020-01-01")});assert.ok(priced.ok);
      const opp=(await getPipelineStore().listOpportunities(ws,{}))[0]!;
      const quoted=await start(`调整报价条目 ${opp.opportunityNo}；产品:PRD-U06-1；数量:2；单价:70`);assert.equal(quoted.status,"succeeded",JSON.stringify(quoted));
      const lines=await catalog.listLines(ws,opp.id);assert.equal(lines[0]?.quantity,2);assert.equal(lines[0]?.needsApproval,true);
      const approved=await start(`批准报价折扣 ${opp.opportunityNo}；产品:PRD-U06-1；原因:Agreed pilot`);assert.equal(approved.status,"succeeded",JSON.stringify(approved));
      assert.equal((await catalog.allApprovals(ws)).length,1);
      const category=await start(`调整商机预测类别 ${opp.opportunityNo}；预测类别:best_case；原因:Buyer confirmed schedule`);assert.equal(category.status,"succeeded",JSON.stringify(category));
      const advance=await start(`推进商机 ${opp.opportunityNo}；阶段:discover；原因:Discovery agreed`);assert.equal(advance.status,"succeeded",JSON.stringify(advance));
      const closed=await start(`放弃商机 ${opp.opportunityNo}；原因代码:other；备注:No longer pursuing`);assert.equal(closed.status,"succeeded",JSON.stringify(closed));
      const review=await start(`登记商机复盘 ${opp.opportunityNo}；复盘:Buyer postponed procurement`);assert.equal(review.status,"succeeded",JSON.stringify(review));
      const role=await start(`移除采购角色 ${opp.opportunityNo}；联系人:Buyer Person`);assert.equal(role.status,"succeeded",JSON.stringify(role));
    });
    await t.test("signal dismissal/duplicate, lead assignment/close/delete and campaign item deletion do not imply conversion",async()=>{
      const at=new Date().toISOString().slice(0,10);
      for(const [name,command] of [["Dismiss sample","忽略"],["Duplicate sample","标记重复"]]){
        const created=await start(`登记信号 ${name}；公司:U06 Buyer；摘要:Reported demand；类型:intent；发现日期:${at}`);assert.equal(created.status,"succeeded");
        const ended=await start(`${command}信号 ${created.result!.id}${command==="忽略"?"；原因代码:not_a_fit":""}`);assert.equal(ended.status,"succeeded",JSON.stringify(ended));
      }
      const {createLead}=await import("../signal/service");const lc={workspaceId:ws,sub:ctx.sub,holder:ctx.holder,entitlement:ctx.entitlement,store:getSignalStore(),accounts:getAccountStore()};
      for(const [name,command] of [["Assign sample","分配"],["Close sample","关闭"],["Delete sample","删除"]]){
        const created=await createLead(lc,{companyName:"U06 Buyer",subject:name,summary:null,contactName:null,nextFollowUpOn:null,accountId:null,contactId:null,ownerSub:null});assert.ok(created.ok);if(!created.ok)return;
        const ended=await start(`${command}线索 ${created.value.leadNo}${command==="分配"?"；负责人:bob":command==="关闭"?"；原因代码:other；备注:Not proceeding":""}`);assert.equal(ended.status,"succeeded",JSON.stringify(ended));
      }
      const {createCampaign,upsertExecution}=await import("../strategy/service"),sc={workspaceId:ws,sub:ctx.sub,holder:ctx.holder,entitlement:ctx.entitlement,store:getStrategyStore()};
      const campaign=await createCampaign(sc,{campaignNo:"CAM-U06-2",name:"Second Event",planId:null,segmentId:null,channel:"event",budgetAmount:0,currency:"CNY",ownerSub:null,startsAt:null,endsAt:null});assert.ok(campaign.ok);if(!campaign.ok)return;
      const edit=await start("活动 CAM-U06-2 的预算改为 20");assert.equal(edit.status,"succeeded",JSON.stringify(edit));
      const execution=await upsertExecution(sc,campaign.value.id,{title:"Disposable",actionType:"event",assigneeSub:null,dueAt:null,status:"pending"});assert.ok(execution.ok);
      const deleted=await start("删除执行项 Disposable；活动:CAM-U06-2");assert.equal(deleted.status,"succeeded",JSON.stringify(deleted));
      const cancelled=await start("取消活动 CAM-U06-2");assert.equal(cancelled.status,"succeeded",JSON.stringify(cancelled));
    });
    await t.test("contract lines and renewal keep lineage; deletions preserve settled records",async()=>{
      const row=(await getDeliveryStore().listContracts(ws,{}))[0]!,product=(await getCatalogStore().listProducts(ws))[0]!;
      const line=await start(`调整合同条目 ${row.contractNo}；产品:${product.productCode}；数量:2；单价:100`);assert.equal(line.status,"succeeded",JSON.stringify(line));
      const removed=await start(`删除合同条目 ${row.contractNo}；产品:${product.productCode}`);assert.equal(removed.status,"succeeded",JSON.stringify(removed));
      for(const text of [`合同 ${row.contractNo} 的开始日期改为 2026-01-01`,`合同 ${row.contractNo} 的结束日期改为 2027-12-31`,`合同 ${row.contractNo} 的状态改为 active`]){const saved=await start(text);assert.equal(saved.status,"succeeded",JSON.stringify(saved));}
      const draft=await start(`准备合同续约 ${row.contractNo}`);assert.equal(draft.status,"succeeded",JSON.stringify(draft));assert.ok(draft.result?.details);
      const renewed=await start(`续订合同 ${row.contractNo}；合同编号:CTR-U06-2；名称:Successor；起始日期:2028-01-01；到期日期:2028-12-31；合同金额:1200`);assert.equal(renewed.status,"succeeded",JSON.stringify(renewed));
      assert.equal((await getDeliveryStore().getContract(ws,renewed.result!.id))?.renewedFromContractId,row.id);
      const outcome=await start(`认定合同续约结果 ${row.contractNo}；续约结果:downgraded；原因:Reduced seats`);assert.equal(outcome.status,"succeeded",JSON.stringify(outcome));
    });
    await t.test("strategy diagnosis reads actual linked IDs without name guessing or solution composition queries", async()=>{
      const catalog=getCatalogStore(),product=(await catalog.listProducts(ws))[0]!;
      const {upsertSolution}=await import("../catalog/service"),{createPlan}=await import("../strategy/service");
      const base={workspaceId:ws,sub:ctx.sub,holder:ctx.holder,entitlement:ctx.entitlement};
      const solution=await upsertSolution({...base,store:catalog},{solutionCode:"SOL-U06-ANALYSIS",name:"Linked solution",summary:null,scenario:null,status:"active",items:[{productId:product.id,quantity:1,optional:false,note:null}]});
      assert.ok(solution.ok);if(!solution.ok)return;
      const plan=await createPlan({...base,store:getStrategyStore(),catalog},{planNo:"STR-U06-ANALYSIS",name:"Linked portfolio",period:"2027",objective:"Keep partial evidence useful",ownerSub:null,productIds:[product.id],solutionIds:[solution.value.id]});
      assert.ok(plan.ok);if(!plan.ok)return;
      const result=await start(`分析战略 ${plan.value.planNo}`);assert.equal(result.status,"succeeded",JSON.stringify(result));
      assert.ok(result.result?.details?.some(row=>row.key==="productInspection"&&row.subject===product.name));
      assert.ok(result.result?.details?.some(row=>row.key==="solutionInspection"&&row.subject===solution.value.name&&row.value==="active"));
      assert.ok(result.result?.details?.some(row=>row.key==="portfolioGap"&&row.value==="no_scenario"));
      const recovered=await directCreation(ctx,{action:"check",requestId:result.requestId},deps);assert.deepEqual(recovered.result,result.result);
    });
    await t.test("management keeps own-scope reads, live authority and transfer receipts separate",async()=>{
      const a=(await getAccountStore().listAccounts(ws)).find(row=>row.name==="U06 Buyer")!;
      const before=await getAccountStore().getAccount(ws,a.id);
      dataScope={kind:"own",sub:"bob",accountIds:[]};live={...ctx,sub:"bob"};
      const refused=await start(`客户 ${a.accountNo} 的官网改为 https://hidden.example`);assert.equal(refused.status,"needs_input");assert.equal(refused.fields.targetId,undefined);assert.equal((await getAccountStore().getAccount(ws,a.id))?.website,before?.website);
      dataScope={kind:"own",sub:ctx.sub,accountIds:[]};live=ctx;
      await assert.rejects(start("准备销售预测 2027；范围:workspace"),/creation_denied/);
      const moved=await start(`转移客户 ${a.accountNo}；负责人:bob`);assert.equal(moved.status,"succeeded",JSON.stringify(moved));assert.equal(moved.result?.transferred,true);assert.equal(moved.result?.name,"");assert.equal(moved.result?.number,"");
      const check=await directCreation(ctx,{action:"check",requestId:moved.requestId},deps);assert.equal(check.result?.name,"");assert.equal(check.result?.change,undefined);
      dataScope={kind:"workspace"};
      await getAccountStore().updateAccount(ws,a.id,{ownerSub:ctx.sub});
    });
    await t.test("one duplicate concurrent command produces one native evidence entry and exact receipt",async()=>{
      const opp=(await getPipelineStore().listOpportunities(ws,{includeClosed:true}))[0]!,requestId=randomUUID(),before=(await getPipelineStore().listEvidence(ws,opp.id)).length;
      const text=`登记商机证据 ${opp.opportunityNo}；槽位:metrics；内容:Measured saving`;
      const all=await Promise.all([start(text,requestId),start(text,requestId),start(text,requestId)]);
      const checked=await directCreation(ctx,{action:"check",requestId},deps);assert.equal(checked.status,"succeeded",JSON.stringify(checked));
      assert.equal((await getPipelineStore().listEvidence(ws,opp.id)).length,before+1);assert.ok(all.some(row=>row.result?.id===checked.result?.id));
    });
    await t.test("lost receipt rolls the management write back; original check never repeats it",async()=>{
      rollback=true;const requestId=randomUUID();await assert.rejects(start("新增销售目标；周期:2025；指标:revenue；范围:workspace；数值:9；币种:CNY",requestId),/qa_receipt_failure/);rollback=false;
      assert.equal((await getPlanningStore().listTargets(ws,{period:"2025"})).length,0);const checked=await directCreation(ctx,{action:"check",requestId},deps);assert.equal(checked.result,undefined);assert.equal((await getPlanningStore().listTargets(ws,{period:"2025"})).length,0);
    });
    await t.test("foreign tenant, other actor and fresh permission changes cannot reuse the instruction",async()=>{
      const draft=await start("新建战略草稿 Held；周期:2027；先不保存");
      assert.equal(await store.read({workspaceId:foreign,actorSub:"alice"},draft.requestId),null);assert.equal(await store.read({workspaceId:ws,actorSub:"bob"},draft.requestId),null);
      live={...ctx,holder:{permissions:new Set()}};await assert.rejects(directCreation(ctx,{action:"answer",requestId:draft.requestId,revision:draft.revision,text:"保存"},deps),/creation_denied/);live=ctx;
    });
    assert.equal(preparations,0,"management never invokes the optional extraction/research preparer");
  } finally {
    rollback=false;live=ctx;dataScope={kind:"workspace"};
    await admin.query("BEGIN");
    try {
      await admin.query("SET LOCAL session_replication_role=replica");
      const tables=await admin.query<{table_schema:string;table_name:string}>("SELECT table_schema,table_name FROM information_schema.columns WHERE column_name='workspace_id' AND (table_schema LIKE 'yucer_%' OR table_schema IN ('local_authz','local_audit'))");
      for(const row of tables.rows) await admin.query(`DELETE FROM "${row.table_schema}"."${row.table_name}" WHERE workspace_id IN($1,$2)`,[ws,foreign]);
      await admin.query("COMMIT");
    } catch(error) { await admin.query("ROLLBACK");throw error; }
    finally { await db.$disconnect();await admin.end(); }
  }
});
