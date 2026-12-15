import { randomUUID } from "node:crypto";
import { mintS2SToken, type FetchLike } from "../../platform/s2s";
import type { AtlasTransportEvent } from "./transport-observation";
import { AtlasError, parseAtlasError, streamFrameError, type RetryPolicy } from "./errors";
import { refusedBeforeDispatch } from "./chat-retry-proof";
import { endpointFor, rerankEndpoint } from "./endpoints";
import { RERANK_QUERY_MAX_CHARS, parseRerankScores, type RerankCandidate } from "./rerank";
import { LOCAL_DEADLINE_MARGIN_MS, profileSettings, type CallProfile } from "./profiles";
import { cachedRouteCatalog, fitToRoute, type RouteCapacity } from "./routes";
import type { ChatRequest, ChatResponse, StreamFrame } from "./types";
import { checkExecution, executionScope, executionSleep, ExecutionDeadlineError, type ExecutionControl } from "../deadline";

/** Env reader shape. Matches lib/status.ts rather than NodeJS.ProcessEnv:
 * once next-env.d.ts is generated ProcessEnv requires NODE_ENV, so a caller
 * passing a small literal for a test would stop type-checking. These readers
 * only ever look up named keys. */
type EnvLike = Record<string, string | undefined>;


// Atlas data-plane client. Every model call in yucer goes through here.
//
// Atlas lives on the tailnet only and atlas.vxture.com is reserved but unbound,
// so the base URL comes from deployment config and is never hardcoded.

export interface AtlasConfig {
  baseUrl: string;
  timeoutMs: number;
  maxRetries: number;
  enabled: boolean;
  /**
   * Consult GET /v1/model-routes before calls (routes.ts). On for the real
   * configuration; absent in a hand-built config, so a test's scripted
   * responses are not consumed by a catalog read it did not ask for.
   */
  routeCatalog?: boolean;
}

export interface AtlasContext extends ExecutionControl {
  /** Local callback; never serialized. Only bounded opaque transport metadata. */
  observeTransport?: (event: AtlasTransportEvent) => Promise<void>;
  transportAttemptId?: string;
  /** Both are mandatory upstream; s2s.ts refuses to mint a token without them. */
  workspaceId: string;
  tenantId: string;
  /** Present when a signed-in member is behind the call -> OBO mode. Absent for
   * background work (feed scoring, scheduled digests) -> service mode. */
  subjectToken?: string;
  /** Copied to applicationId, which is Atlas's default metering grouping axis. */
  applicationId?: string;
  /** Lets an operator find this exact call in /capability/logs?requestId=. */
  requestId?: string;
  /**
   * Which capability this call serves, and the business object it belongs to
   * (YC-042 §04). The C3 usage body has no dimension field, so the split of
   * model spend by advisor capability rides here: featureId = the ADR-015 key
   * (a session sends "copilot.chat"), businessId = the run id or the user
   * message id - the same object the usage event's idempotency key names.
   */
  featureId?: string;
  businessId?: string;
  /**
   * MANDATORY since Atlas v0.15.0 - a call without it is 400 TASK_ID_REQUIRED.
   *
   * Required rather than optional on purpose: making it optional would let a
   * new call site compile and then fail at runtime against production, which is
   * exactly how this defect reached main in the first place. The type is the
   * only place that can refuse it before a member does.
   */
  taskId: string;
}

export function getAtlasConfig(env: EnvLike = process.env): AtlasConfig {
  const baseUrl = (env.ATLAS_BASE_URL ?? "").replace(/\/$/, "");
  return {
    baseUrl,
    timeoutMs: Number(env.ATLAS_TIMEOUT_MS ?? 60_000),
    maxRetries: Number(env.ATLAS_MAX_RETRIES ?? 2),
    enabled: Boolean(baseUrl),
    routeCatalog: true,
  };
}

