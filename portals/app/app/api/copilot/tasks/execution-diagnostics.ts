import { randomUUID } from "node:crypto";
import { LoginStateUnavailableError } from "../../../auth/lib/login-state";
import { EXECUTION_DIAGNOSTIC_HEADERS, type ExecutionDiagnosticStage, type ExecutionDiagnosticKind } from "../../../domains/copilot/lib/execution-diagnostic";

function classify(error: unknown): { kind: ExecutionDiagnosticKind; databaseCode?: string } {
  try {
    if (error instanceof LoginStateUnavailableError) return { kind: "authorization" };
    const code: unknown = error && typeof error === "object" && "code" in error ? error.code : undefined;
    if (typeof code === "string" && /^P\d{4}$/.test(code)) return { kind: "database", databaseCode: code };
    if (error instanceof TypeError) return { kind: "type" };
    if (error instanceof SyntaxError) return { kind: "syntax" };
    if (error instanceof RangeError) return { kind: "range" };
  } catch { /* Hostile error getters must not replace the original safe refusal. */ }
  return { kind: "unexpected" };
}
/** Identify the failed await boundary without exposing request or error data. */
export function executionDiagnostics() {
  const correlation = randomUUID(), startedAt = Date.now();
  let stage: ExecutionDiagnosticStage = "context";
  return {
    stage(next: ExecutionDiagnosticStage) { stage = next; },
    headers(error: unknown) {
      const safe = classify(error);
      const elapsedMs = Math.max(0, Math.min(600000, Date.now() - startedAt));
      return {
        [EXECUTION_DIAGNOSTIC_HEADERS.stage]: stage,
        [EXECUTION_DIAGNOSTIC_HEADERS.kind]: safe.kind,
        [EXECUTION_DIAGNOSTIC_HEADERS.correlation]: correlation,
        [EXECUTION_DIAGNOSTIC_HEADERS.elapsedMs]: String(elapsedMs),
        ...(safe.databaseCode ? { [EXECUTION_DIAGNOSTIC_HEADERS.databaseCode]: safe.databaseCode } : {}),
      };
    },
  };
}
