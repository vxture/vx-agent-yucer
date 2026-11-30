// D4 evidence-plane service: gate -> rule -> persistence (ADR-006).
//
// No new feature key and no new permission. Interactions and commitments are
// account data, so they ride the account.manage feature and the existing
// account.read / account.write permissions.
//
// That is deliberate rather than lazy. The capability matrix and the role
// catalog are filled blank-zone slots that change by ADR, and stage 1 has a
// KILL CRITERION - six weeks of measured capture decides whether stage 2 is
// built at all. Expanding the commercial surface before knowing whether the
// habit forms would be selling a capability we might withdraw.

import type { Entitlement } from "../../entitlement/types";
import type { PipelineStore } from "../pipeline/store";
import { can, type PermissionHolder } from "../../authz/decide";
import { fail, ok, violation, type RuleResult } from "../shared/result";
import { denied } from "../pipeline/service";
import {
  isDirection,
  planCommitmentClosure,
  reliability,
  validateInteraction,
  type CloseInput,
  type Reliability,
} from "./lib/commitment";
import type { EvidenceGrounding } from "../../agent/orchestrator/prompt";
import { analyzeChainRecency, type ChainRecency, type ContactNode, type RelationEdge } from "./lib/health";
import {
  planContactRecencyPolicy,
  type ContactRecencyPolicy,
} from "./lib/contact-recency-policy";
import {
  CAPTURE_CRITERION,
  assessCapture,
  captureByWeek,
  dealsTouched,
  type CaptureAssessment,
  type CaptureWeek,
  type OpportunityWindow,
} from "./lib/capture-metric";
import type {
  CommitmentFilter,
  CommitmentRecord,
  FieldStore,
  InteractionFilter,
  InteractionRecord,
  NewCommitment,
  NewInteraction,
} from "./field-store";

export interface FieldContext {
  workspaceId: string;
  sub: string;
  holder: PermissionHolder;
  entitlement: Entitlement;
  store: FieldStore;
  /** Current authenticated scoped adapter; absent fails closed for multi-deal text. */
  pipelineStore?: PipelineStore;
}

// --- Recording what happened ------------------------------------------------

/**
 * Record one interaction.
 *
 * The actor is the session subject, never a parameter - the same reason a stage
 * change takes its actor from the context. An interaction is evidence, and
 * evidence that can name someone else as its author is not evidence.
 */
export async function recordInteraction(
  ctx: FieldContext,
  input: Omit<NewInteraction, "actorSub">,
): Promise<RuleResult<InteractionRecord>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.interaction.record", "data");
  if (!gate.allowed) return denied(gate);

  const valid = validateInteraction({
    channel: input.channel,
    occurredAt: input.occurredAt,
    rawNote: input.rawNote,
  });
  if (!valid.ok) return valid as RuleResult<InteractionRecord>;

  const row = await ctx.store.recordInteraction(ctx.workspaceId, {
    ...input,
    // From the session. Evidence that can name someone else as its author is
    // not evidence.
    actorSub: ctx.sub,
    // The person recording is a participant by definition; recording a meeting
    // you were not at is a different act and needs an explicit participant row.
    participants: input.participants ?? [{ memberSub: ctx.sub }],
  });
  return ok(row);
}

export async function listInteractions(
  ctx: FieldContext,
  filter: InteractionFilter = {},
): Promise<RuleResult<InteractionRecord[]>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.view", "data");
  if (!gate.allowed) return denied(gate);
  const canReadDeals=can(ctx.holder,ctx.entitlement,"pipeline.view","data").allowed;
  const readableOpportunityIds=ctx.pipelineStore&&canReadDeals
    ? (await ctx.pipelineStore.listOpportunities(ctx.workspaceId,{includeClosed:true})).map(row=>row.id) : [];
  // Ignore any caller-supplied visibility list. Only the authenticated scoped
  // domain adapter can authorize the whole raw source, including account views.
  return ok(await ctx.store.listInteractions(ctx.workspaceId,{...filter,readableOpportunityIds}));
}