export interface AtlasDeps {
  fetchImpl?: FetchLike;
  /** Injected so tests do not need an IdP. */
  mintToken?: typeof mintS2SToken;
  sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
  /** How much longer than Atlas's budget this client waits (profiles.ts). */
  deadlineMarginMs?: number;
}

/** Rerank's P95 is ~550 ms at 100 candidates (Atlas, 2026-09-30); anything past
 *  this is not worth holding the member's answer for. */
const RERANK_DEADLINE_MS = 8_000;

export class AtlasClient {
  private readonly fetchImpl: FetchLike;
  private readonly mint: typeof mintS2SToken;
  private readonly sleep: (ms: number, signal?: AbortSignal) => Promise<void>;
  private readonly marginMs: number;

  constructor(
    private readonly cfg: AtlasConfig = getAtlasConfig(),
    deps: AtlasDeps = {},
  ) {
    this.fetchImpl = deps.fetchImpl ?? (globalThis.fetch as FetchLike);
    this.mint = deps.mintToken ?? mintS2SToken;
    this.sleep = deps.sleep ?? executionSleep;
    this.marginMs = deps.deadlineMarginMs ?? LOCAL_DEADLINE_MARGIN_MS;
  }

  /**
   * Non-streaming chat, with per-code retry. The profile decides the route and
   * the per-call parameters (profiles.ts); anything in `req` overrides it.
   */
  async chat(profile: CallProfile, req: Omit<ChatRequest, "stream" | "taskId">, ctx: AtlasContext): Promise<ChatResponse> {
    if (!ctx.signal && ctx.deadlineAt === undefined) return this.chatScoped(profile, req, ctx);
    const scope = executionScope(ctx);
    try { return await this.chatScoped(profile, req, { ...ctx, signal: scope.signal }); }
    finally { scope.dispose(); }
  }

  private async chatScoped(profile: CallProfile, req: Omit<ChatRequest, "stream" | "taskId">, ctx: AtlasContext): Promise<ChatResponse> {
    checkExecution(ctx);
    const draft = this.body(profile, req, ctx, false);
    const body = fitToRoute(draft, await this.routeOf(draft.endpointCode, ctx));
    try {
      return await this.chatOnce(body, ctx);
    } catch (e) {
      // A route whose primary model cannot honour the mode refuses before
      // calling upstream (422, no spend). The member still deserves an answer,
      // so ask once more on the route's own default - the same thing every
      // call did before thinking existed. Batch 2 reads the route's
      // thinkingModes up front so this stops happening at all.
      if (e instanceof AtlasError && e.code === "THINKING_MODE_UNSUPPORTED" && body.thinking !== undefined) {
        return this.chatOnce({ ...body, thinking: undefined }, ctx);
      }
      throw e;
    }
  }

  /** The local deadline is Atlas's budget plus a margin, so Atlas - which
   *  cancels upstream and answers with a code - is the one that stops. */
  private chatOnce(body: ChatRequest, ctx: AtlasContext): Promise<ChatResponse> {
    let lastTransportAttemptId: string | undefined;
    return this.withRetry(async () => {
      const remaining = ctx.deadlineAt === undefined ? Infinity : ctx.deadlineAt - Date.now();
      // Atlas requires at least one second. Do not start a metered attempt
      // when even its minimum request budget no longer fits the task.
      if (remaining < 1000) throw new ExecutionDeadlineError();
      const attemptBody = ctx.deadlineAt === undefined ? body : { ...body, timeoutMs: Math.min(body.timeoutMs ?? this.cfg.timeoutMs, Math.floor(remaining)) };
      const transportAttemptId = randomUUID();
      lastTransportAttemptId = transportAttemptId;
      let outcome: "succeeded" | "failed" | "aborted" = "failed";
      try {
        const { res, json } = await this.requestJson("POST", "/v1/chat", attemptBody, { ...ctx, ...(ctx.observeTransport ? { transportAttemptId } : {}) }, (attemptBody.timeoutMs ?? 0) + this.marginMs);
        if (!res.ok) throw parseAtlasError(res.status, json);
        outcome = "succeeded";
        return json as ChatResponse;
      } finally {
        if (ctx.signal?.aborted) outcome = "aborted";
        await ctx.observeTransport?.({ phase: "transport_finished", logicalCallId: ctx.requestId, callTaskId: ctx.taskId, transportAttemptId, outcome });
      }
    }, ctx, async () => {
      if (!ctx.observeTransport || !ctx.subjectToken || !body.requestId || !lastTransportAttemptId) return false;
      // Keep cancellation/revocation fencing, then perform only an exact OBO
      // read. Its failure cannot be permission to repeat a model operation.
      await ctx.beforeDispatch?.();
      const { beforeDispatch: _fence, ...readContext } = ctx;
      try {
        const record = await this.callLifecycle(body.taskId, body.requestId, lastTransportAttemptId, readContext);
        checkExecution(ctx);
        return refusedBeforeDispatch(record, { taskId: body.taskId, requestId: body.requestId, transportAttemptId: lastTransportAttemptId });
      } catch {
        checkExecution(ctx);
        return false;
      }
    });
  }

