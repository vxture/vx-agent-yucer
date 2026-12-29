import { createHash, randomUUID } from "node:crypto";
import { can, type PermissionHolder } from "../../authz/decide";
import type { Entitlement } from "../../entitlement/types";
import type { AccountStore } from "./store";
import type { PipelineStore } from "../pipeline/store";
import type { FieldStore, InteractionRecord } from "./field-store";
import { recordInteraction } from "./field-service";
import { isChannel } from "./lib/commitment";
import { fail, ok, violation, type RuleResult } from "../shared/result";
import { readVisitPlan, visitAttendees, visitDemand, visitId, visitIds, visitInstant, visitObject, visitText,
  VisitInputError, type VisitAttendee, type VisitPlanContent } from "./lib/visit";
import type { VisitReadFilter, VisitBasicRecord, VisitBundle, VisitMutationResult, VisitPlanRevision, VisitReceipt, VisitRecord, VisitStore, VisitStoredBundle } from "./visit-store";

export interface VisitContext {
  workspaceId: string; sub: string; holder: PermissionHolder; entitlement: Entitlement;
  store: VisitStore;
  /** Required scoped adapters from the authenticated session, never global stores. */
  accountStore: AccountStore; pipelineStore: PipelineStore; fieldStore?: FieldStore;
  members?: () => Promise<{ sub: string; status?: string }[]>;
}
const canonical = (value: unknown): unknown => Array.isArray(value) ? value.map(canonical)
  : value && typeof value === "object" ? Object.fromEntries(Object.entries(value).sort(([a],[b]) => a.localeCompare(b,"en")).map(([k,v]) => [k,canonical(v)])) : value;
