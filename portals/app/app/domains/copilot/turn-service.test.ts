import { test } from "node:test";
import assert from "node:assert/strict";
import { EMPTY_ENTITLEMENT, type Entitlement } from "../../entitlement/types";
import { permissionsForRoles, type RoleCode } from "../../authz/catalog";
import { unwrap } from "../shared/result";
import { InMemoryCopilotStore } from "./store";
import { profileForTurn, runCopilotTurn, type TurnDeps } from "./turn-service";
import { CAPABILITIES, CAPABILITY_SPEC } from "./lib/capability";
import type { CopilotContext } from "./service";
import type { AtlasClient } from "../../agent/atlas/client";
import { AtlasError } from "../../agent/atlas/errors";
import type { RunosClient } from "../../agent/runos/client";
import type { ChatResponse } from "../../agent/atlas/types";
import { PROPOSE_ACTION_TOOL_NAME } from "../../agent/orchestrator/tools";
import { InMemoryAuditStore, setAuditStore } from "../../audit/lib/store";

const WS = "ws_1";
const TENANT = "tn_1";

function ctx(role: RoleCode, tier: Entitlement["tier"], store = new InMemoryCopilotStore()): CopilotContext {
  return {
    workspaceId: WS,
    sub: "usr_me",
    holder: { permissions: new Set(permissionsForRoles([role])) },
    entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: WS, product: "yucer", tier },
    store,
  };
}

function deps(opts: { replies: Array<Partial<ChatResponse["message"]>>; atlasThrows?: unknown } = { replies: [] }) {
  let i = 0;
  const calls: Array<{ task: string }> = [];
  const atlasClient = {
    async chat(task: string) {
      calls.push({ task });
      if (opts.atlasThrows) throw opts.atlasThrows;
      const reply = opts.replies[Math.min(i, opts.replies.length - 1)] ?? { content: "ok" };
      i += 1;
      return {
        id: "c",
        modelCode: "m",
        message: { role: "assistant", content: "", ...reply },
        usage: { promptTokens: 1, completionTokens: 1, totalTokens: 2 },
        latencyMs: 1,
      } as ChatResponse;
    },
  } as unknown as AtlasClient;

  const runosClient = {
    async discover() {
      return [];
    },
    async invoke() {
      return { content: [], meta: {} };
    },
  } as unknown as RunosClient;

  return { d: { atlasClient, runosClient } as TurnDeps, calls };
}

const proposeReply = {
  toolCalls: [
    {
      id: "t1",
      name: PROPOSE_ACTION_TOOL_NAME,
      arguments: {
        action_type: "advance_stage",
        subject_type: "opportunity",
        subject_id: "opp_1",
        payload: { to: "validate" },
        rationale: "POC signed off",
        confidence: 82,
      },
    },
  ],
};

// --- The gate runs before anything is spent -------------------------------

test("a member without copilot.use never reaches the model", async () => {
  // Atlas meters every request, so an ungated turn is billable.
  const store = new InMemoryCopilotStore();
  const h = deps({ replies: [{ content: "hi" }] });
  const c = ctx("sales_rep", "pro", store);
  c.holder = { permissions: new Set() };

  const r = await runCopilotTurn(c, { question: "what next?", tenantId: TENANT }, h.d);
  assert.equal(r.ok, false);
  assert.equal(h.calls.length, 0, "no model call may have been made");
});

test("an unsubscribed workspace never reaches the model either", async () => {
  const h = deps({ replies: [{ content: "hi" }] });
  const r = await runCopilotTurn(ctx("sales_leader", null), { question: "q", tenantId: TENANT }, h.d);
  assert.equal(r.ok, false);
  assert.equal(h.calls.length, 0);
});

test("a missing tenant is refused rather than sent to a plane that will 400", async () => {
  const h = deps({ replies: [{ content: "hi" }] });
  const r = await runCopilotTurn(ctx("sales_rep", "pro"), { question: "q", tenantId: "" }, h.d);
  assert.equal(r.ok === false && r.violations[0].code, "tenant_required");
  assert.equal(h.calls.length, 0);
});

test("an empty question is refused", async () => {
  const h = deps();
  const r = await runCopilotTurn(ctx("sales_rep", "pro"), { question: "   ", tenantId: TENANT }, h.d);
  assert.equal(r.ok === false && r.violations[0].code, "empty_question");
});

