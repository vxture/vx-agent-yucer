import type { VisitAdvice, VisitAdviceCapability, VisitAdviceInput } from "./lib/visit-advice";

export interface VisitAdviceReport {
  id: string; workspaceId: string; visitId: string; accountId: string; capability: VisitAdviceCapability;
  runId: string; visitRevision: number; planRevisionId: string | null; feedbackRevisionId: string | null;
  sourceFingerprint: string; opportunityIds: string[]; input: VisitAdviceInput; content: VisitAdvice;
  modelCodes: string[]; createdBySub: string; createdAt: Date;
}
export type VisitAdviceReportView = VisitAdviceReport & { current: boolean };
export interface VisitAdvicePublication {
  id: string; workspaceId: string; visitId: string; accountId: string; reportId: string;
  targetOpportunityId: string | null; blockIds: string[]; content: VisitAdvice; sourceFingerprint: string;
  actorSub: string; requestId: string; requestHash: string; createdAt: Date;
}
export interface VisitAdviceReportStore {
  readonly persisted: boolean;
  transaction<T>(work: () => Promise<T>): Promise<T>;
  lock(workspaceId: string, visitId: string, requestKey: string): Promise<void>;
  report(workspaceId: string, id: string): Promise<VisitAdviceReport | null>;
  reports(workspaceId: string, visitId: string): Promise<VisitAdviceReport[]>;
  saveReport(report: VisitAdviceReport): Promise<VisitAdviceReport>;
  publicationReceipt(workspaceId: string, actorSub: string, requestId: string): Promise<VisitAdvicePublication | null>;
  publish(publication: VisitAdvicePublication): Promise<void>;
  publications(workspaceId: string, filter: { accountId?: string; opportunityId?: string; visitId?: string }): Promise<VisitAdvicePublication[]>;
}
const copy = <T>(value: T): T => structuredClone(value);
export class InMemoryVisitAdviceReportStore implements VisitAdviceReportStore {
  readonly persisted = false;
  private reportRows: VisitAdviceReport[] = [];
  private publicationRows: VisitAdvicePublication[] = [];
  private tail: Promise<unknown> = Promise.resolve();
  transaction<T>(work: () => Promise<T>): Promise<T> {
    const operation = this.tail.catch(() => undefined).then(async () => {
      const before = copy({ reports: this.reportRows, publications: this.publicationRows });
      try { return await work(); } catch (error) { this.reportRows = before.reports; this.publicationRows = before.publications; throw error; }
    });
    this.tail = operation; return operation;
  }
  async lock(_workspaceId: string, _visitId: string, _requestKey: string) {}
  async report(workspaceId: string, id: string) { return copy(this.reportRows.find(row => row.workspaceId === workspaceId && row.id === id) ?? null); }
  async reports(workspaceId: string, visitId: string) { return copy(this.reportRows.filter(row => row.workspaceId === workspaceId && row.visitId === visitId).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())); }
  async saveReport(report: VisitAdviceReport) {
    const existing = this.reportRows.find(row => row.workspaceId === report.workspaceId && row.runId === report.runId);
    if (existing) return copy(existing);
    this.reportRows.push(copy(report)); return copy(report);
  }
  async publicationReceipt(workspaceId: string, actorSub: string, requestId: string) { return copy(this.publicationRows.find(row => row.workspaceId === workspaceId && row.actorSub === actorSub && row.requestId === requestId) ?? null); }
  async publish(publication: VisitAdvicePublication) { this.publicationRows.push(copy(publication)); }
  async publications(workspaceId: string, filter: { accountId?: string; opportunityId?: string; visitId?: string }) { return copy(this.publicationRows.filter(row => row.workspaceId === workspaceId && (!filter.accountId || row.accountId === filter.accountId) && (!filter.opportunityId || row.targetOpportunityId === filter.opportunityId) && (!filter.visitId || row.visitId === filter.visitId)).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())); }
}