const fingerprint = (value: unknown) => createHash("sha256").update(JSON.stringify(canonical(value))).digest("hex");
async function guarded<T>(work: () => Promise<T>): Promise<RuleResult<T>> {
  try { return ok(await work()); } catch (error) {
    if (error instanceof VisitInputError) return fail(violation(error.code,"visit request refused",error.field));
    throw error;
  }
}
function gate(ctx: VisitContext, write = false) {
  const result = can(ctx.holder,ctx.entitlement,write ? "account.interaction.record" : "account.view","data");
  visitDemand(result.allowed && ctx.entitlement.workspace_id === ctx.workspaceId,result.reason ?? "permission_denied");
}
async function account(ctx: VisitContext, accountId: string) {
  const row = await ctx.accountStore.getAccount(ctx.workspaceId,accountId);
  visitDemand(row && row.workspaceId === ctx.workspaceId,"not_found");
  return row;
}
async function scope(ctx: VisitContext, accountId: string, ids: readonly string[]) {
  await account(ctx,accountId);
  if (!ids.length) return;
  const result = can(ctx.holder,ctx.entitlement,"pipeline.view","data");
  visitDemand(result.allowed,result.reason ?? "permission_denied");
  for (const id of ids) {
    const row = await ctx.pipelineStore.getOpportunity(ctx.workspaceId,id);
    visitDemand(row && row.workspaceId === ctx.workspaceId && row.accountId === accountId,"visit_scope_unavailable");
  }
}
async function attendees(ctx: VisitContext, accountId: string, rows: readonly VisitAttendee[]) {
  if (!rows.some(row => row.contactId)) return;
  const contacts = await ctx.accountStore.listContacts(ctx.workspaceId,accountId);
  visitDemand(rows.every(row => !row.contactId || contacts.some(contact => contact.id === row.contactId && contact.accountId === accountId && contact.workspaceId === ctx.workspaceId && contact.status === "active")),"visit_attendee_unavailable");
}
async function members(ctx: VisitContext, subs: readonly string[]) {
  if (!subs.length) return;
  visitDemand(ctx.members,"visit_member_directory_required");
  const rows = await ctx.members();
  visitDemand(subs.every(sub => rows.some(row => row.sub === sub && (row.status === undefined || row.status === "active"))),"visit_member_unavailable");
}
async function validatePlan(ctx: VisitContext, accountId: string, plan: VisitPlanContent) {
  await scope(ctx,accountId,plan.opportunityIds); await attendees(ctx,accountId,plan.attendees);
  await members(ctx,plan.partners.map(row => row.memberSub));
}
async function stored(ctx: VisitContext, id: string): Promise<VisitStoredBundle> {
  const bundle = await ctx.store.load(ctx.workspaceId,id);
  visitDemand(bundle && bundle.visit.workspaceId === ctx.workspaceId,"not_found");
  const allIds = [...new Set([...bundle.plans.flatMap(row => row.content.opportunityIds),...bundle.feedback.flatMap(row => row.opportunityIds),...bundle.actions.flatMap(row => row.opportunityId ? [row.opportunityId] : [])])];
  // Full history is one provenance closure. Even a removed scope cannot leak
  // through an old plan, raw feedback, title, count or receipt after revocation.
  await scope(ctx,bundle.visit.accountId,allIds);
  if (bundle.visit.sourceVisitId) await stored(ctx,bundle.visit.sourceVisitId);
  return bundle;
}
async function bundle(ctx: VisitContext, id: string): Promise<VisitBundle> {
  const b = await stored(ctx,id);
  if (b.feedback.length) visitDemand(ctx.fieldStore,"visit_field_store_required");
  const feedback = [];
  for (const row of b.feedback) {
    const interaction = await ctx.fieldStore!.getInteraction(ctx.workspaceId,row.interactionId);
    visitDemand(interaction && interaction.accountId === b.visit.accountId && interaction.workspaceId === ctx.workspaceId,"visit_feedback_source_unavailable");
    feedback.push({...row,interaction});
  }
  return {...b,feedback};
}
function nextPatch(visit: VisitRecord) {
  return {status:visit.status,currentPlanId:visit.currentPlanId,confirmedPlanId:visit.confirmedPlanId,latestFeedbackId:visit.latestFeedbackId};
}
function editable(ctx: VisitContext, b: VisitStoredBundle) {
  visitDemand(b.visit.ownerSub === ctx.sub,"visit_not_owner");
  visitDemand(!b.visit.latestFeedbackId && ["draft","scheduled"].includes(b.visit.status),"visit_plan_frozen");
}
interface ResultIds { visitId: string; revision: number; planRevisionId?: string; feedbackRevisionId?: string; actionId?: string; actionResultId?: string }
async function command(ctx: VisitContext, action: string, input: Record<string,unknown>, visitIdValue: string | undefined,
  work: () => Promise<ResultIds>, field = false): Promise<VisitMutationResult> {
  gate(ctx,true);
  const requestId = visitId(input.requestId,"requestId");
  const requestHash = fingerprint({action,visitId:visitIdValue ?? null,input});
  if (field) visitDemand(ctx.fieldStore?.transaction,"visit_atomic_feedback_unavailable");
  return ctx.store.transaction(async () => {
    const run = async () => {
      await ctx.store.lock(ctx.workspaceId,ctx.sub,requestId,visitIdValue);
      const previous = await ctx.store.receipt(ctx.workspaceId,ctx.sub,requestId);
      if (previous) {
        visitDemand(previous.requestHash === requestHash && previous.action === action,"visit_request_conflict");
        return {...await bundle(ctx,previous.visitId),receipt:previous,replayed:true};
      }
      const result = await work();
      const receipt: VisitReceipt = {id:randomUUID(),workspaceId:ctx.workspaceId,actorSub:ctx.sub,requestId,requestHash,action,
        visitId:result.visitId,revision:result.revision,planRevisionId:result.planRevisionId ?? null,
        feedbackRevisionId:result.feedbackRevisionId ?? null,actionId:result.actionId ?? null,actionResultId:result.actionResultId ?? null,createdAt:new Date()};
      await ctx.store.appendReceipt(receipt);
      return {...await bundle(ctx,result.visitId),receipt,replayed:false};
    };
    return field ? ctx.fieldStore!.transaction!(run) : run();
  });
}
function expected(v: Record<string,unknown>, b: VisitStoredBundle) {
  visitDemand(Number.isSafeInteger(v.revision) && v.revision === b.visit.revision,"visit_conflict");
}
export async function createVisit(ctx: VisitContext, input: unknown): Promise<RuleResult<VisitMutationResult>> {
  return guarded(async () => {
    const v = visitObject(input,["requestId","accountId","subject","plan","sourceVisitId"]);
    const accountId = visitId(v.accountId,"accountId"), subject = visitText(v.subject,255,"subject",true);
    const plan = v.plan === undefined ? null : readVisitPlan(v.plan);
    const sourceVisitId = v.sourceVisitId == null ? null : visitId(v.sourceVisitId,"sourceVisitId");
    return command(ctx,"create",v,undefined,async () => {
      if (plan) await validatePlan(ctx,accountId,plan); else await account(ctx,accountId);
      if (sourceVisitId) visitDemand((await stored(ctx,sourceVisitId)).visit.accountId === accountId,"visit_source_scope");
      const now = new Date(), id = randomUUID(), planId = plan ? randomUUID() : null;
      await ctx.store.create({id,workspaceId:ctx.workspaceId,accountId,visitNo:`VIS-${id.replaceAll("-","").toUpperCase()}`,
        subject,ownerSub:ctx.sub,status:"draft",revision:1,currentPlanId:planId,confirmedPlanId:null,latestFeedbackId:null,sourceVisitId,createdAt:now,updatedAt:now});
      if (plan && planId) await ctx.store.appendPlan({id:planId,workspaceId:ctx.workspaceId,visitId:id,revision:1,kind:"draft",confirmsRevisionId:null,content:plan,createdBySub:ctx.sub,createdAt:now});
      return {visitId:id,revision:1,...(planId ? {planRevisionId:planId} : {})};
    });
  });
}
export async function readVisit(ctx: VisitContext, id: string): Promise<RuleResult<VisitBundle>> {
  return guarded(async () => {gate(ctx);return ctx.store.transaction(() => bundle(ctx,visitId(id,"visitId")));});
}
/** Exact basic reads still verify full historical parent/source closure. No
 * feedback text, member directory, advice or current-page context is loaded. */
