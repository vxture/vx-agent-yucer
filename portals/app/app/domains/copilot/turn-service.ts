// One copilot turn, end to end: gate -> session -> model+tools -> proposals.
//
// This is the composition the orchestrator was missing. runTurn() knows how to
// talk to Atlas and Runos but nothing about workspaces, permissions or storage;
// this function supplies all three and is the only thing a route needs to call.
//
// Ordering matters and is not arbitrary:
//
//   1. Gate FIRST. A member without copilot.use must not cost a model call.
//      Atlas meters every request, so an ungated turn is billable.
//   2. Persist the question BEFORE calling the model. If the model call fails,
//      the member's question is still in the transcript; the reverse loses it.
//   3. Record proposals through recordProposals(), which gates again on
//      copilot.suggest. A workspace that bought `copilot.ask` gets answers and
//      no proposals - the model may still emit them, and they are dropped here
//      rather than written.

import { randomUUID } from "node:crypto";
import { checkExecution, type ExecutionControl } from "../../agent/deadline";
import { defaultTurnMeter, type TurnMeter } from "../../usage/lib/copilot-turns";
import { featureKeysFor } from "../../entitlement/capability";
import { can, type PermissionHolder } from "../../authz/decide";
import type { AtlasClient, AtlasContext } from "../../agent/atlas/client";
import { modelIdentityReply } from "../../agent/atlas/identity";
import type { RunosClient, RunosContext } from "../../agent/runos/client";
import { runTurn, type TurnResult } from "../../agent/orchestrator/turn";
import type {
  EvidenceGrounding,
  PlaybookGrounding,
  PromptContext,
} from "../../agent/orchestrator/prompt";
import { AtlasError } from "../../agent/atlas/errors";
import type { CallProfile } from "../../agent/atlas/profiles";
import { CAPABILITY_SPEC, isCapability } from "./lib/capability";
import { recordAuditEvent } from "../../audit/lib/record";
import { fail, ok, violation, type RuleResult } from "../shared/result";
import { denied } from "../pipeline/service";
import { recordProposals, type CopilotContext } from "./service";
import { TASK_ID_MAX_LENGTH } from "../../agent/runos/types";
import type { AgentAction, SubjectType } from "./lib/action";
import type { PlaybookScope, SessionRecord } from "./store";

export interface TurnInput extends ExecutionControl {
  question: string;
  /** Continue an existing session, or omit to open a new one. */
  sessionId?: string;
  /** Retry only the latest unanswered question in this owned session. */
  retryMessageId?: string;
  subject?: { type: SubjectType; id: string; summary?: string };
  /** The member's access token, so downstream audits name a person. */
  subjectToken?: string;
  /** Platform tenant. Atlas hard-fails without one. */
  tenantId: string;
  /** True when the workspace has autopilot switched on. */
  autopilotActive?: boolean;
  /**
   * What has actually been recorded about the subject.
   *
   * Passed in rather than fetched here, and that is the gate story: it is
   * assembled by the account domain behind account.view, so a customer's
   * recorded words reach a model only through the same check a person reading
   * the page passes. A copilot that fetched it itself would be a second path to
   * the same data with its own opinion about who may see it.
   */
  evidence?: EvidenceGrounding;
  /**
   * L2 batch 7b. A caller that asked for one specific kind of proposal can
   * refuse the rest BEFORE they are written - the consistency check drops a
   * conflict whose quotes are not in the record, and anything that is not a
   * conflict at all. Absent: every proposal is offered to recordProposals,
   * as before.
   */
  admitProposal?: (p: { actionType: string; payload: Record<string, unknown> }) => boolean;
  /**
   * Deal batch 11c (预演). An instruction the MODEL reads ahead of the question
   * but that is never stored as the member's message - the history shows what
   * the person asked, not the frame the product put around it.
   */
  framing?: string;
  /** ADR-015 group stamped on the proposals this turn writes. Absent: none, as before. */
  capability?: string;
  /**
   * Set when this turn IS an advisor run (runAdvisor): the run's own tags for
   * Atlas replace the session's. Absent: a member's turn - featureId
   * "copilot.chat", businessId the question's message id (YC-042 §04).
   */
  advisorRun?: { readonly featureId: string; readonly runId: string };
  /**
   * How the model is called (agent/atlas/profiles.ts). Absent: an advisor
   * run takes its capability's profile from CAPABILITY_SPEC, a member's turn
   * takes "dialogue".
   */
  profile?: CallProfile;
  /** Trusted server-side mode for form extraction, never set by the chat API. */
  draftOnly?: boolean;
  /** Read-only research for form drafts; writes and proposals remain disabled. */
  readOnlyTools?: boolean;
  /** Trusted complete snapshot: no playbooks or dynamic source discovery. */
  snapshotOnly?: boolean;
  capabilityQuery?: string;
  reviewAnswer?: Parameters<typeof runTurn>[0]["reviewAnswer"];
  /** Hide form-owned persistence metadata from the conversational transcript. */
  assistantHistory?: (content: string) => string;
}

