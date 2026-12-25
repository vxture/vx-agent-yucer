import { readAssistantFields } from "../../shared/assistant-fields";
import { suppliedOpportunityAmount, validCloseDate } from "../../pipeline/lib/opportunity-draft";
import type { Money } from "../../shared/money";
export interface InstalmentCreationValues { projectId: string; projectRef: string; milestoneId: string; milestoneRef: string; plannedAmount: string; currency: string; dueAt: string }
export type InstalmentCreationField = keyof InstalmentCreationValues;
export interface InstalmentProjectChoice { id: string; name: string; projectNo: string; currency: string }
export interface InstalmentGateChoice { id: string; projectId: string; name: string; sequence: number }
export interface InstalmentChoices { projects: readonly InstalmentProjectChoice[]; milestones: readonly InstalmentGateChoice[] }
export interface InstalmentCreationInput { text: string; values: InstalmentCreationValues; manualFields?: readonly InstalmentCreationField[] }
export type InstalmentCreationResult = { ok: true; patch: Partial<InstalmentCreationValues>; partial?: boolean } | { ok: false; error: string };
export const emptyInstalmentCreation: InstalmentCreationValues = { projectId: "", projectRef: "", milestoneId: "", milestoneRef: "", plannedAmount: "", currency: "", dueAt: "" };
const labels = {
  projectRef: "\u6240\u5c5e\u9879\u76ee|\u9879\u76ee\u540d\u79f0|\u9879\u76ee\u7f16\u53f7|\u9879\u76ee|project",
  milestoneRef: "\u5173\u8054\u91cc\u7a0b\u7891|\u653e\u884c\u91cc\u7a0b\u7891|\u91cc\u7a0b\u7891|\u5173\u53e3|milestone",
  plannedAmount: "\u8ba1\u5212\u91d1\u989d|\u56de\u6b3e\u91d1\u989d|\u91d1\u989d|amount", currency: "\u5e01\u79cd|currency",
  dueAt: "\u5230\u671f\u65e5\u671f|\u5230\u671f\u65e5|\u65e5\u671f|due date|due",
} as const;
type Supplied = keyof typeof labels;
const keys = Object.keys(labels) as Supplied[];
const normalize = (value: string) => value.normalize("NFKC").trim();
const verbs = "\u65b0\u589e|\u65b0\u5efa|\u521b\u5efa|\u589e\u52a0|\u6dfb\u52a0|\u767b\u8bb0|\u5f55\u5165";
const command = new RegExp(String.raw`(?:${verbs})(?:\u4e00[\u4e2a\u9879\u7b14\u671f])?\u56de\u6b3e(?:\u8ba1\u5212|\u671f\u6b21)`);
export function isInstalmentCreation(text: string) {
  if (!text.trim() || text.length > 4000 || /\u4e0d\u8981|\u4e0d\u7528|\u65e0\u9700|\u5982\u4f55|\u600e\u4e48|\u662f\u5426|\u6279\u91cf|\u591a\u4e2a|don't|do not|\b(?:how|whether|bulk)\b/i.test(text)) return false;
  return command.test(text) || /\b(?:create|add|new|register)\s+(?:an?\s+)?(?:instalment|installment|collection plan)\b/i.test(text);
}
function supplied(key: Supplied, raw: string): string | undefined {
  const value = normalize(raw); if (!value) return;
  if (key === "plannedAmount") return suppliedOpportunityAmount(value);
  if (key === "currency") return /^[a-z]{3}$/i.test(value) ? value.toUpperCase() : /^(?:\u4eba\u6c11\u5e01|\u5143)$/.test(value) ? "CNY" : undefined;
  if (key !== "dueAt") return value;
  const match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(value.replace(/[\u5e74\u6708]/g, "-").replace(/\u65e5$/, "").replaceAll("/", "-"));
  if (!match) return;
  const date = `${match[1]}-${match[2]!.padStart(2, "0")}-${match[3]!.padStart(2, "0")}`;
  return validCloseDate(date) ? date : undefined;
}
export function instalmentDraftFromInput(text: string) {
  const input = normalize(text), patch: Partial<InstalmentCreationValues> = {}, consumed: string[] = [];
  const matches = [...input.matchAll(new RegExp(String.raw`(?:^|[\s,;])(${Object.values(labels).join("|")})\s*:\s*`, "gi"))];
  for (const [index, match] of matches.entries()) {
    const key = keys.find(k => new RegExp(`^(?:${labels[k]})$`, "i").test(match[1]!)); if (!key) continue;
    const raw = input.slice(match.index! + match[0].length, matches[index + 1]?.index ?? input.length).split(/[;\n]/, 1)[0]!.trim();
    const value = supplied(key, raw); if (value !== undefined) patch[key] = value;
    consumed.push(input.slice(match.index!, match.index! + match[0].length + raw.length));
  }
  const rest = consumed.reduce((value, part) => value.replace(part, ""), input).replace(command, "")
    .replace(/\u8bf7|\u5e2e\u6211|\u7ed9\u6211|\u6211\u8981|\u6211\u60f3/g, "").replace(/\b(?:create|add|new|register|a|an|instalment|installment|collection|plan)\b/gi, "").replace(/[\s\p{P}]/gu, "");
  return { patch, literalOnly: !rest && (!!Object.keys(patch).length || isInstalmentCreation(text)) };
}
function held(key: InstalmentCreationField, edited: ReadonlySet<InstalmentCreationField>) {
  return edited.has(key) || key === "projectRef" && (edited.has("projectId") || edited.has("milestoneId")) || key === "milestoneRef" && edited.has("milestoneId");
}
export function instalmentSuggestionPatch(answer: string, text: string, manual: readonly InstalmentCreationField[] = []) {
  const fields = readAssistantFields(answer)?.fields, patch: Partial<InstalmentCreationValues> = {};
  if (!fields) return patch;
  const edited = new Set(Array.isArray(manual) ? manual : []), source = normalize(text);
  for (const key of keys) {
    const raw = fields[key];
    if (held(key, edited) || typeof raw !== "string" || !raw.trim() || raw.length > 255 || !source.includes(normalize(raw))) continue;
    const value = supplied(key, raw);
    if (key === "plannedAmount" && value !== undefined && instalmentDraftFromInput(text).patch.plannedAmount !== value) {
      const escaped = normalize(raw).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const named = new RegExp(String.raw`(?:\u91d1\u989d|\bamount|\bCNY|\bUSD|[\u00a5\uffe5])\s*(?:is|\u662f|\u4e3a|:)?\s*${escaped}(?![\d.%])`, "i");
      const unit = new RegExp(String.raw`(?:^|[^\d.-])${escaped}\s*(?:\u5143|\u4e07|\u4ebf|CNY\b|USD\b)`, "i");
      if (!named.test(source) && !unit.test(source)) continue;
    }
    if (value !== undefined) patch[key] = value;
  }
  return patch;
}
export function mergeInstalmentSuggestions(current: InstalmentCreationValues, patch: Partial<InstalmentCreationValues>, edited: ReadonlySet<InstalmentCreationField>, choices: InstalmentChoices) {
  const next = { ...current };
  for (const key of keys) if (!held(key, edited) && typeof patch[key] === "string") next[key] = patch[key]!;
  if (patch.projectRef !== undefined && !held("projectRef", edited)) {
    const ref = normalize(next.projectRef).toLowerCase(), rows = choices.projects.filter(p => [p.name, p.projectNo].some(v => normalize(v).toLowerCase() === ref));
    next.projectId = rows.length === 1 ? rows[0]!.id : "";
  }
  if (next.projectId !== current.projectId) {
    next.milestoneId = "";
    if (!edited.has("currency") && patch.currency === undefined) next.currency = choices.projects.find(p => p.id === next.projectId)?.currency ?? "";
  }
  if (patch.milestoneRef !== undefined && !held("milestoneRef", edited)) {
    const ref = normalize(next.milestoneRef).toLowerCase(), rows = choices.milestones.filter(m => m.projectId === next.projectId && normalize(m.name).toLowerCase() === ref);
    next.milestoneId = rows.length === 1 ? rows[0]!.id : "";
  }
  return next;
}
export type InstalmentCreationRecord = { projectId: string; milestoneId: string; plannedAmount: Money; dueAt: Date | null; status?: string; actualAmount?: Money | null; settledAt?: Date | null };
/** Sequence is assigned by the service; a replay may compute a later next number. */
export function sameInstalmentCreation(a: InstalmentCreationRecord, b: InstalmentCreationRecord) {
  return a.projectId === b.projectId && a.milestoneId === b.milestoneId && a.plannedAmount.amount === b.plannedAmount.amount && a.plannedAmount.currency === b.plannedAmount.currency && (a.dueAt?.toISOString() ?? null) === (b.dueAt?.toISOString() ?? null) && (a.status === undefined || a.status === "planned") && !a.actualAmount && !a.settledAt;
}
