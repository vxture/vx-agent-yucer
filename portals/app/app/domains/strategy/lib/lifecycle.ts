import { validStrategyResult } from "./strategy-result";
import { validExpectations } from "./expectations";
import { parseStrategyPeriod } from "./plan-period";
import { SEGMENT_TEXT_LIMITS } from "./segment-text-limits";
// D1 strategy and D3 campaign lifecycles.
//
// These two domains share a file because they share a shape: both own an object
// with a status machine, and both are upstream anchors that downstream records
// point back at. That shared shape carries one rule worth stating once:
//
//   ARCHIVING AN UPSTREAM RECORD NEVER DESTROYS DOWNSTREAM ONES. Every
//   downstream reference is ON DELETE SET NULL, never CASCADE (design_yucer_100
//   section 3). Downstream data is accomplished fact; a tidy-up upstream must
//   not erase it. These functions therefore describe what a status change means,
//   and never cascade anything.

import { fail, ok, violation, type RuleResult } from "../../shared/result";

// --- D1 strategy plan -------------------------------------------------------

export const PLAN_STATUSES = ["draft", "approved", "active", "closed", "archived"] as const;
export type PlanStatus = (typeof PLAN_STATUSES)[number];

const PLAN_TRANSITIONS: Record<PlanStatus, readonly PlanStatus[]> = {
  // A draft can be abandoned outright; it was never a commitment.
  draft: ["approved", "archived"],
  // Approval locks the content; it cannot be sent back and overwritten.
  approved: ["active", "archived"],
  // A running plan ends by being closed, not by being deleted.
  active: ["closed"],
  // Closed keeps its history and can be filed away.
  closed: ["archived"],
  archived: [],
};

export interface PlanSnapshot {
  status: PlanStatus;
  approvedAt: Date | null;
}

export interface PlanPatch {
  status: PlanStatus;
  approvedAt?: Date | null;
}

/**
 * The moves that are legal from here.
 *
 * Exported so a surface can offer exactly these. A picker listing every status
 * and letting the machine refuse four of the five teaches people that the
 * product says no for reasons they cannot predict - and the transition map is
 * the only thing that knows the answer, so it is the thing that must be asked.
 */
export function nextPlanStatuses(current: PlanStatus): readonly PlanStatus[] {
  return PLAN_TRANSITIONS[current] ?? [];
}

export function planStrategyTransition(
  current: PlanSnapshot,
  to: PlanStatus,
  opts: { at?: Date } = {},
): RuleResult<PlanPatch> {
  if (!(PLAN_STATUSES as readonly string[]).includes(to)) {
    return fail(violation("unknown_status", `${String(to)} is not a plan status`, "status"));
  }
  if (!PLAN_TRANSITIONS[current.status].includes(to)) {
    return fail(violation("illegal_transition", `a plan cannot go from ${current.status} to ${to}`, "status"));
  }
  // approved_at stamps the moment of approval and is not re-stamped by later
  // moves: it answers "when was this signed off", not "when did it last change".
  if (to === "approved" && current.approvedAt == null) {
    return ok({ status: to, approvedAt: opts.at ?? new Date() });
  }
  return ok({ status: to });
}

/** Only an active plan should attract new downstream work. */
export function planAcceptsNewWork(status: PlanStatus): boolean {
  return status === "active";
}

// --- D3 campaign ------------------------------------------------------------

export const CAMPAIGN_STATUSES = [
  "draft",
  "scheduled",
  "running",
  "paused",
  "completed",
  "cancelled",
] as const;
export type CampaignStatus = (typeof CAMPAIGN_STATUSES)[number];

const CAMPAIGN_TRANSITIONS: Record<CampaignStatus, readonly CampaignStatus[]> = {
  draft: ["scheduled", "running", "cancelled"],
  scheduled: ["running", "draft", "cancelled"],
  running: ["paused", "completed", "cancelled"],
  paused: ["running", "completed", "cancelled"],
  // Both terminal. A campaign that ran and one that never did are different
  // facts, and attribution already points at whichever it was.
  completed: [],
  cancelled: [],
};

export interface CampaignSnapshot {
  status: CampaignStatus;
  startsAt: Date | null;
  endsAt: Date | null;
}