// --- Promises ---------------------------------------------------------------

export async function createCommitment(
  ctx: FieldContext,
  input: NewCommitment,
): Promise<RuleResult<CommitmentRecord>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.commitment.upsert", "data");
  if (!gate.allowed) return denied(gate);

  if (!isDirection(input.direction)) {
    return fail(violation("unknown_direction", `${input.direction} is not a direction`, "direction"));
  }
  if (!input.statement.trim()) {
    return fail(violation("statement_required", "a commitment says what was promised", "statement"));
  }

  return ok(
    await ctx.store.createCommitment(ctx.workspaceId, {
      ...input,
      statement: input.statement.trim(),
      // Ours defaults to the person making it. Theirs has no owner_sub at all.
      ownerSub: input.direction === "we_owe" ? (input.ownerSub ?? ctx.sub) : null,
      // From the session: who recorded it is what lets them take it back (ADR-037).
      createdBySub: ctx.sub,
    }),
  );
}

/**
 * Delete a follow-up the caller wrote (ADR-037).
 *
 * Only its author, and only while nothing relies on it: a follow-up that a
 * correction, a promise, a deal's evidence or a rival's basis points at is a
 * fact somebody else's judgement stands on, and stays. The refusal says so.
 */
export async function removeInteraction(
  ctx: FieldContext,
  id: string,
): Promise<RuleResult<{ removed: true }>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.interaction.record", "data");
  if (!gate.allowed) return denied(gate);
  const held = await ctx.store.getInteraction(ctx.workspaceId, id);
  if (!held) return fail(violation("not_found", `interaction ${id} was not found`, "id"));
  if (held.actorSub !== ctx.sub) {
    return fail(violation("not_author", "only the person who wrote a follow-up can delete it", "id"));
  }
  if ((await ctx.store.interactionCitations(ctx.workspaceId, id)) > 0) {
    return fail(violation("interaction_cited", "something relies on this follow-up, so it stays", "id"));
  }
  await ctx.store.removeInteraction(ctx.workspaceId, id);
  return ok({ removed: true });
}

/**
 * Delete a promise the caller recorded, while it is still open (ADR-037).
 * A promise that was kept, missed or waived is a settled record. One recorded
 * before authorship existed has no author and stays.
 */
export async function removeCommitment(
  ctx: FieldContext,
  id: string,
): Promise<RuleResult<{ removed: true }>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.commitment.upsert", "data");
  if (!gate.allowed) return denied(gate);
  const held = await ctx.store.getCommitment(ctx.workspaceId, id);
  if (!held) return fail(violation("not_found", `commitment ${id} was not found`, "id"));
  if (!held.createdBySub || held.createdBySub !== ctx.sub) {
    return fail(violation("not_author", "only the person who recorded a promise can delete it", "id"));
  }
  if (held.status !== "open") {
    return fail(violation("commitment_settled", "a promise that is settled is a record and stays", "id"));
  }
  await ctx.store.removeCommitment(ctx.workspaceId, id);
  return ok({ removed: true });
}

export async function listCommitments(
  ctx: FieldContext,
  filter: CommitmentFilter = {},
): Promise<RuleResult<CommitmentRecord[]>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.view", "data");
  if (!gate.allowed) return denied(gate);
  return ok(await ctx.store.listCommitments(ctx.workspaceId, filter));
}

/**
 * Close a commitment.
 *
 * The waiver is taken from the session, not the request: a caller who could
 * name the waiver could sign off someone else's decision to let a promise go.
 *
 * `met` needs evidence and the rule refuses without it - and so does the
 * database (chk_commitment_met_needs_evidence). Two layers, because this is the
 * single rule that separates a commitment from a to-do item.
 */