  /**
   * Streaming chat. Yields frames in order and THROWS on an error frame.
   *
   * The contract's sharpest trap is here: once the response headers are out the
   * status is 200 forever, so a mid-stream failure arrives as a single
   * `type:"error"` frame followed by the stream closing. A consumer that trusts
   * the status code reads a truncated answer as a complete one. Turning the
   * frame into a throw makes that impossible to ignore.
   *
   * Not retried: bytes have already been handed to the caller, and replaying
   * would duplicate them. The caller decides whether to start over.
   */
  async *chatStream(
    profile: CallProfile,
    req: Omit<ChatRequest, "stream" | "taskId">,
    ctx: AtlasContext,
  ): AsyncGenerator<StreamFrame, void, void> {
    if (!ctx.signal && ctx.deadlineAt === undefined) { yield* this.chatStreamScoped(profile, req, ctx); return; }
    const scope = executionScope(ctx);
    try { yield* this.chatStreamScoped(profile, req, { ...ctx, signal: scope.signal }); }
    finally { scope.dispose(); }
  }

  private async *chatStreamScoped(
    profile: CallProfile,
    req: Omit<ChatRequest, "stream" | "taskId">,
    ctx: AtlasContext,
  ): AsyncGenerator<StreamFrame, void, void> {
    checkExecution(ctx);
    const draft = this.body(profile, req, ctx, true);
    const body = fitToRoute(draft, await this.routeOf(draft.endpointCode, ctx));
    const { res, controller, dispose } = await this.postStreaming("/v1/chat", body, ctx);
    try {
      if (!res.ok) {
        // READ THEN ABORT, in that order. Aborting first errors the body, json()
        // swallows that into null, and parseAtlasError falls through to its
        // generic branch - so GRANT_DENIED, QUOTA_EXCEEDED and RATE_LIMITED all
        // collapse to a bare "403"/"429" with no message, no requestId and no
        // retryAfterMs. The refusal that tells an operator what to fix is the one
        // thing worth keeping from a failed call.
        const body = await this.json(res);
        controller.abort();
        throw parseAtlasError(res.status, body);
      }
      if (!res.body) {
        controller.abort();
        throw new AtlasError({ code: "EMPTY_STREAM", status: res.status, message: "atlas returned no stream body" });
      }

      // The controller is handed to parseSse, whose finally block aborts it. That
      // block runs on EVERY exit - the done sentinel, a thrown error frame, and
      // the .return() a consumer triggers by abandoning this generator - which is
      // what makes abandonment stop the upstream generation instead of merely
      // stopping our reading of it.
      for await (const frame of parseSse(res.body, { controller, idleMs: this.cfg.timeoutMs })) {
        if (frame.type === "error") {
          // Not every error frame ends the exchange. UPSTREAM_FRAME_UNPARSEABLE
          // is the one code Atlas documents as "the stream itself continues" - a
          // single malformed upstream frame. Throwing on it would discard a good
          // answer already in progress, the mirror of the bug the mid-stream
          // handling exists to prevent. parseSse already applies this reasoning
          // to its OWN parse failures; Atlas's equivalent signal gets it too.
          if (frame.code === "UPSTREAM_FRAME_UNPARSEABLE") continue;
          throw streamFrameError(frame.code, frame.message, frame.retryable);
        }
        yield frame;
        if (frame.type === "done") return;
      }
      checkExecution(ctx);
    } finally { dispose(); }
  }

