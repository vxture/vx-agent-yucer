import { COPILOT_CHAT_FEATURE, runCopilotTurn } from "./turn-service";
import { checkExecution, type ExecutionControl } from "../../agent/deadline";
import type { RunosClient } from "../../agent/runos/client";
// A streamed copilot turn.
//
// The reason this is a separate function rather than a flag on runCopilotTurn:
// streaming changes WHEN things happen, not what happens, and the ordering is
// the whole difficulty. A streamed turn must still end with exactly the same
// durable state as a non-streamed one - the question persisted, the answer
// persisted, the proposals written and gated. Explicit request cancellation
// stops the turn and prevents an obsolete assistant result being committed.
//
// So the shape is: yield tokens as they arrive, accumulate, and persist in a
// finally block that runs whether the stream completed, errored, or was
// abandoned; a cancelled HTTP request retains only its question.
//
// Tool calls are NOT streamed. The orchestrator's tool loop needs whole
// responses to decide whether to call again, so a turn that uses tools falls
// back to the non-streamed path and streams nothing. Pretending otherwise would
// mean emitting tokens from a draft the model then revises.

import type { Entitlement } from "../../entitlement/types";
import { can } from "../../authz/decide";
import type { AtlasClient, AtlasContext } from "../../agent/atlas/client";
import { AtlasError } from "../../agent/atlas/errors";
import { ATLAS_TASK_ID_MAX, type ChatMessage } from "../../agent/atlas/types";
import { buildTurnMessages, type PromptContext } from "../../agent/orchestrator/prompt";
import { featureKeysFor } from "../../entitlement/capability";
import { PROPOSE_ACTION_TOOL } from "../../agent/orchestrator/tools";
import { recordAuditEvent } from "../../audit/lib/record";
import { defaultTurnMeter, type TurnMeter } from "../../usage/lib/copilot-turns";
import type { CopilotContext } from "./service";
import type { SessionRecord } from "./store";

export interface StreamTurnInput extends ExecutionControl {
  question: string;
  sessionId?: string;
  tenantId: string;
  subjectToken?: string;
  autopilotActive?: boolean;
}

export type StreamEvent =
  | { type: "session"; sessionId: string }
  | { type: "delta"; text: string }
  | { type: "done"; answer: string }
  // X-1: retryable is required, not optional - a consumer reading `undefined`
  // cannot tell "not retryable" from "nobody said," and this event has no
  // second field to disambiguate it the way the HTTP envelope's own presence
  // check does. Every yield site below states it explicitly.
  | { type: "error"; code: string; message: string; retryable: boolean };

export interface StreamDeps {
  atlasClient: AtlasClient;
  runosClient?: RunosClient;
  /** The product's own turn metering (usage/lib/copilot-turns); defaults to the real buffer. */
  meter?: TurnMeter;
}

/**
 * Stream a turn. Yields events for the caller to forward to the browser.
 *
 * The persistence contract is the same as the non-streamed path:
 *   - the question is written BEFORE the model is called, so a failure cannot
 *     lose it;
 *   - non-cancelled model output is written in a finally block, so abandoning
 *     a generator alone still leaves a transcript; HTTP abort discards output.
 *
 * So is the metering contract (2026-09-15: this path had none, and it is the
 * path every workspace WITHOUT copilot.suggest takes - free and starter, where
 * a quota pool is most likely to exist): admission by the C2 pool before a
 * session is opened, the charge keyed by the question row before the model is
 * called. A streamed turn that never reached the ledger was a free turn.
 *
 * No proposals are produced here: this path does not offer the propose_action
 * tool, because a proposal arriving mid-stream would have to be written before
 * the member has seen the sentence explaining it. A member who wants proposals
 * gets them from the non-streamed turn, which is what the UI uses when the
 * workspace has copilot.suggest.
 */