export async function closeCommitment(
  ctx: FieldContext,
  id: string,
  input: Omit<CloseInput, "waivedBySub">,
): Promise<RuleResult<CommitmentRecord>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.commitment.settle", "data");
  if (!gate.allowed) return denied(gate);

  const current = await ctx.store.getCommitment(ctx.workspaceId, id);
  if (!current) {
    return fail(violation("not_found", `commitment ${id} was not found`, "id"));
  }

  // THE EVIDENCE MUST BE REAL, AND THIS CUSTOMER'S (YC-021 L3 承诺台账).
  // The rule and chk_commitment_met_needs_evidence only prove an id was
  // given; closure_evidence_id carries no foreign key (it names one of two
  // tables), so any uuid - mistyped, stale, or another customer's follow-up -
  // closed the promise as kept. A promise to 华东零售 is not kept by a
  // conversation with somebody else.
  //
  // `stage_event` evidence has no producer: no interface builds it, and there
  // is no pipeline port here to check it against. When one is added, it gets
  // the same two checks.
  if (input.to === "met" && input.evidence?.kind === "interaction") {
    const proof = await ctx.store.getInteraction(ctx.workspaceId, input.evidence.id);
    if (!proof) {
      return fail(violation("evidence_not_found", "the follow-up given as evidence does not exist", "evidence"));
    }
    if (proof.accountId !== current.accountId) {
      return fail(
        violation("evidence_other_account", "the follow-up given as evidence is another customer's", "evidence"),
      );
    }
  }

  const plan = planCommitmentClosure(
    { status: current.status, direction: current.direction, dueAt: current.dueAt },
    { ...input, waivedBySub: input.to === "waived" ? ctx.sub : undefined },
  );
  if (!plan.ok) return plan as RuleResult<CommitmentRecord>;

  const applied = await ctx.store.applyClosure(ctx.workspaceId, id, plan.value);
  if (!applied) return fail(violation("not_found", `commitment ${id} was not found`, "id"));

  const updated = await ctx.store.getCommitment(ctx.workspaceId, id);
  if (!updated) return fail(violation("not_found", `commitment ${id} was not found`, "id"));
  return ok(updated);
}

// --- What the plane says about a relationship -------------------------------

export interface RelationshipEvidence {
  lastContactAt: Date | null;
  reliability: Reliability;
  interactionCount: number;
}

/**
 * The evidence summary for one account.
 *
 * This is what replaces "last contact = last time someone dragged a card". It
 * is deliberately counts and dates rather than a score: "they have missed two
 * of the three things they promised" is actionable, and a number between 0 and
 * 100 is not.
 */
export async function relationshipEvidence(
  ctx: FieldContext,
  accountId: string,
  now = new Date(),
): Promise<RuleResult<RelationshipEvidence>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.view", "data");
  if (!gate.allowed) return denied(gate);

  const [lastContactAt, commitments, interactions] = await Promise.all([
    ctx.store.lastContactAt(ctx.workspaceId, accountId),
    ctx.store.listCommitments(ctx.workspaceId, { accountId }),
    listInteractions(ctx,{accountId}).then(result=>result.ok?result.value:[]),
  ]);

  return ok({
    lastContactAt,
    reliability: reliability(commitments, now),
    interactionCount: interactions.length,
  });
}

// --- Whether any of this is being used --------------------------------------

/**
 * The adoption reading behind ADR-012's kill criterion.
 *
 * Takes the opportunity windows as an argument rather than reaching for the
 * pipeline store: this service owns the evidence plane, and a function that
 * held handles to two domains' stores would be the first place the one-object-
 * one-owning-domain rule started leaking. The caller joins them.
 *
 * Gated on admin.manage, not on a sales permission. It is a statement about the
 * workspace's use of the product, and the honest audience for it is whoever
 * decides whether to keep paying for it.
 */