  /**
   * Cheapest possible proof that the token works. A 200 here means every later
   * failure is an authorization or business problem, not a credential one.
   */
  async models(ctx: AtlasContext): Promise<unknown> {
    const { res, json } = await this.requestJson("GET", "/v1/models", undefined, ctx);
    if (!res.ok) throw parseAtlasError(res.status, json);
    return json;
  }

  /**
   * The routes this product holds and what each can take (Atlas v0.7.7).
   * Product identity comes from the token's act.sub, never a parameter.
   */
  async modelRoutes(ctx: AtlasContext): Promise<unknown> {
    const { res, json } = await this.requestJson("GET", "/v1/model-routes", undefined, ctx);
    if (!res.ok) throw parseAtlasError(res.status, json);
    return json;
  }

  /** Fixed QA plan and same-owner metadata. Never performs model work. */
  async acceptancePlan(ctx: AtlasContext): Promise<unknown> {
    const { res, json } = await this.requestJson("GET", "/v1/calls/acceptance-plan", undefined, ctx);
    if (!res.ok) throw parseAtlasError(res.status, json);
    return json;
  }

  /**
   * The contract this instance ENFORCES - required fields per face and the
   * error vocabulary, with a content-derived fingerprint (Atlas v0.5.0).
   */
  async contract(ctx: AtlasContext): Promise<unknown> {
    const { res, json } = await this.requestJson("GET", "/.well-known/vxture-contract", undefined, ctx);
    if (!res.ok) throw parseAtlasError(res.status, json);
    return json;
  }

  /**
   * What the route behind this profile can take, from the cached catalog.
   * Null when the catalog is unreadable or does not list the route - the
   * caller then proceeds exactly as it did before the catalog existed.
   */
  async routeFor(profile: CallProfile, ctx: AtlasContext): Promise<RouteCapacity | null> {
    if (!ctx.signal && ctx.deadlineAt === undefined) return this.routeOf(endpointFor(profileSettings(profile).task), ctx);
    const scope = executionScope(ctx);
    try { return await this.routeOf(endpointFor(profileSettings(profile).task), { ...ctx, signal: scope.signal }); }
    finally { scope.dispose(); }
  }

  private async routeOf(endpointCode: string | undefined, ctx: AtlasContext): Promise<RouteCapacity | null> {
    checkExecution(ctx);
    if (!endpointCode || !this.cfg.enabled || !this.cfg.routeCatalog) return null;
    const catalog = await cachedRouteCatalog(this.cfg.baseUrl, () => this.modelRoutes(ctx), Date.now,
      !ctx.signal && ctx.deadlineAt === undefined);
    checkExecution(ctx);
    return catalog?.routes.get(endpointCode) ?? null;
  }

