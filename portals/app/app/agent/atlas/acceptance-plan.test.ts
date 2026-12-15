/** @package @yucer/app @layer Domain @category test @author AI-Generated @date 2026-12-15 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { ACCEPTANCE_CASES, ACCEPTANCE_EXPIRES_AT, ACCEPTANCE_SCOPE, acceptanceAllowed, acceptanceBudget, acceptanceCase, acceptanceIdentity, acceptanceInput } from "./acceptance-plan";

test("acceptance requires the original identity and an unexpired window", () => {
  const current = Date.parse("2026-12-15T12:00:00Z");
  assert.equal(acceptanceAllowed(ACCEPTANCE_SCOPE, current), true);
  for (const key of ["tenantId", "workspaceId", "actorSub"] as const) {
    assert.equal(acceptanceAllowed({ ...ACCEPTANCE_SCOPE, [key]: "other" }, current), false);
  }
  for (const instant of [NaN, 0, ACCEPTANCE_EXPIRES_AT, ACCEPTANCE_EXPIRES_AT + 1]) {
    assert.equal(acceptanceAllowed(ACCEPTANCE_SCOPE, instant), false);
  }
});

test("caller cannot add a case, route, prompt or an unlimited token budget", () => {
  for (const value of [null, [], {}, "", "toString", "carry-1", "carry-2", "carry-3", "fallback ", { case: "fallback" }]) assert.equal(acceptanceCase(value), null);
  for (const value of ACCEPTANCE_CASES) {
    assert.equal(acceptanceCase(value), value);
    const request = acceptanceInput(value);
    assert.equal(request.maxTokens, 64);
    assert.equal(request.thinking, "off");
    assert.equal(request.messages.length, 1);
    assert.ok(request.inputBytes <= 128);
    assert.equal(request.endpointCode, value === "fallback" ? "chat/fast" : "chat/default");
  }
  const budget = acceptanceBudget();
  assert.equal(budget.modelRequests, 4);
  assert.equal(budget.maxProviderCandidates, 5);
  assert.equal(budget.maxOutputTokens, 320);
  assert.ok(budget.inputBytesAcrossCandidates <= 640);
  assert.equal(budget.backgroundModelRequests, 0);
  assert.equal(budget.businessWrites, 0);
});

test("all cases retain different stable logical and single-use request identities", () => {
  const ids = ACCEPTANCE_CASES.map(value => acceptanceIdentity(value));
  assert.equal(new Set(ids.map(value => value.logicalCallId)).size, 4);
  assert.equal(new Set(ids.map(value => value.requestId)).size, 4);
  for (const [i, value] of ids.entries()) {
    assert.deepEqual(value, acceptanceIdentity(ACCEPTANCE_CASES[i]));
    assert.match(value.logicalCallId, /^[a-f0-9]{64}$/);
    assert.match(value.requestId, /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-a[a-f0-9]{3}-[a-f0-9]{12}$/);
  }
});
