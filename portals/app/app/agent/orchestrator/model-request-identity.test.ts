import assert from "node:assert/strict";
import { test } from "node:test";
import { AtlasClient, type AtlasContext } from "../atlas/client";
import type { ChatRequest, ChatResponse, ToolDefinition } from "../atlas/types";
import type { RunosClient } from "../runos/client";
import { runTurn, type TurnInput } from "./turn";

const ROOT = "11111111-1111-4111-8111-111111111111";
const INNER_ROOT = "22222222-2222-4222-8222-222222222222";
const CONTEXT: AtlasContext = {
  workspaceId: "workspace-fixture", tenantId: "tenant-fixture", requestId: ROOT,
  taskId: "outer-task", applicationId: "outer-session", featureId: "copilot.chat", businessId: "outer-question",
};
const TOOL: ToolDefinition = { name: "read_fixture", description: "Read local test facts", parameters: { type: "object", properties: {} } };
const FORMAL: ToolDefinition = { name: "formal_analysis", description: "Read a formal local analysis", parameters: { type: "object", properties: {} } };
type Reply = Partial<ChatResponse["message"]>;
type Observed = { body: ChatRequest; ordinal: number };

/** Exercise the production body builder without a socket, credential or model.
 * This ledger deliberately models C3's first-receipt uniqueness semantics. */
function fixture(reply: (call: Observed) => Reply | Response = () => ({ content: "Reviewed answer" }), lifecycle?: "pre_dispatch" | "dispatched") {
  const calls: Observed[] = [], sleeps: number[] = [], ledger = new Map<string, number>();
  const client = new AtlasClient({ baseUrl: "http://atlas.invalid", enabled: true, timeoutMs: 5000, maxRetries: 1 }, {
    mintToken: async request => ({ accessToken: "local-test-ticket", expiresAt: 0, audience: request.audience, mode: request.mode }),
    sleep: async ms => { sleeps.push(ms); },
    fetchImpl: async (url, init) => {
      if (new URL(url).pathname === "/v1/calls/lifecycle") {
        assert.ok(lifecycle, "only the explicit tracked fixture may expose lifecycle facts");
        assert.equal(init.method, "GET"); assert.equal(init.body, undefined);
        const query = new URL(url).searchParams;
        return Response.json({ taskId: query.get("taskId"), requestId: query.get("requestId"), transportAttemptId: query.get("transportAttemptId"),
          state: "failed", sequence: lifecycle === "pre_dispatch" ? 1 : 2, finishedAt: new Date().toISOString(),
          events: [{ phase: "received", sequence: 1 }, ...(lifecycle === "dispatched" ? [{ phase: "provider_dispatch", sequence: 2 }] : [])] });
      }
      assert.equal(url, "http://atlas.invalid/v1/chat");
      const body = JSON.parse(String(init.body)) as ChatRequest;
      const call = { body, ordinal: calls.length + 1 }; calls.push(call);
      // Atlas's primary candidate is attempt zero on each HTTP request. C3
      // replays the first receipt rather than adding a second row for this key.
      const key = JSON.stringify([CONTEXT.workspaceId, "yucer", body.requestId, 0]);
      const message = reply(call);
      if (!(message instanceof Response) && !ledger.has(key)) ledger.set(key, 3);
      return message instanceof Response ? message : Response.json({ id: `fixture-${call.ordinal}`, modelCode: "fixture-model",
        message: { role: "assistant", content: "", ...message }, usage: { promptTokens: 1, completionTokens: 2, totalTokens: 3 }, latencyMs: 1 });
    },
  });
  return { calls, sleeps, ledger, deps: { atlasClient: client, runosClient: {} as RunosClient } };
}
function input(context: AtlasContext = CONTEXT): TurnInput {
  return { question: "Use only the injected local fixture", prompt: { productName: "Yucer", permissions: [], features: [] },
    atlas: context, runos: { workspaceId: context.workspaceId, tenantId: context.tenantId, taskId: context.taskId },
    draftOnly: true, snapshotOnly: true };
}
const ids = (calls: Observed[]) => calls.map(call => call.body.requestId);
function boundedIds(calls: Observed[]) {
  for (const id of ids(calls)) assert.ok(typeof id === "string" && /^[a-f0-9]{64}$/.test(id), "each logical model request has a bounded SHA-256 identity");
}
function metadata(calls: Observed[], expected: AtlasContext) {
  for (const { body } of calls) for (const key of ["taskId", "businessId", "applicationId", "featureId"] as const)
    assert.equal(body[key], expected[key], `${key} retains its business grouping`);
}
async function correction(root: string) {
  const f = fixture(), context = { ...CONTEXT, requestId: root }; let reviews = 0;
  const result = await runTurn({ ...input(context), reviewAnswer: answer => ++reviews === 1 ? { answer, feedback: "Correct the structured result once" } : { answer } }, f.deps);
  return { ...f, result };
}