export async function* streamCopilotTurn(
  ctx: CopilotContext,
  input: StreamTurnInput,
  deps: StreamDeps,
): AsyncGenerator<StreamEvent, void, void> {
  if (input.signal?.aborted) return;
  // Event transport must not remove the tools available to the same member.
  // Research uses the shared tool loop and emits only its completed answer;
  // persistence, authorization, session locking and metering remain shared.
  if (deps.runosClient) {
    const result = await runCopilotTurn(ctx, input, { atlasClient: deps.atlasClient, runosClient: deps.runosClient, meter: deps.meter });
    if (!result.ok) {
      const error = result.violations[0];
      yield { type: "error", code: error?.code ?? "turn_failed", message: error?.message ?? "turn failed", retryable: error?.retryable ?? false };
      return;
    }
    yield { type: "session", sessionId: result.value.session.id };
    yield { type: "delta", text: result.value.answer };
    yield { type: "done", answer: result.value.answer };
    return;
  }
  if (!input.sessionId || !can(ctx.holder, ctx.entitlement, "copilot.ask", "data").allowed) {
    yield* streamUnlockedTurn(ctx, input, deps);
    return;
  }
  const owned = await ctx.store.getSession(ctx.workspaceId, input.sessionId);
  if (!owned || owned.actorSub !== ctx.sub || owned.subjectType !== null || owned.subjectId !== null) {
    yield { type: "error", code: "not_found", message: "session not found", retryable: false };
    return;
  }
  const release = await ctx.store.acquireSessionTurn(ctx.workspaceId, input.sessionId);
  if (!release) {
    yield { type: "error", code: "turn_in_progress", message: "a turn is already running in this session", retryable: true };
    return;
  }
  try { yield* streamUnlockedTurn(ctx, input, deps); }
  finally { await release(); }
}