export async function captureAdoption(
  ctx: FieldContext,
  opportunities: readonly OpportunityWindow[],
  options: { now?: Date; weeks?: number } = {},
): Promise<
  RuleResult<{ weeks: CaptureWeek[]; assessment: CaptureAssessment; touched: string[] }>
> {
  // Actioned as admin.member.view rather than a dedicated ActionId of its own
  // (owner, 2026-09-17: /admin/adoption's own page was removed - "统计一下,
  // 页面到处都有" - in favour of 赋能分析's per-user framing; this reading has
  // no page of its own any more, only judgement/service.ts's team judgement
  // still calls it). Both actions carry the same admin.manage permission and
  // no feature key, so the gate this function enforces is unchanged.
  const gate = can(ctx.holder, ctx.entitlement, "admin.member.view", "data");
  if (!gate.allowed) return denied(gate);

  const interactions = await ctx.store.listInteractions(ctx.workspaceId, {});
  const weeks = captureByWeek(interactions, opportunities, {
    now: options.now,
    weeks: options.weeks ?? CAPTURE_CRITERION.windowWeeks,
  });
  const from = weeks[0]?.weekStart ?? new Date(0);
  const to = weeks[weeks.length - 1]?.weekEnd ?? new Date(0);

  // How long this workspace has actually been observed, taken from the oldest
  // recorded interaction rather than from the size of the weeks array. The
  // array's length is a property of this function's arguments; the question
  // "have we watched long enough to judge" is a property of the world.
  let firstRecordedAt: Date | null = null;
  for (const i of interactions) {
    if (i.opportunityId === null) continue;
    if (firstRecordedAt === null || i.occurredAt.getTime() < firstRecordedAt.getTime()) {
      firstRecordedAt = i.occurredAt;
    }
  }

  return ok({
    weeks,
    assessment: assessCapture(weeks, { firstRecordedAt, now: options.now }),
    // Named deals, not just percentages. Computed over the whole window rather
    // than per week: a deal touched once in six weeks is not dark, it is slow,
    // and conflating the two would send a manager after the wrong thing.
    touched: [...dealsTouched(interactions, from, to)],
  });
}

/**
 * Who on the decision chain anyone has actually spoken to.
 *
 * Lives here rather than in the account service because the join it needs is
 * the evidence plane's - interaction_participant is what turns "we contacted
 * this company" into "we contacted this person". The caller pairs it with
 * decisionChain(); the two are deliberately separate results, because
 * structural coverage and recorded contact are different claims and merging
 * them would let a gap in our own record-keeping read as a gap in the
 * relationship.
 */
export async function chainRecency(
  ctx: FieldContext,
  accountId: string,
  contacts: readonly ContactNode[],
  relations: readonly RelationEdge[],
  options: { now?: Date; windowDays?: number } = {},
): Promise<RuleResult<ChainRecency>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.view", "data");
  if (!gate.allowed) return denied(gate);

  const last = await ctx.store.lastContactByContact(ctx.workspaceId, accountId);
  // Every active contact gets an entry. A contact missing from the map has no
  // recorded interaction, and that must arrive as an explicit null rather than
  // as an absent key the rule has to interpret.
  const activity = contacts.map((c) => ({
    contactId: c.id,
    lastContactAt: last.get(c.id) ?? null,
  }));
  // incr/0065: the caller almost never passes windowDays explicitly (only
  // tests do), so this is where the workspace's own number actually enters -
  // a plain store read, not the public contactRecencyPolicy() verb below,
  // because account.view already gated this call once and re-gating the same
  // request on admin.reminderthreshold.view would tie "can I see this
  // account's chain" to "am I a workspace administrator".
  const windowDays =
    options.windowDays ??
    (await ctx.store.getContactRecencyPolicy(ctx.workspaceId)).chainWarmDays;
  return ok(analyzeChainRecency(contacts, relations, activity, { ...options, windowDays }));
}

