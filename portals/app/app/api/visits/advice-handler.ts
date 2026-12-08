import { readVisit } from "../../domains/account/visit-service";
import { listVisitAdvicePublications, listVisitAdviceReports, publishVisitAdvice, runVisitAdvice, type VisitAdviceContext } from "../../domains/copilot/visit-advice-service";
import type { RuleResult } from "../../domains/shared/result";
import { errorResponse } from "../../platform/envelope";
import { visitAdviceContext, type VisitAdviceAccessMode } from "./advice-context";
import { visitAdviceDiagnostics, type VisitAdviceDiagnosticSink } from "./advice-diagnostics";
import { privateRequest, readTaskBody, visitResponse } from "./http";

type Params = { params: Promise<{ visitId: string }> };
export interface VisitAdviceHandlerDependencies {
  context: (mode: VisitAdviceAccessMode) => Promise<VisitAdviceContext | null>;
  diagnosticSink?: VisitAdviceDiagnosticSink;
}

/** The mode follows the command, while every domain permission/scope check remains authoritative. */
export function createVisitAdviceHandlers(dependencies: VisitAdviceHandlerDependencies = { context: visitAdviceContext }) {
  return {
    GET: async (_request: Request, { params }: Params): Promise<Response> => {
      const diagnostic = visitAdviceDiagnostics(dependencies.diagnosticSink);
      const respond = <T>(result: RuleResult<T>) => {
        if (!result.ok) diagnostic.refused(result.violations[0]?.code);
        return visitResponse(result);
      };
      try {
        const ctx = await dependencies.context("read");
        if (!ctx) return errorResponse(403, "VISIT_ACCESS_DENIED", "visit access refused");
        const id = (await params).visitId;
        diagnostic.stage("visit");
        const visit = await readVisit(ctx, id); if (!visit.ok) return respond(visit);
        diagnostic.stage("reports");
        const reports = await listVisitAdviceReports(ctx, id); if (!reports.ok) return respond(reports);
        diagnostic.stage("publications");
        const publications = await listVisitAdvicePublications(ctx, { accountId: visit.value.visit.accountId, visitId: id });
        if (!publications.ok) return respond(publications);
        return Response.json({ reports: reports.value, publications: publications.value.filter(row => row.visitId === id) }, { headers: { "Cache-Control": "private, no-store" } });
      } catch (error) {
        diagnostic.exception(error);
        return errorResponse(503, "VISIT_ADVICE_UNAVAILABLE", "visit advice unavailable");
      }
    },
    POST: async (request: Request, { params }: Params): Promise<Response> => {
      const rejected = privateRequest(request); if (rejected) return rejected;
      const body = await readTaskBody(request); if (!body.ok) return body.response;
      const value = body.value as { command?: unknown; input?: unknown; capability?: unknown };
      if (!value || typeof value !== "object" || Array.isArray(value)) return errorResponse(400, "VISIT_INVALID_INPUT", "invalid advice command");
      const diagnostic = visitAdviceDiagnostics(dependencies.diagnosticSink);
      const respond = <T>(result: RuleResult<T>) => {
        if (!result.ok) diagnostic.refused(result.violations[0]?.code);
        return visitResponse(result);
      };
      try {
        const generate = value.command === "generate" && Object.keys(value).every(key => ["command", "capability"].includes(key));
        const ctx = await dependencies.context(generate ? "generate" : "read");
        if (!ctx) return errorResponse(403, "VISIT_ACCESS_DENIED", "visit access refused");
        const id = (await params).visitId;
        diagnostic.stage("visit");
        const visit = await readVisit(ctx, id); if (!visit.ok) return respond(visit);
        if (generate) {
          diagnostic.stage("generate");
          return respond(await runVisitAdvice(ctx, { visitId: id, capability: value.capability }));
        }
        if (value.command === "publish" && Object.keys(value).every(key => ["command", "input"].includes(key))) {
          const input = value.input as { reportId?: unknown };
          if (!input || typeof input !== "object" || Array.isArray(input)) return errorResponse(400, "VISIT_INVALID_INPUT", "invalid publication");
          diagnostic.stage("reports");
          const reports = await listVisitAdviceReports(ctx, id); if (!reports.ok) return respond(reports);
          if (!reports.value.some(row => row.id === input.reportId)) return errorResponse(404, "VISIT_REPORT_NOT_FOUND", "report unavailable");
          diagnostic.stage("publish");
          return respond(await publishVisitAdvice(ctx, value.input));
        }
        return errorResponse(400, "VISIT_INVALID_COMMAND", "unknown advice command");
      } catch (error) {
        diagnostic.exception(error);
        return errorResponse(503, "VISIT_ADVICE_UNAVAILABLE", "visit advice unavailable");
      }
    },
  };
}