/** The moves that are legal from here. See nextPlanStatuses. */
export function nextCampaignStatuses(current: CampaignStatus): readonly CampaignStatus[] {
  return CAMPAIGN_TRANSITIONS[current] ?? [];
}

export function planCampaignTransition(
  current: CampaignSnapshot,
  to: CampaignStatus,
): RuleResult<{ status: CampaignStatus }> {
  if (!(CAMPAIGN_STATUSES as readonly string[]).includes(to)) {
    return fail(violation("unknown_status", `${String(to)} is not a campaign status`, "status"));
  }
  if (!CAMPAIGN_TRANSITIONS[current.status].includes(to)) {
    return fail(
      violation("illegal_transition", `a campaign cannot go from ${current.status} to ${to}`, "status"),
    );
  }
  if (to === "scheduled" && !current.startsAt) {
    return fail(violation("start_required", "a scheduled campaign needs a start time", "startsAt"));
  }
  return ok({ status: to });
}

export function validateCampaignWindow(
  startsAt: Date | null,
  endsAt: Date | null,
): RuleResult<true> {
  if (startsAt && endsAt && endsAt.getTime() < startsAt.getTime()) {
    return fail(violation("window_inverted", "a campaign cannot end before it starts", "endsAt"));
  }
  return ok(true);
}

/**
 * Mirrors chk_campaign_execution_action. `ExecutionRecord.actionType` was a
 * bare `string` while the database held a CHECK - so a surface could offer a
 * type Postgres refuses, and only the write would find out.
 */
export const EXECUTION_ACTION_TYPES = ["outreach", "content", "event", "nurture", "handoff"] as const;
export type ExecutionActionType = (typeof EXECUTION_ACTION_TYPES)[number];

export const EXECUTION_STATUSES = ["pending", "in_progress", "done", "skipped"] as const;
export type ExecutionStatus = (typeof EXECUTION_STATUSES)[number];

export interface ExecutionProgress {
  total: number;
  done: number;
  skipped: number;
  outstanding: number;
  /** Completed over attempted (done + skipped is not attempted). */
  completionRatio: number | null;
}

/**
 * Campaign execution progress.
 *
 * `skipped` is counted separately from `done` rather than folded in. A campaign
 * where half the outreach was skipped and a campaign where all of it landed have
 * the same "nothing outstanding" state and completely different meanings.
 */
export function executionProgress(
  executions: readonly { status: ExecutionStatus }[],
): ExecutionProgress {
  const total = executions.length;
  const done = executions.filter((e) => e.status === "done").length;
  const skipped = executions.filter((e) => e.status === "skipped").length;
  return {
    total,
    done,
    skipped,
    outstanding: total - done - skipped,
    completionRatio: total === 0 ? null : done / total,
  };
}

/**
 * A campaign is only finished when nothing is outstanding. Completing one with
 * work still pending marks demand generation as done that never happened.
 */
export function canCompleteCampaign(
  executions: readonly { status: ExecutionStatus }[],
): RuleResult<true> {
  const progress = executionProgress(executions);
  if (progress.outstanding > 0) {
    return fail(
      violation(
        "executions_outstanding",
        `${progress.outstanding} execution(s) still pending; finish or skip them before completing the campaign`,
        "status",
      ),
    );
  }
  return ok(true);
}

// --- Bringing a plan into existence (TD-016) ---------------------------------

export interface NewPlanDraft extends PlanEdit {
  /** Unique per workspace and NOT writable - the anchor, like a territory code. */
  planNo: string;
}

/**
 * Validate a plan before it is written.
 *
 * `strategy.plan.create` shipped in batch 1 with nothing behind it (TD-016).
 * The port has `listPlans`, `getPlan` and `updatePlan`, and `/strategy` renders
 * the list and moves plans through their lifecycle - so a plan could be
 * approved, activated, closed and archived, and could not be created.
 *
 * A NEW PLAN IS ALWAYS A DRAFT, and the status is not an argument. `planPlanTransition`
 * above owns every move after this one, including the approval that stamps
 * `approved_at`; letting a caller start a plan at `approved` would be a way to
 * reach that state without the transition that records it. The same reason a
 * target starts as a draft and a deal starts at qualify.
 */