test("a correction's separate logical model calls both reach the C3 ledger while retaining turn metadata", async () => {
  const f = await correction(ROOT);
  assert.equal(f.calls.length, 2); boundedIds(f.calls); metadata(f.calls, CONTEXT);
  assert.equal(new Set(ids(f.calls)).size, 2, "different model messages cannot replay the first C3 receipt");
  assert.equal(f.ledger.size, 2); assert.equal(f.result.totalTokens, 6);
  assert.equal([...f.ledger.values()].reduce((sum, tokens) => sum + tokens, 0), f.result.totalTokens);
});

test("one logical chat's proven pre-dispatch retry retains identity and only its served call reaches the local ledger", async () => {
  const f = fixture(call => call.ordinal === 1
    ? Response.json({ code: "PROVIDER_UNAVAILABLE", message: "fixture retry", retryable: true }, { status: 503 }) : { content: "Recovered answer" }, "pre_dispatch");
  const result = await runTurn(input({ ...CONTEXT, subjectToken: "fixture-subject", observeTransport: async () => {} }), f.deps);
  assert.equal(f.calls.length, 2); assert.deepEqual(f.sleeps, [250]); boundedIds(f.calls); metadata(f.calls, CONTEXT);
  assert.equal(ids(f.calls)[0], ids(f.calls)[1]); assert.equal(f.ledger.size, 1); assert.equal(result.totalTokens, 3);
});

for (const observed of [false, true]) test(`the real orchestrator never repeats an uncertain/dispatched logical call (observed=${observed})`, async () => {
  const f = fixture(() => Response.json({ code: "PROVIDER_UNAVAILABLE", message: "uncertain supplier outcome", retryable: true }, { status: 503 }), observed ? "dispatched" : undefined);
  const ctx = observed ? { ...CONTEXT, subjectToken: "fixture-subject", observeTransport: async () => {} } : CONTEXT;
  await assert.rejects(runTurn(input(ctx), f.deps), /uncertain supplier outcome/);
  assert.equal(f.calls.length, 1); assert.deepEqual(f.sleeps, []);
  boundedIds(f.calls); metadata(f.calls, CONTEXT);
  assert.equal(f.ledger.size, 0, "this synthetic error reports no served usage; it cannot prove real provider cost");
});

test("tool rounds and the final budget-closing model call each have a distinct metering identity", async () => {
  const f = fixture(call => call.ordinal < 3 ? { toolCalls: [{ id: `read-${call.ordinal}`, name: TOOL.name, arguments: {} }] } : { content: "Known facts only" });
  let tools = 0;
  const result = await runTurn({ ...input(), draftOnly: false, snapshotOnly: false, deferCapabilities: true, maxToolRounds: 1,
    localTools: { definitions: [TOOL], invoke: async () => { tools++; return { fact: "Local read completed" }; } } }, f.deps);
  assert.equal(tools, 1); assert.equal(f.calls.length, 3); assert.equal(result.truncated, true);
  assert.equal(f.calls[2]!.body.tools, undefined); metadata(f.calls, CONTEXT); boundedIds(f.calls);
  assert.equal(new Set(ids(f.calls)).size, 3); assert.equal(f.ledger.size, 3); assert.equal(result.totalTokens, 9);
});

test("the same root and logical order are reproducible while other and arbitrary-length roots remain independent and bounded", async () => {
  const first = await correction(ROOT), repeated = await correction(ROOT), other = await correction(INNER_ROOT);
  assert.deepEqual(ids(first.calls), ids(repeated.calls));
  for (const id of ids(other.calls)) assert.equal(ids(first.calls).includes(id), false);
  const longRoot = `legacy:${"\u8de8\u57df".repeat(100)}:${"x".repeat(256)}`;
  const long = await correction(longRoot), again = await correction(longRoot);
  boundedIds(long.calls); assert.equal(new Set(ids(long.calls)).size, 2); assert.deepEqual(ids(long.calls), ids(again.calls));
  const absent = fixture(), absentInput = input({ ...CONTEXT, requestId: undefined });
  await runTurn(absentInput, absent.deps); boundedIds(absent.calls);
  const independent = fixture(); await runTurn(absentInput, independent.deps); boundedIds(independent.calls);
  assert.notEqual(ids(absent.calls)[0], ids(independent.calls)[0], "legacy callers without roots cannot share a receipt across independent turns");
});