/** The profile a turn runs on - see TurnInput.profile. */
export function profileForTurn(input: Pick<TurnInput, "profile" | "advisorRun">): CallProfile {
  if (input.profile) return input.profile;
  const cap = input.advisorRun?.featureId;
  return cap && isCapability(cap) ? CAPABILITY_SPEC[cap].profile : "dialogue";
}

export interface TurnOutput {
  session: SessionRecord;
  answer: string;
  /** Written as `proposed`; nothing is executed here. */
  proposals: AgentAction[];
  /** Proposals the model produced that were NOT written, and why. */
  droppedProposals: number;
  invocations: TurnResult["invocations"];
  readEvidence: TurnResult["readEvidence"];
  modelCodes: string[];
  truncated: boolean;
}

/** Atlas featureId for a member's session turn (YC-042 §04). */
export const COPILOT_CHAT_FEATURE = "copilot.chat";

export interface TurnDeps {
  atlasClient: AtlasClient;
  runosClient: RunosClient;
  /** The product's own turn metering (usage/lib/copilot-turns); defaults to the real buffer. */
  meter?: TurnMeter;
}

export async function runCopilotTurn(
  ctx: CopilotContext,
  input: TurnInput,
  deps: TurnDeps,
): Promise<RuleResult<TurnOutput> & { recovery?: { sessionId: string; messageId: string } }> {
  if (input.signal?.aborted) return fail(violation("turn_failed", "the model turn was interrupted", "model"));
  // Gate denials keep the existing audited path and never acquire a lease.
  if (!input.sessionId || !can(ctx.holder, ctx.entitlement, "copilot.ask", "data").allowed) {
    return runUnlockedTurn(ctx, input, deps);
  }
  const owned = await ctx.store.getSession(ctx.workspaceId, input.sessionId);
  if (!owned || owned.actorSub !== ctx.sub || owned.subjectType !== (input.subject?.type ?? null) || owned.subjectId !== (input.subject?.id ?? null)) {
    return fail(violation("not_found", "session not found", "sessionId"));
  }
  const release = await ctx.store.acquireSessionTurn(ctx.workspaceId, input.sessionId);
  if (!release) return fail(violation("turn_in_progress", "a turn is already running in this session", "sessionId", true));
  try { return await runUnlockedTurn(ctx, input, deps); }
  finally { await release(); }
}

