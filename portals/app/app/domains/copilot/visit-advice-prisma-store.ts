import type { Prisma } from "@prisma/client";
import { getPrismaClient, withDomainTransaction } from "../../lib/db";
import type { VisitAdvice, VisitAdviceCapability, VisitAdviceInput } from "./lib/visit-advice";
import type { VisitAdvicePublication, VisitAdviceReport, VisitAdviceReportStore } from "./visit-advice-store";

const json = (value: unknown) => JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
const report = (row: Record<string, unknown>) => ({ ...row, capability: row.capability as VisitAdviceCapability, input: row.input as VisitAdviceInput, content: row.content as VisitAdvice }) as unknown as VisitAdviceReport;
const publication = (row: Record<string, unknown>) => ({ ...row, content: row.content as VisitAdvice }) as unknown as VisitAdvicePublication;
export class PrismaVisitAdviceReportStore implements VisitAdviceReportStore {
  readonly persisted = true;
  transaction<T>(work: () => Promise<T>) { return withDomainTransaction(work); }
  async lock(workspaceId: string, visitId: string, requestKey: string) {
    const db = await getPrismaClient();
    await db.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('visit_advice'),hashtext(${`${workspaceId}:${requestKey}`}))`;
    await db.$queryRaw`SELECT id FROM yucer_field.visit WHERE workspace_id=${workspaceId}::uuid AND id=${visitId}::uuid FOR UPDATE`;
  }
  async report(workspaceId: string, id: string) {
    const row = await (await getPrismaClient()).visitAdviceReport.findFirst({ where: { workspaceId, id } });
    return row ? report(row) : null;
  }
  async reports(workspaceId: string, visitId: string) { return (await (await getPrismaClient()).visitAdviceReport.findMany({ where: { workspaceId, visitId }, orderBy: { createdAt: "desc" } })).map(report); }
  async saveReport(value: VisitAdviceReport) {
    const db = await getPrismaClient();
    await db.visitAdviceReport.createMany({ data: [{ ...value, input: json(value.input), content: json(value.content) }], skipDuplicates: true });
    const stored = await db.visitAdviceReport.findUnique({ where: { workspaceId_runId: { workspaceId: value.workspaceId, runId: value.runId } } });
    if (!stored) throw Error("visit_advice_report_missing");
    return report(stored);
  }
  async publicationReceipt(workspaceId: string, actorSub: string, requestId: string) {
    const row = await (await getPrismaClient()).visitAdvicePublication.findUnique({ where: { workspaceId_actorSub_requestId: { workspaceId, actorSub, requestId } } });
    return row ? publication(row) : null;
  }
  async publish(value: VisitAdvicePublication) { await (await getPrismaClient()).visitAdvicePublication.create({ data: { ...value, content: json(value.content) } }); }
  async publications(workspaceId: string, filter: { accountId?: string; opportunityId?: string; visitId?: string }) {
    return (await (await getPrismaClient()).visitAdvicePublication.findMany({ where: { workspaceId, ...(filter.accountId ? { accountId: filter.accountId } : {}), ...(filter.opportunityId ? { targetOpportunityId: filter.opportunityId } : {}), ...(filter.visitId ? { visitId: filter.visitId } : {}) }, orderBy: { createdAt: "desc" } })).map(publication);
  }
}