export async function readVisitBasics(ctx: VisitContext, filter: VisitReadFilter): Promise<RuleResult<VisitBasicRecord[]>> {
  return guarded(() => ctx.store.transaction(async () => {
    gate(ctx);
    const result: VisitBasicRecord[] = [];
    for (const row of await ctx.store.list(ctx.workspaceId, undefined, filter)) {
      try {
        const b = await stored(ctx, row.id);
        const plan = b.plans.find(p => p.id === b.visit.currentPlanId) ?? null;
        result.push({ visit: b.visit, plan });
      } catch (error) { if (!(error instanceof VisitInputError)) throw error; }
    }
    return result;
  }));
}
export async function listVisits(ctx: VisitContext, filter: {accountId?:string;opportunityId?:string} = {}): Promise<RuleResult<VisitRecord[]>> {
  return guarded(() => ctx.store.transaction(async () => {
    gate(ctx);
    let accountId = filter.accountId ? visitId(filter.accountId,"accountId") : undefined;
    const opportunityId = filter.opportunityId !== undefined ? visitId(filter.opportunityId,"opportunityId") : undefined;
    if (accountId) await account(ctx,accountId);
    if (opportunityId) {
      const result = can(ctx.holder,ctx.entitlement,"pipeline.view","data");
      visitDemand(result.allowed,result.reason ?? "permission_denied");
      const row = await ctx.pipelineStore.getOpportunity(ctx.workspaceId,opportunityId);
      visitDemand(row && row.workspaceId === ctx.workspaceId && (!accountId || row.accountId === accountId),"visit_scope_unavailable");
      accountId = row.accountId;
      await account(ctx,accountId);
    }
    const result: VisitRecord[] = [];
    for (const row of await ctx.store.list(ctx.workspaceId,accountId)) {
      try {
        const current = await stored(ctx,row.id);
        // Keep a real historical relationship even after a later preparation
        // removes it. The full provenance closure above remains mandatory.
        if (opportunityId && !current.plans.some(plan => plan.content.opportunityIds.includes(opportunityId)) &&
          !current.feedback.some(feedback => feedback.opportunityIds.includes(opportunityId)) &&
          !current.actions.some(action => action.opportunityId === opportunityId)) continue;
        result.push(current.visit);
      } catch (error) {
        if (!(error instanceof VisitInputError)) throw error;
      }
    }
    return result;
  }));
}
export async function saveVisitPlan(ctx: VisitContext, id: string, input: unknown): Promise<RuleResult<VisitMutationResult>> {
  return guarded(async () => {
    id = visitId(id,"visitId"); const v = visitObject(input,["requestId","revision","plan"]), plan = readVisitPlan(v.plan);
    return command(ctx,"save_plan",v,id,async () => {
      const b = await stored(ctx,id); expected(v,b); editable(ctx,b); await validatePlan(ctx,b.visit.accountId,plan);
      const row: VisitPlanRevision = {id:randomUUID(),visitId:id,workspaceId:ctx.workspaceId,revision:b.visit.revision+1,
        kind:"draft",confirmsRevisionId:null,content:plan,createdBySub:ctx.sub,createdAt:new Date()};
      await ctx.store.appendPlan(row);
      visitDemand(await ctx.store.update(ctx.workspaceId,id,b.visit.revision,{...nextPatch(b.visit),currentPlanId:row.id}),"visit_conflict");
      return {visitId:id,revision:row.revision,planRevisionId:row.id};
    });
  });
}
export async function confirmVisitPlan(ctx: VisitContext, id: string, input: unknown): Promise<RuleResult<VisitMutationResult>> {
  return guarded(async () => {
    id = visitId(id,"visitId"); const v = visitObject(input,["requestId","revision","planRevisionId"]);
    const planRevisionId = visitId(v.planRevisionId,"planRevisionId");
    return command(ctx,"confirm_plan",v,id,async () => {
      const b = await stored(ctx,id); expected(v,b); editable(ctx,b);
      const previous = b.plans.find(row => row.id === planRevisionId && row.id === b.visit.currentPlanId && row.kind === "draft");
      visitDemand(previous,"visit_plan_changed");
      const content = readVisitPlan(previous.content,true); await validatePlan(ctx,b.visit.accountId,content);
      const row: VisitPlanRevision = {id:randomUUID(),visitId:id,workspaceId:ctx.workspaceId,revision:b.visit.revision+1,
        kind:"confirmed",confirmsRevisionId:previous.id,content,createdBySub:ctx.sub,createdAt:new Date()};
      await ctx.store.appendPlan(row);
      visitDemand(await ctx.store.update(ctx.workspaceId,id,b.visit.revision,{...nextPatch(b.visit),status:"scheduled",currentPlanId:row.id,confirmedPlanId:row.id}),"visit_conflict");
      return {visitId:id,revision:row.revision,planRevisionId:row.id};
    });
  });
}
export async function recordVisitFeedback(ctx: VisitContext, id: string, input: unknown): Promise<RuleResult<VisitMutationResult>> {
  return guarded(async () => {
    id = visitId(id,"visitId"); const v = visitObject(input,["requestId","revision","occurredAt","channel","rawNote","attendees","memberSubs","opportunityIds","correctsFeedbackId"]);
    const occurredAt = new Date(visitInstant(v.occurredAt,"occurredAt")), actualAttendees = visitAttendees(v.attendees);
    const opportunityIds = visitIds(v.opportunityIds,"opportunityIds");
    visitDemand(typeof v.rawNote === "string" && v.rawNote.length <= 20000 && v.rawNote.trim() && !v.rawNote.includes("\0"),"invalid_visit_input","rawNote");
    const rawNote = v.rawNote;
    visitDemand(isChannel(String(v.channel)),"unknown_channel","channel");
    const channel = v.channel as InteractionRecord["channel"];
    const correctsId = v.correctsFeedbackId == null ? null : visitId(v.correctsFeedbackId,"correctsFeedbackId");
    visitDemand(v.memberSubs === undefined || (Array.isArray(v.memberSubs) && v.memberSubs.length <= 20),"invalid_visit_input","memberSubs");
    const memberSubs = ((v.memberSubs ?? []) as unknown[]).map(sub => visitText(sub,128,"memberSubs",true));
    visitDemand(new Set(memberSubs).size === memberSubs.length,"invalid_visit_input","memberSubs");
    visitDemand(actualAttendees.length + memberSubs.length > 0,"visit_actual_attendees_required");
    return command(ctx,"record_feedback",v,id,async () => {
      const b = await stored(ctx,id); expected(v,b);
      visitDemand(!["closed","cancelled"].includes(b.visit.status),"visit_finished");
      visitDemand((b.visit.latestFeedbackId ?? null) === correctsId,"visit_feedback_changed");
      await scope(ctx,b.visit.accountId,opportunityIds); await attendees(ctx,b.visit.accountId,actualAttendees); await members(ctx,memberSubs);
      const previous = correctsId ? b.feedback.find(row => row.id === correctsId) : null;
      if (previous) visitDemand(previous.createdBySub === ctx.sub,"visit_feedback_not_author");
      const field = ctx.fieldStore!;
      const recorded = await recordInteraction({...ctx,store:field},{accountId:b.visit.accountId,opportunityId:opportunityIds.length === 1 ? opportunityIds[0] : null,
        occurredAt,channel,rawNote,subject:b.visit.subject,captureMode:"manual",correctsInteractionId:previous?.interactionId ?? null,
        participants:[...actualAttendees.map(person => ({...person,memberSub:null})),...memberSubs.map(memberSub => ({memberSub}))]});
      if (!recorded.ok) throw new VisitInputError(recorded.violations[0]?.code ?? "visit_feedback_invalid");
      const adoptedPlan=b.plans.find(plan=>plan.id===b.visit.confirmedPlanId&&plan.createdAt.getTime()<=occurredAt.getTime());
      const row = {id:randomUUID(),visitId:id,workspaceId:ctx.workspaceId,revision:b.visit.revision+1,interactionId:recorded.value.id,
        planRevisionId:adoptedPlan?.id??null,correctsFeedbackId:correctsId,opportunityIds,createdBySub:ctx.sub,createdAt:new Date()};
      await ctx.store.appendFeedback(row);
      await ctx.fieldStore!.bindVisitInteraction?.(ctx.workspaceId,row.interactionId,opportunityIds,id);
      visitDemand(await ctx.store.update(ctx.workspaceId,id,b.visit.revision,{...nextPatch(b.visit),status:"occurred",latestFeedbackId:row.id}),"visit_conflict");
      return {visitId:id,revision:row.revision,feedbackRevisionId:row.id};
    },true);
  });
}

