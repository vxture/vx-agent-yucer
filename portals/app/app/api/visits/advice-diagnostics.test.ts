import assert from "node:assert/strict";
import { test } from "node:test";
import { AtlasError } from "../../agent/atlas/errors";
import { LoginStateUnavailableError } from "../../auth/lib/login-state";
import { visitAdviceDiagnostics, type VisitAdviceDiagnostic } from "./advice-diagnostics";

const PRIVATE = "PRIVATE-TOKEN-URL-USER-AND-BUSINESS-TEXT";
function capture() {
  const rows: VisitAdviceDiagnostic[] = [];
  const diagnostic = visitAdviceDiagnostics((label, row) => { assert.equal(label, "[visit-advice] refused"); rows.push(row); });
  return { diagnostic, rows };
}
function safe(row: VisitAdviceDiagnostic) {
  assert.match(row.correlation, /^[0-9a-f-]{36}$/);
  assert.ok(Number.isFinite(row.elapsedMs) && row.elapsedMs >= 0);
  assert.doesNotMatch(JSON.stringify(row), new RegExp(PRIVATE));
  assert.ok(Object.keys(row).every(key => ["stage", "elapsedMs", "correlation", "errorKind", "prismaCode", "refusalCode"].includes(key)));
}

test("exception diagnostics allow only fixed classifications and bounded Prisma codes", () => {
  const cases: [unknown, string, string?][] = [
    [new LoginStateUnavailableError(), "authorization"],
    [new AtlasError({ code: PRIVATE, status: 503, message: PRIVATE, raw: PRIVATE, requestId: PRIVATE }), "model"],
    [Object.assign(Error(PRIVATE), { code: "P2024", meta: { token: PRIVATE }, cause: Error(PRIVATE) }), "database", "P2024"],
    [new TypeError(PRIVATE), "type"], [new SyntaxError(PRIVATE), "syntax"], [new RangeError(PRIVATE), "range"],
    [Object.assign(Error(PRIVATE), { name: PRIVATE, code: PRIVATE }), "unexpected"],
    [{ code: `P2024-${PRIVATE}` }, "unexpected"], [PRIVATE, "unexpected"], [null, "unexpected"],
  ];
  for (const [error, kind, code] of cases) {
    const { diagnostic, rows } = capture(); diagnostic.stage("reports"); diagnostic.exception(error);
    assert.equal(rows.length, 1); const row = rows[0]!; safe(row);
    assert.equal(row.stage, "reports"); assert.equal(row.errorKind, kind); assert.equal(row.prismaCode, code);
  }
});

test("hostile exception getters and proxies cannot break the safe error path", () => {
  for (const error of [Object.defineProperty({}, "code", { get() { throw Error(PRIVATE); } }), new Proxy({}, { getPrototypeOf() { throw Error(PRIVATE); } })]) {
    const { diagnostic, rows } = capture(); diagnostic.exception(error);
    safe(rows[0]!); assert.equal(rows[0]!.errorKind, "unexpected");
  }
  assert.doesNotThrow(() => visitAdviceDiagnostics(() => { throw Error(PRIVATE); }).exception(Error(PRIVATE)));
});

test("domain refusals use a finite code allowlist and a fresh unrelated request correlation", () => {
  const { diagnostic, rows } = capture(); diagnostic.stage("generate");
  for (const code of ["visit_advice_invalid_citation", "atlas_DEADLINE_EXCEEDED", PRIVATE, `visit_advice_${PRIVATE}`, { code: PRIVATE }]) diagnostic.refused(code);
  assert.deepEqual(rows.map(row => row.refusalCode), ["visit_advice_invalid_citation", "atlas_DEADLINE_EXCEEDED", "other", "other", "other"]);
  rows.forEach(safe); assert.equal(new Set(rows.map(row => row.correlation)).size, 1);
  const next = capture(); next.diagnostic.exception(Error(PRIVATE));
  assert.notEqual(next.rows[0]!.correlation, rows[0]!.correlation);
});