  /**
   * Rank `candidates` against `query` (A3). Returns id -> score, which means
   * something only relative to the other scores in the same answer.
   *
   * ONE ATTEMPT, a short deadline, and it THROWS: this orders notes for a
   * prompt, and a caller that cannot wait goes on with the order it had. It is
   * not worth a retry that delays the member's answer.
   *
   * `workspaceId` rides in the body - rerank takes it there, unlike chat's
   * tenantId (the first thing to check if this answers RERANK_..._REQUIRED).
   */
  async rerank(
    query: string,
    candidates: readonly RerankCandidate[],
    ctx: AtlasContext,
  ): Promise<ReadonlyMap<string, number>> {
    const body = {
      endpointCode: rerankEndpoint(),
      workspaceId: ctx.workspaceId,
      tenantId: ctx.tenantId,
      taskId: ctx.taskId,
      ...(ctx.applicationId ? { applicationType: "agent" as const, applicationId: ctx.applicationId } : {}),
      requestId: ctx.requestId,
      featureId: ctx.featureId,
      businessId: ctx.businessId,
      query: query.length > RERANK_QUERY_MAX_CHARS ? query.slice(0, RERANK_QUERY_MAX_CHARS) : query,
      candidates,
    };
    const { res, json } = await this.requestJson("POST", "/v1/rerank", body, ctx, RERANK_DEADLINE_MS);
    if (!res.ok) throw parseAtlasError(res.status, json);
    const scores = parseRerankScores(json);
    if (!scores) {
      throw new AtlasError({ code: "RERANK_UNREADABLE", status: res.status, message: "rerank answered in a shape this client does not read" });
    }
    return scores;
  }

  /**
   * Atlas's liveness answer, which carries its version. Public - no token - and
   * it throws on anything but a 200 with a JSON body. Used by diagnostics to
   * check the version floor (version.ts); never on a member's request path.
   */
  async healthz(): Promise<{ readonly version?: unknown }> {
    if (!this.cfg.enabled) {
      throw new AtlasError({ code: "ATLAS_NOT_CONFIGURED", status: 0, message: "ATLAS_BASE_URL is not set; the model plane is unreachable" });
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5_000);
    try {
      const res = await this.fetchImpl(`${this.cfg.baseUrl}/healthz`, { method: "GET", headers: { accept: "application/json" }, signal: controller.signal });
      if (!res.ok) throw new AtlasError({ code: "HEALTHZ_FAILED", status: res.status, message: `healthz answered ${res.status}` });
      return (await res.json()) as { version?: unknown };
    } finally {
      clearTimeout(timer);
    }
  }

  /** Read only one exact attempt under the same OBO actor and workspace. */
  async callLifecycle(taskId: string, requestId: string, transportAttemptId: string, ctx: AtlasContext): Promise<unknown> {
    const query = new URLSearchParams({ taskId, requestId, transportAttemptId });
    const { res, json } = await this.requestJson("GET", `/v1/calls/lifecycle?${query}`, undefined, ctx, 5000);
    if (!res.ok) throw parseAtlasError(res.status, json);
    return json;
  }

  /** The tool descriptors (/.well-known/vxture-tools): each capability's input_schema. */
  async tools(ctx: AtlasContext): Promise<unknown> {
    const { res, json } = await this.requestJson("GET", "/.well-known/vxture-tools", undefined, ctx);
    if (!res.ok) throw parseAtlasError(res.status, json);
    return json;
  }

  /**
   * POST /v1/rerank, answer UNPARSED. Deliberately raw: the response shape is
   * not published anywhere this repo can read (2026-09-30), and a parser
   * written from a guess would drop results silently. The diagnostics probe
   * shows what comes back; a typed rerank is written against that.
   */
  async rerankRaw(body: Record<string, unknown>, ctx: AtlasContext): Promise<unknown> {
    const { res, json } = await this.requestJson("POST", "/v1/rerank", { ...body, taskId: ctx.taskId }, ctx);
    if (!res.ok) throw parseAtlasError(res.status, json);
    return json;
  }

  /** Entitlement as Atlas sees it, scoped by the token rather than by a param. */
  async quotas(ctx: AtlasContext): Promise<unknown> {
    const { res, json } = await this.requestJson("GET", "/tenancy/quotas", undefined, ctx);
    if (!res.ok) throw parseAtlasError(res.status, json);
    return json;
  }

