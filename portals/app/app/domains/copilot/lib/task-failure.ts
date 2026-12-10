export const TASK_FAILURE_STAGES = ["prepare", "model", "tool", "validate", "verify", "persist", "complete"] as const;
export const TASK_FAILURE_CATEGORIES = ["model", "authorization", "database", "unexpected", "rule"] as const;
export const TASK_ATLAS_FAILURE_CODES = ["LOCAL_DEADLINE", "BODY_TIMEOUT", "OUTPUT_BUDGET_EXHAUSTED", "CONTEXT_LENGTH_EXCEEDED",
  "DEADLINE_EXCEEDED", "PROVIDER_UNAVAILABLE", "RATE_LIMITED", "NOT_ENTITLED", "GRANT_DENIED",
  "QUOTA_EXCEEDED", "CHAT_MESSAGES_INVALID", "THINKING_MODE_UNSUPPORTED"] as const;
const SAFE_CODES = new Set<string>([...TASK_ATLAS_FAILURE_CODES, "OTHER", "TYPE_ERROR", "SYNTAX_ERROR", "RANGE_ERROR"]);
export const TASK_FAILURE_SOURCE_CLASSES = ["execution_deadline", "turn_budget", "task_refusal", "memory_refusal", "knowledge_refusal",
  "continuity_refusal", "lineage_refusal", "atlas", "login_state_unavailable", "type_error", "syntax_error", "range_error", "other"] as const;
export interface TaskFailureDiagnostic {
  stage: (typeof TASK_FAILURE_STAGES)[number];
  category: (typeof TASK_FAILURE_CATEGORIES)[number];
  code?: string;
  requestAborted?: boolean;
  deadlineExceeded?: boolean;
  sourceErrorClass?: (typeof TASK_FAILURE_SOURCE_CLASSES)[number];
  modelFinished: boolean;
  sourceCount: number;
  formCount: number;
  modelRequests: number;
  toolCalls: number;
}
export function validFailureCode(value: unknown): value is string {
  return typeof value === "string" && (SAFE_CODES.has(value) || /^P\d{4}$/.test(value));
}
export function validFailureSourceClass(value: unknown): value is NonNullable<TaskFailureDiagnostic["sourceErrorClass"]> {
  return typeof value === "string" && TASK_FAILURE_SOURCE_CLASSES.includes(value as NonNullable<TaskFailureDiagnostic["sourceErrorClass"]>);
}

export function validFailureDiagnostic(value: unknown): value is TaskFailureDiagnostic {
  if (!value || typeof value !== "object") return false;
  const v = value as TaskFailureDiagnostic;
  return Object.keys(v).every(k => ["stage", "category", "code", "requestAborted", "deadlineExceeded", "sourceErrorClass", "modelFinished", "sourceCount", "formCount", "modelRequests", "toolCalls"].includes(k)) &&
    TASK_FAILURE_STAGES.includes(v.stage) && TASK_FAILURE_CATEGORIES.includes(v.category) &&
    (v.code === undefined || validFailureCode(v.code)) && typeof v.modelFinished === "boolean" &&
    (v.requestAborted === undefined || typeof v.requestAborted === "boolean") &&
    (v.deadlineExceeded === undefined || typeof v.deadlineExceeded === "boolean") &&
    (v.sourceErrorClass === undefined || validFailureSourceClass(v.sourceErrorClass)) &&
    [v.sourceCount, v.formCount, v.modelRequests, v.toolCalls].every(n => Number.isSafeInteger(n) && n >= 0);
}
