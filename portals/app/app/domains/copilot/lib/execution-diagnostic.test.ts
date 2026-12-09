import assert from "node:assert/strict";
import { test } from "node:test";
import { readExecutionDiagnostic, executionFailureDiagnostic, EXECUTION_DIAGNOSTIC_HEADERS as KEY } from "./execution-diagnostic";
const correlation = "12345678-1234-4234-8234-123456789abc";
const privateText = "PRIVATE-COOKIE-URL-TASK-BODY";
const valid = { [KEY.stage]: "grant", [KEY.kind]: "database", [KEY.correlation]: correlation, [KEY.elapsedMs]: "25000", [KEY.databaseCode]: "P2028" };

test("failure metadata distinguishes the server phase without reading the response body", () => {
  const response = new Response(privateText, { status: 503, headers: { ...valid, "x-unknown": privateText } });
  assert.deepEqual(executionFailureDiagnostic(response), { stage: "http", status: 503, serverStage: "grant", kind: "database", correlation, elapsedMs: 25000, databaseCode: "P2028" });
  assert.equal(response.bodyUsed, false);
});
test("missing or untrusted headers retain only HTTP status", () => {
  for (const change of [{ [KEY.stage]: privateText }, { [KEY.kind]: privateText }, { [KEY.correlation]: privateText },
    { [KEY.elapsedMs]: "-1" }, { [KEY.elapsedMs]: "600001" }, { [KEY.elapsedMs]: "1.5" }, { [KEY.elapsedMs]: privateText }]) {
    const response = new Response(privateText, { status: 503, headers: { ...valid, ...change } });
    assert.equal(readExecutionDiagnostic(response.headers), null);
    assert.deepEqual(executionFailureDiagnostic(response), { stage: "http", status: 503 });
  }
  assert.deepEqual(executionFailureDiagnostic(new Response(null, { status: 502 })), { stage: "http", status: 502 });
});
test("database metadata is optional and cannot smuggle an exception or identity", () => {
  for (const change of [{ [KEY.databaseCode]: privateText }, { [KEY.databaseCode]: "P2028-extra" }, { [KEY.kind]: "unexpected" }]) {
    const safe = readExecutionDiagnostic(new Headers({ ...valid, ...change }));
    assert.equal(safe?.databaseCode, undefined); assert.doesNotMatch(JSON.stringify(safe), new RegExp(privateText));
  }
});
