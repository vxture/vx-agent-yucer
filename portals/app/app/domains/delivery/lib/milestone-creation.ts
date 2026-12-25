import { readAssistantFields } from "../../shared/assistant-fields";
import { validCloseDate } from "../../pipeline/lib/opportunity-draft";
import type { MilestoneDraft } from "./milestone";

export interface MilestoneCreationValues { projectId: string; projectRef: string; name: string; sequence: string; dueAt: string }
export type MilestoneCreationField = keyof MilestoneCreationValues;
export interface MilestoneChoice { id: string; name: string; projectNo: string; nextSequence: number }
export interface MilestoneCreationInput { text: string; values: MilestoneCreationValues; manualFields?: readonly MilestoneCreationField[] }
export type MilestoneCreationResult = { ok: true; patch: Partial<MilestoneCreationValues>; partial?: boolean } | { ok: false; error: string };
export const emptyMilestoneCreation: MilestoneCreationValues = { projectId: "", projectRef: "", name: "", sequence: "", dueAt: "" };
const labels = {
  projectRef: "\u6240\u5c5e\u9879\u76ee|\u9879\u76ee\u540d\u79f0|\u9879\u76ee\u7f16\u53f7|\u9879\u76ee|project",
  name: "\u91cc\u7a0b\u7891\u540d\u79f0|\u540d\u79f0|milestone name|name",
  sequence: "\u5e8f\u53f7|sequence",
  dueAt: "\u8ba1\u5212\u65e5\u671f|\u8ba1\u5212\u5b8c\u6210\u65e5\u671f|\u622a\u6b62\u65e5\u671f|\u5230\u671f\u65e5\u671f|\u65e5\u671f|due date|due",
} as const;
type Supplied = keyof typeof labels;
const keys = Object.keys(labels) as Supplied[];
const normalize = (value: string) => value.normalize("NFKC").trim();
const verbs = "\u65b0\u589e|\u65b0\u5efa|\u521b\u5efa|\u589e\u52a0|\u6dfb\u52a0|\u767b\u8bb0|\u5f55\u5165";
const command = new RegExp(String.raw`(?:${verbs})(?:\u4e00[\u4e2a\u9879])?\u91cc\u7a0b\u7891`);
export function isMilestoneCreation(text: string) {
  if (!text.trim() || text.length > 4000 || /\u4e0d\u8981|\u4e0d\u7528|\u65e0\u9700|\u5982\u4f55|\u600e\u4e48|\u662f\u5426|\u6279\u91cf|\u591a\u4e2a|don't|do not|\b(?:how|whether|bulk)\b/i.test(text)) return false;
  return command.test(text) || /\b(?:create|add|new|register)\s+(?:an?\s+)?milestone\b/i.test(text);
}
function supplied(key: Supplied, raw: string): string | undefined {
  const value = normalize(raw);
  if (!value) return;
  if (key === "sequence") return /^\d+$/.test(value) && Number(value) <= 2147483647 ? String(Number(value)) : undefined;
  if (key !== "dueAt") return value;
  const match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(value.replace(/[\u5e74\u6708]/g, "-").replace(/\u65e5$/, "").replaceAll("/", "-"));
  if (!match) return;
  const date = `${match[1]}-${match[2]!.padStart(2, "0")}-${match[3]!.padStart(2, "0")}`;
  return validCloseDate(date) ? date : undefined;
}
export function milestoneDraftFromInput(text: string) {
  const input = normalize(text), patch: Partial<MilestoneCreationValues> = {}, consumed: string[] = [];
  const matches = [...input.matchAll(new RegExp(String.raw`(?:^|[\s,;])(${Object.values(labels).join("|")})\s*:\s*`, "gi"))];
  for (const [index, match] of matches.entries()) {
    const key = keys.find(k => new RegExp(`^(?:${labels[k]})$`, "i").test(match[1]!));
    if (!key) continue;
    const raw = input.slice(match.index! + match[0].length, matches[index + 1]?.index ?? input.length).split(/[;\n]/, 1)[0]!.trim();
    const value = supplied(key, raw);
    if (value !== undefined) patch[key] = value;
    consumed.push(input.slice(match.index!, match.index! + match[0].length + raw.length));
  }
  const rest = consumed.reduce((value, part) => value.replace(part, ""), input).replace(command, "")
    .replace(/\u8bf7|\u5e2e\u6211|\u7ed9\u6211|\u6211\u8981|\u6211\u60f3/g, "")
    .replace(/\b(?:create|add|new|register|a|an|milestone)\b/gi, "").replace(/[\s\p{P}]/gu, "");
  return { patch, literalOnly: !rest && (!!Object.keys(patch).length || isMilestoneCreation(text)) };
}
function held(key: MilestoneCreationField, edited: ReadonlySet<MilestoneCreationField>) {
  return edited.has(key) || key === "projectRef" && (edited.has("projectId") || edited.has("sequence"));
}
function sequenceSupplied(value: string, text: string) {
  if (milestoneDraftFromInput(text).patch.sequence === value) return true;
  return new RegExp(String.raw`(?:\u5e8f\u53f7|\u7b2c|\bsequence\s+)\s*${value}(?!\d)`, "i").test(normalize(text));
}
export function milestoneSuggestionPatch(answer: string, text: string, manual: readonly MilestoneCreationField[] = []) {
  const fields = readAssistantFields(answer)?.fields, patch: Partial<MilestoneCreationValues> = {};
  if (!fields) return patch;
  const edited = new Set(Array.isArray(manual) ? manual : []), source = normalize(text);
  for (const key of keys) {
    const raw = fields[key];
    if (held(key, edited) || typeof raw !== "string" || !raw.trim() || raw.length > 255 || !source.includes(normalize(raw))) continue;
    const value = supplied(key, raw);
    if (key === "sequence" && value !== undefined && !sequenceSupplied(value, text)) continue;
    if (value !== undefined) patch[key] = value;
  }
  return patch;
}
export function mergeMilestoneSuggestions(current: MilestoneCreationValues, patch: Partial<MilestoneCreationValues>, edited: ReadonlySet<MilestoneCreationField>, projects: readonly MilestoneChoice[]) {
  const next = { ...current };
  for (const key of keys) if (!held(key, edited) && typeof patch[key] === "string") next[key] = patch[key]!;
  if (patch.projectRef !== undefined && !held("projectRef", edited)) {
    const ref = normalize(next.projectRef).toLowerCase();
    const rows = projects.filter(p => [p.name, p.projectNo].some(value => normalize(value).toLowerCase() === ref));
    next.projectId = rows.length === 1 ? rows[0]!.id : "";
  }
  if (!edited.has("sequence") && patch.sequence === undefined && (next.projectId !== current.projectId || !next.sequence)) {
    const project = projects.find(p => p.id === next.projectId);
    next.sequence = project ? String(project.nextSequence) : "";
  }
  return next;
}
export function sameMilestoneCreation(a: MilestoneDraft, b: MilestoneDraft) {
  const canonical = (value: MilestoneDraft) => [value.sequence, value.name.trim(), value.dueAt?.toISOString() ?? null, value.status, value.completedAt?.toISOString() ?? null, value.baselineDueAt?.toISOString() ?? null, value.acceptance];
  return JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));
}