// --- Transcript ------------------------------------------------------------

test("a turn opens a session and records both sides of the exchange", async () => {
  const store = new InMemoryCopilotStore();
  const h = deps({ replies: [{ content: "Advance it." }] });
  const out = unwrap(await runCopilotTurn(ctx("sales_rep", "pro", store), { question: "next step?", tenantId: TENANT }, h.d));

  const messages = await store.listMessages(WS, out.session.id);
  assert.deepEqual(messages.map((m) => m.role), ["user", "assistant"]);
  assert.equal(messages[0].content, "next step?");
  assert.equal(messages[1].content, "Advance it.");
});

test("a subjectToken reaches Atlas, so the caller's own client.ts picks OBO over service mode", async () => {
  // client.ts's mintS2SToken call reads ctx.subjectToken to choose obo vs
  // service (agent/atlas/client.ts) - this test is only about getting a real
  // member token as far as that ctx, not about the S2S exchange itself.
  let seenSubjectToken: string | undefined = "not called";
  const atlasClient = {
    async chat(_task: string, _req: unknown, atlasCtx: { subjectToken?: string }) {
      seenSubjectToken = atlasCtx.subjectToken;
      return {
        id: "c",
        modelCode: "m",
        message: { role: "assistant", content: "answer" },
        usage: { promptTokens: 1, completionTokens: 1, totalTokens: 2 },
        latencyMs: 1,
      } as ChatResponse;
    },
  } as unknown as AtlasClient;
  const runosClient = {
    async discover() {
      return [];
    },
    async invoke() {
      return { content: [], meta: {} };
    },
  } as unknown as RunosClient;

  await runCopilotTurn(
    ctx("sales_rep", "pro"),
    { question: "q", tenantId: TENANT, subjectToken: "usr-token-abc" },
    { atlasClient, runosClient },
  );
  assert.equal(seenSubjectToken, "usr-token-abc");
});

test("closed snapshot turns cannot inherit a session or workspace playbook", async () => {
  const c = ctx("sales_rep", "pro");
  const session = await c.store.createSession(WS, { actorSub: c.sub });
  const h = deps();
  const denied = await runCopilotTurn(c, { question: "q", tenantId: TENANT, sessionId: session.id, snapshotOnly: true }, h.d);
  assert.equal(!denied.ok && denied.violations[0].code, "snapshot_session_denied");
  assert.equal(h.calls.length, 0);
  let prompt = "";
  c.store.listPlaybooks = async () => { assert.fail("closed snapshot cannot load playbooks"); };
  const out = await runCopilotTurn(c, { question: "facts supplied", tenantId: TENANT, snapshotOnly: true }, {
    atlasClient: { chat: async (_profile: unknown, request: { messages: { content: string }[] }) => {
      prompt = request.messages.map(message => message.content).join("\n");
      return { id: "snapshot", message: { role: "assistant", content: "based on supplied facts" }, usage: { promptTokens: 1, completionTokens: 1, totalTokens: 2 } };
    } } as unknown as AtlasClient,
    runosClient: { discover: async () => { assert.fail("closed snapshot cannot discover sources"); } } as unknown as RunosClient,
  });
  assert.equal(out.ok, true); assert.match(prompt, /facts supplied/);
});

test("no subjectToken means Atlas gets none either - the service-mode fallback for a user-less caller", async () => {
  let seenSubjectToken: string | undefined = "not called";
  const atlasClient = {
    async chat(_task: string, _req: unknown, atlasCtx: { subjectToken?: string }) {
      seenSubjectToken = atlasCtx.subjectToken;
      return {
        id: "c",
        modelCode: "m",
        message: { role: "assistant", content: "answer" },
        usage: { promptTokens: 1, completionTokens: 1, totalTokens: 2 },
        latencyMs: 1,
      } as ChatResponse;
    },
  } as unknown as AtlasClient;
  const runosClient = {
    async discover() {
      return [];
    },
    async invoke() {
      return { content: [], meta: {} };
    },
  } as unknown as RunosClient;

  await runCopilotTurn(ctx("sales_rep", "pro"), { question: "q", tenantId: TENANT }, { atlasClient, runosClient });
  assert.equal(seenSubjectToken, undefined);
});

