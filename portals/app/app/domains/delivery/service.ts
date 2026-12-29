// D7 application service: gate -> rule -> persistence for delivery and revenue.
//
// The one rule worth restating: a project with an overdue instalment MUST NOT be
// green. Delivery status is self-reported by the people delivering, and "we are
// fine" next to "they have not paid" is the single most common way a failing
// engagement stays green until it is a crisis. projectView() therefore always
// returns the DERIVED health, and says when it downgraded a report and why.

import { sameContractCreation } from "./lib/contract-creation";
import { changeMilestone, planMilestone, type MilestoneDraft } from "./lib/milestone";
import { collectionNavigationStats, deliveryNavigationStats } from "./lib/navigation-summary";
import { planMilestoneRemoval } from "./lib/milestone-removal";
import { planInstalmentRemoval, planNewInstalment, type NewInstalmentDraft } from "./lib/instalment";
import {
  planNewProject,
  planProjectCancel,
  planProjectEdit,
  type NewProjectDraft,
  type ProjectDraft,
  type ProjectLinkFacts,
} from "./lib/project";
import { planAgeingCutoffs } from "./lib/collection-stats";
import {
  contractRenewalAnchor,
  planContract,
  planContractLine,
  planContractRenewal,
  planRenewalOutcome,
  type ContractDraft,
  type ContractLineDraft,
  type RenewalAnchor,
} from "./lib/contract";
import {
  assessRenewal,
  daysUntilEnd,
  planRenewal,
  planRenewalPolicy,
  type RenewableProject,
  type RenewalDraft,
  type RenewalPolicy,
  type RenewalVerdict,
} from "./lib/renewal";
import type { Entitlement } from "../../entitlement/types";
import { can, type PermissionHolder } from "../../authz/decide";
import { fail, ok, violation, type RuleResult } from "../shared/result";
import { denied } from "../pipeline/service";
import { isUniqueViolation } from "../shared/allocate";
import {
  deriveProjectHealth,
  milestoneProgress,
  planRevenueTransition,
  summarizeCollections,
  type CollectionSummary,
  type ProjectHealth,
  type RevenueStatus,
  type HealthOverride,
} from "./lib/revenue";
import { money, type Money } from "../shared/money";
import type {
  ContractBasicFilter, ContractBasicRecord, InstalmentReadFilter,
  ContractLineRecord,
  ContractRecord,
  DeliveryStore,
  RenewalEventRecord,
  InstalmentRecord,
  MilestoneChangeRecord,
  MilestoneRecord,
  ProjectFilter,
  ProjectRecord,
} from "./store";

export interface DeliveryContext {
  workspaceId: string;
  sub: string;
  holder: PermissionHolder;
  entitlement: Entitlement;
  store: DeliveryStore;
}

/* ---------------------------------------------------------------------------
 * 账龄分档 - the workspace's own ageing policy (incr/0042).
 *
 * READ is gated on `delivery.revenue.view`, the same gate the collections page
 * needs: the cutoffs are how that page's chart is cut - unchanged, /collection
 * still requires the delivery.revenue tier to see this.
 *
 * WRITE (incr/0063): `setAgeingCutoffs` is exclusively called from
 * /admin/opportunity, so its own gate moved to the page's single
 * pipeline.opportunityconfig.manage permission instead of staying on
 * delivery.write - deciding when a receivable counts as late is no longer a
 * separate authority from the rest of that page's configuration.
 * ------------------------------------------------------------------------ */

export async function ageingCutoffs(ctx: DeliveryContext): Promise<RuleResult<number[]>> {
  const gate = can(ctx.holder, ctx.entitlement, "delivery.revenue.view", "data");
  if (!gate.allowed) return denied(gate);
  return ok(await ctx.store.getAgeingCutoffs(ctx.workspaceId));
}

/**
 * Same read, for /admin/opportunity only (incr/0063).
 *
 * `delivery.revenue.view` carries a BUSINESS-tier feature key - right for
 * /collection, wrong for a configuration page that should stay open
 * regardless of tier (owner principle, 2026-09-13: admin configuration stays
 * simple and open; the tier gate belongs on the page that actually uses the
 * capability). `ageingCutoffs` itself cannot be relaxed to match - it is the
 * same read /collection depends on for its own chart.
 */
export async function ageingCutoffsForConfig(ctx: DeliveryContext): Promise<RuleResult<number[]>> {
  const gate = can(ctx.holder, ctx.entitlement, "pipeline.opportunityconfig.view", "data");
  if (!gate.allowed) return denied(gate);
  return ok(await ctx.store.getAgeingCutoffs(ctx.workspaceId));
}

export async function setAgeingCutoffs(
  ctx: DeliveryContext,
  cutoffs: readonly number[],
): Promise<RuleResult<number[]>> {
  const gate = can(ctx.holder, ctx.entitlement, "pipeline.opportunityconfig.manage", "data");
  if (!gate.allowed) return denied(gate);

  const plan = planAgeingCutoffs(cutoffs);
  if (!plan.ok) return plan as RuleResult<number[]>;

  await ctx.store.setAgeingCutoffs(ctx.workspaceId, plan.value);
  return ok([...plan.value]);
}

/** Basic contract heads only: no lines, renewal events or derived portfolio. */
export async function readContractBasics(ctx: DeliveryContext, filter: ContractBasicFilter): Promise<RuleResult<ContractBasicRecord[]>> {
  const gate = can(ctx.holder, ctx.entitlement, "delivery.contract.view", "data");
  if (!gate.allowed) return denied(gate);
  return ok(await ctx.store.listContractBasics(ctx.workspaceId, filter));
}

