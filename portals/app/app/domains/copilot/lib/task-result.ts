import { UUID } from "./task-contract";
export const TASK_RESULT_VERSION = "task-result/1";
export interface TaskResult {
  version: typeof TASK_RESULT_VERSION;
  title: string;
  messageId: string;
  turnId: string;
  text: string;
  excerpt: boolean;
  recordedBySub: string;
  recordedAt: string;
  status: "user_selected_analysis_reference";
}
export const TASK_REFERENCE_JSON_LIMIT = 10000;
/** Limit the persisted JSON, including escaped characters and provenance. */
export function createTaskResult(input: Omit<TaskResult, "version" | "text" | "excerpt" | "status"> & { text: string }): TaskResult | null {
  const { text, ...metadata } = input;
  const points = Array.from(text);
  let low = 0, high = 0, units = 0;
  while (high < points.length && units + points[high]!.length <= 8000) { units += points[high]!.length; high++; }
  const candidate = (count: number): TaskResult => ({ version: TASK_RESULT_VERSION, ...metadata,
    text: points.slice(0, count).join(""), excerpt: count < points.length, status: "user_selected_analysis_reference" });
  let best: TaskResult | null = null;
  while (low <= high) {
    const count = Math.floor((low + high) / 2), result = candidate(count);
    if (JSON.stringify(result).length <= TASK_REFERENCE_JSON_LIMIT) { best = result; low = count + 1; }
    else high = count - 1;
  }
  return best && readTaskResult(JSON.stringify(best)) ? best : null;
}
/** Explicitly selected analysis is reference material, never recorded facts. */
export function readTaskResult(text: string): TaskResult | null {
  if (text.length > TASK_REFERENCE_JSON_LIMIT) return null;
  try {
    const row = JSON.parse(text);
    return row && typeof row === "object" && !Array.isArray(row) &&
      Object.keys(row).every(key => ["version", "title", "messageId", "turnId", "text", "excerpt", "recordedBySub", "recordedAt", "status"].includes(key)) &&
      row.version === TASK_RESULT_VERSION && row.status === "user_selected_analysis_reference" &&
      typeof row.title === "string" && row.title.trim().length > 0 && row.title.length <= 100 &&
      typeof row.messageId === "string" && UUID.test(row.messageId) && typeof row.turnId === "string" && UUID.test(row.turnId) &&
      typeof row.text === "string" && row.text.trim().length > 0 && row.text.length <= 8000 && typeof row.excerpt === "boolean" &&
      typeof row.recordedBySub === "string" && row.recordedBySub.length > 0 && typeof row.recordedAt === "string" && Number.isFinite(Date.parse(row.recordedAt)) ? row : null;
  } catch { return null; }
}