  private body(
    profile: CallProfile,
    req: Omit<ChatRequest, "stream" | "taskId">,
    ctx: AtlasContext,
    stream: boolean,
  ): ChatRequest {
    const settings = profileSettings(profile);
    return {
      // Routing by endpoint, never by model - see endpoints.ts.
      endpointCode: req.endpointCode ?? endpointFor(settings.task),
      // Always sent: absent means the upstream default, which reasons.
      thinking: settings.thinking,
      maxTokens: settings.maxTokens,
      timeoutMs: settings.timeoutMs,
      tenantId: ctx.tenantId,
      // Atlas requires the pair in both directions. An optional applicationId
      // must not leave a lone applicationType that the runtime rejects.
      ...(ctx.applicationId ? { applicationType: "agent" as const, applicationId: ctx.applicationId } : {}),
      requestId: ctx.requestId,
      featureId: ctx.featureId,
      businessId: ctx.businessId,
      ...req,
      // AFTER the spread, not before. Mandatory since v0.15.0, and a caller
      // passing `taskId: undefined` would otherwise blank it and get a 400 -
      // the same latent trap the other defaults still carry.
      taskId: ctx.taskId,
      stream,
    };
  }

  /**
   * A streaming POST. The caller owns the returned controller and must abort it
   * when it stops reading.
   *
   * request()'s deadline covers reaching the far side and nothing more - the
   * response resolves when the HEADERS arrive. The body gets a per-frame idle
   * deadline instead, armed by parseSse, because a single overall budget would
   * cut off exactly the long answers worth waiting for.
   */
  private async postStreaming(
    path: string,
    body: unknown,
    ctx: AtlasContext,
  ): Promise<{ res: Response; controller: AbortController; dispose: () => void }> {
    const scope = executionScope(ctx);
    try {
      const res = await this.request("POST", path, body, ctx, scope.controller);
      return { res, controller: scope.controller, dispose: scope.dispose };
    } catch (error) { scope.dispose(); throw error; }
  }

  private async request(
    method: string,
    path: string,
    body: unknown,
    ctx: AtlasContext,
    /** Supplied by a streaming caller that outlives the headers. */
    externalController?: AbortController,
    deadlineMs: number = this.cfg.timeoutMs,
  ): Promise<Response> {
    if (!this.cfg.enabled) {
      throw new AtlasError({
        code: "ATLAS_NOT_CONFIGURED",
        status: 0,
        message: "ATLAS_BASE_URL is not set; the model plane is unreachable",
      });
    }
    checkExecution(ctx);
    const controller = externalController ?? new AbortController();
    let expired = false;
    const timer = setTimeout(() => {
      expired = true;
      controller.abort();
    }, deadlineMs);

    try {
      const token = await this.mint({
        audience: "atlas",
        // A member behind the call gets an OBO ticket so the far-side audit names
        // a person; background work gets a service ticket.
        mode: ctx.subjectToken ? "obo" : "service",
        workspaceId: ctx.workspaceId,
        tenantId: ctx.tenantId,
        subjectToken: ctx.subjectToken,
      }, { signal: controller.signal });
      checkExecution(ctx);
      controller.signal.throwIfAborted();
      let requestBody = body;
      if (path === "/v1/chat" && ctx.deadlineAt !== undefined) {
        const remaining = Math.floor(ctx.deadlineAt - Date.now());
        if (remaining < 1000) throw new ExecutionDeadlineError();
        const chat = body as ChatRequest;
        requestBody = { ...chat, timeoutMs: Math.min(chat.timeoutMs ?? this.cfg.timeoutMs, remaining) };
      }
      if (path === "/v1/chat" && ctx.transportAttemptId) {
        await ctx.observeTransport?.({ phase: "transport_started", logicalCallId: ctx.requestId, callTaskId: ctx.taskId, transportAttemptId: ctx.transportAttemptId });
        checkExecution(ctx);
      }
      await ctx.beforeDispatch?.();
      checkExecution(ctx);
      controller.signal.throwIfAborted();
      return await this.fetchImpl(`${this.cfg.baseUrl}${path}`, {
        method,
        headers: {
          authorization: `Bearer ${token.accessToken}`,
          "content-type": "application/json",
          accept: "application/json, text/event-stream",
          ...(path === "/v1/chat" && ctx.transportAttemptId ? { "x-vxture-transport-attempt": ctx.transportAttemptId } : {}),
        },
        body: requestBody === undefined ? undefined : JSON.stringify(requestBody),
        signal: controller.signal,
      });
    } catch (e) {
      checkExecution(ctx);
      if (controller.signal.reason instanceof ExecutionDeadlineError) throw controller.signal.reason;
      // A synchronous call only gets its headers when generation ENDS, so this
      // is the deadline a long answer runs into. It used to escape as a bare
      // AbortError - not an AtlasError, so it reached the member as a generic
      // failure with no code. Atlas is handed a shorter budget than this
      // (profiles.ts) and normally answers DEADLINE_EXCEEDED first; reaching
      // here means the connection itself went quiet.
      if (expired) {
        throw new AtlasError({
          code: "LOCAL_DEADLINE",
          status: 0,
          message: `atlas did not answer within ${deadlineMs}ms`,
        });
      }
      throw e;
    } finally {
      // This deadline covers reaching the far side, and nothing more: the
      // response resolves when the HEADERS arrive. Whoever reads the body owns
      // its deadline - requestJson() re-arms one around the read, and the
      // streaming path arms a per-frame idle timer instead.
      clearTimeout(timer);
    }
  }