/** Selected project's recorded instalment facts, without collection analysis. */
export async function readProjectInstalments(ctx: DeliveryContext, projectId: string, filter: InstalmentReadFilter): Promise<RuleResult<InstalmentRecord[]>> {
  const revenue = can(ctx.holder, ctx.entitlement, "delivery.revenue.view", "data");
  if (!revenue.allowed) return denied(revenue);
  const gate = can(ctx.holder, ctx.entitlement, "delivery.project.view", "data");
  if (!gate.allowed) return denied(gate);
  if (!await ctx.store.getProject(ctx.workspaceId, projectId)) return fail(violation("not_found", "project not found", "projectId"));
  const rows = await ctx.store.listInstalments(ctx.workspaceId, projectId, filter);
  if (!rows.length) return ok(rows);
  const gates = await ctx.store.listMilestones(ctx.workspaceId, projectId);
  if (rows.some(row => !gates.some(g => g.id === row.milestoneId && g.projectId === projectId)))
    return fail(violation("read_failed", "instalment milestone source unavailable"));
  return ok(rows);
}

export async function listProjects(
  ctx: DeliveryContext,
  filter: ProjectFilter = {},
): Promise<RuleResult<ProjectRecord[]>> {
  const gate = can(ctx.holder, ctx.entitlement, "delivery.project.view", "data");
  if (!gate.allowed) return denied(gate);
  return ok(await ctx.store.listProjects(ctx.workspaceId, filter));
}

export interface ProjectView {
  project: ProjectRecord;
  milestones: MilestoneRecord[];
  /** Every recorded move on this project's plan, newest first. */
  planChanges: MilestoneChangeRecord[];
  instalments: InstalmentRecord[];
  progress: ReturnType<typeof milestoneProgress>;
  /** Null when the caller lacks the revenue capability - see below. */
  collections: CollectionSummary | null;
  reportedHealth: ProjectHealth;
  derivedHealth: ProjectHealth;
  healthOverriddenBecause: HealthOverride | null;
}

/**
 * A project with everything derived alongside it.
 *
 * The revenue side is gated SEPARATELY on delivery.revenue: a starter workspace
 * runs projects and milestones without the money view. When that gate fails the
 * project still renders - `collections` is null rather than the whole call being
 * refused, because losing the project view to a missing revenue capability would
 * be a worse answer than the one the tier actually bought.
 *
 * Health is still derived from the instalments even when collections are hidden.
 * The overdue-forbids-green rule is a safety property, not a paid feature.
 */
export async function projectView(
  ctx: DeliveryContext,
  projectId: string,
  opts: { now?: Date } = {},
): Promise<RuleResult<ProjectView>> {
  const gate = can(ctx.holder, ctx.entitlement, "delivery.project.view", "data");
  if (!gate.allowed) return denied(gate);

  const project = await ctx.store.getProject(ctx.workspaceId, projectId);
  if (!project) return fail(violation("not_found", `project ${projectId} was not found`, "projectId"));

  const [milestones, instalments, planChanges] = await Promise.all([
    ctx.store.listMilestones(ctx.workspaceId, projectId),
    ctx.store.listInstalments(ctx.workspaceId, projectId),
    // WHY THE PLAN MOVED, read on the same gate as the plan itself. Whoever
    // may see a project may see why its dates changed: a change log only its
    // own authors can read audits nobody.
    ctx.store.listMilestoneChanges(ctx.workspaceId, projectId),
  ]);

  const health = deriveProjectHealth({
    reported: project.health,
    instalments,
    milestones,
    now: opts.now,
  });
  if (!health.ok) return health as RuleResult<ProjectView>;

  const revenueGate = can(ctx.holder, ctx.entitlement, "delivery.revenue.view", "data");
  let collections: CollectionSummary | null = null;
  if (revenueGate.allowed) {
    const summary = summarizeCollections(instalments, project.currency, opts.now);
    if (!summary.ok) return summary as RuleResult<ProjectView>;
    collections = summary.value;
  }

  return ok({
    project,
    milestones,
    planChanges,
    instalments: revenueGate.allowed ? instalments : [],
    progress: milestoneProgress(milestones),
    collections,
    reportedHealth: project.health,
    derivedHealth: health.value.health,
    healthOverriddenBecause: health.value.overriddenBecause,
  });
}

/**
 * Move an instalment along its state machine.
 *
 * Gated on delivery.revenue.upsert - the money side, not the project side. A
 * delivery manager who may edit milestones does not automatically get to mark an
 * invoice settled.
 */
/**
 * Create or edit a milestone on a project.
 *
 * `delivery.milestone.upsert` shipped in batch 1 with nothing behind it
 * (TD-016). The port had `listMilestones` and no write, so a delivery plan
 * could only ever be what db-init put there - and `projectView` already
 * returned the milestones while nothing rendered them, the same shape the
 * instalments were in before 6a-3b.
 *
 * IT DECIDES A VERDICT ON THE PAGE. `deriveProjectHealth` reads milestone
 * status: one `missed` milestone overrides a manager's reported green, and the
 * done count is the progress figure. So this is not bookkeeping - it is the
 * input to the only place the product contradicts what a person reported.
 *
 * By (project, sequence), because `sequence` is unique per project and carries
 * no UPDATE grant: it is the anchor, and re-importing a plan updates it rather
 * than producing a second copy of every step.
 *
 * MOVING A GATE IS NOT SAVING A FORM (owner, 2026-09-06). Money is bound to
 * milestones now, so a date that changes moves an instalment with it. When the
 * plan moves this verb requires a reason, writes the change log alongside the
 * row, and refuses the whole edit if the reason is missing - the milestone and
 * its history land together or not at all.
 */