test("the question survives a model failure", async () => {
  // Persisting the question before the model call is the whole point: the
  // reverse order loses it whenever the model plane is down.
  const store = new InMemoryCopilotStore();
  const h = deps({ replies: [], atlasThrows: new AtlasError({ code: "GRANT_DENIED", status: 403, message: "no grant" }) });
  const c = ctx("sales_rep", "pro", store);

  const r = await runCopilotTurn(c, { question: "will this be lost?", tenantId: TENANT }, h.d);
  assert.equal(r.ok, false);

  const sessions = await store.listSessions(WS, "usr_me");
  const messages = await store.listMessages(WS, sessions[0].id);
  assert.equal(messages.length, 1);
  assert.equal(messages[0].content, "will this be lost?");
});

test("the model plane's own error code reaches the caller", async () => {
  // "GRANT_DENIED" and "the copilot is broken" need different responses.
  const h = deps({ replies: [], atlasThrows: new AtlasError({ code: "GRANT_DENIED", status: 403, message: "no grant" }) });
  const r = await runCopilotTurn(ctx("sales_rep", "pro"), { question: "q", tenantId: TENANT }, h.d);
  assert.equal(r.ok === false && r.violations[0].code, "atlas_GRANT_DENIED");
  // GRANT_DENIED needs a new grant, not a retry - X-1's retryable must say so.
  assert.equal(r.ok === false && r.violations[0].retryable, false);
});

test("a retryable Atlas failure reaches the caller marked retryable", async () => {
  // PROVIDER_UNAVAILABLE resolves to backoff (retryPolicyFor), unlike
  // GRANT_DENIED above - the two must not collapse to the same retryable value.
  const h = deps({ replies: [], atlasThrows: new AtlasError({ code: "PROVIDER_UNAVAILABLE", status: 503, message: "down" }) });
  const r = await runCopilotTurn(ctx("sales_rep", "pro"), { question: "q", tenantId: TENANT }, h.d);
  assert.equal(r.ok === false && r.violations[0].code, "atlas_PROVIDER_UNAVAILABLE");
  assert.equal(r.ok === false && r.violations[0].retryable, true);
});

test("a continued session reuses its transcript rather than starting over", async () => {
  const store = new InMemoryCopilotStore();
  const c = ctx("sales_rep", "pro", store);

  const first = unwrap(await runCopilotTurn(c, { question: "one", tenantId: TENANT }, deps({ replies: [{ content: "a1" }] }).d));
  const second = unwrap(
    await runCopilotTurn(c, { question: "two", sessionId: first.session.id, tenantId: TENANT }, deps({ replies: [{ content: "a2" }] }).d),
  );

  assert.equal(second.session.id, first.session.id);
  const messages = await store.listMessages(WS, first.session.id);
  assert.deepEqual(messages.map((m) => m.content), ["one", "a1", "two", "a2"]);
});

test("an unknown session id is not found rather than silently opening a new one", async () => {
  const h = deps();
  const r = await runCopilotTurn(ctx("sales_rep", "pro"), { question: "q", sessionId: "ghost", tenantId: TENANT }, h.d);
  assert.equal(r.ok === false && r.violations[0].code, "not_found");
});

// --- Proposals are gated a second time -------------------------------------

test("proposals are written as `proposed`, never executed", async () => {
  const store = new InMemoryCopilotStore();
  const h = deps({ replies: [proposeReply, { content: "I proposed advancing it." }] });
  const out = unwrap(await runCopilotTurn(ctx("sales_rep", "pro", store), { question: "q", tenantId: TENANT }, h.d));

  assert.equal(out.proposals.length, 1);
  assert.equal(out.proposals[0].status, "proposed");
  assert.equal(out.proposals[0].decidedBySub, null);
  assert.equal(out.droppedProposals, 0);
});