export async function scheduleVisitAction(ctx: VisitContext, id: string, input: unknown): Promise<RuleResult<VisitMutationResult>> {
  return guarded(async () => {
    id=visitId(id,"visitId"); const v=visitObject(input,["requestId","revision","statement","ownerSub","dueAt","opportunityId","planRevisionId","feedbackRevisionId"]);
    const statement=visitText(v.statement,2000,"statement",true),dueAt=new Date(visitInstant(v.dueAt,"dueAt"));
    const ownerSub=v.ownerSub===undefined?ctx.sub:visitText(v.ownerSub,128,"ownerSub",true);
    const opportunityId=v.opportunityId==null?null:visitId(v.opportunityId,"opportunityId");
    const planRevisionId=v.planRevisionId==null?null:visitId(v.planRevisionId,"planRevisionId");
    const feedbackRevisionId=v.feedbackRevisionId==null?null:visitId(v.feedbackRevisionId,"feedbackRevisionId");
    visitDemand((planRevisionId!==null)!==(feedbackRevisionId!==null),"visit_action_basis_required");
    return command(ctx,"schedule_action",v,id,async()=>{
      const b=await stored(ctx,id);expected(v,b);visitDemand(b.visit.status!=="cancelled","visit_finished");
      if(ownerSub!==ctx.sub){visitDemand(can(ctx.holder,ctx.entitlement,"account.upsert","data").allowed,"permission_denied");await members(ctx,[ownerSub]);}
      const plan=b.plans.find(row=>row.id===planRevisionId&&row.kind==="confirmed"),feedback=b.feedback.find(row=>row.id===feedbackRevisionId);
      visitDemand(plan||feedback,"visit_action_basis_unavailable");
      visitDemand((!plan||plan.id===b.visit.confirmedPlanId)&&(!feedback||feedback.id===b.visit.latestFeedbackId),"visit_action_basis_changed");
      const ids=plan?.content.opportunityIds??feedback!.opportunityIds;
      visitDemand(opportunityId===null||ids.includes(opportunityId),"visit_action_outside_scope");
      await scope(ctx,b.visit.accountId,opportunityId?[opportunityId]:[]);
      const row={id:randomUUID(),workspaceId:ctx.workspaceId,visitId:id,statement,ownerSub,dueAt,opportunityId,planRevisionId,feedbackRevisionId,createdBySub:ctx.sub,createdAt:new Date()};
      await ctx.store.appendAction(row);
      visitDemand(await ctx.store.update(ctx.workspaceId,id,b.visit.revision,nextPatch(b.visit)),"visit_conflict");
      return {visitId:id,revision:b.visit.revision+1,actionId:row.id};
    });
  });
}
export async function recordVisitActionResult(ctx: VisitContext, id: string, input: unknown): Promise<RuleResult<VisitMutationResult>> {
  return guarded(async()=>{
    id=visitId(id,"visitId");const v=visitObject(input,["requestId","revision","actionId","result","occurredAt"]);
    const actionId=visitId(v.actionId,"actionId"),result=visitText(v.result,10000,"result",true),occurredAt=new Date(visitInstant(v.occurredAt,"occurredAt"));
    visitDemand(occurredAt.getTime()<=Date.now(),"occurred_in_future","occurredAt");
    return command(ctx,"record_action_result",v,id,async()=>{
      const b=await stored(ctx,id);expected(v,b);const action=b.actions.find(row=>row.id===actionId);
      visitDemand(action,"not_found");visitDemand(action.ownerSub===ctx.sub,"visit_action_not_owner");visitDemand(!action.result,"visit_action_already_done");
      const row={id:randomUUID(),workspaceId:ctx.workspaceId,visitId:id,actionId,result,occurredAt,createdBySub:ctx.sub,createdAt:new Date()};
      await ctx.store.appendActionResult(row);
      visitDemand(await ctx.store.update(ctx.workspaceId,id,b.visit.revision,nextPatch(b.visit)),"visit_conflict");
      return {visitId:id,revision:b.visit.revision+1,actionId,actionResultId:row.id};
    });
  });
}