export async function upsertMilestone(
  ctx: DeliveryContext,
  projectId: string,
  input: MilestoneDraft,
  change: { reason: string } = { reason: "" },
): Promise<RuleResult<MilestoneRecord>> {
  const gate = can(ctx.holder, ctx.entitlement, "delivery.milestone.upsert", "data");
  if (!gate.allowed) return denied(gate);

  // The project must exist and belong to this workspace before a milestone can
  // hang off it. The FK would catch a bad id, but as a constraint name - and
  // the milestone table has no workspace predicate of its own in the upsert
  // key, so this read is what keeps the write inside the tenant.
  const project = await ctx.store.getProject(ctx.workspaceId, projectId);
  if (!project) return fail(violation("not_found", `project ${projectId} was not found`, "projectId"));

  // READ BEFORE WRITE, because an upsert cannot tell the caller what it
  // replaced. The stored row is both the baseline's source and the left-hand
  // side of the diff; without it a create and an edit are indistinguishable
  // here, and every create would be asked to justify itself.
  const held = (await ctx.store.listMilestones(ctx.workspaceId, projectId)).find(
    (m) => m.sequence === input.sequence,
  );

  const plan = planMilestone(input, held ?? null);
  if (!plan.ok) return plan as RuleResult<MilestoneRecord>;

  const changes = held
    ? changeMilestone(held, plan.value, { reason: change.reason, changedBySub: ctx.sub })
    : ok([]);
  if (!changes.ok) return changes as RuleResult<MilestoneRecord>;

  const saved = await ctx.store.upsertMilestone(ctx.workspaceId, projectId, plan.value);
  if (changes.value.length > 0) {
    await ctx.store.appendMilestoneChanges(ctx.workspaceId, saved.id, changes.value);
  }
  return ok(saved);
}



/**
 * Take a milestone off a project's plan - only one that was never completed or
 * accepted, never moved after it was committed, and that no instalment waits on.
 * Found by sequence, the way the form and the upsert identify a gate.
 */
export async function removeMilestone(
  ctx: DeliveryContext,
  projectId: string,
  sequence: number,
): Promise<RuleResult<{ removed: true }>> {
  const gate = can(ctx.holder, ctx.entitlement, "delivery.milestone.upsert", "data");
  if (!gate.allowed) return denied(gate);
  const project = await ctx.store.getProject(ctx.workspaceId, projectId);
  if (!project) return fail(violation("not_found", `project ${projectId} was not found`, "projectId"));
  const held = (await ctx.store.listMilestones(ctx.workspaceId, projectId)).find((m) => m.sequence === sequence);
  if (!held) return fail(violation("not_found", `milestone ${sequence} was not found`, "sequence"));
  const [changes, instalments] = await Promise.all([
    ctx.store.listMilestoneChanges(ctx.workspaceId, projectId),
    ctx.store.listInstalments(ctx.workspaceId, projectId),
  ]);
  const plan = planMilestoneRemoval(held, {
    changes: changes.filter((c) => c.milestoneId === held.id).length,
    instalments: instalments.filter((i) => i.milestoneId === held.id).length,
  });
  if (!plan.ok) return plan as RuleResult<{ removed: true }>;
  await ctx.store.removeMilestone(ctx.workspaceId, held.id);
  return ok({ removed: true });
}

/**
 * Add an instalment to a project's collection plan. It starts as a plan, takes
 * the next sequence, and names a milestone OF THIS PROJECT that releases it.
 */
export async function createInstalment(
  ctx: DeliveryContext,
  input: NewInstalmentDraft,
  createId?: string,
): Promise<RuleResult<InstalmentRecord>> {
  const gate = can(ctx.holder, ctx.entitlement, "delivery.revenue.upsert", "data");
  if (!gate.allowed) return denied(gate);
  const project = await ctx.store.getProject(ctx.workspaceId, input.projectId);
  if (!project) return fail(violation("not_found", `project ${input.projectId} was not found`, "projectId"));
  const [milestones, instalments] = await Promise.all([
    ctx.store.listMilestones(ctx.workspaceId, input.projectId),
    ctx.store.listInstalments(ctx.workspaceId, input.projectId),
  ]);
  const plan = planNewInstalment(input, {
    projectStatus: project.status,
    gateFound: milestones.some((m) => m.id === input.milestoneId),
    nextSequence: instalments.reduce((n, i) => Math.max(n, i.sequence), 0) + 1,
  });
  if (!plan.ok) return plan as RuleResult<InstalmentRecord>;
  const sequence = createId ? instalments.find(row => row.id === createId)?.sequence ?? plan.value.sequence : plan.value.sequence;
  if (createId && sequence > 32767) return fail(violation("instalment_sequence_full", "instalment sequence limit reached"));
  try {
    return ok(
      await ctx.store.createInstalment(ctx.workspaceId, {
        projectId: input.projectId,
        milestoneId: input.milestoneId,
        sequence,
        plannedAmount: money(plan.value.plannedAmount, plan.value.currency),
        dueAt: plan.value.dueAt,
      }, createId),
    );
  } catch (e) {
    // Two people adding at once took the same next sequence: say so, and the
    // retry reads the new maximum.
    if (e instanceof Error && e.message === "instalment_creation_changed") return fail(violation("creation_changed", "original instalment differs"));
    if (isUniqueViolation(e) || e instanceof Error && e.message === "instalment_sequence_taken") {
      return fail(violation("instalment_conflict", "someone just added an instalment - try again", "sequence"));
    }
    throw e;
  }
}

/** Take a mistaken, still-planned instalment off the plan. */
export async function removeInstalment(
  ctx: DeliveryContext,
  projectId: string,
  instalmentId: string,
): Promise<RuleResult<{ removed: true }>> {
  const gate = can(ctx.holder, ctx.entitlement, "delivery.revenue.upsert", "data");
  if (!gate.allowed) return denied(gate);
  const held = (await ctx.store.listInstalments(ctx.workspaceId, projectId)).find((i) => i.id === instalmentId);
  if (!held) return fail(violation("not_found", `instalment ${instalmentId} was not found`, "instalmentId"));
  const plan = planInstalmentRemoval(held);
  if (!plan.ok) return plan as RuleResult<{ removed: true }>;
  await ctx.store.removeInstalment(ctx.workspaceId, instalmentId);
  return ok({ removed: true });
}