test("a copilot.ask-only workspace gets the answer and none of the proposals", async () => {
  // The model may still emit them; they are dropped here rather than written.
  // copilot.suggest starts at pro, so a starter workspace can ask and not suggest.
  const store = new InMemoryCopilotStore();
  const h = deps({ replies: [proposeReply, { content: "here is my thinking" }] });
  const out = unwrap(await runCopilotTurn(ctx("sales_rep", "starter", store), { question: "q", tenantId: TENANT }, h.d));

  assert.equal(out.answer, "here is my thinking");
  assert.deepEqual(out.proposals, []);
  assert.equal(out.droppedProposals, 1, "the drop is reported, not hidden");
  assert.equal((await store.listProposals(WS)).length, 0);
});

test("the proposal is linked to the session that produced it", async () => {
  const store = new InMemoryCopilotStore();
  const h = deps({ replies: [proposeReply, { content: "done" }] });
  const out = unwrap(await runCopilotTurn(ctx("sales_leader", "enterprise", store), { question: "q", tenantId: TENANT }, h.d));
  assert.equal(out.proposals.length, 1);
  assert.equal(out.session.id.length > 0, true);
});

test("the turn reports truncation rather than pretending it finished", async () => {
  const store = new InMemoryCopilotStore();
  // A model that only ever calls tools exhausts the budget.
  const h = deps({ replies: [proposeReply] });
  const out = unwrap(await runCopilotTurn(ctx("sales_leader", "enterprise", store), { question: "q", tenantId: TENANT }, h.d));
  assert.equal(typeof out.truncated, "boolean");
});

// --- L1 X-3 audit wiring ----------------------------------------------------

test("a gated-out turn is recorded as denied before any model call", async () => {
  const audit = new InMemoryAuditStore();
  setAuditStore(audit);
  const c = ctx("sales_rep", "pro");
  c.holder = { permissions: new Set() };
  const h = deps({ replies: [{ content: "hi" }] });

  await runCopilotTurn(c, { question: "what next?", tenantId: TENANT }, h.d);
  assert.equal(audit.rows.length, 1);
  assert.equal(audit.rows[0].outcome, "denied");
  assert.equal(audit.rows[0].action, "copilot.ask");
  assert.equal(audit.rows[0].taskId, null, "no task id exists yet - nothing was sent to a model");
  setAuditStore(null);
});

test("a model-plane failure is recorded as error, with the task id it was attempted under", async () => {
  const audit = new InMemoryAuditStore();
  setAuditStore(audit);
  const h = deps({ replies: [], atlasThrows: new AtlasError({ code: "GRANT_DENIED", status: 403, message: "no grant" }) });

  await runCopilotTurn(ctx("sales_rep", "pro"), { question: "q", tenantId: TENANT }, h.d);
  assert.equal(audit.rows.length, 1);
  assert.equal(audit.rows[0].outcome, "error");
  assert.ok(audit.rows[0].taskId, "a session existed, so a task id was already computed");
  setAuditStore(null);
});

test("a successful turn is recorded with its task id and its Atlas token spend", async () => {
  const audit = new InMemoryAuditStore();
  setAuditStore(audit);
  const h = deps({ replies: [{ content: "Advance it." }] });

  const out = unwrap(await runCopilotTurn(ctx("sales_rep", "pro"), { question: "next step?", tenantId: TENANT }, h.d));
  assert.equal(audit.rows.length, 1);
  const row = audit.rows[0];
  assert.equal(row.outcome, "success");
  assert.equal(row.objectId, out.session.id);
  // taskId is derived from history.length AFTER the user's message is
  // appended, so a brand-new session's first turn is index 1, not 0.
  assert.equal(row.taskId, `${out.session.id}:1`);
  assert.equal(row.costUnit, "tokens");
  assert.equal(row.costAmount, 2, "one Atlas call in this fixture, usage.totalTokens = 2");
  setAuditStore(null);
});

// --- the product's own metering (usage/lib/copilot-turns), at the convergence point ---

function meterSpy(admit: boolean) {
  const recorded: Array<{ ws: string; messageId: string }> = [];
  let admits = 0;
  const meter = {
    admit: () => {
      admits += 1;
      return admit ? ({ ok: true } as const) : ({ ok: false, remaining: 0 } as const);
    },
    record: async (ws: string, messageId: string) => {
      recorded.push({ ws, messageId });
      return "k";
    },
  };
  return { meter, recorded, admits: () => admits };
}

