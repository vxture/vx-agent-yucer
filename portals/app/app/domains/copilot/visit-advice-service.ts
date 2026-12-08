import { randomUUID } from "node:crypto";
import { AtlasClient } from "../../agent/atlas/client";
import { RunosClient } from "../../agent/runos/client";
import { can } from "../../authz/decide";
import { ADVISOR_RUN_TURN_METER } from "../../usage/lib/copilot-turns";
import type { AdvisorMeter } from "../../usage/lib/advisor-runs";
import { readVisit, type VisitContext } from "../account/visit-service";
import { visitId, visitObject, VisitInputError } from "../account/lib/visit";
import { fail, ok, violation, type RuleResult, type Violation } from "../shared/result";
import { runAdvisor } from "./advisor";
import { runCopilotTurn, type TurnDeps } from "./turn-service";
import type { CopilotStore } from "./store";
import { canDecideProposal, canRunAdvisor } from "./lib/advisor-gate";
import { admitVisitAdvice, buildVisitAdviceQuestion, VISIT_ADVICE_RULE_VERSION, type VisitAdvice, type VisitAdviceCapability } from "./lib/visit-advice";
import { loadVisitAdviceSnapshot, visitSourceFingerprint } from "./visit-advice-source";
import type { VisitAdvicePublication, VisitAdviceReport, VisitAdviceReportStore, VisitAdviceReportView } from "./visit-advice-store";

export interface VisitAdviceContext extends VisitContext {
  copilotStore: CopilotStore;
  reportStore: VisitAdviceReportStore;
  tenantId: string;
  scope?: unknown;
  subjectToken?: string;
  refresh?: () => Promise<VisitAdviceContext | null>;
}
export type VisitAdviceDeps = TurnDeps & { advisorMeter?: AdvisorMeter };
class AdviceFailure extends Error { constructor(readonly violations: Violation[]) { super("visit_advice_refused"); } }
function value<T>(result: RuleResult<T>): T { if (!result.ok) throw new AdviceFailure(result.violations); return result.value; }
function demand(condition: unknown, code: string, field?: string): asserts condition { if (!condition) throw new AdviceFailure([violation(code, "visit advice operation refused", field)]); }
async function fresh(ctx: VisitAdviceContext): Promise<VisitAdviceContext> {
  demand(ctx.refresh || !ctx.reportStore.persisted, "visit_advice_session_refresh_required");
  if (!ctx.refresh) return ctx;
  const next = await ctx.refresh();
  demand(next && next.workspaceId === ctx.workspaceId && next.sub === ctx.sub && next.tenantId === ctx.tenantId, "visit_advice_session_changed");
  return { ...next, refresh: next.refresh ?? ctx.refresh };
}
async function guarded<T>(work: () => Promise<T>): Promise<RuleResult<T>> {
  try { return ok(await work()); } catch (error) {
    if (error instanceof AdviceFailure) return fail(...error.violations);
    if (error instanceof VisitInputError) return fail(violation(error.code, "visit advice operation refused", error.field));
    throw error;
  }
}
function capability(value: unknown): VisitAdviceCapability {
  demand(value === "account.visit.prepare" || value === "account.visit.review", "visit_advice_invalid_capability", "capability");
  return value;
}