  /**
   * A non-streaming call, with the body read under its OWN deadline.
   *
   * Without this, timeoutMs bounds only the connect phase and a server that
   * answers with headers and then dribbles forever hangs the call - the failure
   * that presents as "the copilot is thinking" and never ends.
   */
  private async requestJson(
    method: string,
    path: string,
    body: unknown,
    ctx: AtlasContext,
    deadlineMs: number = this.cfg.timeoutMs,
  ): Promise<{ res: Response; json: unknown }> {
    const scope = executionScope(ctx);
    const controller = scope.controller;
    try {
      const res = await this.request(method, path, body, ctx, controller, deadlineMs);

      const timer = setTimeout(() => controller.abort(), deadlineMs);
      try {
        const json = await this.json(res);
        checkExecution(ctx);
        if (controller.signal.reason instanceof ExecutionDeadlineError) throw controller.signal.reason;
        // json() is deliberately tolerant - it turns an unreadable body into null
        // so a non-JSON error envelope is still carried. That tolerance would
        // silently swallow a timeout, so the abort is checked explicitly and a
        // truncated read is reported as what it is.
        if (controller.signal.aborted) {
          throw new AtlasError({
            code: "BODY_TIMEOUT",
            status: res.status,
            message: `atlas did not finish sending within ${deadlineMs}ms`,
          });
        }
        return { res, json };
      } finally {
        clearTimeout(timer);
      }
    } finally { scope.dispose(); }
  }

  private async json(res: Response): Promise<unknown> {
    const text = await res.text().catch(() => "");
    if (!text) return null;
    try {
      return JSON.parse(text);
    } catch {
      // One of the three envelopes is a bare framework exception; a non-JSON
      // body is still worth carrying rather than discarding.
      return { message: text };
    }
  }

  private async withRetry<T>(fn: () => Promise<T>, ctx: AtlasContext, safeToRepeat?: () => Promise<boolean>): Promise<T> {
    let attempt = 0;
    for (;;) {
      try {
        checkExecution(ctx);
        return await fn();
      } catch (e) {
        await this.waitToRetry(e, attempt, ctx, safeToRepeat);
        attempt += 1;
      }
    }
  }

  private async waitToRetry(error: unknown, attempt: number, ctx: AtlasContext, safeToRepeat?: () => Promise<boolean>): Promise<void> {
    checkExecution(ctx);
    if (!(error instanceof AtlasError) || attempt >= this.cfg.maxRetries) throw error;
    const policy: RetryPolicy = error.retry;
    if (policy.kind === "no") throw error;
    const delay = policy.kind === "after" ? policy.delayMs : backoffMs(attempt);
    if (ctx.deadlineAt !== undefined && delay >= ctx.deadlineAt - Date.now()) throw new ExecutionDeadlineError();
    if (safeToRepeat && !await safeToRepeat()) throw error;
    await this.sleep(delay, ctx.signal);
    checkExecution(ctx);
  }
}