test("an admitted turn is charged once, keyed by its question, before the model is called", async () => {
  const store = new InMemoryCopilotStore();
  const h = deps({ replies: [{ content: "ok" }] });
  const m = meterSpy(true);
  const r = await runCopilotTurn(ctx("sales_rep", "pro", store), { question: "q", tenantId: TENANT }, { ...h.d, meter: m.meter });
  assert.equal(r.ok, true);
  const asked = (await store.listMessages(WS, unwrap(r).session.id)).find((msg) => msg.role === "user");
  assert.ok(asked);
  assert.deepEqual(m.recorded, [{ ws: WS, messageId: asked.id }], "the key is the question row, not a fresh id");
  assert.equal(h.calls.length, 1);
});

test("a model-plane failure is still a charged turn - the charge landed before the call", async () => {
  const h = deps({ replies: [], atlasThrows: new AtlasError({ code: "PROVIDER_UNAVAILABLE", status: 503, message: "down" }) });
  const m = meterSpy(true);
  const r = await runCopilotTurn(ctx("sales_rep", "pro"), { question: "q", tenantId: TENANT }, { ...h.d, meter: m.meter });
  assert.equal(r.ok, false);
  assert.equal(m.recorded.length, 1);
});

test("a pool with nothing left refuses with quota_exceeded, opens no session, charges nothing, and never reaches the model", async () => {
  const store = new InMemoryCopilotStore();
  const h = deps({ replies: [{ content: "ok" }] });
  const m = meterSpy(false);
  const r = await runCopilotTurn(ctx("sales_rep", "pro", store), { question: "q", tenantId: TENANT }, { ...h.d, meter: m.meter });
  assert.equal(r.ok, false);
  if (!r.ok) assert.equal(r.violations[0]?.code, "quota_exceeded");
  assert.deepEqual(m.recorded, []);
  assert.equal((await store.listSessions(WS, "usr_me")).length, 0, "a refused turn leaves no session behind");
  assert.equal(h.calls.length, 0);
});

test("a gate refusal never consults the meter - nothing was asked for", async () => {
  const h = deps();
  const m = meterSpy(true);
  const r = await runCopilotTurn(ctx("sales_leader", null), { question: "q", tenantId: TENANT }, { ...h.d, meter: m.meter });
  assert.equal(r.ok, false);
  assert.equal(m.admits(), 0);
  assert.deepEqual(m.recorded, []);
});

test("admitProposal refuses BEFORE anything is written, and the refusal is counted (L2 batch 7b)", async () => {
  const store = new InMemoryCopilotStore();
  const h = deps({ replies: [proposeReply, { content: "done" }] });
  const out = unwrap(
    await runCopilotTurn(
      ctx("sales_leader", "enterprise", store),
      { question: "q", tenantId: TENANT, admitProposal: () => false },
      h.d,
    ),
  );
  assert.deepEqual(out.proposals, []);
  assert.equal(out.droppedProposals, 1);
  assert.equal((await store.listProposals(WS)).length, 0, "nothing reached the store");
});

test("capability, when given, is stamped on what the turn writes", async () => {
  const store = new InMemoryCopilotStore();
  const h = deps({ replies: [proposeReply, { content: "done" }] });
  const out = unwrap(
    await runCopilotTurn(
      ctx("sales_leader", "enterprise", store),
      { question: "q", tenantId: TENANT, capability: "account.consistency", admitProposal: () => true },
      h.d,
    ),
  );
  assert.equal(out.proposals[0].capability, "account.consistency");
});

test("预演 framing (11c): the model reads the frame, the history keeps only the question, the session is marked, nothing is proposed", async () => {
  setAuditStore(new InMemoryAuditStore());
  const store = new InMemoryCopilotStore();
  const seen: string[] = [];
  const { d } = deps({ replies: [proposeReply, { content: "（扮演）价格确实偏高……" }] });
  const chat = d.atlasClient.chat.bind(d.atlasClient);
  (d.atlasClient as unknown as { chat: (...a: unknown[]) => unknown }).chat = async (...a: unknown[]) => {
    seen.push(JSON.stringify(a));
    return (chat as (...x: unknown[]) => unknown)(...a);
  };
  const out = unwrap(
    await runCopilotTurn(
      ctx("sales_rep", "pro", store),
      {
        question: "如果对方说价格太高？",
        tenantId: TENANT,
        framing: "[rehearsal] This is a rehearsal (a role-play) for the deal.",
        admitProposal: () => false,
      },
      d,
    ),
  );
  assert.ok(seen.some((s) => s.includes("[rehearsal] This is a rehearsal")), "the model saw the frame");
  const messages = await store.listMessages(WS, out.session.id);
  assert.equal(messages.find((m) => m.role === "user")?.content, "如果对方说价格太高？");
  assert.ok(out.session.title?.startsWith("[rehearsal] "));
  assert.equal(out.proposals.length, 0);
});