/** Fresh isolated generation; caller text, private tasks and memory are absent. */
export async function runVisitAdvice(ctx: VisitAdviceContext, input: unknown, deps: VisitAdviceDeps = { atlasClient: new AtlasClient(), runosClient: new RunosClient() }): Promise<RuleResult<{ report: VisitAdviceReportView; cached: boolean }>> {
  return guarded(async () => {
    ctx = await fresh(ctx);
    const body = visitObject(input, ["visitId", "capability"]);
    const id = visitId(body.visitId, "visitId"), cap = capability(body.capability);
    const source = value(await loadVisitAdviceSnapshot(ctx, id, cap));
    const question = value(buildVisitAdviceQuestion(source.input, cap));
    demand(ctx.tenantId, "tenant_required", "tenantId");
    demand(ctx.subjectToken, "member_token_required", "subjectToken");
    const copilot = { ...ctx, store: ctx.copilotStore };
    const generated = value(await runAdvisor<{ content: VisitAdvice; modelCodes: string[] }>(copilot, {
      capability: cap, kind: cap === "account.visit.prepare" ? "meeting_pack" : "review_draft",
      subject: { type: "account", id: source.input.account.id },
      authorization: { tenantId: ctx.tenantId, scope: ctx.scope },
      cache: { mode: "input_snapshot", version: String(VISIT_ADVICE_RULE_VERSION) },
      input: { ruleVersion: VISIT_ADVICE_RULE_VERSION, sourceFingerprint: source.sourceFingerprint, actor: ctx.sub, permissions: [...ctx.holder.permissions].sort((a, b) => Number(a > b) - Number(a < b)), tenantId: ctx.tenantId, question },
      generate: async ({ runId, atlas }) => {
        const turn = await runCopilotTurn(copilot, {
          question, tenantId: ctx.tenantId, subjectToken: ctx.subjectToken,
          subject: { type: "account", id: source.input.account.id, summary: source.input.account.name },
          capability: cap, profile: "drafting", autopilotActive: false, draftOnly: true, readOnlyTools: false, snapshotOnly: true,
          advisorRun: { featureId: atlas.featureId, runId },
          reviewAnswer: answer => {
            const admitted = admitVisitAdvice(answer, source.input, cap);
            return admitted.ok ? { answer } : { answer, feedback: `Return a corrected complete JSON object, preserving the original business snapshot. Contract violations: ${admitted.violations.map(row => `${row.code}:${row.field ?? "answer"}`).join(", ")}. Do not invent evidence or facts to satisfy the schema.` };
          },
        }, { ...deps, meter: ADVISOR_RUN_TURN_METER });
        if (!turn.ok) return turn;
        const admitted = admitVisitAdvice(turn.value.answer, source.input, cap);
        if (!admitted.ok) return admitted;
        return ok({ content: admitted.value, modelCodes: turn.value.modelCodes });
      },
    }, { meter: deps.advisorMeter }));
    const content = value(admitVisitAdvice(JSON.stringify(generated.content.content), source.input, cap));
    const report = await ctx.reportStore.transaction(async () => {
      await ctx.reportStore.lock(ctx.workspaceId, id, generated.runId);
      const currentCtx = await fresh(ctx);
      demand(canRunAdvisor(currentCtx.holder, currentCtx.entitlement, cap).allowed, "permission_denied");
      const current = value(await loadVisitAdviceSnapshot(currentCtx, id, cap));
      demand(current.sourceFingerprint === source.sourceFingerprint, "visit_advice_sources_changed", "sources");
      return currentCtx.reportStore.saveReport({ id: randomUUID(), workspaceId: ctx.workspaceId, visitId: id, accountId: source.input.account.id,
        capability: cap, runId: generated.runId, visitRevision: current.visitRevision, planRevisionId: source.planRevisionId,
        feedbackRevisionId: source.feedbackRevisionId, sourceFingerprint: source.sourceFingerprint, opportunityIds: source.opportunityIds,
        input: source.input, content, modelCodes: generated.content.modelCodes, createdBySub: ctx.sub, createdAt: new Date() });
    });
    // Permission and source closure apply after persistence too, including a cache hit.
    const visible = value(await readVisitAdviceReport(ctx, report.id));
    demand(visible.current, "visit_advice_sources_changed", "sources");
    return { report: visible, cached: generated.cached };
  });
}

/** Authorized historical reports stay historical; revocation never returns content. */
export async function readVisitAdviceReport(ctx: VisitAdviceContext, reportId: string): Promise<RuleResult<VisitAdviceReportView>> {
  return guarded(async () => {
    ctx = await fresh(ctx);
    const report = await ctx.reportStore.report(ctx.workspaceId, visitId(reportId, "reportId"));
    demand(report, "not_found", "reportId");
    const business = value(await readVisit(ctx, report.visitId));
    demand(business.visit.accountId === report.accountId && report.workspaceId === ctx.workspaceId, "not_found", "reportId");
    const content = value(admitVisitAdvice(JSON.stringify(report.content), report.input, report.capability));
    const current = await loadVisitAdviceSnapshot(ctx, report.visitId, report.capability);
    if (!current.ok) {
      const staleOnly = current.violations.every(row => row.code.startsWith("visit_advice_"));
      demand(staleOnly, current.violations[0]?.code ?? "visit_advice_source_unavailable", "sources");
    }
    return { ...report, content, current: current.ok && current.value.sourceFingerprint === report.sourceFingerprint };
  });
}
export async function listVisitAdviceReports(ctx: VisitAdviceContext, visitIdValue: string): Promise<RuleResult<VisitAdviceReportView[]>> {
  return guarded(async () => {
    ctx = await fresh(ctx);
    const visit = value(await readVisit(ctx, visitId(visitIdValue, "visitId")));
    const result: VisitAdviceReportView[] = [];
    for (const row of await ctx.reportStore.reports(ctx.workspaceId, visit.visit.id)) {
      const report = await readVisitAdviceReport(ctx, row.id);
      // Earlier rule versions admitted content-free reviews. Keep their stored
      // audit rows but never present them as an analysis or block valid reports.
      if (!report.ok && report.violations.every(v => v.code === "visit_advice_empty_review")) continue;
      result.push(value(report));
    }
    return result;
  });
}