async function runUnlockedTurn(
  ctx: CopilotContext,
  input: TurnInput,
  deps: TurnDeps,
): Promise<RuleResult<TurnOutput> & { recovery?: { sessionId: string; messageId: string } }> {
  // 1. Gate before spending anything. Atlas meters every request.
  const gate = can(ctx.holder, ctx.entitlement, "copilot.ask", "data");
  if (!gate.allowed) {
    // L1 X-3: a consumer-plane call this product denied still needs a record
    // ("outcome must distinguish success from denial") - no session exists yet
    // to name as the object, so the object is the turn attempt itself.
    await recordAuditEvent({
      workspaceId: ctx.workspaceId,
      actorId: ctx.sub,
      objectType: "copilot_turn",
      objectId: input.sessionId ?? "new",
      action: "copilot.ask",
      outcome: "denied",
    });
    return denied(gate);
  }

  const question = input.question.trim();
  if (!question) return fail(violation("empty_question", "ask something", "question"));
  if (!input.tenantId) {
    return fail(violation("tenant_required", "the platform tenant is required to reach the model plane", "tenantId"));
  }
  if (input.snapshotOnly && input.sessionId) {
    return fail(violation("snapshot_session_denied", "a closed snapshot requires a fresh session", "sessionId"));
  }

  // 1b. The product's own quota - HERE, because this is where the API route
  // and the server action converge, and an admission placed in either route
  // would be a second place the decision is made. A pool for
  // yucer.copilot.turns with nothing left refuses (fleet code QUOTA_EXCEEDED
  // at the envelope). The charge itself waits for the question row in step 2:
  // the row's id is the idempotency key (usage/lib/copilot-turns).
  const meter = deps.meter ?? defaultTurnMeter();
  const admission = meter.admit(ctx.entitlement);
  if (!admission.ok) {
    await recordAuditEvent({
      workspaceId: ctx.workspaceId,
      actorId: ctx.sub,
      objectType: "copilot_turn",
      objectId: input.sessionId ?? "new",
      action: "copilot.ask",
      outcome: "denied",
    });
    return fail(violation("quota_exceeded", "this workspace's copilot turn quota is used up", "question"));
  }

  if (input.retryMessageId && !input.sessionId) return fail(violation("invalid_retry", "a retry requires its session", "sessionId"));

  // 2. Session and question first, so a model failure cannot lose the question.
  const session = input.sessionId
    ? await ctx.store.getSession(ctx.workspaceId, input.sessionId)
    : await ctx.store.createSession(ctx.workspaceId, {
        actorSub: ctx.sub,
        subjectType: input.subject?.type ?? null,
        subjectId: input.subject?.id ?? null,
        // A framed turn (预演) carries its frame's mark in the title, like every
        // advisor question does in its text, so it is never mistaken for the
        // member's own conversation (isMemberConversation).
        title: `${input.framing?.match(/^\[[a-z-]+\]/)?.[0] ?? ""}${input.framing?.startsWith("[") ? " " : ""}${question}`.slice(0, 120),
      });
  if (!session) return fail(violation("not_found", `session ${input.sessionId} was not found`, "sessionId"));

  // Workspace membership alone does not grant access to another member's thread.
  if (session.actorSub !== ctx.sub) {
    return fail(violation("not_found", "session not found", "sessionId"));
  }
  if (session.subjectType !== (input.subject?.type ?? null) ||
      session.subjectId !== (input.subject?.id ?? null)) {
    return fail(violation("not_found", "session context changed; start a new conversation", "sessionId"));
  }

  const previous = input.retryMessageId ? await ctx.store.listMessages(ctx.workspaceId, session.id) : [];
  const retry = previous.at(-1);
  if (input.retryMessageId && (!input.sessionId || !retry || retry.id !== input.retryMessageId || retry.role !== "user" || retry.content !== question)) {
    return fail(violation("invalid_retry", "only the latest unanswered question can be retried", "retryMessageId"));
  }

  const asked = input.retryMessageId && retry ? retry : await ctx.store.appendMessage(ctx.workspaceId, {
    sessionId: session.id,
    role: "user",
    content: question,
  });

  // 2b. The charge, keyed by the question that IS the turn - and before the
  // model is called, so a model failure is still the turn that was asked for.
  await meter.record(ctx.workspaceId, asked.id);

  const history = await ctx.store.listMessages(ctx.workspaceId, session.id);

  const playbooks = input.draftOnly || input.snapshotOnly ? [] : await selectPlaybooks(ctx, input.subject?.type);

  const prompt: PromptContext = {
    productName: "Yucer",
    permissions: [...ctx.holder.permissions],
    features: featureKeysFor(ctx.entitlement),
    playbooks,
    evidence: input.evidence,
    subject: input.subject
      ? { type: input.subject.type, id: input.subject.id, summary: input.subject.summary }
      : undefined,
    autopilotActive: input.autopilotActive,
  };

  // ONE task id, computed once, sent to BOTH planes.
  //
  // Atlas has required it since v0.15.0 and Runos has always taken it, and both
  // want the same value for the same reason: it is the only key that adds one
  // agent task's consumption back together across products and models. Deriving
  // it twice would eventually let the two derivations drift and silently split
  // a task's spend across two ledgers that cannot be summed.
  //
  // Bounded to Runos's limit because that is the tighter of the two - Atlas
  // allows 128, Runos rejects an over-long one outright.
  const taskId = `${session.id}:${history.length}`.slice(0, TASK_ID_MAX_LENGTH);

  const atlas: AtlasContext = {
    signal: input.signal,
    deadlineAt: input.deadlineAt,
    workspaceId: ctx.workspaceId,
    tenantId: input.tenantId,
    subjectToken: input.subjectToken,
    // An advisor run groups under its run id; a member's turn under the session.
    applicationId: input.advisorRun?.runId ?? session.id,
    requestId: randomUUID(),
    taskId,
    featureId: input.advisorRun?.featureId ?? COPILOT_CHAT_FEATURE,
    businessId: input.advisorRun?.runId ?? asked.id,
  };
  const runos: RunosContext = {
    signal: input.signal,
    deadlineAt: input.deadlineAt,
    workspaceId: ctx.workspaceId,
    tenantId: input.tenantId,
    subjectToken: input.subjectToken,
    taskId,
    sessionId: session.id,
  };

  let turn: TurnResult;
  try {
    turn = await runTurn(
      {
        signal: input.signal,
        question: input.framing ? `${input.framing}\n\n${question}` : question,
        history: history.slice(0, -1).map((m) => ({ role: m.role, content: m.role === "assistant" && input.assistantHistory ? input.assistantHistory(m.content) : m.content })),
        prompt,
        atlas,
        runos,
        profile: profileForTurn(input),
        draftOnly: input.draftOnly,
        readOnlyTools: input.readOnlyTools,
        snapshotOnly: input.snapshotOnly,
        capabilityQuery: input.capabilityQuery ?? [input.subject?.summary, question].filter(Boolean).join(" "),
        reviewAnswer: input.reviewAnswer,
        // The member's own words choose which notes show (rerank) - not the
        // role-play frame a rehearsal puts in front of them.
        evidenceQuery: question,
      },
      deps,
    );
    checkExecution(input);
  } catch (e) {
    await recordAuditEvent({
      workspaceId: ctx.workspaceId,
      actorId: ctx.sub,
      objectType: "copilot_turn",
      objectId: session.id,
      action: "copilot.ask",
      outcome: "error",
      taskId,
    });
    // The model plane's own error code reaches the caller. "GRANT_DENIED" and
    // "the copilot is broken" need different responses from whoever reads this.
    if (e instanceof AtlasError) {
      // .retry, not .retryable directly - it already applies the fallback
      // table when Atlas sent no verdict of its own (see retryPolicyFor).
      return { ...fail<TurnOutput>(violation(`atlas_${e.code}`, e.message, "model", e.retry.kind !== "no")), recovery: { sessionId: session.id, messageId: asked.id } };
    }
    return { ...fail<TurnOutput>(violation("turn_failed", "the model turn failed", "model")), recovery: { sessionId: session.id, messageId: asked.id } };
  }

  if (!input.draftOnly) turn.answer = modelIdentityReply(question, turn.modelCodes) ?? turn.answer;

  await ctx.store.appendMessage(ctx.workspaceId, {
    sessionId: session.id,
    role: "assistant",
    content: turn.answer,
  });

  // 3. Proposals are gated again. A workspace on copilot.ask alone gets the
  // answer and none of the proposals, even if the model produced them.
  let written: AgentAction[] = [];
  const admitted = input.draftOnly ? [] : input.admitProposal
    ? turn.proposals.filter((p) => input.admitProposal!({ actionType: p.actionType, payload: p.payload }))
    : turn.proposals;
  let dropped = turn.proposals.length;
  if (admitted.length > 0) {
    if (input.signal?.aborted) return { ...fail<TurnOutput>(violation("turn_failed", "the model turn was interrupted", "model")), recovery: { sessionId: session.id, messageId: asked.id } };
    const recorded = await recordProposals(
      ctx,
      admitted.map((p) => ({
        sessionId: session.id,
        actionType: p.actionType,
        ...(input.capability ? { capability: input.capability } : {}),
        subjectType: p.subjectType as SubjectType,
        subjectId: p.subjectId,
        payload: p.payload,
        rationale: p.rationale,
        confidence: p.confidence,
      })),
    );
    if (recorded.ok) {
      written = recorded.value;
      dropped = turn.proposals.length - written.length;
    }
  }

  await recordAuditEvent({
    workspaceId: ctx.workspaceId,
    actorId: ctx.sub,
    objectType: "copilot_turn",
    objectId: session.id,
    action: "copilot.ask",
    outcome: "success",
    taskId,
    costAmount: turn.totalTokens,
    costUnit: "tokens",
  });

  // Operational facts only: no user text, tool arguments, reports or tickets.
  // callId joins Runos's audit record so empty results can be investigated
  // without relying on the model's explanation of what it called.
  console.info("[copilot-tools] turn", { taskId, sessionId: session.id,
    modelCodes: turn.modelCodes, toolRounds: turn.toolRounds, truncated: turn.truncated,
    invocations: turn.invocations.map(({ capabilityId, operation, ok, callId, errorCode, versionResolved, resultKind, hasReferenceData }) => ({ capabilityId, operation, ok, callId, errorCode, versionResolved, resultKind, hasReferenceData })),
    evidenceCount: turn.readEvidence.length });

  return ok({
    session,
    answer: turn.answer,
    proposals: written,
    droppedProposals: dropped,
    invocations: turn.invocations,
    readEvidence: turn.readEvidence,
    modelCodes: turn.modelCodes,
    truncated: turn.truncated,
  });
}