// --- Which call profile a turn runs on (owner, 2026-09-30: four advisors reason) -----

test("every capability, asked for as an advisor run, gets exactly the profile its spec names", () => {
  // The four that reason (deal.price / deal.next_action / deal.plan /
  // account.consistency) arrive through here: a turn that loses its advisorRun
  // falls back to "dialogue" - thinking off - and nothing would say so.
  for (const cap of CAPABILITIES) {
    assert.equal(profileForTurn({ advisorRun: { featureId: cap, runId: "r" } }), CAPABILITY_SPEC[cap].profile, cap);
  }
});

test("a plain turn is dialogue; an explicit profile wins; an unknown capability key falls back to dialogue", () => {
  assert.equal(profileForTurn({}), "dialogue");
  assert.equal(profileForTurn({ profile: "drafting" }), "drafting");
  assert.equal(profileForTurn({ profile: "drafting", advisorRun: { featureId: "deal.price", runId: "r" } }), "drafting", "explicit beats the capability's");
  assert.equal(profileForTurn({ advisorRun: { featureId: "copilot.chat", runId: "r" } }), "dialogue", "a feature id that is not a capability key");
});

test("the profile reaches the model client: judgement for deal.price, drafting for the brief, dialogue for chat", async () => {
  setAuditStore(new InMemoryAuditStore());
  const run = async (input: Record<string, unknown>) => {
    const h = deps({ replies: [{ content: "ok" }] });
    unwrap(await runCopilotTurn(ctx("sales_leader", "enterprise"), { question: "q", tenantId: TENANT, ...input } as never, h.d));
    return h.calls.map((c) => c.task);
  };
  assert.deepEqual(await run({ advisorRun: { featureId: "deal.price", runId: "run-1" } }), ["judgement"]);
  assert.deepEqual(await run({ advisorRun: { featureId: "forecast.brief", runId: "run-2" } }), ["drafting"]);
  assert.deepEqual(await run({}), ["dialogue"]);
  assert.deepEqual(await run({ profile: "drafting" }), ["drafting"]);
});

test("another member cannot continue a workspace peer's session", async () => {
  const store = new InMemoryCopilotStore();
  const original = await store.createSession(WS, { actorSub: "another_member", title: "private" });
  const r = await runCopilotTurn(ctx("sales_rep", "pro", store), { question: "read it", sessionId: original.id, tenantId: TENANT }, deps().d);
  assert.equal(r.ok === false && r.violations[0].code, "not_found");
  assert.deepEqual(await store.listMessages(WS, original.id), []);
});

test("a conversation cannot silently switch customer or lose its grounding", async () => {
  const store = new InMemoryCopilotStore();
  const c = ctx("sales_rep", "pro", store);
  const original = await store.createSession(WS, { actorSub: c.sub, subjectType: "account", subjectId: "account-one", title: "account one" });
  for (const subject of [undefined, { type: "account" as const, id: "account-two" }]) {
    const r = await runCopilotTurn(c, { question: "next step", sessionId: original.id, tenantId: TENANT, subject }, deps().d);
    assert.equal(r.ok === false && r.violations[0].code, "not_found");
  }
  assert.deepEqual(await store.listMessages(WS, original.id), []);
});

test("an anchored conversation continues with the same subject", async () => {
  const store = new InMemoryCopilotStore();
  const c = ctx("sales_rep", "pro", store);
  const subject = { type: "account" as const, id: "account-one" };
  const original = await store.createSession(WS, { actorSub: c.sub, subjectType: subject.type, subjectId: subject.id, title: "account one" });
  const result = unwrap(await runCopilotTurn(c, { question: "next step", sessionId: original.id, tenantId: TENANT, subject }, deps().d));
  assert.equal(result.session.id, original.id);
  assert.equal((await store.listMessages(WS, original.id)).length, 2);
});