async function* streamUnlockedTurn(
  ctx: CopilotContext,
  input: StreamTurnInput,
  deps: StreamDeps,
): AsyncGenerator<StreamEvent, void, void> {
  const gate = can(ctx.holder, ctx.entitlement, "copilot.ask", "data");
  if (!gate.allowed) {
    // L1 X-3: same denial record the non-streamed path writes - see
    // turn-service.ts. No session exists yet, so the turn attempt is the
    // object.
    await recordAuditEvent({
      workspaceId: ctx.workspaceId,
      actorId: ctx.sub,
      objectType: "copilot_turn",
      objectId: input.sessionId ?? "new",
      action: "copilot.ask",
      outcome: "denied",
    });
    yield { type: "error", code: gate.reason ?? "denied", message: "not permitted", retryable: false };
    return;
  }

  const question = input.question.trim();
  if (!question) {
    yield { type: "error", code: "empty_question", message: "ask something", retryable: false };
    return;
  }
  if (!input.tenantId) {
    yield { type: "error", code: "tenant_required", message: "no active tenant", retryable: false };
    return;
  }

  // The product's own quota, as in runCopilotTurn(): a pool for
  // yucer.copilot.turns with nothing left refuses before a session exists.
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
    yield { type: "error", code: "quota_exceeded", message: "this workspace's copilot turn quota is used up", retryable: false };
    return;
  }

  const session: SessionRecord | null = input.sessionId
    ? await ctx.store.getSession(ctx.workspaceId, input.sessionId)
    : await ctx.store.createSession(ctx.workspaceId, {
        actorSub: ctx.sub,
        title: question.slice(0, 120),
      });
  if (!session || session.actorSub !== ctx.sub || session.subjectId !== null) {
    yield { type: "error", code: "not_found", message: "session not found", retryable: false };
    return;
  }
  yield { type: "session", sessionId: session.id };

  // Before the model. A failure downstream must not lose the question.
  const asked = await ctx.store.appendMessage(ctx.workspaceId, {
    sessionId: session.id,
    role: "user",
    content: question,
  });
  // The charge, keyed by that question, also before the model: a model
  // failure is still the turn that was asked for.
  await meter.record(ctx.workspaceId, asked.id);

  const history = await ctx.store.listMessages(ctx.workspaceId, session.id);
  const prompt: PromptContext = {
    productName: "Yucer",
    permissions: [...ctx.holder.permissions],
    features: featureKeysFor(ctx.entitlement),
    autopilotActive: input.autopilotActive,
  };
  const messages: ChatMessage[] = buildTurnMessages(
    prompt,
    history.slice(0, -1).map((m) => ({ role: m.role, content: m.content })),
    question,
  );

  const atlas: AtlasContext = {
    signal: input.signal,
    deadlineAt: input.deadlineAt,
    workspaceId: ctx.workspaceId,
    tenantId: input.tenantId,
    subjectToken: input.subjectToken,
    applicationId: session.id,
    requestId: `${session.id}:${history.length}:stream`,
    // Mandatory since Atlas v0.15.0. Deliberately WITHOUT the ":stream" suffix
    // that requestId carries: requestId identifies one HTTP call, taskId
    // identifies the agent task, and a streamed answer is the same task as the
    // non-streamed one. Suffixing it would split one task's spend in two.
    taskId: `${session.id}:${history.length}`.slice(0, ATLAS_TASK_ID_MAX),
    // A member's turn (YC-042 §04): the session feature, and the question -
    // the object the turn's usage event is keyed by.
    featureId: COPILOT_CHAT_FEATURE,
    businessId: asked.id,
  };

  let answer = "";
  let failure: { code: string; message: string; retryable: boolean } | null = null;
  let totalTokens = 0;

  try {
    for await (const frame of deps.atlasClient.chatStream("dialogue", { messages }, atlas)) {
      checkExecution(input);
      if (frame.type === "text") {
        answer += frame.delta;
        yield { type: "delta", text: frame.delta };
      } else if (frame.type === "done" && frame.usage) {
        totalTokens = frame.usage.totalTokens;
      }
      // tool_call frames cannot occur - no tools are offered on this path - but
      // if the model emits one anyway it is ignored rather than half-applied.
    }
    checkExecution(input);
  } catch (e) {
    // A mid-stream error frame arrives here as a throw, which is why the Atlas
    // client converts it: the HTTP status was already 200 and a status-only
    // reader would have called this a success.
    failure =
      input.signal?.aborted
        ? { code: "turn_failed", message: "the model turn was interrupted", retryable: false }
        : e instanceof AtlasError
        ? { code: `atlas_${e.code}`, message: e.message, retryable: e.retry.kind !== "no" }
        : { code: "turn_failed", message: String(e), retryable: false };
  } finally {
    // Runs on completion, on error, and when the consumer abandons the
    // generator. Explicit HTTP cancellation supersedes this partial answer.
    if (answer.length > 0 && !input.signal?.aborted) {
      await ctx.store.appendMessage(ctx.workspaceId, {
        sessionId: session.id,
        role: "assistant",
        content: answer,
      });
    }
  }

  await recordAuditEvent({
    workspaceId: ctx.workspaceId,
    actorId: ctx.sub,
    objectType: "copilot_turn",
    objectId: session.id,
    action: "copilot.ask",
    outcome: failure ? "error" : "success",
    taskId: atlas.taskId,
    // Atlas omits usage on some stream shapes (see AtlasClient.chatStream's
    // own contract note); a run that never sent a done-with-usage frame
    // reports no cost rather than a fabricated zero.
    costAmount: totalTokens > 0 ? totalTokens : undefined,
    costUnit: totalTokens > 0 ? "tokens" : undefined,
  });

  if (failure) {
    yield { type: "error", code: failure.code, message: failure.message, retryable: failure.retryable };
    return;
  }
  yield { type: "done", answer };
}

/** Whether a turn should stream at all. */
export function shouldStream(entitlement: Entitlement, holder: { permissions: ReadonlySet<string> }): boolean {
  // A workspace with copilot.suggest wants proposals, and proposals need the
  // tool loop, which needs whole responses. Streaming such a turn would show
  // tokens from a draft the model then revises once tools answer.
  const suggest = can(
    holder as never,
    entitlement,
    "copilot.suggest",
    "data",
  );
  return !suggest.allowed;
}

/** The tool the streamed path deliberately does NOT offer, exported so the
 * decision is greppable rather than implied by an absence. */
export const STREAMING_OMITS_TOOL = PROPOSE_ACTION_TOOL.name;
