import type { InteractionRecord } from "./field-store";
import type { VisitPlanContent, VisitStatus } from "./lib/visit";

export interface VisitRecord {
  id: string; workspaceId: string; accountId: string; visitNo: string; subject: string; ownerSub: string;
  status: VisitStatus; revision: number; currentPlanId: string | null; confirmedPlanId: string | null;
  latestFeedbackId: string | null; sourceVisitId: string | null; createdAt: Date; updatedAt: Date;
}
export interface VisitPlanRevision {
  id: string; visitId: string; workspaceId: string; revision: number; kind: "draft" | "confirmed";
  confirmsRevisionId: string | null; content: VisitPlanContent; createdBySub: string; createdAt: Date;
}
export interface VisitFeedbackRevision {
  id: string; visitId: string; workspaceId: string; revision: number; interactionId: string;
  planRevisionId: string | null; correctsFeedbackId: string | null; opportunityIds: string[];
  createdBySub: string; createdAt: Date;
}
export interface VisitReceipt {
  id: string; workspaceId: string; actorSub: string; requestId: string; requestHash: string;
  action: string; visitId: string; revision: number; planRevisionId: string | null;
  feedbackRevisionId: string | null; actionId: string | null; actionResultId: string | null; createdAt: Date;
}
export interface VisitAction {
  id: string; workspaceId: string; visitId: string; statement: string; ownerSub: string; dueAt: Date;
  opportunityId: string | null; planRevisionId: string | null; feedbackRevisionId: string | null;
  createdBySub: string; createdAt: Date;
}
export interface VisitActionResult {
  id: string; workspaceId: string; visitId: string; actionId: string; result: string;
  occurredAt: Date; createdBySub: string; createdAt: Date;
}
export interface VisitStoredBundle {
  visit: VisitRecord; plans: VisitPlanRevision[]; feedback: VisitFeedbackRevision[];
  actions: (VisitAction & { status: "pending" | "done"; result: VisitActionResult | null })[];
}
export interface VisitBundle extends Omit<VisitStoredBundle, "feedback"> {
  feedback: (VisitFeedbackRevision & { interaction: InteractionRecord })[];
}
export type VisitMutationResult = VisitBundle & { receipt: VisitReceipt; replayed: boolean };
export interface VisitReadFilter { id?: string; term?: string }
export interface VisitBasicRecord { visit: VisitRecord; plan: VisitPlanRevision | null }
export interface VisitStore {
  readonly persisted: boolean;
  transaction<T>(work: () => Promise<T>): Promise<T>;
  lock(workspaceId: string, actorSub: string, requestId: string, visitId?: string): Promise<void>;
  receipt(workspaceId: string, actorSub: string, requestId: string): Promise<VisitReceipt | null>;
  load(workspaceId: string, visitId: string): Promise<VisitStoredBundle | null>;
  list(workspaceId: string, accountId?: string, filter?: VisitReadFilter): Promise<VisitRecord[]>;
  create(visit: VisitRecord): Promise<void>;
  update(workspaceId: string, visitId: string, revision: number, patch: Pick<VisitRecord,"status"|"currentPlanId"|"confirmedPlanId"|"latestFeedbackId">): Promise<boolean>;
  appendPlan(plan: VisitPlanRevision): Promise<void>;
  appendFeedback(feedback: VisitFeedbackRevision): Promise<void>;
  appendAction(action: VisitAction): Promise<void>;
  appendActionResult(result: VisitActionResult): Promise<void>;
  appendReceipt(receipt: VisitReceipt): Promise<void>;
}
const copy = <T>(value: T): T => structuredClone(value);
export class InMemoryVisitStore implements VisitStore {
  readonly persisted = false;
  private visits = new Map<string, VisitRecord>();
  private plans: VisitPlanRevision[] = [];
  private feedback: VisitFeedbackRevision[] = [];
  private receipts: VisitReceipt[] = [];
  private actions: VisitAction[] = [];
  private results: VisitActionResult[] = [];
  private tail: Promise<unknown> = Promise.resolve();
  transaction<T>(work: () => Promise<T>): Promise<T> {
    const run = this.tail.catch(() => undefined).then(async () => {
      const before = copy({visits:this.visits,plans:this.plans,feedback:this.feedback,receipts:this.receipts,actions:this.actions,results:this.results});
      try { return await work(); } catch (error) { Object.assign(this,before); throw error; }
    });
    this.tail = run; return run;
  }
  async lock(_workspaceId: string, _actorSub: string, _requestId: string, _visitId?: string) {}
  async receipt(workspaceId: string, actorSub: string, requestId: string) {
    return copy(this.receipts.find(row => row.workspaceId === workspaceId && row.actorSub === actorSub && row.requestId === requestId) ?? null);
  }
  async load(workspaceId: string, visitId: string): Promise<VisitStoredBundle | null> {
    const visit = this.visits.get(visitId);
    if (!visit || visit.workspaceId !== workspaceId) return null;
    return copy({visit,plans:this.plans.filter(row => row.visitId === visitId),feedback:this.feedback.filter(row => row.visitId === visitId),
      actions:this.actions.filter(row => row.visitId === visitId).map(row => {const result=this.results.find(result=>result.actionId===row.id)??null;return {...row,status:result?"done" as const:"pending" as const,result};})});
  }
  async list(workspaceId: string, accountId?: string, filter?: VisitReadFilter) {
    return copy([...this.visits.values()].filter(row => row.workspaceId === workspaceId && (!accountId || row.accountId === accountId) && (!filter?.id || row.id === filter.id) && (!filter?.term || row.subject === filter.term || row.visitNo === filter.term || row.id === filter.term)).sort((a,b) => b.updatedAt.getTime()-a.updatedAt.getTime()));
  }
  async create(visit: VisitRecord) { if (this.visits.has(visit.id)) throw Error("visit_exists"); this.visits.set(visit.id,copy(visit)); }
  async update(workspaceId: string, visitId: string, revision: number, patch: Pick<VisitRecord,"status"|"currentPlanId"|"confirmedPlanId"|"latestFeedbackId">) {
    const row = this.visits.get(visitId);
    if (!row || row.workspaceId !== workspaceId || row.revision !== revision) return false;
    this.visits.set(visitId,{...row,...copy(patch),revision:revision+1,updatedAt:new Date()}); return true;
  }
  async appendPlan(plan: VisitPlanRevision) { this.plans.push(copy(plan)); }
  async appendFeedback(feedback: VisitFeedbackRevision) { this.feedback.push(copy(feedback)); }
  async appendAction(action: VisitAction) { this.actions.push(copy(action)); }
  async appendActionResult(result: VisitActionResult) { this.results.push(copy(result)); }
  async appendReceipt(receipt: VisitReceipt) { this.receipts.push(copy(receipt)); }
}
