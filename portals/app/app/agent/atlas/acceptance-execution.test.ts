/** @package @yucer/app @layer Domain @category test @author AI-Generated @date 2026-12-15 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { InMemoryTaskRunStore } from "../../domains/copilot/task-run-store";
import { ACCEPTANCE_SCOPE, acceptanceIdentity } from "./acceptance-plan";
import { executeAcceptanceCase, type AcceptanceExecutionDeps } from "./acceptance-execution";
import type { ChatResponse } from "./types";

const context = { workspaceId: ACCEPTANCE_SCOPE.workspaceId, tenantId: ACCEPTANCE_SCOPE.tenantId, subjectToken: "local-only" };
test("concurrent and later duplicate submissions dispatch exactly once", async () => {
  let calls = 0;
  const runs = new InMemoryTaskRunStore();
  const deps: AcceptanceExecutionDeps = { runs, context, checkCurrent: async () => {}, client: { chat: async () => {
    calls++;
    await new Promise(resolve => setTimeout(resolve, 10));
    return {} as ChatResponse;
  } } };
  await Promise.all([executeAcceptanceCase("transport-unknown", deps), executeAcceptanceCase("transport-unknown", deps)]);
  assert.equal((await executeAcceptanceCase("transport-unknown", deps)).reused, true);
  assert.equal(calls, 1);
});

test("unknown failures consume the request identity and cannot generate again", async () => {
  let calls = 0;
  const deps: AcceptanceExecutionDeps = { runs: new InMemoryTaskRunStore(), context, checkCurrent: async () => {}, client: { chat: async () => {
    calls++; throw new Error("lost outcome");
  } } };
  const first = await executeAcceptanceCase("transport-unknown", deps);
  assert.equal(first.run?.status, "failed");
  assert.equal((await executeAcceptanceCase("transport-unknown", deps)).reused, true);
  assert.equal(calls, 1);
});

test("later cases do not run while a previous request is missing or running", async () => {
  let calls = 0;
  const runs = new InMemoryTaskRunStore();
  const deps: AcceptanceExecutionDeps = { runs, context, checkCurrent: async () => {}, client: { chat: async () => { calls++; return {} as ChatResponse; } } };
  await assert.rejects(executeAcceptanceCase("fallback", deps), /previous_incomplete/);
  const previous = acceptanceIdentity("transport-unknown");
  await runs.open({ workspaceId: context.workspaceId, actorSub: ACCEPTANCE_SCOPE.actorSub }, ACCEPTANCE_SCOPE.taskId, previous.requestId, previous.questionHash);
  await assert.rejects(executeAcceptanceCase("fallback", deps), /previous_incomplete/);
  assert.equal(calls, 0);
});

test("current authorization is rechecked before acquiring a model request", async () => {
  const runs = new InMemoryTaskRunStore();
  const deps: AcceptanceExecutionDeps = { runs, context, checkCurrent: async () => { throw Error("revoked"); }, client: { chat: async () => { throw Error("must not dispatch"); } } };
  await assert.rejects(executeAcceptanceCase("transport-unknown", deps), /revoked/);
  const identity = acceptanceIdentity("transport-unknown");
  assert.equal(await runs.read({ workspaceId: context.workspaceId, actorSub: ACCEPTANCE_SCOPE.actorSub }, ACCEPTANCE_SCOPE.taskId, identity.requestId), null);
});