/** Exponential backoff with a deterministic shape (no jitter: tests read it). */
export function backoffMs(attempt: number): number {
  return Math.min(8_000, 250 * 2 ** attempt);
}

/**
 * Minimal SSE reader for the Atlas frame protocol. Handles `data:{...}` and
 * `data: {...}` alike, ignores comments and other field names, and stops at the
 * `[DONE]` sentinel. Unparseable frames are skipped rather than thrown: a
 * malformed keepalive must not destroy a good answer.
 */
export async function* parseSse(
  stream: ReadableStream<Uint8Array>,
  opts: {
    /** Aborted when the consumer stops reading, so the upstream call ends too. */
    controller?: AbortController;
    /** Silence budget between frames. Bounds the BODY, not just the headers. */
    idleMs?: number;
  } = {},
): AsyncGenerator<StreamFrame, void, void> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  // Re-armed on every frame rather than set once: the deadline is about
  // SILENCE. A long answer that keeps producing tokens is healthy; one that
  // stops mid-sentence is not, and a single overall deadline cannot tell them
  // apart.
  //
  // Firing it CANCELS THE READER as well as aborting the controller. Aborting
  // alone is not enough: it only unblocks a pending read when the stream is a
  // fetch body wired to that same signal, so any other stream - and any future
  // caller that passes one - would hang forever on a silent producer. Cancelling
  // resolves the pending read as done, which works for every stream.
  let idleTimer: ReturnType<typeof setTimeout> | undefined;
  let timedOut = false;
  const armIdle = () => {
    if (!opts.idleMs) return;
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      timedOut = true;
      opts.controller?.abort();
      void reader.cancel().catch(() => {});
    }, opts.idleMs);
  };

  try {
    armIdle();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        // A cancel from the idle timer also surfaces here as a clean `done`.
        // Letting that pass would hand the consumer a truncated answer dressed
        // up as a complete one, which is worse than an error.
        if (timedOut) {
          throw new AtlasError({
            code: "STREAM_IDLE_TIMEOUT",
            status: 0,
            message: `atlas stopped sending for ${opts.idleMs}ms`,
            fromStream: true,
          });
        }
        break;
      }
      armIdle();
      buffer += decoder.decode(value, { stream: true });

      let idx: number;
      while ((idx = buffer.indexOf("\n")) !== -1) {
        const line = buffer.slice(0, idx).replace(/\r$/, "");
        buffer = buffer.slice(idx + 1);
        const frame = parseSseLine(line);
        if (frame === "done-sentinel") return;
        if (frame) yield frame;
      }
    }
    // Flush a trailing frame that arrived without its newline.
    const tail = parseSseLine(buffer.replace(/\r$/, ""));
    if (tail && tail !== "done-sentinel") yield tail;
  } finally {
    clearTimeout(idleTimer);

    // cancel(), not releaseLock(). releaseLock unlocks the reader but leaves the
    // stream - and the HTTP response body behind it - open, so Atlas is never
    // told the consumer left: it generates the whole completion and meters every
    // token of it against the workspace. A member who reads one sentence and
    // navigates away pays for the answer they never saw.
    await reader.cancel().catch(() => {});

    // Cancelling the body should end the request, but the abort is what
    // guarantees it - and it is also the only thing that stops a fetch still
    // waiting on headers.
    opts.controller?.abort();
  }
}

function parseSseLine(line: string): StreamFrame | "done-sentinel" | null {
  if (!line.startsWith("data:")) return null;
  const payload = line.slice("data:".length).trim();
  if (!payload) return null;
  if (payload === "[DONE]") return "done-sentinel";
  try {
    const parsed = JSON.parse(payload) as StreamFrame;
    return parsed && typeof parsed === "object" && "type" in parsed ? parsed : null;
  } catch {
    return null;
  }
}
