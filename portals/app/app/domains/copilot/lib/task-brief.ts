import { isTaskObject, type TaskObject } from "./task-contract";

export const TASK_BRIEF_KEY = "task-brief";
export const TASK_BRIEF_VERSION = "task-brief/1";
export interface TaskBriefItem { text: string; object: TaskObject | null }
/** A person's explicit task record, never a business save or execution grant. */
export interface TaskBrief {
  version: typeof TASK_BRIEF_VERSION;
  currentStep: string;
  decisions: TaskBriefItem[];
  remaining: TaskBriefItem[];
  confirmedBySub: string;
  confirmedAt: string;
}
function item(value: unknown): value is TaskBriefItem {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  return Object.keys(row).every(key => ["text", "object"].includes(key)) &&
    typeof row.text === "string" && row.text.trim().length > 0 && row.text.length <= 300 &&
    !/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(row.text) && (row.object === null || isTaskObject(row.object));
}
export function taskBriefInput(value: unknown): { currentStep: string; decisions: TaskBriefItem[]; remaining: TaskBriefItem[] } | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  if (Object.keys(row).some(key => !["currentStep", "decisions", "remaining"].includes(key)) ||
    typeof row.currentStep !== "string" || row.currentStep.length > 300 || /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(row.currentStep) ||
    !Array.isArray(row.decisions) || row.decisions.length > 10 || !row.decisions.every(item) ||
    !Array.isArray(row.remaining) || row.remaining.length > 10 || !row.remaining.every(item)) return null;
  return { currentStep: row.currentStep.trim(), decisions: row.decisions.map(entry => ({ ...entry, text: entry.text.trim() })),
    remaining: row.remaining.map(entry => ({ ...entry, text: entry.text.trim() })) };
}
export function readTaskBrief(text: string): TaskBrief | null {
  if (text.length > 10000) return null;
  try {
    const value = JSON.parse(text);
    if (!value || typeof value !== "object" || Array.isArray(value) ||
      Object.keys(value).some(key => !["version", "currentStep", "decisions", "remaining", "confirmedBySub", "confirmedAt"].includes(key)) ||
      value.version !== TASK_BRIEF_VERSION || typeof value.confirmedBySub !== "string" || !value.confirmedBySub ||
      typeof value.confirmedAt !== "string" || !Number.isFinite(Date.parse(value.confirmedAt))) return null;
    const input = taskBriefInput({ currentStep: value.currentStep, decisions: value.decisions, remaining: value.remaining });
    return input ? { version: TASK_BRIEF_VERSION, ...input, confirmedBySub: value.confirmedBySub, confirmedAt: value.confirmedAt } : null;
  } catch { return null; }
}
/** Form limits do not bound JSON escaping; reject before any persistence. */
export function serializeTaskBrief(value: TaskBrief): string | null {
  const text = JSON.stringify(value);
  return text.length <= 10000 && readTaskBrief(text) ? text : null;
}