export function planNewPlan(input: NewPlanDraft): RuleResult<NewPlanDraft & { status: "draft" }> {
  if(input.result != null && !validStrategyResult(input.result))return fail(violation("strategy_result_invalid","invalid strategy result","result"));
  const planNo = input.planNo.trim();
  if (input.expectations !== undefined && !validExpectations(input.expectations)) return fail(violation("expectations_invalid", "set valid business expectations", "expectations"));
  const name = input.name.trim();
  const period = input.period.trim();

  if (!planNo) {
    return fail(violation("plan_no_required", "a plan needs a number", "planNo"));
  }
  if (!name) {
    return fail(violation("name_required", "a plan needs a name", "name"));
  }
  if (!period) {
    // Every downstream reader joins on it: targets carry a period, campaigns
    // hang off a plan, and "which half-year is this" is not derivable from
    // anything else on the row.
    return fail(violation("period_required", "a plan needs a period", "period"));
  }

  if (!parseStrategyPeriod(period)) return fail(violation("period_invalid", "choose a calendar period or valid date range", "period"));
  return ok({
    ...input,
    planNo,
    name,
    period,
    objective: input.objective?.trim() || null,
    status: "draft",
  });
}

/**
 * Validate an EDIT to a plan that already exists.
 *
 * Separate from `planNewPlan` for the two things it must not accept. The
 * NUMBER is not an argument: it is the anchor downstream records quote, it has
 * no UPDATE grant, and a form that offered it would be offering a write the
 * database refuses. The STATUS is not an argument either, for the reason
 * creation has none - `planStrategyTransition` owns every move, including the
 * one that stamps approved_at, and an edit form that could set it would be a
 * second door into approval.
 *
 * What is left is what the DDL actually grants: the name, the period, the
 * owner and the objective.
 */
export function planPlanEdit(input: PlanEdit, existingPeriod?: string): RuleResult<PlanEdit> {
  if (input.expectations !== undefined && !validExpectations(input.expectations)) return fail(violation("expectations_invalid", "set valid business expectations", "expectations"));
  if(input.result != null && !validStrategyResult(input.result))return fail(violation("strategy_result_invalid","invalid strategy result","result"));
  const name = input.name.trim();
  const period = input.period.trim();

  if (!name) {
    return fail(violation("name_required", "a plan needs a name", "name"));
  }
  if (!period) {
    return fail(violation("period_required", "a plan needs a period", "period"));
  }

  if (period !== existingPeriod && !parseStrategyPeriod(period)) return fail(violation("period_invalid", "choose a calendar period or valid date range", "period"));
  return ok({
    name,
    period,
    ...(input.result === undefined ? {} : {result:input.result}),
    ...(input.expectations === undefined ? {} : {expectations: input.expectations}),
    ...(input.changeReason === undefined ? {} : {changeReason:input.changeReason.trim()}),
    objective: input.objective?.trim() || null,
    ownerSub: input.ownerSub?.trim() || null,
    ...(input.strategyTypeId === undefined ? {} : {strategyTypeId:input.strategyTypeId}),
    ...(input.solutionIds === undefined ? {} : { solutionIds: input.solutionIds }),
    ...(input.productIds === undefined ? {} : { productIds: input.productIds }),
    ...(input.targetMarkets === undefined ? {} : { targetMarkets: input.targetMarkets }),
  });
}

export interface PlanEdit {
  result?: import("./strategy-result").StrategyResult | null;
  expectations?: readonly import("./expectations").StrategicExpectation[];
  strategyTypeId?: string | null;
  changeReason?: string;
  name: string;
  period: string;
  objective: string | null;
  ownerSub: string | null;
  /** Omitted leaves links alone; an empty list clears them. */
  solutionIds?: readonly string[];
  productIds?: readonly string[];
  /** Omitted leaves the market selections intact. */
  targetMarkets?: readonly TargetMarketDraft[];
}

export const TARGET_MARKET_INTENTS = ["focus", "validate"] as const;
export type TargetMarketIntent = typeof TARGET_MARKET_INTENTS[number];