function selectedContent(report: VisitAdviceReport, ids: string[], opportunityId: string | null): VisitAdvice {
  const blocks = report.content.blocks.filter(block => ids.includes(block.id));
  demand((blocks.length > 0 || report.content.blocks.length === 0) && blocks.length === ids.length, "visit_advice_invalid_selection", "blockIds");
  demand(opportunityId === null || (report.opportunityIds.includes(opportunityId) && blocks.every(block => block.opportunityId === opportunityId)), "visit_advice_invalid_scope", "targetOpportunityId");
  if (report.content.capability === "account.visit.prepare") return { ...report.content, blocks: blocks as typeof report.content.blocks };
  const selectedGoals = new Set(blocks.map(block => block.goalId));
  const selectedOpportunities = new Set(blocks.map(block => block.opportunityId));
  const accepts = (row: { goalId: string | null; opportunityId: string | null }) =>
    (opportunityId === null || row.opportunityId === opportunityId) && (row.goalId === null ? blocks.length === 0 || row.opportunityId === null || selectedOpportunities.has(row.opportunityId) : selectedGoals.has(row.goalId));
  return { ...report.content, blocks: blocks as typeof report.content.blocks,
    positive: report.content.positive.filter(accepts), gaps: report.content.gaps.filter(accepts), mistakes: report.content.mistakes.filter(accepts),
    uncertain: report.content.uncertain.filter(accepts), actions: report.content.actions.filter(accepts) };
}
export async function publishVisitAdvice(ctx: VisitAdviceContext, input: unknown): Promise<RuleResult<{ publication: VisitAdvicePublication; replayed: boolean }>> {
  return guarded(async () => {
    ctx = await fresh(ctx);
    const body = visitObject(input, ["reportId", "requestId", "targetOpportunityId", "blockIds"]);
    const reportId = visitId(body.reportId, "reportId"), requestId = visitId(body.requestId, "requestId");
    const targetOpportunityId = body.targetOpportunityId == null ? null : visitId(body.targetOpportunityId, "targetOpportunityId");
    demand(Array.isArray(body.blockIds) && body.blockIds.length <= 30 && body.blockIds.every(id => typeof id === "string" && id.length <= 180), "visit_advice_invalid_selection", "blockIds");
    const blockIds = [...body.blockIds] as string[];
    demand(new Set(blockIds).size === blockIds.length, "visit_advice_invalid_selection", "blockIds");
    const initial = value(await readVisitAdviceReport(ctx, reportId));
    demand(can(ctx.holder, ctx.entitlement, "account.interaction.record", "data").allowed && canDecideProposal(ctx.holder, ctx.entitlement, initial.capability).allowed, "permission_denied");
    const requestHash = visitSourceFingerprint({ reportId, targetOpportunityId, blockIds: [...blockIds].sort((a, b) => Number(a > b) - Number(a < b)) });
    return ctx.reportStore.transaction(async () => {
      await ctx.reportStore.lock(ctx.workspaceId, initial.visitId, `${ctx.sub}:${requestId}`);
      const currentCtx = await fresh(ctx);
      demand(can(currentCtx.holder, currentCtx.entitlement, "account.interaction.record", "data").allowed && canDecideProposal(currentCtx.holder, currentCtx.entitlement, initial.capability).allowed, "permission_denied");
      const previous = await ctx.reportStore.publicationReceipt(ctx.workspaceId, ctx.sub, requestId);
      if (previous) {
        demand(previous.requestHash === requestHash, "visit_advice_request_conflict", "requestId");
        // A receipt preserves the published snapshot, never its former access.
        // Recheck the full historical closure through the freshly scoped stores.
        value(await readVisitAdviceReport(currentCtx, reportId));
        return { publication: previous, replayed: true };
      }
      const report = value(await readVisitAdviceReport(currentCtx, reportId));
      demand(report.current, "visit_advice_sources_changed", "reportId");
      const publication: VisitAdvicePublication = { id: randomUUID(), workspaceId: ctx.workspaceId, visitId: report.visitId, accountId: report.accountId,
        reportId, targetOpportunityId, blockIds, content: selectedContent(report, blockIds, targetOpportunityId), sourceFingerprint: report.sourceFingerprint,
        actorSub: ctx.sub, requestId, requestHash, createdAt: new Date() };
      await ctx.reportStore.publish(publication);
      return { publication, replayed: false };
    });
  });
}
export async function listVisitAdvicePublications(ctx: VisitAdviceContext, filter: { accountId?: string; opportunityId?: string; visitId?: string }): Promise<RuleResult<(VisitAdvicePublication & { current: boolean })[]>> {
  return guarded(async () => {
    ctx = await fresh(ctx);
    demand(filter.accountId || filter.opportunityId || filter.visitId, "visit_advice_filter_required");
    if (filter.accountId) visitId(filter.accountId, "accountId");
    if (filter.opportunityId) visitId(filter.opportunityId, "opportunityId");
    if (filter.visitId) {
      const visit = value(await readVisit(ctx, visitId(filter.visitId, "visitId")));
      demand(!filter.accountId || visit.visit.accountId === filter.accountId, "not_found", "accountId");
    }
    const result = [];
    for (const publication of await ctx.reportStore.publications(ctx.workspaceId, filter)) {
      if (filter.visitId && publication.visitId !== filter.visitId) continue;
      const checked = await readVisitAdviceReport(ctx, publication.reportId);
      if (!checked.ok && checked.violations.every(v => v.code === "visit_advice_empty_review")) continue;
      const report = value(checked);
      result.push({ ...publication, current: report.current });
    }
    return result;
  });
}
