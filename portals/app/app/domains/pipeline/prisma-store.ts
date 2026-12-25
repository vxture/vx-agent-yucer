import type { Prisma } from "@prisma/client";
import { DEFAULT_DEAL_SCORE_WEIGHTS, type DealScoreWeights } from "./lib/deal-score";
import { withDomainTransaction, getPrismaClient } from "../../lib/db";
import { assertWritable } from "../shared/column-locks";
import { money, type Money } from "../shared/money";
import type { ForecastCategory, ScopeType, SnapshotRow } from "./lib/forecast";
import {
  DEFAULT_FORECAST_THRESHOLDS,
  type ForecastThresholds,
} from "./lib/forecast-rule";
import {
  DEFAULT_STAGE_DEFINITIONS,
  type OpportunityStatus,
  type Stage,
  type AbandonPlan,
  type StageChangePlan,
} from "./lib/stage";
import {
  claimStateOf,
  groupBy,
  stageMachineClaim,
  type BusinessFormRecord,
  type CommercialTermsPatch,
  type ContractTypeRecord,
  type DealExitRecord,
  type NewOpportunity,
  type NewWinLossReview,
  type WinLossReviewRecord,
  type WinLossReasonRecord,
  type StageDefinitionRecord,
  type OpportunityFilter,
  type OpportunityRecord,
  type PipelineStore,
  type StageEventRecord,
} from "./store";
import { diffClaims, type ClaimContext, type ClaimEventRecord, type ClaimState } from "./lib/claims";
import type { EvidenceVersion } from "./lib/evidence";
import type { CompetitorEntry, CompetitorRecord, CriterionRecord, Fit, ShapedBy } from "./lib/competition";
import type { ExitCriterion, ExitCriterionKind } from "./lib/exit-criteria";
import { lockKey } from "../shared/allocate";

// Prisma-backed PipelineStore over yucer_pipeline.
//
// Every write runs assertWritable() against the column-lock mirror BEFORE it
// reaches the driver. The database would reject an illegal column anyway - that
// is the backstop - but it rejects with `permission denied for column ...` from
// inside the adapter, at runtime, on whichever code path happened to build the
// bad patch. Checking here turns that into a named violation at the call site.
//
// The check is not redundant with the rule functions either: those decide what
// SHOULD change, this decides what MAY be written. A bug that skips a rule
// function still hits this.

const OPPORTUNITY_TABLE = "yucer_pipeline.opportunity";
const WIN_LOSS_REASON_TABLE = "yucer_pipeline.win_loss_reason";
// incr/0057. 商机阶段, one row per (workspace, stage code).
const STAGE_DEFINITION_TABLE = "yucer_pipeline.stage_definition";
// incr/0067. The two axes 商机类型 split into, one row per (workspace, code).
const CONTRACT_TYPE_TABLE = "yucer_pipeline.contract_type";
const BUSINESS_FORM_TABLE = "yucer_pipeline.business_form";
// incr/0041. 预测阈值, one row per workspace.
const FORECAST_THRESHOLD_TABLE = "yucer_pipeline.forecast_threshold";
const DEAL_SCORE_WEIGHT_TABLE = "yucer_pipeline.deal_score_weight";

interface OpportunityRow {
  id: string;
  workspaceId: string;
  opportunityNo: string;
  name: string;
  accountId: string;
  planId: string | null;
  campaignId: string | null;
  territoryId: string | null;
  requirement: string;
  ownerSub: string | null;
  stage: string;
  forecastCategory: string;
  amount: { toString(): string } | null;
  currency: string;
  probability: number | null;
  expectedCloseAt: Date | null;
  closedAt: Date | null;
  status: string;
  sourceProjectId: string | null;
  createdAt: Date;
  contractTypeId: string | null;
  businessFormId: string | null;
  customerBudget?: { toString(): string } | null;
  customerBudgetBySub?: string | null;
  customerBudgetAt?: Date | null;
  importanceLevelId?: string | null;
  importanceBySub?: string | null;
  importanceAt?: Date | null;
}

function toRecord(row: OpportunityRow): OpportunityRecord {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    opportunityNo: row.opportunityNo,
    name: row.name,
    accountId: row.accountId,
    planId: row.planId,
    campaignId: row.campaignId,
    territoryId: row.territoryId,
    ownerSub: String(row.ownerSub),
    requirement: String(row.requirement ?? ""),
    stage: row.stage as Stage,
    forecastCategory: row.forecastCategory as ForecastCategory,
    // NUMERIC arrives as a Decimal. Going through Number would silently lose
    // precision on large amounts, so it is parsed from its string form.
    amount: row.amount == null ? null : money(Number(row.amount.toString()), row.currency),
    currency: row.currency,
    probability: row.probability,
    expectedCloseAt: row.expectedCloseAt,
    closedAt: row.closedAt,
    status: row.status as OpportunityStatus,
    sourceProjectId: row.sourceProjectId,
    createdAt: row.createdAt,
    contractTypeId: row.contractTypeId,
    businessFormId: row.businessFormId,
    customerBudget: row.customerBudget == null ? null : Number(row.customerBudget.toString()),
    customerBudgetBySub: row.customerBudgetBySub ?? null,
    customerBudgetAt: row.customerBudgetAt ?? null,
    importanceLevelId: row.importanceLevelId ?? null,
    importanceBySub: row.importanceBySub ?? null,
    importanceAt: row.importanceAt ?? null,
  };
}

export class PrismaPipelineStore implements PipelineStore {
  conversionTransaction<T>(work: () => Promise<T>): Promise<T> { return withDomainTransaction(work); }