export async function transitionInstalment(
  ctx: DeliveryContext,
  input: { projectId: string; instalmentId: string; to: RevenueStatus; actualAmount?: Money; at?: Date },
): Promise<RuleResult<{ status: RevenueStatus }>> {
  const gate = can(ctx.holder, ctx.entitlement, "delivery.revenue.upsert", "data");
  if (!gate.allowed) return denied(gate);

  const instalments = await ctx.store.listInstalments(ctx.workspaceId, input.projectId);
  const current = instalments.find((i) => i.id === input.instalmentId);
  if (!current) {
    return fail(violation("not_found", `instalment ${input.instalmentId} was not found`, "instalmentId"));
  }

  const plan = planRevenueTransition(current, input.to, {
    actualAmount: input.actualAmount,
    at: input.at,
  });
  if (!plan.ok) return plan as RuleResult<{ status: RevenueStatus }>;

  const applied = await ctx.store.updateInstalment(ctx.workspaceId, input.instalmentId, plan.value);
  if (!applied) {
    return fail(violation("not_found", `instalment ${input.instalmentId} was not found`, "instalmentId"));
  }
  return ok({ status: plan.value.status });
}

/**
 * Create a project. It starts in planning and reported healthy - the status and
 * the health are not arguments - and the number is the anchor, so a taken one is
 * refused by name. The caller reads the customer and the deal in this workspace
 * and passes what it found; a deal must belong to the same customer.
 */
export async function createProject(
  ctx: DeliveryContext,
  input: NewProjectDraft,
  facts: ProjectLinkFacts,
  createId?: string,
): Promise<RuleResult<ProjectRecord>> {
  const gate = can(ctx.holder, ctx.entitlement, "delivery.project.upsert", "data");
  if (!gate.allowed) return denied(gate);
  const plan = planNewProject(input, facts);
  if (!plan.ok) return plan as RuleResult<ProjectRecord>;
  const created = await ctx.store.createProject(ctx.workspaceId, plan.value, createId);
  if (!created) {
    return fail(violation("project_no_taken", `project ${plan.value.projectNo} already exists`, "projectNo"));
  }
  return ok(created);
}

/** Edit a project that has not settled. Number, customer, deal and status do not move here. */
export async function editProject(
  ctx: DeliveryContext,
  id: string,
  input: ProjectDraft,
): Promise<RuleResult<{ id: string }>> {
  const gate = can(ctx.holder, ctx.entitlement, "delivery.project.upsert", "data");
  if (!gate.allowed) return denied(gate);
  const current = await ctx.store.getProject(ctx.workspaceId, id);
  if (!current) return fail(violation("not_found", `project ${id} was not found`, "id"));
  const plan = planProjectEdit(current, input);
  if (!plan.ok) return plan as RuleResult<{ id: string }>;
  const { contractAmount, currency, ...rest } = plan.value;
  const applied = await ctx.store.updateProject(ctx.workspaceId, id, {
    ...rest,
    contractAmount: contractAmount === null ? null : money(contractAmount, currency),
  });
  if (!applied) return fail(violation("not_found", `project ${id} was not found`, "id"));
  return ok({ id });
}

/** Call a project off - never one that has invoiced or received money (see planProjectCancel). */
export async function cancelProject(
  ctx: DeliveryContext,
  id: string,
): Promise<RuleResult<{ id: string }>> {
  const gate = can(ctx.holder, ctx.entitlement, "delivery.project.upsert", "data");
  if (!gate.allowed) return denied(gate);
  const current = await ctx.store.getProject(ctx.workspaceId, id);
  if (!current) return fail(violation("not_found", `project ${id} was not found`, "id"));
  const plan = planProjectCancel(current, await ctx.store.listInstalments(ctx.workspaceId, id));
  if (!plan.ok) return plan as RuleResult<{ id: string }>;
  await ctx.store.updateProject(ctx.workspaceId, id, { status: plan.value.status });
  return ok({ id });
}

/**
 * Reconcile the stored project health with what the instalments and milestones
 * actually say, and write the result when it differs.
 *
 * Only ever downgrades - deriveProjectHealth enforces that. A delivery team's
 * amber survives a clean schedule, because they know things this does not.
 */
export async function reconcileProjectHealth(
  ctx: DeliveryContext,
  projectId: string,
  opts: { now?: Date } = {},
): Promise<RuleResult<{ health: ProjectHealth; changed: boolean; because: HealthOverride | null }>> {
  const gate = can(ctx.holder, ctx.entitlement, "delivery.project.upsert", "data");
  if (!gate.allowed) return denied(gate);

  const project = await ctx.store.getProject(ctx.workspaceId, projectId);
  if (!project) return fail(violation("not_found", `project ${projectId} was not found`, "projectId"));

  const [milestones, instalments] = await Promise.all([
    ctx.store.listMilestones(ctx.workspaceId, projectId),
    ctx.store.listInstalments(ctx.workspaceId, projectId),
  ]);

  const derived = deriveProjectHealth({
    reported: project.health,
    instalments,
    milestones,
    now: opts.now,
  });
  if (!derived.ok) {
    return derived as RuleResult<{ health: ProjectHealth; changed: boolean; because: HealthOverride | null }>;
  }

  const changed = derived.value.health !== project.health;
  if (changed) {
    await ctx.store.updateProject(ctx.workspaceId, projectId, { health: derived.value.health });
  }
  return ok({ health: derived.value.health, changed, because: derived.value.overriddenBecause });
}

