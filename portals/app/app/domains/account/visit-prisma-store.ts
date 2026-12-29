import type { Prisma } from "@prisma/client";
import { getPrismaClient, withDomainTransaction } from "../../lib/db";
import { assertWritable } from "../shared/column-locks";
import type { VisitPlanContent, VisitStatus } from "./lib/visit";
import type { VisitAction, VisitActionResult, VisitFeedbackRevision, VisitPlanRevision, VisitReceipt, VisitRecord, VisitStore, VisitStoredBundle, VisitReadFilter } from "./visit-store";
const json = (value: unknown) => JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;

export class PrismaVisitStore implements VisitStore {
  readonly persisted = true;
  transaction<T>(work: () => Promise<T>): Promise<T> { return withDomainTransaction(work); }
  async lock(workspaceId: string, actorSub: string, requestId: string, visitId?: string) {
    const db = await getPrismaClient();
    await db.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('yucer_visit_request'),hashtext(${`${workspaceId}:${actorSub}:${requestId}`}))`;
    if (visitId) await db.$queryRaw`SELECT id FROM yucer_field.visit WHERE id=${visitId}::uuid AND workspace_id=${workspaceId}::uuid FOR UPDATE`;
  }
  async receipt(workspaceId: string, actorSub: string, requestId: string): Promise<VisitReceipt | null> {
    return (await getPrismaClient()).visitCommandReceipt.findUnique({where:{workspaceId_actorSub_requestId:{workspaceId,actorSub,requestId}}});
  }
  async load(workspaceId: string, visitId: string): Promise<VisitStoredBundle | null> {
    const db = await getPrismaClient(), visit = await db.visit.findFirst({where:{workspaceId,id:visitId}});
    if (!visit) return null;
    const where = {workspaceId,visitId};
    const plans = await db.visitPlanRevision.findMany({where,orderBy:{revision:"asc"}});
    const feedback = await db.visitFeedbackRevision.findMany({where,orderBy:{revision:"asc"}});
    const scopes = await db.visitFeedbackScope.findMany({where});
    const actions = await db.visitAction.findMany({where,orderBy:{createdAt:"asc"}});
    const results = await db.visitActionResult.findMany({where});
    return {visit:{...visit,status:visit.status as VisitStatus},
      plans:plans.map(row => ({...row,kind:row.kind as "draft"|"confirmed",content:row.content as unknown as VisitPlanContent})),
      feedback:feedback.map(row => ({...row,opportunityIds:scopes.filter(scope => scope.feedbackRevisionId === row.id).map(scope => scope.opportunityId).sort()})),
      actions:actions.map(row => {const result=results.find(result=>result.actionId===row.id)??null;return {...row,status:result?"done":"pending",result};})};
  }
  async list(workspaceId: string, accountId?: string, filter?: VisitReadFilter): Promise<VisitRecord[]> {
    const rows = await (await getPrismaClient()).visit.findMany({where:{workspaceId,...(accountId ? {accountId} : {}),...(filter?.id?{id:filter.id}:{}),...(filter?.term?{OR:[{subject:filter.term},{visitNo:filter.term},...(/^[a-f0-9]{8}-[a-f0-9-]{27}$/i.test(filter.term)?[{id:filter.term}]:[])]}:{})},orderBy:{updatedAt:"desc"}});
    return rows.map(row => ({...row,status:row.status as VisitStatus}));
  }
  async create(visit: VisitRecord) { await (await getPrismaClient()).visit.create({data:visit}); }
  async update(workspaceId: string, visitId: string, revision: number, patch: Pick<VisitRecord,"status"|"currentPlanId"|"confirmedPlanId"|"latestFeedbackId">) {
    if (!assertWritable("yucer_field.visit",{status:patch.status,revision:revision+1,current_plan_id:patch.currentPlanId,
      confirmed_plan_id:patch.confirmedPlanId,latest_feedback_id:patch.latestFeedbackId,updated_at:new Date()}).ok) throw Error("visit_column_not_writable");
    const result = await (await getPrismaClient()).visit.updateMany({where:{id:visitId,workspaceId,revision},data:{...patch,revision:{increment:1},updatedAt:new Date()}});
    return result.count === 1;
  }
  async appendPlan(plan: VisitPlanRevision) {
    const db = await getPrismaClient();
    await db.visitPlanRevision.create({data:{...plan,content:json(plan.content)}});
    for (const opportunityId of plan.content.opportunityIds)
      await db.visitOpportunityScope.create({data:{workspaceId:plan.workspaceId,visitId:plan.visitId,planRevisionId:plan.id,opportunityId}});
  }
  async appendFeedback(feedback: VisitFeedbackRevision) {
    const db = await getPrismaClient(), {opportunityIds,...data} = feedback;
    await db.visitFeedbackRevision.create({data:{...data,opportunityIds}});
    for (const opportunityId of opportunityIds)
      await db.visitFeedbackScope.create({data:{workspaceId:feedback.workspaceId,visitId:feedback.visitId,feedbackRevisionId:feedback.id,opportunityId}});
  }
  async appendReceipt(receipt: VisitReceipt) { await (await getPrismaClient()).visitCommandReceipt.create({data:receipt}); }
  async appendAction(action: VisitAction) { await (await getPrismaClient()).visitAction.create({data:action}); }
  async appendActionResult(result: VisitActionResult) { await (await getPrismaClient()).visitActionResult.create({data:result}); }
}