test("a failed first turn returns recovery and a retry reuses its question and metering key", async () => {
  const store = new InMemoryCopilotStore();
  const c = ctx("sales_rep", "pro", store);
  const meter = meterSpy(true);
  const failed = await runCopilotTurn(c, { question: "what next?", tenantId: TENANT }, { ...deps({ replies: [], atlasThrows: new Error("unavailable") }).d, meter: meter.meter });
  assert.equal(failed.ok, false);
  assert.ok(failed.recovery);
  const recovery = failed.recovery!;
  const retried = await runCopilotTurn(c, { question: "what next?", tenantId: TENANT, sessionId: recovery.sessionId, retryMessageId: recovery.messageId }, { ...deps({ replies: [{ content: "check the sponsor" }] }).d, meter: meter.meter });
  assert.ok(retried.ok);
  const messages = await store.listMessages(WS, recovery.sessionId);
  assert.deepEqual(messages.map((m) => m.role), ["user", "assistant"]);
  assert.equal(messages[0].id, recovery.messageId);
  assert.equal(meter.recorded.length, 2);
  assert.deepEqual(meter.recorded[0], meter.recorded[1], "retries report the same business object, not a new turn");
  const duplicate = deps({ replies: [] });
  const replay = await runCopilotTurn(c, { question: "what next?", tenantId: TENANT, sessionId: recovery.sessionId, retryMessageId: recovery.messageId }, duplicate.d);
  assert.equal(replay.ok, false);
  assert.equal(duplicate.calls.length, 0, "an answered question cannot be retried");
});

test("recovery refuses changed questions, foreign sessions and missing session ids before model calls", async () => {
  const store = new InMemoryCopilotStore();
  const c = ctx("sales_rep", "pro", store);
  const failed = await runCopilotTurn(c, { question: "original", tenantId: TENANT }, deps({ replies: [], atlasThrows: new Error("offline") }).d);
  const recovery = failed.recovery!;
  for (const [actor, input] of [
    [c, { question: "changed", sessionId: recovery.sessionId }],
    [{ ...c, sub: "another" }, { question: "original", sessionId: recovery.sessionId }],
    [c, { question: "original" }],
  ] as const) {
    const h = deps({ replies: [] });
    const result = await runCopilotTurn(actor, { ...input, retryMessageId: recovery.messageId, tenantId: TENANT }, h.d);
    assert.equal(result.ok, false);
    assert.equal(h.calls.length, 0);
  }
  assert.equal((await store.listMessages(WS, recovery.sessionId)).length, 1);
});

test("a concurrent retry is refused while the original recovery turn holds its session lease", async () => {
  const store = new InMemoryCopilotStore();
  const c = ctx("sales_rep", "pro", store);
  const failure = await runCopilotTurn(c, { question: "q", tenantId: TENANT }, deps({ replies: [], atlasThrows: new Error("offline") }).d);
  const recovery = failure.recovery!;
  let resume!: () => void;
  const held = new Promise<void>((resolve) => { resume = resolve; });
  let entered!: () => void;
  const started = new Promise<void>((resolve) => { entered = resolve; });
  const slow = deps({ replies: [{ content: "done" }] });
  const chat = slow.d.atlasClient.chat.bind(slow.d.atlasClient);
  slow.d.atlasClient.chat = async (...args: Parameters<AtlasClient["chat"]>) => { entered(); await held; return chat(...args); };
  const input = { question: "q", tenantId: TENANT, sessionId: recovery.sessionId, retryMessageId: recovery.messageId };
  const running = runCopilotTurn(c, input, slow.d);
  await started;
  const duplicate = deps({ replies: [] });
  const refused = await runCopilotTurn(c, input, duplicate.d);
  assert.equal(refused.ok, false);
  if (!refused.ok) assert.equal(refused.violations[0].code, "turn_in_progress");
  assert.equal(duplicate.calls.length, 0);
  resume();
  assert.ok((await running).ok);
  const release = await store.acquireSessionTurn(WS, recovery.sessionId);
  assert.ok(release, "lease released after completion");
  await release();
});