// ---------------------------------------------------------------------------
// Renewal - the D7 -> D6 return leg.
//
// The owner's ruling of 2026-08-30: a renewal opportunity is derived FROM THE
// PROJECT, and only for SUBSCRIPTION projects. `lib/renewal.ts` holds the
// judgement; these two verbs are what a page can reach.
//
// TWO VERBS, NOT ONE, because they answer different questions and carry
// different risk. `listRenewals` says what is coming up. `renewalDraft` says
// what one specific renewal would open with, and is the last read before a
// person commits to approaching a customer.
//
// NEITHER OF THEM WRITES ANYTHING. Creating the opportunity belongs to D6 and
// goes through `createOpportunity` - one object, one owning domain, and the
// gate that matters for it (`pipeline.opportunity.create`) is D6's to apply.
// A convenience verb here that created the deal would put D7 in the business
// of writing D6's table, and would put a customer-facing commercial approach
// behind a delivery permission.
// ---------------------------------------------------------------------------

export interface RenewalCandidate {
  project: ProjectRecord;
  verdict: RenewalVerdict;
  /**
   * How long the term has left, negative once lapsed, null with no end date.
   *
   * A FACT ABOUT THE PROJECT, not about the verdict - which is why it is here
   * and not read off `verdict.daysToEnd`. A project that is `already_renewed`
   * still has an end date, and a page that took this from the verdict showed
   * "no end date" for one that has one.
   */
  daysToEnd: number | null;
  /** Present only when the verdict is `due`. */
  draft: RenewalDraft | null;
  /**
   * L4 batch two (§9.1, 合同优先). The contract whose term this row was judged
   * by, or null when the project's own end date was used - no contract
   * attached, the contract no longer in force, or the contract read failed.
   * The page says which, so a date is never shown without its source.
   */
  anchor: RenewalAnchor | null;
}

/**
 * Every subscription whose term is inside the window, with the reason for each.
 *
 * `renewedProjectIds` IS A PARAMETER, not a read. Which projects already have
 * a deal open off them is D6's fact, and D7 has no read of D6 - so the page
 * composes the two, exactly as /routing composes territories and accounts into
 * the router. Passing it in also makes the "already renewed" branch reachable
 * from a test without a pipeline store.
 *
 * NOT-DUE ROWS ARE RETURNED, not filtered. `too_far_out` is noise, but
 * `no_end_date` on a subscription is a data gap that will silently cost a
 * renewal, and it is invisible if the list only shows what is due. The caller
 * decides what to render; this decides what is true.
 *
 * HEALTH IS DERIVED ONLY FOR THE SURVIVORS. Deriving it costs a milestone read
 * and an instalment read per project, and a workspace has far more projects
 * than due renewals. Due-ness does not depend on health - only the `risk` on a
 * due verdict does - so the cheap pass runs over everything and the expensive
 * one runs over what came through it.
 */
export async function listRenewals(
  ctx: DeliveryContext,
  renewedProjectIds: ReadonlySet<string>,
  opts: { now?: Date; windowDays?: number } = {},
): Promise<RuleResult<RenewalCandidate[]>> {
  const gate = can(ctx.holder, ctx.entitlement, "delivery.project.view", "data");
  if (!gate.allowed) return denied(gate);

  const now = opts.now ?? new Date();
  // incr/0066: opts.windowDays is a test-only override; every real caller
  // leaves it unset, so this is where the workspace's own number actually
  // enters - a plain store read, not the public renewalPolicy() verb below,
  // because delivery.project.view already gated this call.
  const windowDays = opts.windowDays ?? (await ctx.store.getRenewalPolicy(ctx.workspaceId)).windowDays;
  const [raw, anchorOf] = await Promise.all([
    ctx.store.listProjects(ctx.workspaceId, { engagementType: "subscription" }),
    renewalAnchors(ctx),
  ]);

  const out: RenewalCandidate[] = [];
  for (const { project, anchor } of raw.map((p) => anchored(p, anchorOf))) {
    // Renewed on EITHER side: a deal already opened off the project (D6), or
    // a successor contract already being drafted (D7).
    const alreadyRenewed = renewedProjectIds.has(project.id) || (anchor?.inProgress ?? false);
    // Pass 1 with the REPORTED health. It cannot change the answer - health
    // only colours a due verdict's risk - and it keeps the reads off the rows
    // that are about to be dismissed.
    const first = assessRenewal(asRenewable(project, project.health), now, {
      alreadyRenewed,
      windowDays,
    });
    if (first.kind !== "due") {
      out.push({ project, verdict: first, daysToEnd: daysUntilEnd(project, now), draft: null, anchor });
      continue;
    }

    const derived = await derivedHealthOf(ctx, project, now);
    if (!derived.ok) return derived as RuleResult<RenewalCandidate[]>;

    const renewable = asRenewable(project, derived.value);
    const verdict = assessRenewal(renewable, now, { alreadyRenewed, windowDays });
    const draft = planRenewal(renewable, verdict);
    if (!draft.ok) return draft as RuleResult<RenewalCandidate[]>;
    out.push({ project, verdict, daysToEnd: daysUntilEnd(project, now), draft: draft.value, anchor });
  }

  // The most urgent first, and a lapsed term is more urgent than any future
  // one - which falls out of sorting by daysToEnd ascending, because a lapsed
  // term's is negative. Not-due rows sink to the bottom in project order.
  return ok(
    out.sort((a, b) => rank(a.verdict) - rank(b.verdict) || a.project.name.localeCompare(b.project.name)),
  );
}

/**
 * What one renewal would open with, re-derived at the moment of the click.
 *
 * NOT TAKEN FROM THE LIST THE PAGE IS SHOWING. A page can be minutes old, and
 * in that time the term can lapse, the project can be cancelled, or somebody
 * else can open the renewal. Re-running the rule against the current row is
 * what makes "the button was there when I clicked it" not the same as "this
 * was still due".
 */