export interface TargetMarketDraft {
  segmentId: string;
  /** Null means an existing selection has not been classified yet. */
  intent: TargetMarketIntent | null;
  approach: string | null;
  solutionIds?: readonly string[];
  productIds?: readonly string[];
}

/** Relationship tasks never carry the strategy's basic fields or another market's draft. */
export type PlanRelationChange =
  | { kind: "markets"; add: readonly string[]; remove: readonly string[] }
  | { kind: "market"; segmentId: string; intent: TargetMarketIntent | null; approach: string | null; solutionIds?: readonly string[]; productIds?: readonly string[] }
  | { kind: "solutions"; solutionIds?: readonly string[]; productIds?: readonly string[] };

export interface TargetMarket extends Omit<TargetMarketDraft, "solutionIds"> {
  marketName: string;
  criteria: SegmentCriteria;
  solutionIds: readonly string[];
}

// --- Writing an execution (TD-016) -------------------------------------------

export interface ExecutionDraft {
  /** Absent creates; present edits that row. Executions have no business key. */
  id?: string | null;
  title: string;
  actionType: ExecutionActionType;
  assigneeSub: string | null;
  dueAt: Date | null;
  status: ExecutionStatus;
}

/**
 * Validate one campaign execution before it is written.
 *
 * `campaign.execution.upsert` shipped in batch 1 with nothing behind it
 * (TD-016), and this one was not merely unfinished - it was LOCKING something.
 * `canCompleteCampaign` above refuses to complete a campaign while any
 * execution is outstanding, and nothing in the product could move an execution
 * to done or skipped. A campaign with one pending item could therefore never be
 * completed, by anyone, ever. Proven on the demo data before this was written:
 * camp_demo_1 (done/done/pending) was refused with `executions_outstanding`
 * while camp_demo_3 (done) completed.
 *
 * A COMPLETED CAMPAIGN'S EXECUTIONS ARE FROZEN. The campaign was completed on
 * the basis that nothing was outstanding; reopening an item afterwards would
 * make that completion retroactively untrue, and `canCompleteCampaign` would
 * never be consulted again to notice. The same reason a closed deal's lines are
 * the record of what was sold.
 */
export function planExecution(
  input: ExecutionDraft,
  campaign: { status: CampaignStatus },
): RuleResult<ExecutionDraft> {
  if (campaign.status === "completed" || campaign.status === "cancelled") {
    return fail(
      violation(
        "campaign_completed",
        "this campaign is completed or cancelled; its executions cannot change",
        "status",
      ),
    );
  }

  const title = input.title.trim();
  if (!title) {
    return fail(violation("title_required", "an execution needs a title", "title"));
  }
  if (!(EXECUTION_ACTION_TYPES as readonly string[]).includes(input.actionType)) {
    return fail(
      violation("unknown_action_type", `${String(input.actionType)} is not an action type`, "actionType"),
    );
  }
  if (!(EXECUTION_STATUSES as readonly string[]).includes(input.status)) {
    return fail(violation("unknown_status", `${String(input.status)} is not an execution status`, "status"));
  }

  return ok({ ...input, title });
}

// --- D1 market segments ----------------------------------------------------
//
// A segment is the addressable-market decomposition of a strategy: who we are
// going after, cut into named pieces, ordered by priority.
//
// Campaigns, accounts, and strategy targets relate to the market UUID.

export const SEGMENT_STATUSES = ["active", "paused", "retired"] as const;
export type SegmentStatus = (typeof SEGMENT_STATUSES)[number];

/**
 * The industry/size/region filters the DDL always promised. Industry and
 * region were modelled first; SIZE joined once accounts carried it as a
 * vocabulary (incr/0071) and ICP 拟合度 needed all three (owner, 2026-09-24).
 * Each is a list of NAMES, matched against the account's resolved name. The
 * column is JSONB, so a row written before `sizes` existed reads as "no size
 * filter" - no increment.
 */
export interface SegmentCriteria {
  industries: readonly string[];
  regions: readonly string[];
  /** Optional: a criteria row written before sizes existed has none. */
  sizes?: readonly string[];
  /** Qualitative context; never used as an automatic match filter. */
  needSummary?: string;
  customerNeed?: string;
  buyingScenario?: string;
  /** Desired customer improvement; a hypothesis, not a promised result. */
  expectedOutcome?: string;
  entryBarrier?: string;
}