/**
 * Feature keys the tier unlocks, for the prompt's "what this workspace bought"
 * line. Read off the matrix rather than re-derived - the product never invents a
 * commercial conclusion.
 */
/**
 * Which plays ground this turn.
 *
 * Two constraints, both of which cost real money if ignored:
 *
 *   1. BOUNDED. Every playbook goes into the prompt of every turn it grounds,
 *      and prompt tokens are metered by Atlas. An unbounded catalog would make
 *      each question progressively more expensive as the workspace writes more
 *      plays - a cost that grows with adoption is the wrong shape.
 *   2. ACTIVE ONLY. A draft is someone thinking out loud and a retired play is
 *      advice the workspace has decided against. Grounding on either would have
 *      the agent quoting guidance nobody stands behind.
 *
 * Selection follows the session's subject: a conversation anchored to an
 * opportunity gets the pipeline plays. With no subject the copilot plays are
 * used, which is the domain that cuts across the other seven.
 */
export const MAX_PLAYBOOKS = 3;

const SUBJECT_TO_SCOPE: Record<string, PlaybookScope> = {
  account: "account",
  lead: "signal",
  opportunity: "pipeline",
  project: "delivery",
  campaign: "campaign",
  plan: "strategy",
};

async function selectPlaybooks(
  ctx: CopilotContext,
  subjectType: string | undefined,
): Promise<PlaybookGrounding[]> {
  const scope = subjectType ? SUBJECT_TO_SCOPE[subjectType] : undefined;
  try {
    const rows = await ctx.store.listPlaybooks(ctx.workspaceId, {
      scopeDomain: scope ?? "copilot",
      activeOnly: true,
      limit: MAX_PLAYBOOKS,
    });
    return rows.map((p) => ({
      playbookCode: p.playbookCode,
      name: p.name,
      scopeDomain: p.scopeDomain,
      content: p.content,
    }));
  } catch {
    // Grounding is an enhancement, not a precondition. A copilot that refuses
    // to answer because its play catalog is unreachable is worse than one that
    // answers without it.
    return [];
  }
}