export async function renewalDraft(
  ctx: DeliveryContext,
  projectId: string,
  opts: { alreadyRenewed?: boolean; now?: Date; windowDays?: number } = {},
): Promise<RuleResult<RenewalDraft>> {
  const gate = can(ctx.holder, ctx.entitlement, "delivery.project.view", "data");
  if (!gate.allowed) return denied(gate);

  const held = await ctx.store.getProject(ctx.workspaceId, projectId);
  if (!held) return fail(violation("not_found", `project ${projectId} was not found`, "projectId"));
  // Re-derived against the contract too, for the reason the rest of this verb
  // re-derives: the page's copy of the anchor can be stale.
  const { project, anchor } = anchored(held, await renewalAnchors(ctx));

  const now = opts.now ?? new Date();
  const windowDays = opts.windowDays ?? (await ctx.store.getRenewalPolicy(ctx.workspaceId)).windowDays;
  const derived = await derivedHealthOf(ctx, project, now);
  if (!derived.ok) return derived as RuleResult<RenewalDraft>;

  const renewable = asRenewable(project, derived.value);
  return planRenewal(
    renewable,
    assessRenewal(renewable, now, {
      alreadyRenewed: opts.alreadyRenewed || (anchor?.inProgress ?? false),
      windowDays,
    }),
  );
}

/* ---------------------------------------------------------------------------
 * 续约提醒窗口 - the workspace's own renewal look-ahead (incr/0066).
 *
 * Public config verbs for /admin/reminder, gated on workspace administration
 * rather than delivery.project.view - listRenewals/renewalDraft above already
 * resolve the number from the store directly for their own callers.
 * ------------------------------------------------------------------------ */

export async function renewalPolicy(ctx: DeliveryContext): Promise<RuleResult<RenewalPolicy>> {
  const gate = can(ctx.holder, ctx.entitlement, "admin.reminderthreshold.view", "data");
  if (!gate.allowed) return denied(gate);
  return ok(await ctx.store.getRenewalPolicy(ctx.workspaceId));
}

export async function setRenewalPolicy(
  ctx: DeliveryContext,
  input: RenewalPolicy,
): Promise<RuleResult<RenewalPolicy>> {
  const gate = can(ctx.holder, ctx.entitlement, "admin.reminderthreshold.manage", "data");
  if (!gate.allowed) return denied(gate);
  const plan = planRenewalPolicy(input);
  if (!plan.ok) return plan;
  await ctx.store.setRenewalPolicy(ctx.workspaceId, plan.value);
  return ok(plan.value);
}

/**
 * Every contract's renewal anchor, keyed by the contract a project names.
 *
 * NULL ON A FAILED READ, and the caller treats null as "no contract answer"
 * for every project - the whole queue falls back to project dates rather than
 * failing (§9.1: 回退路径必须一直活着). A throw here would take the renewal
 * queue down with the contract table; the queue worked before contracts
 * existed and must keep working when they cannot be read.
 */
async function renewalAnchors(ctx: DeliveryContext): Promise<((contractId: string) => RenewalAnchor | null) | null> {
  let contracts: ContractRecord[];
  try {
    contracts = await ctx.store.listContracts(ctx.workspaceId);
  } catch {
    return null;
  }
  const byId = new Map(contracts.map((c) => [c.id, c]));
  const successorOf = new Map<string, string>();
  for (const c of contracts) {
    if (c.renewedFromContractId) successorOf.set(c.renewedFromContractId, c.id);
  }
  return (contractId) => contractRenewalAnchor(contractId, byId, successorOf);
}

/** The project with its end date taken from the contract when one answers. */
function anchored(
  project: ProjectRecord,
  anchorOf: ((contractId: string) => RenewalAnchor | null) | null,
): { project: ProjectRecord; anchor: RenewalAnchor | null } {
  const anchor = project.contractId && anchorOf ? anchorOf(project.contractId) : null;
  return { project: anchor ? { ...project, endsAt: anchor.endsAt } : project, anchor };
}

function asRenewable(project: ProjectRecord, health: ProjectHealth): RenewableProject {
  return {
    id: project.id,
    name: project.name,
    accountId: project.accountId,
    engagementType: project.engagementType,
    status: project.status,
    endsAt: project.endsAt,
    contractAmount: project.contractAmount?.amount ?? null,
    currency: project.currency,
    derivedHealth: health,
  };
}

/** The overdue-forbids-green rule, applied to one project. */
async function derivedHealthOf(
  ctx: DeliveryContext,
  project: ProjectRecord,
  now: Date,
): Promise<RuleResult<ProjectHealth>> {
  const [milestones, instalments] = await Promise.all([
    ctx.store.listMilestones(ctx.workspaceId, project.id),
    ctx.store.listInstalments(ctx.workspaceId, project.id),
  ]);
  const health = deriveProjectHealth({
    reported: project.health,
    instalments,
    milestones,
    now,
  });
  if (!health.ok) return health as RuleResult<ProjectHealth>;
  return ok(health.value.health);
}

/** Due before not-due; within due, soonest (and already-lapsed) first. */
function rank(v: RenewalVerdict): number {
  return v.kind === "due" ? v.daysToEnd : Number.MAX_SAFE_INTEGER;
}

/* ---------------------------------------------------------------------------
 * 合同与已购明细 (incr/0076, L4 batch one).
 *
 * D7 owns the contract; the account page only renders it. Every write below
 * goes through `delivery.contract.upsert`, whatever page it was clicked on -
 * the panorama never gets a gate of its own (R2).
 *
 * Lineage (`renewedFromContractId`) is NOT writable from here. It is set once,
 * by batch two's renewal, and is frozen after - a create verb that accepted it
 * would let anyone declare any contract the renewal of any other.
 * ------------------------------------------------------------------------ */