export interface SegmentDraft {
  segmentCode: string;
  name: string;
  priority: number;
  status: SegmentStatus;
  criteria: SegmentCriteria;
  /** Omission preserves defaults; an empty array explicitly clears them. */
  solutionIds?: readonly string[];
  productIds?: readonly string[];
}

/** An account matches when every non-empty dimension names its value. */
export function accountMatchesCriteria(
  account: { industry: string | null; region: string | null; customerSize?: string | null },
  criteria: SegmentCriteria,
): boolean {
  const sizes = criteria.sizes ?? [];
  if (criteria.industries.length === 0 && criteria.regions.length === 0 && sizes.length === 0) return false;
  const industryOk =
    criteria.industries.length === 0 ||
    (account.industry !== null && criteria.industries.includes(account.industry));
  const regionOk =
    criteria.regions.length === 0 ||
    (account.region !== null && criteria.regions.includes(account.region));
  const sizeOk = sizes.length === 0 || (account.customerSize != null && sizes.includes(account.customerSize));
  return industryOk && regionOk && sizeOk;
}

export function planSegment(input: SegmentDraft): RuleResult<SegmentDraft> {
  const segmentCode = input.segmentCode.trim();
  const name = input.name.trim();
  // Trimmed and de-duplicated, not merely accepted: " 零售" would never match
  // an account whose industry is "零售", and nothing downstream would say why.
  const criteria: SegmentCriteria = {
    ...Object.fromEntries((["needSummary", "customerNeed", "buyingScenario", "expectedOutcome", "entryBarrier"] as const)
      .map(key => [key, input.criteria[key]?.trim()]).filter(([, value]) => value)),
    industries: [...new Set(input.criteria.industries.map((v) => v.trim()).filter(Boolean))],
    regions: [...new Set(input.criteria.regions.map((v) => v.trim()).filter(Boolean))],
    ...(input.criteria.sizes === undefined ? {} : {
      sizes: [...new Set(input.criteria.sizes.map((v) => v.trim()).filter(Boolean))],
    }),
  };

  if (!segmentCode) {
    return fail(violation("segment_code_required", "a segment needs a code", "segmentCode"));
  }
  if (!name) {
    return fail(violation("name_required", "a segment needs a name", "name"));
  }
  const textError = segmentTextError(name, criteria);
  if (textError) return fail(textError);
  if (!(SEGMENT_STATUSES as readonly string[]).includes(input.status)) {
    return fail(
      violation("unknown_status", `${String(input.status)} is not a segment status`, "status"),
    );
  }
  // Priority orders the list a reader works down. A negative or fractional one
  // sorts somewhere nobody predicted, and SMALLINT would reject the large end
  // at write time rather than here.
  if (!Number.isInteger(input.priority) || input.priority < 0 || input.priority > 9999) {
    return fail(
      violation("priority_out_of_range", "priority is a whole number from 0 to 9999", "priority"),
    );
  }

  return ok({ ...input, segmentCode, name, criteria });
}

/** Retiring is the reversible choice while any business record uses this market. */
export function planSegmentRemoval(refs: {
  readonly campaigns: number;
  readonly accounts: number;
  readonly strategies?: number;
}): RuleResult<true> {
  if (refs.campaigns > 0 || refs.accounts > 0 || (refs.strategies ?? 0) > 0) {
    return fail(
      violation(
        "segment_in_use",
        `the market is referenced - retire it instead`,
        "segmentId",
      ),
    );
  }
  return ok(true);
}

function segmentTextError(name: string, criteria: SegmentCriteria) {
  for (const key of Object.keys(SEGMENT_TEXT_LIMITS) as (keyof typeof SEGMENT_TEXT_LIMITS)[]) {
    const value = key === "name" ? name : criteria[key];
    if (value && value.length > SEGMENT_TEXT_LIMITS[key]) {
      return violation(key === "needSummary" ? "need_summary_too_long" : "segment_text_too_long", `${key} exceeds ${SEGMENT_TEXT_LIMITS[key]} characters`, key === "name" ? key : `criteria.${key}`);
    }
  }
}
