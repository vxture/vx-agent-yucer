import assert from "node:assert/strict";
import { test, mock } from "node:test";
import { LoginStateUnavailableError } from "../../../auth/lib/login-state";
import { executionDiagnostics } from "./execution-diagnostics";
import { readExecutionDiagnostic, EXECUTION_STAGES } from "../../../domains/copilot/lib/execution-diagnostic";
const PRIVATE = "PRIVATE-COOKIE-TOKEN-SQL-BODY-URL-BUSINESS-ID";

test("execution failures expose only fixed metadata across every await boundary", () => {
  for (const stage of EXECUTION_STAGES) {
    const diagnostic = executionDiagnostics(); diagnostic.stage(stage);
    const headers = diagnostic.headers(Object.assign(Error(PRIVATE), { code: "P2028", cause: PRIVATE, meta: { query: PRIVATE } }));
    const safe = readExecutionDiagnostic(new Headers(headers));
    assert.equal(safe?.serverStage, stage); assert.equal(safe?.kind, "database"); assert.equal(safe?.databaseCode, "P2028");
    assert.ok(safe && safe.elapsedMs >= 0); assert.match(safe!.correlation, /^[a-f0-9-]{36}$/);
    assert.doesNotMatch(JSON.stringify(headers), new RegExp(PRIVATE));
    assert.equal(Object.keys(headers).length, 5);
  }
});
test("authorization, type and unexpected errors never copy messages or arbitrary codes", () => {
  for (const [error, kind] of [
    [new LoginStateUnavailableError(), "authorization"], [new TypeError(PRIVATE), "type"],
    [new SyntaxError(PRIVATE), "syntax"], [new RangeError(PRIVATE), "range"],
    [new Error(PRIVATE), "unexpected"], [Object.assign(Error(PRIVATE), { code: `P2028-${PRIVATE}` }), "unexpected"],
    [PRIVATE, "unexpected"], [null, "unexpected"],
  ] as const) {
    const safe = readExecutionDiagnostic(new Headers(executionDiagnostics().headers(error)));
    assert.equal(safe?.kind, kind); assert.equal(safe?.databaseCode, undefined);
    assert.doesNotMatch(JSON.stringify(safe), new RegExp(PRIVATE));
  }
});
test("hostile getters and proxies cannot break the response diagnostic", () => {
  for (const error of [Object.defineProperty({}, "code", { get() { throw Error(PRIVATE); } }),
    new Proxy({}, { getPrototypeOf() { throw Error(PRIVATE); } })]) {
    const safe = readExecutionDiagnostic(new Headers(executionDiagnostics().headers(error)));
    assert.equal(safe?.kind, "unexpected"); assert.doesNotMatch(JSON.stringify(safe), new RegExp(PRIVATE));
  }
});
test("each request has a new independent correlation and bounded elapsed metadata", () => {
  const clock = mock.method(Date, "now", () => 1000);
  try {
    const first = executionDiagnostics(), second = executionDiagnostics();
    clock.mock.mockImplementation(() => 999999999);
    const a = readExecutionDiagnostic(new Headers(first.headers(Error(PRIVATE))));
    const b = readExecutionDiagnostic(new Headers(second.headers(Error(PRIVATE))));
    assert.equal(a?.elapsedMs, 600000); assert.notEqual(a?.correlation, b?.correlation);
    clock.mock.mockImplementation(() => -1000);
    assert.equal(readExecutionDiagnostic(new Headers(first.headers(null)))?.elapsedMs, 0);
  } finally { clock.mock.restore(); }
});
