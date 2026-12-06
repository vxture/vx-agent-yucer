import { createHash } from "node:crypto";
import { isTaskObject, UUID, type TaskObject, type TaskSource } from "./task-contract";
import type { TaskDraft } from "../task-store";

export const TASK_INHERITANCE_VERSION = "task-inheritance/1";
export const TASK_INHERITANCE_KEY = "task-inheritance";
const MANIFEST_LIMIT = 32768;
export interface TaskInheritanceSelection {
  draftId: string;
  key: string;
  revision: number;
  hash: string;
}
/** Owner-only provenance, never an execution grant or a new business fact. */
export interface TaskInheritance {
  version: typeof TASK_INHERITANCE_VERSION;
  mode: "selected" | "fresh_sources";
  parentTaskId: string;
  parentRevision: number;
  selection: TaskInheritanceSelection[];
  sources: TaskSource[];
  selectedTargets: TaskObject[];
}
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const keys = (v: Record<string, unknown>, allowed: string[]) => Object.keys(v).every(key => allowed.includes(key));
const revision = (v: unknown): v is number => Number.isSafeInteger(v) && Number(v) > 0;
const draftKey = (v: unknown): v is string => typeof v === "string" && /^[a-zA-Z0-9_-]{1,64}$/.test(v);
const fingerprint = (text: string) => createHash("sha256").update(text).digest("hex");

function normalized(value: unknown): TaskInheritance | null {
  if (!object(value) || !keys(value, ["version", "mode", "parentTaskId", "parentRevision", "selection", "sources", "selectedTargets"]) ||
      value.version !== TASK_INHERITANCE_VERSION || typeof value.parentTaskId !== "string" || !UUID.test(value.parentTaskId) || !revision(value.parentRevision) ||
      value.mode !== undefined && value.mode !== "selected" && value.mode !== "fresh_sources" ||
      !Array.isArray(value.selection) || value.selection.length > 19 || !Array.isArray(value.sources) || value.sources.length > 100 ||
      !Array.isArray(value.selectedTargets) || value.selectedTargets.length > 20) return null;
  const mode = value.mode ?? "selected";
  if (mode === "fresh_sources" && value.selection.length) return null;
  const selection: TaskInheritanceSelection[] = [];
  for (const item of value.selection) {
    if (!object(item) || !keys(item, ["draftId", "key", "revision", "hash"]) || typeof item.draftId !== "string" || !UUID.test(item.draftId) ||
        !draftKey(item.key) || item.key === TASK_INHERITANCE_KEY || !revision(item.revision) || typeof item.hash !== "string" || !/^[a-f0-9]{64}$/.test(item.hash) ||
        selection.some(old => old.draftId === String(item.draftId).toLowerCase() || old.key === item.key)) return null;
    selection.push({ draftId: item.draftId.toLowerCase(), key: item.key, revision: item.revision, hash: item.hash });
  }
  const sources: TaskSource[] = [];
  for (const item of value.sources) {
    if (!object(item) || !keys(item, ["kind", "id", "version"]) || !isTaskObject({ kind: item.kind, id: item.id }) ||
        typeof item.version !== "string" || !item.version || item.version.length > 512 ||
        sources.some(old => old.kind === item.kind && old.id === String(item.id).toLowerCase())) return null;
    sources.push({ kind: item.kind as TaskSource["kind"], id: String(item.id).toLowerCase(), version: item.version });
  }
  const selectedTargets: TaskObject[] = [];
  for (const item of value.selectedTargets) {
    if (!isTaskObject(item) || selectedTargets.some(old => old.kind === item.kind && old.id === item.id.toLowerCase())) return null;
    selectedTargets.push({ kind: item.kind, id: item.id.toLowerCase() });
  }
  // Fresh phases carry only the exact newly selected target snapshots. They
  // must not import an unrelated source from the parent's historical closure.
  if (mode === "fresh_sources" && (sources.length !== selectedTargets.length ||
    selectedTargets.some(target => !sources.some(source => source.kind === target.kind && source.id === target.id)))) return null;
  return { version: TASK_INHERITANCE_VERSION, mode, parentTaskId: value.parentTaskId.toLowerCase(), parentRevision: value.parentRevision,
    selection: selection.sort((a, b) => a.key.localeCompare(b.key, "en")),
    sources: sources.sort((a, b) => `${a.kind}:${a.id}`.localeCompare(`${b.kind}:${b.id}`, "en")),
    selectedTargets: selectedTargets.sort((a, b) => `${a.kind}:${a.id}`.localeCompare(`${b.kind}:${b.id}`, "en")) };
}

export function serializeTaskInheritance(value: TaskInheritance): string {
  const result = normalized(value);
  if (!result) throw Error("invalid_task_inheritance");
  const text = JSON.stringify(result);
  if (text.length > MANIFEST_LIMIT) throw Error("invalid_task_inheritance");
  return text;
}
export function readTaskInheritance(text: string): TaskInheritance | null {
  if (text.length > MANIFEST_LIMIT) return null;
  try { return normalized(JSON.parse(text)); } catch { return null; }
}
export function taskDraftInheritanceIdentity(draft: Pick<TaskDraft, "id" | "key" | "revision" | "text">): TaskInheritanceSelection {
  return { draftId: draft.id.toLowerCase(), key: draft.key, revision: draft.revision, hash: fingerprint(draft.text) };
}
export function inheritanceSelectionMatches(draft: Pick<TaskDraft, "id" | "key" | "revision" | "text">, selection: TaskInheritanceSelection): boolean {
  const live = taskDraftInheritanceIdentity(draft);
  return live.draftId === selection.draftId.toLowerCase() && live.key === selection.key && live.revision === selection.revision && live.hash === selection.hash;
}