test("ranking and route reads retain the root and do not consume a logical chat ordinal or budget request", async () => {
  const baseline = await correction(ROOT), f = fixture();
  const ranked: AtlasContext[] = [], routed: AtlasContext[] = [], progress: number[] = [];
  f.deps.atlasClient.rerank = async (_query, _candidates, context) => { ranked.push(context); return new Map(); };
  f.deps.atlasClient.routeFor = async (_profile, context) => { routed.push(context); return null; };
  const value = input(); let reviews = 0;
  const result = await runTurn({ ...value, totalBudget: { deadlineMs: 10000, maxTokens: 40000, maxCalls: 3 },
    prompt: { ...value.prompt, evidence: { accountName: "Fixture", keep: 1, omittedNotes: 0, promises: [], daysSinceContact: 1,
      notes: Array.from({ length: 8 }, (_, index) => ({ id: `note-${index}`, channel: "visit", occurredAt: new Date(0), actorSub: "fixture", rawNote: `Local fact ${index}` })) } },
    onProgress: row => progress.push(row.modelRequests),
    reviewAnswer: answer => ++reviews === 1 ? { answer, feedback: "Correct the structured result once" } : { answer },
  }, f.deps);
  assert.equal(ranked.length, 1); assert.equal(routed.length, 1);
  for (const context of [...ranked, ...routed]) { assert.equal(context.requestId, ROOT); assert.equal(context.taskId, CONTEXT.taskId); }
  assert.deepEqual(ids(f.calls), ids(baseline.calls)); boundedIds(f.calls); metadata(f.calls, CONTEXT);
  assert.equal(progress.at(-1), 2); assert.equal(result.modelUsage!.length, 2); assert.equal(result.totalTokens, 6);
});

test("formal nested correction keeps its own roots and metadata across the parent's two model calls", async () => {
  const inner: AtlasContext = { ...CONTEXT, requestId: INNER_ROOT, taskId: "formal-task", applicationId: "formal-run", businessId: "formal-run", featureId: "account.visit.review" };
  let outerCalls = 0;
  const f = fixture(call => call.body.applicationId === CONTEXT.applicationId && ++outerCalls === 1
    ? { toolCalls: [{ id: "formal-read", name: FORMAL.name, arguments: {} }] } : { content: "Verified formal result" });
  const result = await runTurn({ ...input(), draftOnly: false, snapshotOnly: false, deferCapabilities: true,
    totalBudget: { deadlineMs: 10000, maxTokens: 40000, maxCalls: 5 },
    localTools: { definitions: [FORMAL], invoke: async (_name, _args, _evidence, nested) => {
      assert.ok(nested); let reviews = 0;
      const formal = await runTurn({ ...input(inner), reviewAnswer: answer => ++reviews === 1 ? { answer, feedback: "Correct the formal JSON once" } : { answer } }, nested);
      return { report: formal.answer };
    } },
  }, f.deps);
  assert.equal(f.calls.length, 4); assert.equal(f.ledger.size, 4); assert.equal(new Set(ids(f.calls)).size, 4); boundedIds(f.calls);
  const outer = f.calls.filter(call => call.body.applicationId === CONTEXT.applicationId), formal = f.calls.filter(call => call.body.applicationId === inner.applicationId);
  assert.equal(outer.length, 2); assert.equal(formal.length, 2); metadata(outer, CONTEXT); metadata(formal, inner);
  assert.equal(result.totalTokens, 12); assert.equal(result.modelUsage!.length, 4);
  const standalone = fixture(); let reviews = 0;
  await runTurn({ ...input(inner), reviewAnswer: answer => ++reviews === 1 ? { answer, feedback: "Correct the formal JSON once" } : { answer } }, standalone.deps);
  assert.deepEqual(ids(formal), ids(standalone.calls), "the parent's accounting proxy cannot rename the formal call identities");
});