export async function listContracts(
  ctx: DeliveryContext,
  filter: { accountId?: string } = {},
): Promise<RuleResult<ContractRecord[]>> {
  const gate = can(ctx.holder, ctx.entitlement, "delivery.contract.view", "data");
  if (!gate.allowed) return denied(gate);
  return ok(await ctx.store.listContracts(ctx.workspaceId, filter));
}

async function createContractFromPlan(ctx: DeliveryContext, draft: ContractDraft, createId?: string): Promise<RuleResult<ContractRecord>> {
  if (createId) {
    const created = await ctx.store.getContract(ctx.workspaceId, createId);
    if (created) return sameContractCreation(created, draft) ? ok(created) : fail(violation("creation_changed", "original contract creation differs"));
  }
  if (!createId && await ctx.store.contractNoTaken(ctx.workspaceId, draft.contractNo)) {
    return fail(violation("contract_no_taken", "that contract number is already on file", "contractNo"));
  }
  try { return ok(await ctx.store.createContract(ctx.workspaceId, draft, null, createId)); }
  catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      return fail(violation("contract_no_taken", "that contract number is already on file", "contractNo"));
    }
    throw error;
  }
}

/** Create a contract, or edit one when `contractId` is given. */
export async function upsertContract(
  ctx: DeliveryContext,
  input: ContractDraft,
  contractId?: string,
  createId?: string,
): Promise<RuleResult<ContractRecord>> {
  const gate = can(ctx.holder, ctx.entitlement, "delivery.contract.upsert", "data");
  if (!gate.allowed) return denied(gate);

  const held = contractId ? await ctx.store.getContract(ctx.workspaceId, contractId) : null;
  if (contractId && !held) {
    return fail(violation("not_found", `contract ${contractId} was not found`, "contractId"));
  }

  const plan = planContract(input, held);
  if (!plan.ok) return plan as RuleResult<ContractRecord>;
  if (!held) return createContractFromPlan(ctx, plan.value, createId);

  const { name, totalAmount, currency, termStart, termEnd, noticeDays, status, signedAt } = plan.value;
  // Currency moves with the lines: a contract whose lines are in CNY cannot
  // become a USD contract underneath them.
  if (currency !== held.currency && held.lines.length > 0) {
    return fail(violation("currency_mismatch", "change the currency before adding lines", "currency"));
  }
  await ctx.store.updateContract(ctx.workspaceId, held.id, {
    name, totalAmount, currency, termStart, termEnd, noticeDays, status, signedAt,
  });
  return ok({ ...held, name, totalAmount, currency, termStart, termEnd, noticeDays, status, signedAt });
}

/** Add a line, or edit one when `lineId` is given. */
export async function upsertContractLine(
  ctx: DeliveryContext,
  contractId: string,
  input: ContractLineDraft,
  lineId?: string,
): Promise<RuleResult<ContractLineRecord>> {
  const gate = can(ctx.holder, ctx.entitlement, "delivery.contract.upsert", "data");
  if (!gate.allowed) return denied(gate);

  const contract = await ctx.store.getContract(ctx.workspaceId, contractId);
  if (!contract) return fail(violation("not_found", `contract ${contractId} was not found`, "contractId"));
  const held = lineId ? (contract.lines.find((l) => l.id === lineId) ?? null) : null;
  if (lineId && !held) return fail(violation("not_found", `line ${lineId} was not found`, "lineId"));

  const plan = planContractLine(input, contract, held);
  if (!plan.ok) return plan as RuleResult<ContractLineRecord>;

  if (!held) return ok(await ctx.store.addContractLine(ctx.workspaceId, contractId, plan.value));
  const { quantity, unitPrice, amount, currency, termEnd } = plan.value;
  await ctx.store.updateContractLine(ctx.workspaceId, held.id, { quantity, unitPrice, amount, currency, termEnd });
  return ok({ ...held, quantity, unitPrice, amount, currency, termEnd });
}

/**
 * Remove a line. Refused on a terminated contract: what an ended agreement
 * covered is history, and deleting a line from it would rewrite what the
 * customer once bought.
 */
export async function removeContractLine(
  ctx: DeliveryContext,
  contractId: string,
  lineId: string,
): Promise<RuleResult<{ removed: true }>> {
  const gate = can(ctx.holder, ctx.entitlement, "delivery.contract.upsert", "data");
  if (!gate.allowed) return denied(gate);

  const contract = await ctx.store.getContract(ctx.workspaceId, contractId);
  if (!contract || !contract.lines.some((l) => l.id === lineId)) {
    return fail(violation("not_found", `line ${lineId} was not found`, "lineId"));
  }
  if (contract.status === "terminated") {
    return fail(violation("contract_closed", "a terminated contract takes no more changes", "contractId"));
  }
  await ctx.store.removeContractLine(ctx.workspaceId, lineId);
  return ok({ removed: true });
}

/**
 * Delete a contract that was only ever a draft.
 *
 * A mistaken draft had no exit: the only way out of `draft` was `terminated`,
 * which is final and leaves the row behind. Only a DRAFT with NO HISTORY may be
 * deleted - an active or terminated contract is something the customer signed,
 * and a contract that renewed, was renewed or has a renewal event is part of a
 * lineage another row points at (the database restricts it too).
 */
export async function removeContract(
  ctx: DeliveryContext,
  contractId: string,
): Promise<RuleResult<{ removed: true }>> {
  const gate = can(ctx.holder, ctx.entitlement, "delivery.contract.upsert", "data");
  if (!gate.allowed) return denied(gate);

  const contract = await ctx.store.getContract(ctx.workspaceId, contractId);
  if (!contract) return fail(violation("not_found", `contract ${contractId} was not found`, "contractId"));
  if (contract.status !== "draft") {
    return fail(violation("contract_not_draft", "only a draft contract can be deleted", "contractId"));
  }
  if (contract.renewedFromContractId !== null || contract.renewedBy !== null || contract.events.length > 0) {
    return fail(violation("contract_has_history", "a contract in a renewal lineage cannot be deleted", "contractId"));
  }
  await ctx.store.removeContract(ctx.workspaceId, contractId);
  return ok({ removed: true });
}