// --- 提醒阈值配置 (incr/0065) -------------------------------------------------
//
// Public config verbs for /admin/reminder. Everything ABOVE this line that
// consumes a recency threshold reads the store directly, already gated by its
// own action (account.view) - these two are the ones the admin page itself
// calls, gated on workspace administration rather than account data.

export async function contactRecencyPolicy(
  ctx: FieldContext,
): Promise<RuleResult<ContactRecencyPolicy>> {
  const gate = can(ctx.holder, ctx.entitlement, "admin.reminderthreshold.view", "data");
  if (!gate.allowed) return denied(gate);
  return ok(await ctx.store.getContactRecencyPolicy(ctx.workspaceId));
}

export async function setContactRecencyPolicy(
  ctx: FieldContext,
  input: ContactRecencyPolicy,
): Promise<RuleResult<ContactRecencyPolicy>> {
  const gate = can(ctx.holder, ctx.entitlement, "admin.reminderthreshold.manage", "data");
  if (!gate.allowed) return denied(gate);
  const plan = planContactRecencyPolicy(input);
  if (!plan.ok) return plan;
  await ctx.store.setContactRecencyPolicy(ctx.workspaceId, plan.value);
  return ok(plan.value);
}

/**
 * The evidence plane, shaped for a prompt.
 *
 * Assembled HERE, behind this domain's gate, rather than inside the copilot
 * turn: a customer's recorded words reaching a model must pass the same
 * account.view check as a person reading the same page. The copilot receives a
 * finished, already-authorised block and never holds a handle to this store.
 *
 * The cap is declared in the result rather than applied silently. A model shown
 * a window with no note that it is a window will reason as though it has the
 * whole history, and "nothing happened before this" is exactly the confident
 * fiction the evidence plane exists to stop.
 */
export async function evidenceForPrompt(
  ctx: FieldContext,
  accountId: string,
  accountName: string,
  options: { now?: Date; maxNotes?: number; opportunityId?: string; pool?: number } = {},
): Promise<RuleResult<EvidenceGrounding>> {
  const gate = can(ctx.holder, ctx.entitlement, "account.view", "data");
  if (!gate.allowed) return denied(gate);

  const now = options.now ?? new Date();
  const maxNotes = options.maxNotes ?? 12;
  const scope = options.opportunityId
    ? { accountId, opportunityId: options.opportunityId }
    : { accountId };

  const [all, commitments, lastContactAt] = await Promise.all([
    listInteractions(ctx,scope).then(result=>result.ok?result.value:[]),
    ctx.store.listCommitments(ctx.workspaceId, scope),
    ctx.store.lastContactAt(ctx.workspaceId, accountId),
  ]);

  // `pool` > maxNotes hands the turn MORE candidates than will be shown (newest
  // first), with `keep` saying how many to show, so it can choose by relevance
  // to the question. Without it - and wherever nothing chooses - the newest
  // maxNotes show, as before.
  const pool = Math.max(maxNotes, options.pool ?? maxNotes);
  const notes = all.slice(0, pool);
  return ok({
    accountName,
    keep: maxNotes,
    notes: notes.map((n) => ({
      id: n.id,
      channel: n.channel,
      occurredAt: n.occurredAt,
      actorSub: n.actorSub,
      rawNote: n.rawNote,
    })),
    omittedNotes: all.length - notes.length,
    // Open promises first, and only the open ones carry a days-overdue number -
    // a settled promise has no countdown and printing one would invite the
    // model to treat a closed matter as outstanding.
    promises: commitments.map((c) => ({
      direction: c.direction,
      statement: c.statement,
      dueAt: c.dueAt,
      status: c.status,
      daysOverdue:
        c.status === "open" ? Math.floor((now.getTime() - c.dueAt.getTime()) / 86_400_000) : null,
    })),
    daysSinceContact:
      lastContactAt === null
        ? null
        : Math.floor((now.getTime() - lastContactAt.getTime()) / 86_400_000),
  });
}
