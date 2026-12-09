export const EXECUTION_DIAGNOSTIC_HEADERS = {
  stage: "x-yucer-execution-stage",
  kind: "x-yucer-execution-kind",
  correlation: "x-yucer-execution-correlation",
  elapsedMs: "x-yucer-execution-elapsed-ms",
  databaseCode: "x-yucer-execution-database-code",
} as const;
export const EXECUTION_STAGES = ["context", "read", "propose", "grant", "batch", "execute", "native_save", "continue", "revoke", "response"] as const;
export const EXECUTION_ERROR_KINDS = ["authorization", "database", "type", "syntax", "range", "unexpected"] as const;
export type ExecutionDiagnosticStage = typeof EXECUTION_STAGES[number];
export type ExecutionDiagnosticKind = typeof EXECUTION_ERROR_KINDS[number];
export interface ExecutionDiagnostic {
  serverStage: ExecutionDiagnosticStage;
  kind: ExecutionDiagnosticKind;
  correlation: string;
  elapsedMs: number;
  databaseCode?: string;
}
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
/** A fixed metadata projection only: never copy a body, URL or exception. */
export function readExecutionDiagnostic(headers: Headers): ExecutionDiagnostic | null {
  const stage = headers.get(EXECUTION_DIAGNOSTIC_HEADERS.stage);
  const kind = headers.get(EXECUTION_DIAGNOSTIC_HEADERS.kind);
  const correlation = headers.get(EXECUTION_DIAGNOSTIC_HEADERS.correlation);
  const duration = headers.get(EXECUTION_DIAGNOSTIC_HEADERS.elapsedMs);
  if (!EXECUTION_STAGES.includes(stage as ExecutionDiagnosticStage) || !EXECUTION_ERROR_KINDS.includes(kind as ExecutionDiagnosticKind) ||
    !correlation || !UUID.test(correlation) || !duration || !/^\d{1,6}$/.test(duration) || Number(duration) > 600000) return null;
  const databaseCode = headers.get(EXECUTION_DIAGNOSTIC_HEADERS.databaseCode);
  return { serverStage: stage as ExecutionDiagnosticStage, kind: kind as ExecutionDiagnosticKind, correlation, elapsedMs: Number(duration),
    ...(kind === "database" && databaseCode && /^P\d{4}$/.test(databaseCode) ? { databaseCode } : {}) };
}
export function executionFailureDiagnostic(response: Response) {
  return { stage: "http", status: response.status, ...(readExecutionDiagnostic(response.headers) ?? {}) };
}