/* ---------------------------------------------------------------------------
 * 续约世系与续约事件 (incr/0078, L4 batch two).
 *
 * Both verbs append a renewal_event row and neither ever edits one - the
 * table grants no UPDATE. Both are gated on `delivery.contract.renew`, one
 * authority for "what happened when this contract came up".
 * ------------------------------------------------------------------------ */

/**
 * Renew a contract into a successor.
 *
 * THE ONLY WRITER OF renewed_from_contract_id: the column is frozen after
 * INSERT, so the successor is created with it and it can never be pointed
 * elsewhere. The `renewed` event is written beside it. A second renewal of the
 * same contract is refused here and, if two clicks race, by the unique index.
 */
export async function renewContract(
  ctx: DeliveryContext,
  contractId: string,
  successor: ContractDraft,
): Promise<RuleResult<ContractRecord>> {
  const gate = can(ctx.holder, ctx.entitlement, "delivery.contract.renew", "data");
  if (!gate.allowed) return denied(gate);

  const from = await ctx.store.getContract(ctx.workspaceId, contractId);
  if (!from) return fail(violation("not_found", `contract ${contractId} was not found`, "contractId"));

  const plan = planContractRenewal(from, successor);
  if (!plan.ok) return plan as RuleResult<ContractRecord>;
  if (await ctx.store.contractNoTaken(ctx.workspaceId, plan.value.contractNo)) {
    return fail(violation("contract_no_taken", "that contract number is already on file", "contractNo"));
  }

  let created: ContractRecord;
  try {
    created = await ctx.store.createContract(ctx.workspaceId, plan.value, from.id);
  } catch (e) {
    // The race the reads above cannot close: two submissions together. BY
    // CODE, not message - Prisma's P2002 does not name the index (found by
    // contract.db.test.ts, 2026-09-22). Two unique indexes can fire here, so
    // re-read to say which: a successor now exists, or the number was taken.
    if (!isUniqueViolation(e)) throw e;
    const now = await ctx.store.getContract(ctx.workspaceId, from.id);
    return now?.renewedBy
      ? fail(violation("already_renewed", "this contract has already been renewed", "contractId"))
      : fail(violation("contract_no_taken", "that contract number is already on file", "contractNo"));
  }
  await ctx.store.appendRenewalEvent(ctx.workspaceId, {
    contractId: from.id,
    eventType: "renewed",
    successorContractId: created.id,
    reason: null,
    actorSub: ctx.sub,
  });
  return ok(created);
}

/** Record `downgraded` or `lost` against a contract. The reason is required. */
export async function recordRenewalOutcome(
  ctx: DeliveryContext,
  contractId: string,
  input: { eventType: string; reason: string },
): Promise<RuleResult<RenewalEventRecord>> {
  const gate = can(ctx.holder, ctx.entitlement, "delivery.contract.renew", "data");
  if (!gate.allowed) return denied(gate);

  const contract = await ctx.store.getContract(ctx.workspaceId, contractId);
  if (!contract) return fail(violation("not_found", `contract ${contractId} was not found`, "contractId"));
  // A draft was never in force, so nothing about it could renew or be lost.
  if (contract.status === "draft") {
    return fail(violation("contract_not_renewable", "a draft contract has no renewal to record", "contractId"));
  }

  const plan = planRenewalOutcome(input.eventType, input.reason);
  if (!plan.ok) return plan as RuleResult<RenewalEventRecord>;
  return ok(
    await ctx.store.appendRenewalEvent(ctx.workspaceId, {
      contractId,
      eventType: plan.value.eventType,
      successorContractId: null,
      reason: plan.value.reason,
      actorSub: ctx.sub,
    }),
  );
}

/** Batched facts avoid a project-by-project read for the navigation. */
export async function deliveryNavigation(ctx: DeliveryContext, now = new Date()) {
  const projects = await listProjects(ctx);
  if (!projects.ok) return projects;
  const [milestones, instalments] = await Promise.all([
    ctx.store.listMilestones(ctx.workspaceId), ctx.store.listInstalments(ctx.workspaceId),
  ]);
  return ok({projects: projects.value, summary: deliveryNavigationStats(projects.value, milestones, instalments, now)});
}

/** One workspace read, rather than a project-by-project query in the shell. */
export async function collectionSummary(ctx: DeliveryContext, now = new Date()): Promise<RuleResult<ReturnType<typeof collectionNavigationStats>>> {
  for (const action of ["delivery.project.view", "delivery.revenue.view"] as const) {
    const gate = can(ctx.holder, ctx.entitlement, action, "data");
    if (!gate.allowed) return denied(gate);
  }
  const [projects, instalments] = await Promise.all([
    ctx.store.listProjects(ctx.workspaceId), ctx.store.listInstalments(ctx.workspaceId),
  ]);
  const ids = new Set(projects.map(p => p.id));
  return ok(collectionNavigationStats(instalments.filter(i => ids.has(i.projectId)), now));
}

/** Funnel counts use the same project/revenue gates as collections. */
export async function funnelInstalments(ctx: DeliveryContext): Promise<RuleResult<InstalmentRecord[]>> {
  for (const action of ["delivery.project.view", "delivery.revenue.view"] as const) {
    const gate = can(ctx.holder, ctx.entitlement, action, "data");
    if (!gate.allowed) return denied(gate);
  }
  const [projects, instalments] = await Promise.all([
    ctx.store.listProjects(ctx.workspaceId), ctx.store.listInstalments(ctx.workspaceId),
  ]);
  const visible = new Set(projects.filter(p => p.status !== "cancelled").map(p => p.id));
  return ok(instalments.filter(i => visible.has(i.projectId)));
}