  async createOpportunity(workspaceId: string, input: NewOpportunity): Promise<OpportunityRecord> {
    const p = await getPrismaClient();
    // opportunity_no is a human-facing immutable business number. The
    // ADVISORY LOCK is what makes concurrent allocation safe - the transaction
    // alone does not, because READ COMMITTED lets two of them read the same
    // count and both write count+1. It releases at commit or rollback.
    return p.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${lockKey("opportunity_no")}::int, hashtext(${workspaceId})::int)`;
      // The entry stage (incr/0057) MUST be resolved and written explicitly -
      // the DDL's own DEFAULT 'qualify' on opportunity.stage is workspace-
      // agnostic and would violate incr/0058's composite FK the moment a
      // workspace has renamed or removed the code "qualify". SEEDED here
      // too, not just defaulted: a genuinely brand-new workspace creating its
      // very first opportunity has no stage_definition rows at all yet (the
      // DDL's own backfill only reaches a workspace that already had an
      // opportunity, and listStageDefinitions' first-contact seeding only
      // runs once someone opens the stage config page) - falling back to a
      // VALUE with no matching row would still violate the FK the instant
      // this insert runs. ensureStageDefinitionsSeeded is called inside this
      // same transaction, ahead of the insert, so the row it needs always
      // exists by the time it needs it.
      await this.ensureStageDefinitionsSeeded(tx, workspaceId);
      const entry = await this.entryStage(tx, workspaceId);
      const count = await tx.opportunity.count({ where: { workspaceId } });
      const row = await tx.opportunity.create({
        data: {
          workspaceId,
          opportunityNo: `OPP-${String(count + 1).padStart(5, "0")}`,
          name: input.name,
          // Written once, here. accountId and campaignId have no UPDATE grant.
          accountId: input.accountId,
          campaignId: input.campaignId,
          planId: input.planId,
          territoryId: input.territoryId,
          ownerSub: input.ownerSub,
          requirement: input.requirement,
          amount: input.amount?.amount ?? null,
          currency: input.currency,
          stage: entry.stageCode,
          probability: entry.defaultProbability,
          expectedCloseAt: input.expectedCloseAt,
          // Written once, here, for the same reason campaignId is: 0019 grants
          // no UPDATE on it.
          sourceProjectId: input.sourceProjectId ?? null,
          contractTypeId: input.contractTypeId ?? null,
          businessFormId: input.businessFormId ?? null,
          // forecast_category still defaults to pipeline in the DDL.
        },
      });
      return toRecord(row as OpportunityRow);
    });
  }

  /**
   * FIRST-CONTACT SEEDING, from inside createOpportunity's own transaction -
   * the same guard listStageDefinitions uses in service.ts, duplicated here
   * because a brand-new workspace's very first write is not guaranteed to be
   * a visit to the (not yet built) stage config page. Without this, entryStage
   * below would return a CODE with no matching row, and the insert right
   * after it would violate incr/0058's composite FK on its very first try.
   *
   * `skipDuplicates` makes this race-safe without needing the advisory lock
   * that guards opportunity_no: two concurrent first-writes both attempting
   * this insert just both no-op past each other's rows via the unique index,
   * same as ON CONFLICT DO NOTHING would.
   */
  private async ensureStageDefinitionsSeeded(tx: Prisma.TransactionClient, workspaceId: string): Promise<void> {
    const count = await tx.stageDefinition.count({ where: { workspaceId } });
    if (count > 0) return;
    await tx.stageDefinition.createMany({
      data: DEFAULT_STAGE_DEFINITIONS.map((d) => ({
        workspaceId,
        stageCode: d.code,
        name: d.name,
        sortOrder: d.sortOrder,
        defaultProbability: d.defaultProbability,
        isWon: d.isWon,
        isTerminal: d.isTerminal,
      })),
      skipDuplicates: true,
    });
  }

  /** Where a new deal lands: the workspace's own lowest-sort-order OPEN stage.
   *  Falls back to the shipped "qualify"/10 only if DEFAULT_STAGE_DEFINITIONS
   *  itself somehow had no open stage - ensureStageDefinitionsSeeded above is
   *  what actually guarantees a matching row exists by the time this runs. */
  private async entryStage(
    tx: Prisma.TransactionClient,
    workspaceId: string,
  ): Promise<{ stageCode: string; defaultProbability: number }> {
    const row = await tx.stageDefinition.findFirst({
      where: { workspaceId, isTerminal: false },
      orderBy: { sortOrder: "asc" },
    });
    if (row) return { stageCode: row.stageCode, defaultProbability: row.defaultProbability };
    const fallback = DEFAULT_STAGE_DEFINITIONS[0]!;
    return { stageCode: fallback.code, defaultProbability: fallback.defaultProbability };
  }

  async listOpportunities(
    workspaceId: string,
    filter: OpportunityFilter = {},
  ): Promise<OpportunityRecord[]> {
    const p = await getPrismaClient();
    const rows = await p.opportunity.findMany({
      where: {
        workspaceId,
        deletedAt: null,
        ...(filter.id ? { id: filter.id } : {}),
        ...(filter.name ? { name: filter.name } : {}),
        ...(filter.opportunityNo ? { opportunityNo: filter.opportunityNo } : {}),
        ...(filter.includeClosed ? {} : { status: "open" }),
        ...(filter.accountId ? { accountId: filter.accountId } : {}),
        ...(filter.stage ? { stage: filter.stage } : {}),
        ...(filter.ownerSub ? { ownerSub: filter.ownerSub } : {}),
        ...(filter.territoryId ? { territoryId: filter.territoryId } : {}),
      },
      orderBy: [{ expectedCloseAt: "asc" }, { createdAt: "desc" }],
      ...(filter.limit ? { take: filter.limit } : {}),
    });
    return rows.map((r: OpportunityRow) => toRecord(r));
  }

  async listRenewalSourceProjectIds(workspaceId: string): Promise<Set<string>> {
    const p = await getPrismaClient();
    // NOT filtered by status, and not by deletedAt either. A renewal that was
    // opened and lost is still a renewal somebody ran; re-proposing it would
    // argue with the rep who just lost it. distinct + select keeps this to the
    // partial index 0019 adds.
    const rows = await p.opportunity.findMany({
      where: { workspaceId, sourceProjectId: { not: null } },
      select: { sourceProjectId: true },
      distinct: ["sourceProjectId"],
    });
    return new Set(
      rows
        .map((r: { sourceProjectId: string | null }) => r.sourceProjectId)
        .filter((id: string | null): id is string => id !== null),
    );
  }

  async getOpportunity(workspaceId: string, id: string): Promise<OpportunityRecord | null> {
    const p = await getPrismaClient();
    // Scoped by workspace in the WHERE, not checked after the fetch: an id from
    // another workspace must not even be read.
    const row = await p.opportunity.findFirst({ where: { id, workspaceId, deletedAt: null } });
    return row ? toRecord(row as OpportunityRow) : null;
  }

  async applyStageChange(
    workspaceId: string,
    opportunityId: string,
    plan: StageChangePlan,
  ): Promise<boolean> {
    const p = await getPrismaClient();

    const patch: Record<string, unknown> = {
      stage: plan.patch.stage,
      status: plan.patch.status,
      closedAt: plan.patch.closedAt,
      updatedAt: new Date(),
    };
    if (plan.patch.probability !== undefined) patch.probability = plan.patch.probability;
    if (plan.patch.forecastCategory !== undefined) patch.forecastCategory = plan.patch.forecastCategory;

    const guard = assertWritable(OPPORTUNITY_TABLE, patch);
    if (!guard.ok) {
      throw new Error(
        `refusing to write locked columns: ${guard.violations.map((v) => v.message).join("; ")}`,
      );
    }

    // One transaction. The column patch and the journal row are the same fact
    // recorded twice; a partial write leaves the analytics reading a stage
    // history that never happened, or a stage with no history at all.
    return p.$transaction(async (tx) => {
      const before = await lockedClaimState(tx, workspaceId, opportunityId);
      const updated = await tx.opportunity.updateMany({
        where: { id: opportunityId, workspaceId },
        data: patch,
      });
      if (updated.count === 0 || !before) return false;
      await logClaims(tx, workspaceId, opportunityId, before, stageMachineClaim(plan.event.occurredAt));

      await tx.opportunityStageEvent.create({
        data: {
          workspaceId,
          opportunityId,
          fromStage: plan.event.fromStage,
          toStage: plan.event.toStage,
          reason: plan.event.reason,
          actorSub: plan.event.actorSub,
          occurredAt: plan.event.occurredAt,
          ...(plan.event.exitCheck ? { exitCheck: plan.event.exitCheck as object } : {}),
        },
      });
      // A LOSS WRITES ITS REASON IN THE SAME UNIT (YC-065 R6). funnel_exit is
      // insert-only; the row names who closed it and why.
      if (plan.exit) {
        await tx.funnelExit.create({
          data: {
            workspaceId,
            stage: "opportunity",
            subjectId: opportunityId,
            outcome: plan.exit.outcome,
            reasonCode: plan.exit.reasonCode,
            note: plan.exit.note,
            decidedBySub: plan.event.actorSub ?? "system",
            decidedAt: plan.event.occurredAt,
          },
        });
      }
      return true;
    });
  }

  async abandonOpportunity(
    workspaceId: string,
    opportunityId: string,
    plan: AbandonPlan & { decidedBySub: string },
  ): Promise<boolean> {
    const p = await getPrismaClient();
    const patch: Record<string, unknown> = {
      status: plan.patch.status,
      closedAt: plan.patch.closedAt,
      forecastCategory: plan.patch.forecastCategory,
      updatedAt: new Date(),
    };
    const guard = assertWritable(OPPORTUNITY_TABLE, patch);
    if (!guard.ok) {
      throw new Error(`refusing to write locked columns: ${guard.violations.map((v) => v.message).join("; ")}`);
    }
    // One transaction, guarded on status = open: two people abandoning the
    // same deal at once write one exit, not two.
    return p.$transaction(async (tx) => {
      const before = await lockedClaimState(tx, workspaceId, opportunityId);
      const updated = await tx.opportunity.updateMany({
        where: { id: opportunityId, workspaceId, status: "open" },
        data: patch,
      });
      if (updated.count === 0 || !before) return false;
      await logClaims(tx, workspaceId, opportunityId, before, stageMachineClaim(plan.patch.closedAt));
      await tx.funnelExit.create({
        data: {
          workspaceId,
          stage: "opportunity",
          subjectId: opportunityId,
          outcome: plan.exit.outcome,
          reasonCode: plan.exit.reasonCode,
          note: plan.exit.note,
          decidedBySub: plan.decidedBySub,
          decidedAt: plan.patch.closedAt,
        },
      });
      return true;
    });
  }

  async latestDealExit(workspaceId: string, opportunityId: string): Promise<DealExitRecord | null> {
    const p = await getPrismaClient();
    const r = await p.funnelExit.findFirst({
      where: { workspaceId, stage: "opportunity", subjectId: opportunityId },
      orderBy: { decidedAt: "desc" },
    });
    if (!r) return null;
    return {
      outcome: r.outcome as DealExitRecord["outcome"],
      reasonCode: r.reasonCode,
      note: r.note,
      decidedBySub: r.decidedBySub,
      decidedAt: r.decidedAt,
    };
  }

  async updateCommercialTerms(
    workspaceId: string,
    opportunityId: string,
    input: CommercialTermsPatch,
    claim: ClaimContext,
  ): Promise<boolean> {
    const p = await getPrismaClient();

    // Built key by key against `undefined` so a caller changing only the amount
    // does not blank the close date. `null` stays: it means "unpriced" / "no
    // date", which are values a user can legitimately set.
    const patch: Record<string, unknown> = { updatedAt: new Date() };
    if (input.name !== undefined) patch.name = input.name;
    if (input.requirement !== undefined) patch.requirement = input.requirement;
    if (input.amount !== undefined) {
      patch.amount = input.amount == null ? null : input.amount.amount;
      if (input.amount != null) patch.currency = input.amount.currency;
    }
    if (input.probability !== undefined) patch.probability = input.probability;
    if (input.expectedCloseAt !== undefined) patch.expectedCloseAt = input.expectedCloseAt;
    if (input.forecastCategory !== undefined) patch.forecastCategory = input.forecastCategory;
    if (input.ownerSub !== undefined) patch.ownerSub = input.ownerSub;
    if (input.contractTypeId !== undefined) patch.contractTypeId = input.contractTypeId;
    if (input.businessFormId !== undefined) patch.businessFormId = input.businessFormId;
    if (input.customerBudget !== undefined) {
      patch.customerBudget = input.customerBudget.amount;
      patch.customerBudgetBySub = input.customerBudget.bySub;
      patch.customerBudgetAt = input.customerBudget.at;
    }

    // The same backstop the stage path uses. It should never fire - the patch
    // keys are fixed by CommercialTermsPatch - but it is what turns a future
    // careless addition into a caught error instead of a permission denied
    // arriving from Postgres at runtime.
    const guard = assertWritable(OPPORTUNITY_TABLE, patch);
    if (!guard.ok) {
      throw new Error(
        `refusing to write locked columns: ${guard.violations.map((v) => v.message).join("; ")}`,
      );
    }

    // One transaction with the claim rows (incr/0084): a log that can
    // disagree with the row is worse than no log.
    return p.$transaction(async (tx) => {
      const before = await lockedClaimState(tx, workspaceId, opportunityId);
      const updated = await tx.opportunity.updateMany({
        where: { id: opportunityId, workspaceId },
        data: patch,
      });
      if (updated.count === 0 || !before) return false;
      await logClaims(tx, workspaceId, opportunityId, before, claim);
      return true;
    });
  }

  async listExitCriteria(workspaceId: string): Promise<ExitCriterion[]> {
    const p = await getPrismaClient();
    const rows = await p.stageExitCriterion.findMany({ where: { workspaceId } });
    return rows.map(toCriterion);
  }

  async createExitCriterion(workspaceId: string, row: Omit<ExitCriterion, "id">): Promise<ExitCriterion> {
    const p = await getPrismaClient();
    const r = await p.stageExitCriterion.create({
      data: {
        workspaceId,
        stageCode: row.stageCode,
        kind: row.kind,
        param: row.param as object,
        name: row.name,
        sortOrder: row.sortOrder,
      },
    });
    return toCriterion(r);
  }

  async updateExitCriterion(
    workspaceId: string,
    id: string,
    patch: { name?: string; param?: Record<string, unknown>; sortOrder?: number },
  ): Promise<boolean> {
    const p = await getPrismaClient();
    const data: Record<string, unknown> = { updatedAt: new Date() };
    if (patch.name !== undefined) data.name = patch.name;
    if (patch.param !== undefined) data.param = patch.param;
    if (patch.sortOrder !== undefined) data.sortOrder = patch.sortOrder;
    const guard = assertWritable("yucer_pipeline.stage_exit_criterion", data);
    if (!guard.ok) throw new Error(`refusing to write locked columns: ${guard.violations.map((v) => v.message).join("; ")}`);
    const r = await p.stageExitCriterion.updateMany({ where: { workspaceId, id }, data });
    return r.count > 0;
  }

  async removeExitCriterion(workspaceId: string, id: string): Promise<boolean> {
    const p = await getPrismaClient();
    const r = await p.stageExitCriterion.deleteMany({ where: { workspaceId, id } });
    return r.count > 0;
  }

  // --- 竞争位置 (incr/0094) ------------------------------------------------

  async listCompetitors(workspaceId: string): Promise<CompetitorRecord[]> {
    const p = await getPrismaClient();
    const rows = await p.competitor.findMany({ where: { workspaceId }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] });
    return rows.map((r) => ({ id: r.id, name: r.name, aliases: r.aliases, sortOrder: r.sortOrder }));
  }

  async createCompetitor(workspaceId: string, input: { name: string; aliases: string[] }): Promise<CompetitorRecord> {
    const p = await getPrismaClient();
    const sortOrder = await p.competitor.count({ where: { workspaceId } });
    const r = await p.competitor.create({ data: { workspaceId, name: input.name, aliases: input.aliases, sortOrder } });
    return { id: r.id, name: r.name, aliases: r.aliases, sortOrder: r.sortOrder };
  }

  async updateCompetitor(workspaceId: string, id: string, patch: { name: string; aliases: string[] }): Promise<boolean> {
    const p = await getPrismaClient();
    const data = { name: patch.name, aliases: patch.aliases, updatedAt: new Date() };
    const guard = assertWritable("yucer_pipeline.competitor", data);
    if (!guard.ok) throw new Error(`refusing to write locked columns: ${guard.violations.map((v) => v.message).join("; ")}`);
    const r = await p.competitor.updateMany({ where: { workspaceId, id }, data });
    return r.count > 0;
  }

  async removeCompetitor(workspaceId: string, id: string): Promise<boolean> {
    const p = await getPrismaClient();
    const r = await p.competitor.deleteMany({ where: { workspaceId, id } });
    return r.count > 0;
  }

  async competitorUsage(workspaceId: string): Promise<Record<string, number>> {
    const p = await getPrismaClient();
    const [entries, reviews] = await Promise.all([
      p.opportunityCompetitor.groupBy({ by: ["competitorId"], where: { workspaceId, competitorId: { not: null } }, _count: { _all: true } }),
      p.winLossReview.groupBy({ by: ["competitorId"], where: { workspaceId, competitorId: { not: null } }, _count: { _all: true } }),
    ]);
    const out: Record<string, number> = {};
    for (const g of [...entries, ...reviews]) {
      if (g.competitorId) out[g.competitorId] = (out[g.competitorId] ?? 0) + g._count._all;
    }
    return out;
  }

  async listCompetitorEntries(workspaceId: string, opportunityId: string): Promise<CompetitorEntry[]> {
    const p = await getPrismaClient();
    const rows = await p.opportunityCompetitor.findMany({ where: { workspaceId, opportunityId } });
    return rows.map(toCompetitorEntry);
  }

  async appendCompetitorEntry(
    workspaceId: string,
    opportunityId: string,
    row: Omit<CompetitorEntry, "id" | "recordedAt">,
  ): Promise<CompetitorEntry> {
    const p = await getPrismaClient();
    const r = await p.opportunityCompetitor.create({
      data: {
        workspaceId,
        opportunityId,
        competitorId: row.competitorId,
        isIncumbent: row.isIncumbent,
        present: row.present,
        interactionId: row.interactionId,
        source: row.source,
        proposalId: row.proposalId,
        authorSub: row.authorSub,
      },
    });
    return toCompetitorEntry(r);
  }

  async listCriteria(workspaceId: string, opportunityId: string): Promise<CriterionRecord[]> {
    const p = await getPrismaClient();
    const rows = await p.opportunityCriterion.findMany({ where: { workspaceId, opportunityId }, orderBy: { sortOrder: "asc" } });
    return rows.map(toDecisionCriterion);
  }

  async createCriterion(
    workspaceId: string,
    opportunityId: string,
    input: { statement: string; shapedBy: ShapedBy; fit: Fit | null; fitNote: string | null; sortOrder: number; updatedBySub: string },
  ): Promise<CriterionRecord> {
    const p = await getPrismaClient();
    const r = await p.opportunityCriterion.create({ data: { workspaceId, opportunityId, ...input } });
    return toDecisionCriterion(r);
  }

  async updateCriterion(
    workspaceId: string,
    opportunityId: string,
    id: string,
    patch: { statement: string; shapedBy: ShapedBy; fit: Fit | null; fitNote: string | null; updatedBySub: string },
  ): Promise<boolean> {
    const p = await getPrismaClient();
    const data = { ...patch, updatedAt: new Date() };
    const guard = assertWritable("yucer_pipeline.opportunity_criterion", data);
    if (!guard.ok) throw new Error(`refusing to write locked columns: ${guard.violations.map((v) => v.message).join("; ")}`);
    const r = await p.opportunityCriterion.updateMany({ where: { workspaceId, opportunityId, id }, data });
    return r.count > 0;
  }

  async removeCriterion(workspaceId: string, opportunityId: string, id: string): Promise<boolean> {
    const p = await getPrismaClient();
    const r = await p.opportunityCriterion.deleteMany({ where: { workspaceId, opportunityId, id } });
    return r.count > 0;
  }

  async listCompetitorReviews(workspaceId: string): Promise<{ competitorId: string; outcome: string; reviewedAt: Date }[]> {
    const p = await getPrismaClient();
    const rows = await p.winLossReview.findMany({
      where: { workspaceId, competitorId: { not: null } },
      select: { competitorId: true, outcome: true, reviewedAt: true },
    });
    return rows.map((r) => ({ competitorId: r.competitorId as string, outcome: r.outcome, reviewedAt: r.reviewedAt }));
  }

  async listEvidenceFor(workspaceId: string, opportunityIds: readonly string[]): Promise<Map<string, EvidenceVersion[]>> {
    const p = await getPrismaClient();
    const rows = await p.opportunityEvidence.findMany({ where: { workspaceId, opportunityId: { in: [...opportunityIds] } } });
    return groupBy(opportunityIds, rows, toEvidence);
  }

  async listCompetitorEntriesFor(workspaceId: string, opportunityIds: readonly string[]): Promise<Map<string, CompetitorEntry[]>> {
    const p = await getPrismaClient();
    const rows = await p.opportunityCompetitor.findMany({ where: { workspaceId, opportunityId: { in: [...opportunityIds] } } });
    return groupBy(opportunityIds, rows, toCompetitorEntry);
  }

  async listCriteriaFor(workspaceId: string, opportunityIds: readonly string[]): Promise<Map<string, CriterionRecord[]>> {
    const p = await getPrismaClient();
    const rows = await p.opportunityCriterion.findMany({
      where: { workspaceId, opportunityId: { in: [...opportunityIds] } },
      orderBy: { sortOrder: "asc" },
    });
    return groupBy(opportunityIds, rows, toDecisionCriterion);
  }

  async listEvidence(workspaceId: string, opportunityId: string): Promise<EvidenceVersion[]> {
    const p = await getPrismaClient();
    const rows = await p.opportunityEvidence.findMany({ where: { workspaceId, opportunityId } });
    return rows.map(toEvidence);
  }

  async appendEvidence(
    workspaceId: string,
    opportunityId: string,
    row: Omit<EvidenceVersion, "id" | "recordedAt">,
  ): Promise<EvidenceVersion> {
    const p = await getPrismaClient();
    const r = await p.opportunityEvidence.create({
      data: {
        workspaceId,
        opportunityId,
        slot: row.slot,
        statement: row.statement,
        interactionId: row.interactionId,
        authorSub: row.authorSub,
        source: row.source,
        proposalId: row.proposalId,
      },
    });
    return toEvidence(r);
  }

  async setImportance(
    workspaceId: string,
    opportunityId: string,
    patch: { levelId: string; bySub: string; at: Date },
  ): Promise<boolean> {
    const p = await getPrismaClient();
    const data = { importanceLevelId: patch.levelId, importanceBySub: patch.bySub, importanceAt: patch.at, updatedAt: new Date() };
    const guard = assertWritable(OPPORTUNITY_TABLE, data);
    if (!guard.ok) throw new Error(`refusing to write locked columns: ${guard.violations.map((v) => v.message).join("; ")}`);
    const r = await p.opportunity.updateMany({ where: { id: opportunityId, workspaceId }, data });
    return r.count > 0;
  }

  async listClaimEventsSince(workspaceId: string, since: Date): Promise<ClaimEventRecord[]> {
    const p = await getPrismaClient();
    const rows = await p.opportunityClaimEvent.findMany({
      where: { workspaceId, occurredAt: { gt: since } },
      orderBy: { occurredAt: "asc" },
    });
    return rows.map(toClaimEvent);
  }

  async listClaimEvents(workspaceId: string, opportunityId: string): Promise<ClaimEventRecord[]> {
    const p = await getPrismaClient();
    const rows = await p.opportunityClaimEvent.findMany({
      where: { workspaceId, opportunityId },
      orderBy: { occurredAt: "asc" },
    });
    return rows.map(toClaimEvent);
  }

  async latestStageChangeAt(workspaceId: string): Promise<Map<string, Date>> {
    const p = await getPrismaClient();
    // ONE groupBy for the whole workspace. The forecast rule wants the dwell
    // time of every open deal at once, and asking per deal would be a query
    // per row on a page whose whole point is the list.
    const rows = await p.opportunityStageEvent.groupBy({
      by: ["opportunityId"],
      where: { workspaceId },
      _max: { occurredAt: true },
    });
    const out = new Map<string, Date>();
    for (const r of rows as Array<{ opportunityId: string; _max: { occurredAt: Date | null } }>) {
      if (r._max.occurredAt) out.set(r.opportunityId, r._max.occurredAt);
    }
    return out;
  }

  async listStageEvents(workspaceId: string, opportunityId: string): Promise<StageEventRecord[]> {
    const p = await getPrismaClient();
    const rows = await p.opportunityStageEvent.findMany({
      where: { workspaceId, opportunityId },
      orderBy: { occurredAt: "asc" },
    });
    return rows.map(
      (r: {
        id: string;
        opportunityId: string;
        fromStage: string | null;
        toStage: string;
        reason: string | null;
        actorSub: string | null;
        occurredAt: Date;
        exitCheck?: unknown;
      }) => ({
        id: r.id,
        opportunityId: r.opportunityId,
        fromStage: r.fromStage as Stage | null,
        toStage: r.toStage as Stage,
        exitCheck: (r.exitCheck ?? null) as StageEventRecord["exitCheck"],
        reason: r.reason,
        actorSub: r.actorSub,
        occurredAt: r.occurredAt,
      }),
    );
  }

  async appendForecastSnapshot(workspaceId: string, row: SnapshotRow): Promise<void> {
    const p = await getPrismaClient();
    // create, never upsert: forecast_snapshot has no UPDATE grant, and the whole
    // point is that history survives. A same-instant collision is the unique
    // index doing its job.
    await p.$transaction(async (tx) => {
    const snapshot = await tx.forecastSnapshot.create({
      data: {
        ...(row.id ? { id: row.id } : {}),
        workspaceId,
        period: row.period,
        scopeType: row.scopeType,
        territoryId: row.territoryId,
        ownerSub: row.ownerSub,
        commitAmount: row.commitAmount.amount,
        bestCaseAmount: row.bestCaseAmount.amount,
        pipelineAmount: row.pipelineAmount.amount,
        closedAmount: row.closedAmount.amount,
        newLogoCount: row.newLogoCount,
        currency: row.currency,
        snapshotAt: row.snapshotAt,
        // incr/0096 - written on insert only, like every column here.
        callAmount: row.callAmount?.amount ?? null,
        callNote: row.callNote ?? null,
        submittedBySub: row.submittedBySub ?? null,
      },
    });
    if (row.targetBasis) for (const basis of row.targetBasis) await tx.forecastTargetBasis.create({ data: { workspaceId, forecastSnapshotId: snapshot.id, metric: basis.metric, sourceKind: basis.sourceKind, salesPlanId: basis.planId ?? null, revisionId: basis.revisionId, lineKey: basis.lineKey, legacyTargetRef: basis.legacyTargetId, targetSnapshot: JSON.parse(JSON.stringify(basis)), basisResolvedAt: new Date(basis.resolvedAt) } });
    });
  }

  async getWinLossReview(
    workspaceId: string,
    opportunityId: string,
  ): Promise<WinLossReviewRecord | null> {
    const p = await getPrismaClient();
    const row = await p.winLossReview.findFirst({ where: { workspaceId, opportunityId } });
    return row ? toReview(row as Record<string, unknown>) : null;
  }

  async listWinLossReviews(workspaceId: string, opportunityIds: readonly string[]): Promise<WinLossReviewRecord[]> {
    if (!opportunityIds.length) return [];
    const p = await getPrismaClient();
    const rows = await p.winLossReview.findMany({ where: { workspaceId, opportunityId: { in: [...opportunityIds] } } });
    return rows.map(r => toReview(r as Record<string, unknown>));
  }

  async saveWinLossReview(
    workspaceId: string,
    opportunityId: string,
    review: NewWinLossReview,
  ): Promise<WinLossReviewRecord> {
    const p = await getPrismaClient();
    const data = {
      outcome: review.outcome,
      primaryReasonId: review.primaryReasonId,
      competitor: review.competitor ?? null,
      competitorId: review.competitorId ?? null,
      lessons: review.lessons ?? null,
      reviewerSub: review.reviewerSub,
      reviewedAt: new Date(),
    };

    // uidx_win_loss_review_opp: one review per opportunity. A re-closed deal
    // revises the existing row - every column here is in the update whitelist.
    const guard = assertWritable("yucer_pipeline.win_loss_review", { ...data, updatedAt: new Date() });
    if (!guard.ok) {
      throw new Error(
        `refusing to write locked columns: ${guard.violations.map((v) => v.message).join("; ")}`,
      );
    }

    // NOT upsert({ where: { opportunityId } }). uidx_win_loss_review_opp makes
    // opportunityId the only unique key Prisma will accept there, and a `where`
    // without workspace_id is a cross-workspace write waiting for a caller that
    // does not check ownership first. Every other method on this port scopes by
    // workspace; this one silently did not.
    //
    // updateMany takes a non-unique where, so the scope goes in. Zero rows
    // updated means there is nothing to revise and this is the first review.
    const updated = await p.winLossReview.updateMany({
      where: { opportunityId, workspaceId },
      data: { ...data, updatedAt: new Date() },
    });
    if (updated.count === 0) {
      // A concurrent first review loses here on the unique index rather than
      // silently overwriting - which is the correct way for that race to end.
      await p.winLossReview.create({ data: { workspaceId, opportunityId, ...data } });
    }

    const row = await p.winLossReview.findFirst({ where: { opportunityId, workspaceId } });
    if (!row) throw new Error(`win/loss review for ${opportunityId} vanished after write`);
    return toReview(row as Record<string, unknown>);
  }

  async listUnreviewedClosed(workspaceId: string, limit?: number): Promise<OpportunityRecord[]> {
    const p = await getPrismaClient();
    const reviewed = await p.winLossReview.findMany({
      where: { workspaceId },
      select: { opportunityId: true },
    });
    const reviewedIds = reviewed.map((r: { opportunityId: string }) => r.opportunityId);

    const rows = await p.opportunity.findMany({
      where: {
        workspaceId,
        status: { in: ["won", "lost", "abandoned"] },
        deletedAt: null,
        ...(reviewedIds.length > 0 ? { id: { notIn: reviewedIds } } : {}),
      },
      orderBy: { closedAt: "desc" },
      take: limit,
    });
    return rows.map((r: OpportunityRow) => toRecord(r));
  }

  /* 赢丢原因 (0039) - the same five, written the same way as the catalogue's
     vocabularies. The lock guard runs on every patch: reason_code is the
     anchor and is not in the grant, so an attempt to rewrite it fails here,
     where the message is readable, rather than at the database. */
  async listWinLossReasons(workspaceId: string): Promise<WinLossReasonRecord[]> {
    const p = await getPrismaClient();
    const rows = await p.winLossReason.findMany({
      where: { workspaceId },
      orderBy: [{ sortOrder: "asc" }, { reasonCode: "asc" }],
    });
    return rows.map((r) => ({
      id: r.id,
      workspaceId: r.workspaceId,
      reasonCode: r.reasonCode,
      name: r.name,
      forWon: r.forWon,
      forLost: r.forLost,
      sortOrder: r.sortOrder,
    }));
  }

  async upsertWinLossReason(
    workspaceId: string,
    input: Omit<WinLossReasonRecord, "id" | "workspaceId" | "sortOrder">,
  ): Promise<WinLossReasonRecord> {
    const p = await getPrismaClient();
    const update = {
      name: input.name,
      forWon: input.forWon,
      forLost: input.forLost,
      updatedAt: new Date(),
    };
    const guard = assertWritable(WIN_LOSS_REASON_TABLE, update);
    if (!guard.ok) {
      throw new Error(
        `refusing to write a locked win_loss_reason column: ${guard.violations.map((v) => v.message).join("; ")}`,
      );
    }
    const tail = await p.winLossReason.aggregate({
      where: { workspaceId },
      _max: { sortOrder: true },
    });
    const row = await p.winLossReason.upsert({
      where: { workspaceId_reasonCode: { workspaceId, reasonCode: input.reasonCode } },
      update,
      create: {
        workspaceId,
        reasonCode: input.reasonCode,
        sortOrder: (tail._max?.sortOrder ?? 0) + 1,
        ...update,
      },
    });
    return {
      id: row.id,
      workspaceId: row.workspaceId,
      reasonCode: row.reasonCode,
      name: row.name,
      forWon: row.forWon,
      forLost: row.forLost,
      sortOrder: row.sortOrder,
    };
  }

  async setWinLossReasonOrder(
    workspaceId: string,
    orders: readonly { id: string; sortOrder: number }[],
  ): Promise<void> {
    const p = await getPrismaClient();
    for (const o of orders) {
      const patch = { sortOrder: o.sortOrder, updatedAt: new Date() };
      const guard = assertWritable(WIN_LOSS_REASON_TABLE, patch);
      if (!guard.ok) {
        throw new Error(
          `refusing to write a locked win_loss_reason column: ${guard.violations.map((v) => v.message).join("; ")}`,
        );
      }
      await p.winLossReason.updateMany({ where: { workspaceId, id: o.id }, data: patch });
    }
  }

  async removeWinLossReason(workspaceId: string, reasonId: string): Promise<boolean> {
    const p = await getPrismaClient();
    // The service refused an in-use reason via planReasonRemoval;
    // fk_win_loss_review_reason RESTRICTs underneath as the last line.
    const { count } = await p.winLossReason.deleteMany({ where: { workspaceId, id: reasonId } });
    return count > 0;
  }

  async countReviewsByReason(workspaceId: string, reasonId: string): Promise<number> {
    const p = await getPrismaClient();
    return p.winLossReview.count({ where: { workspaceId, primaryReasonId: reasonId } });
  }

  /* 商机阶段 (incr/0057) - the same shape as 赢丢原因 above, plus the two
     flags. stage_code is the anchor and is not in the grant, so a rewrite
     attempt on it fails here rather than at the database. */
  async listStageDefinitions(workspaceId: string): Promise<StageDefinitionRecord[]> {
    const p = await getPrismaClient();
    const rows = await p.stageDefinition.findMany({
      where: { workspaceId },
      orderBy: [{ sortOrder: "asc" }, { stageCode: "asc" }],
    });
    return rows.map((r) => ({
      id: r.id,
      workspaceId: r.workspaceId,
      stageCode: r.stageCode,
      name: r.name,
      sortOrder: r.sortOrder,
      defaultProbability: r.defaultProbability,
      isWon: r.isWon,
      isTerminal: r.isTerminal,
    }));
  }

  async upsertStageDefinition(
    workspaceId: string,
    input: Omit<StageDefinitionRecord, "id" | "workspaceId" | "sortOrder">,
  ): Promise<StageDefinitionRecord> {
    const p = await getPrismaClient();
    const update = {
      name: input.name,
      defaultProbability: input.defaultProbability,
      isWon: input.isWon,
      isTerminal: input.isTerminal,
      updatedAt: new Date(),
    };
    const guard = assertWritable(STAGE_DEFINITION_TABLE, update);
    if (!guard.ok) {
      throw new Error(
        `refusing to write a locked stage_definition column: ${guard.violations.map((v) => v.message).join("; ")}`,
      );
    }
    const tail = await p.stageDefinition.aggregate({
      where: { workspaceId },
      _max: { sortOrder: true },
    });
    const row = await p.stageDefinition.upsert({
      where: { workspaceId_stageCode: { workspaceId, stageCode: input.stageCode } },
      update,
      create: {
        workspaceId,
        stageCode: input.stageCode,
        sortOrder: (tail._max?.sortOrder ?? 0) + 1,
        ...update,
      },
    });
    return {
      id: row.id,
      workspaceId: row.workspaceId,
      stageCode: row.stageCode,
      name: row.name,
      sortOrder: row.sortOrder,
      defaultProbability: row.defaultProbability,
      isWon: row.isWon,
      isTerminal: row.isTerminal,
    };
  }

  async setStageDefinitionOrder(
    workspaceId: string,
    orders: readonly { id: string; sortOrder: number }[],
  ): Promise<void> {
    const p = await getPrismaClient();
    for (const o of orders) {
      const patch = { sortOrder: o.sortOrder, updatedAt: new Date() };
      const guard = assertWritable(STAGE_DEFINITION_TABLE, patch);
      if (!guard.ok) {
        throw new Error(
          `refusing to write a locked stage_definition column: ${guard.violations.map((v) => v.message).join("; ")}`,
        );
      }
      await p.stageDefinition.updateMany({ where: { workspaceId, id: o.id }, data: patch });
    }
  }

  async removeStageDefinition(workspaceId: string, stageId: string): Promise<boolean> {
    const p = await getPrismaClient();
    // The service refused an in-use/last-won/last-terminal stage via
    // planStageRemoval; the composite FKs (incr/0058) RESTRICT underneath as
    // the last line for the in-use case.
    const { count } = await p.stageDefinition.deleteMany({ where: { workspaceId, id: stageId } });
    return count > 0;
  }

  async countOpportunitiesByStage(workspaceId: string, stageCode: string): Promise<number> {
    const p = await getPrismaClient();
    return p.opportunity.count({ where: { workspaceId, stage: stageCode } });
  }

  /* 签约类型 / 业务形态 (incr/0067) - the two axes the old deal_type vocabulary
     conflated. Each has the same shape as 赢丢原因/行业分类: an anchor code, a
     manual order, and a count of what points at a row before it goes. Both are
     genuine uuid FKs on Opportunity, so the usage counts filter by id. */
  async listContractTypes(workspaceId: string): Promise<ContractTypeRecord[]> {
    const p = await getPrismaClient();
    const rows = await p.contractType.findMany({
      where: { workspaceId },
      orderBy: [{ sortOrder: "asc" }, { contractTypeCode: "asc" }],
    });
    return rows.map((r) => ({
      id: r.id,
      workspaceId: r.workspaceId,
      contractTypeCode: r.contractTypeCode,
      name: r.name,
      sortOrder: r.sortOrder,
    }));
  }

  async upsertContractType(
    workspaceId: string,
    input: Omit<ContractTypeRecord, "id" | "workspaceId" | "sortOrder">,
  ): Promise<ContractTypeRecord> {
    const p = await getPrismaClient();
    const update = { name: input.name, updatedAt: new Date() };
    const guard = assertWritable(CONTRACT_TYPE_TABLE, update);
    if (!guard.ok) {
      throw new Error(
        `refusing to write a locked contract_type column: ${guard.violations.map((v) => v.message).join("; ")}`,
      );
    }
    const tail = await p.contractType.aggregate({
      where: { workspaceId },
      _max: { sortOrder: true },
    });
    const row = await p.contractType.upsert({
      where: {
        workspaceId_contractTypeCode: { workspaceId, contractTypeCode: input.contractTypeCode },
      },
      update,
      create: {
        workspaceId,
        contractTypeCode: input.contractTypeCode,
        sortOrder: (tail._max?.sortOrder ?? 0) + 1,
        ...update,
      },
    });
    return {
      id: row.id,
      workspaceId: row.workspaceId,
      contractTypeCode: row.contractTypeCode,
      name: row.name,
      sortOrder: row.sortOrder,
    };
  }

  async setContractTypeOrder(
    workspaceId: string,
    orders: readonly { id: string; sortOrder: number }[],
  ): Promise<void> {
    const p = await getPrismaClient();
    for (const o of orders) {
      const patch = { sortOrder: o.sortOrder, updatedAt: new Date() };
      const guard = assertWritable(CONTRACT_TYPE_TABLE, patch);
      if (!guard.ok) {
        throw new Error(
          `refusing to write a locked contract_type column: ${guard.violations.map((v) => v.message).join("; ")}`,
        );
      }
      await p.contractType.updateMany({ where: { workspaceId, id: o.id }, data: patch });
    }
  }

  async removeContractType(workspaceId: string, contractTypeId: string): Promise<boolean> {
    const p = await getPrismaClient();
    // The service refuses an in-use type via planContractTypeRemoval;
    // fk_opportunity_contract_type RESTRICTs underneath as the last line.
    const { count } = await p.contractType.deleteMany({ where: { workspaceId, id: contractTypeId } });
    return count > 0;
  }

  async countOpportunitiesByContractType(
    workspaceId: string,
    contractTypeId: string,
  ): Promise<number> {
    const p = await getPrismaClient();
    return p.opportunity.count({ where: { workspaceId, contractTypeId } });
  }

  async listBusinessForms(workspaceId: string): Promise<BusinessFormRecord[]> {
    const p = await getPrismaClient();
    const rows = await p.businessForm.findMany({
      where: { workspaceId },
      orderBy: [{ sortOrder: "asc" }, { businessFormCode: "asc" }],
    });
    return rows.map((r) => ({
      id: r.id,
      workspaceId: r.workspaceId,
      businessFormCode: r.businessFormCode,
      name: r.name,
      sortOrder: r.sortOrder,
      stallDaysOverride: r.stallDaysOverride ?? null,
    }));
  }

  async upsertBusinessForm(
    workspaceId: string,
    input: Omit<BusinessFormRecord, "id" | "workspaceId" | "sortOrder" | "stallDaysOverride">,
  ): Promise<BusinessFormRecord> {
    const p = await getPrismaClient();
    const update = { name: input.name, updatedAt: new Date() };
    const guard = assertWritable(BUSINESS_FORM_TABLE, update);
    if (!guard.ok) {
      throw new Error(
        `refusing to write a locked business_form column: ${guard.violations.map((v) => v.message).join("; ")}`,
      );
    }
    const tail = await p.businessForm.aggregate({
      where: { workspaceId },
      _max: { sortOrder: true },
    });
    const row = await p.businessForm.upsert({
      where: {
        workspaceId_businessFormCode: { workspaceId, businessFormCode: input.businessFormCode },
      },
      update,
      create: {
        workspaceId,
        businessFormCode: input.businessFormCode,
        sortOrder: (tail._max?.sortOrder ?? 0) + 1,
        ...update,
      },
    });
    return {
      id: row.id,
      workspaceId: row.workspaceId,
      businessFormCode: row.businessFormCode,
      name: row.name,
      sortOrder: row.sortOrder,
      stallDaysOverride: row.stallDaysOverride ?? null,
    };
  }

  async setBusinessFormOrder(
    workspaceId: string,
    orders: readonly { id: string; sortOrder: number }[],
  ): Promise<void> {
    const p = await getPrismaClient();
    for (const o of orders) {
      const patch = { sortOrder: o.sortOrder, updatedAt: new Date() };
      const guard = assertWritable(BUSINESS_FORM_TABLE, patch);
      if (!guard.ok) {
        throw new Error(
          `refusing to write a locked business_form column: ${guard.violations.map((v) => v.message).join("; ")}`,
        );
      }
      await p.businessForm.updateMany({ where: { workspaceId, id: o.id }, data: patch });
    }
  }

  async setBusinessFormStallOverride(
    workspaceId: string,
    businessFormId: string,
    stallDaysOverride: number | null,
  ): Promise<BusinessFormRecord | null> {
    const p = await getPrismaClient();
    const patch = { stallDaysOverride, updatedAt: new Date() };
    const guard = assertWritable(BUSINESS_FORM_TABLE, patch);
    if (!guard.ok) {
      throw new Error(
        `refusing to write a locked business_form column: ${guard.violations.map((v) => v.message).join("; ")}`,
      );
    }
    const { count } = await p.businessForm.updateMany({
      where: { workspaceId, id: businessFormId },
      data: patch,
    });
    if (count === 0) return null;
    const row = await p.businessForm.findUnique({ where: { id: businessFormId } });
    if (!row) return null;
    return {
      id: row.id,
      workspaceId: row.workspaceId,
      businessFormCode: row.businessFormCode,
      name: row.name,
      sortOrder: row.sortOrder,
      stallDaysOverride: row.stallDaysOverride ?? null,
    };
  }

  async removeBusinessForm(workspaceId: string, businessFormId: string): Promise<boolean> {
    const p = await getPrismaClient();
    // The service refuses an in-use form via planBusinessFormRemoval;
    // fk_opportunity_business_form RESTRICTs underneath as the last line.
    const { count } = await p.businessForm.deleteMany({ where: { workspaceId, id: businessFormId } });
    return count > 0;
  }

  async countOpportunitiesByBusinessForm(
    workspaceId: string,
    businessFormId: string,
  ): Promise<number> {
    const p = await getPrismaClient();
    return p.opportunity.count({ where: { workspaceId, businessFormId } });
  }

  /** incr/0067 - the one fact suggestContractType needs. Soft-deleted rows are
   *  excluded: a deal that was withdrawn never won anything. */
  async countWonOpportunitiesForAccount(workspaceId: string, accountId: string): Promise<number> {
    const p = await getPrismaClient();
    return p.opportunity.count({
      where: { workspaceId, accountId, status: "won", deletedAt: null },
    });
  }


  /* --- 预测阈值 (incr/0041) --------------------------------------------------
     NO ROW IS A VALID STATE, and it reads as the shipped numbers: incr/0041
     seeds every workspace that already has deals, and a workspace created
     afterwards has none until somebody changes something. Falling back is what
     keeps a fresh workspace's forecast page from being an error. */

  async getForecastThresholds(workspaceId: string): Promise<ForecastThresholds> {
    const p = await getPrismaClient();
    const row = await p.forecastThreshold.findUnique({ where: { workspaceId } });
    if (!row) return DEFAULT_FORECAST_THRESHOLDS;
    return {
      commitAt: row.commitProbability,
      bestCaseAt: row.bestCaseProbability,
      stallDays: row.stallDays,
    };
  }

  async getDealScoreWeights(workspaceId: string): Promise<DealScoreWeights> {
    const p = await getPrismaClient();
    const row = await p.dealScoreWeight.findUnique({ where: { workspaceId } });
    if (!row) return DEFAULT_DEAL_SCORE_WEIGHTS;
    return {
      weights: {
        value: row.wValue,
        consensus: row.wConsensus,
        competition: row.wCompetition,
        engagement: row.wEngagement,
        progress: row.wProgress,
      },
      watchScore: row.watchScore,
      recentDays: row.recentDays,
      quietDays: row.quietDays,
    };
  }

  async setDealScoreWeights(workspaceId: string, input: DealScoreWeights): Promise<void> {
    const p = await getPrismaClient();
    const w = input.weights;
    const update = {
      wValue: w.value,
      wConsensus: w.consensus,
      wCompetition: w.competition,
      wEngagement: w.engagement,
      wProgress: w.progress,
      watchScore: input.watchScore,
      recentDays: input.recentDays,
      quietDays: input.quietDays,
      updatedAt: new Date(),
    };
    const guard = assertWritable(DEAL_SCORE_WEIGHT_TABLE, update);
    if (!guard.ok) {
      throw new Error(`refusing to write a locked deal_score_weight column: ${guard.violations.map((v) => v.message).join("; ")}`);
    }
    await p.dealScoreWeight.upsert({ where: { workspaceId }, update, create: { workspaceId, ...update } });
  }

  async setForecastThresholds(workspaceId: string, input: ForecastThresholds): Promise<void> {
    const p = await getPrismaClient();
    const update = {
      commitProbability: input.commitAt,
      bestCaseProbability: input.bestCaseAt,
      stallDays: input.stallDays,
      updatedAt: new Date(),
    };
    const guard = assertWritable(FORECAST_THRESHOLD_TABLE, update);
    if (!guard.ok) {
      throw new Error(
        `refusing to write a locked forecast_threshold column: ${guard.violations.map((v) => v.message).join("; ")}`,
      );
    }
    await p.forecastThreshold.upsert({
      where: { workspaceId },
      update,
      create: { workspaceId, ...update },
    });
  }

  async listForecastSnapshots(
    workspaceId: string,
    query: { period: string; scopeType?: ScopeType },
  ): Promise<SnapshotRow[]> {
    const p = await getPrismaClient();
    const rows = await p.forecastSnapshot.findMany({
      where: { workspaceId, period: /^Y?\d{4}$/.test(query.period) ? { in: [query.period.replace(/^Y/, ""), `Y${query.period.replace(/^Y/, "")}`] } : query.period, ...(query.scopeType ? { scopeType: query.scopeType } : {}) },
      orderBy: { snapshotAt: "asc" },
    });
    const bases = await p.forecastTargetBasis.findMany({ where: { workspaceId, forecastSnapshotId: { in: rows.map((r) => r.id) } } });
    return rows.map((r: Record<string, unknown>) => ({ ...decimalSnapshot(r), ...(bases.some((b) => b.forecastSnapshotId === r.id) ? { targetBasis: bases.filter((b) => b.forecastSnapshotId === r.id).map((b) => b.targetSnapshot as unknown as import("../planning/plan-service").TargetBasis) } : {}) }));
  }
}

function toReview(r: Record<string, unknown>): WinLossReviewRecord {
  return {
    id: String(r.id),
    opportunityId: String(r.opportunityId),
    outcome: r.outcome as "won" | "lost" | "abandoned",
    primaryReasonId: (r.primaryReasonId as string | null) ?? null,
    competitor: (r.competitor as string | null) ?? null,
    competitorId: (r.competitorId as string | null) ?? null,
    lessons: (r.lessons as string | null) ?? null,
    reviewerSub: (r.reviewerSub as string | null) ?? null,
    reviewedAt: r.reviewedAt as Date,
  };
}

function decimalSnapshot(r: Record<string, unknown>): SnapshotRow {
  const currency = String(r.currency);
  const num = (v: unknown): Money => money(Number(String(v)), currency);
  return {
    id: String(r.id),
    period: String(r.period),
    scopeType: r.scopeType as ScopeType,
    territoryId: (r.territoryId as string | null) ?? null,
    ownerSub: (r.ownerSub as string | null) ?? null,
    commitAmount: num(r.commitAmount),
    bestCaseAmount: num(r.bestCaseAmount),
    pipelineAmount: num(r.pipelineAmount),
    closedAmount: num(r.closedAmount),
    newLogoCount: (r.newLogoCount as number | null) ?? null,
    currency,
    snapshotAt: r.snapshotAt as Date,
    callAmount: r.callAmount == null ? null : num(r.callAmount),
    callNote: (r.callNote as string | null) ?? null,
    submittedBySub: (r.submittedBySub as string | null) ?? null,
  };
}

// --- 声明变更日志 (incr/0084) ------------------------------------------------------

type Tx = Parameters<Parameters<Awaited<ReturnType<typeof getPrismaClient>>["$transaction"]>[0]>[0];

/**
 * The claimed values BEFORE a write, read under a row lock so two concurrent
 * writers log two consecutive changes rather than two changes from the same
 * starting point. Null when the deal is not in this workspace.
 */
async function lockedClaimState(tx: Tx, workspaceId: string, opportunityId: string): Promise<ClaimState | null> {
  await tx.$queryRaw`SELECT 1 FROM yucer_pipeline.opportunity WHERE id = ${opportunityId}::uuid AND workspace_id = ${workspaceId}::uuid FOR UPDATE`;
  const row = await tx.opportunity.findFirst({ where: { id: opportunityId, workspaceId } });
  return row ? claimStateOf(toRecord(row as OpportunityRow)) : null;
}

/** Re-read the row after the write and append a row per claim that changed. */
async function logClaims(tx: Tx, workspaceId: string, opportunityId: string, before: ClaimState, ctx: ClaimContext): Promise<void> {
  const row = await tx.opportunity.findFirst({ where: { id: opportunityId, workspaceId } });
  if (!row) return;
  const events = diffClaims(before, claimStateOf(toRecord(row as OpportunityRow)), ctx);
  if (events.length === 0) return;
  await tx.opportunityClaimEvent.createMany({
    data: events.map((e) => ({ workspaceId, opportunityId, ...e })),
  });
}

function toCompetitorEntry(r: {
  id: string;
  competitorId: string | null;
  isIncumbent: boolean;
  present: boolean;
  interactionId: string | null;
  source: string;
  proposalId: string | null;
  authorSub: string;
  recordedAt: Date;
}): CompetitorEntry {
  return {
    id: r.id,
    competitorId: r.competitorId,
    isIncumbent: r.isIncumbent,
    present: r.present,
    interactionId: r.interactionId,
    source: r.source as CompetitorEntry["source"],
    proposalId: r.proposalId,
    authorSub: r.authorSub,
    recordedAt: r.recordedAt,
  };
}

function toDecisionCriterion(r: {
  id: string;
  statement: string;
  shapedBy: string;
  fit: string | null;
  fitNote: string | null;
  sortOrder: number;
  updatedBySub: string | null;
  updatedAt: Date;
}): CriterionRecord {
  return {
    id: r.id,
    statement: r.statement,
    shapedBy: r.shapedBy as ShapedBy,
    fit: r.fit as Fit | null,
    fitNote: r.fitNote,
    sortOrder: r.sortOrder,
    updatedBySub: r.updatedBySub,
    updatedAt: r.updatedAt,
  };
}

function toEvidence(r: {
  id: string;
  slot: string;
  statement: string;
  interactionId: string | null;
  authorSub: string;
  source: string;
  proposalId: string | null;
  recordedAt: Date;
}): EvidenceVersion {
  return {
    id: r.id,
    slot: r.slot as EvidenceVersion["slot"],
    statement: r.statement,
    interactionId: r.interactionId,
    authorSub: r.authorSub,
    source: r.source as EvidenceVersion["source"],
    proposalId: r.proposalId,
    recordedAt: r.recordedAt,
  };
}

function toCriterion(r: {
  id: string;
  stageCode: string;
  kind: string;
  param: unknown;
  name: string;
  sortOrder: number;
}): ExitCriterion {
  return {
    id: r.id,
    stageCode: r.stageCode,
    kind: r.kind as ExitCriterionKind,
    param: (r.param && typeof r.param === "object" ? r.param : {}) as Record<string, unknown>,
    name: r.name,
    sortOrder: r.sortOrder,
  };
}

function toClaimEvent(r: {
  id: string;
  opportunityId: string;
  field: string;
  fromValue: string | null;
  toValue: string | null;
  source: string;
  reason: string | null;
  actorSub: string | null;
  occurredAt: Date;
}): ClaimEventRecord {
  return {
    id: r.id,
    opportunityId: r.opportunityId,
    field: r.field as ClaimEventRecord["field"],
    fromValue: r.fromValue,
    toValue: r.toValue,
    source: r.source as ClaimEventRecord["source"],
    reason: r.reason,
    actorSub: r.actorSub,
    occurredAt: r.occurredAt,
  };
}
