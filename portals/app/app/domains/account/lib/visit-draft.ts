import { readAssistantFields } from "../../shared/assistant-fields";
import type { VisitPlanContent } from "./visit";

export interface VisitCreationValues {
  companyName: string; accountId: string; subject: string; plannedAt: string;
  durationMinutes: string; mode: string; attendeeNames: string; location: string; goal: string;
}
export type VisitCreationField = keyof VisitCreationValues;
export interface VisitCreationInput { text: string; values: VisitCreationValues; manualFields?: readonly VisitCreationField[] }
export type VisitCreationResult = { ok: true; patch: Partial<VisitCreationValues>; partial?: boolean } | { ok: false; error: string };
export const emptyVisitCreation: VisitCreationValues = {
  companyName: "", accountId: "", subject: "", plannedAt: "", durationMinutes: "60", mode: "solo", attendeeNames: "", location: "", goal: "",
};
const normalize = (text: string) => text.normalize("NFKC").trim();
const labelMap = {
  companyName: "\u6240\u5c5e\u5ba2\u6237|\u5ba2\u6237(?:\u540d\u79f0)?|\u516c\u53f8(?:\u540d\u79f0)?|company|customer",
  subject: "\u62dc\u8bbf\u4e3b\u9898|\u4e3b\u9898|subject|title",
  plannedAt: "\u5f00\u59cb\u65f6\u95f4|\u62dc\u8bbf\u65f6\u95f4|\u65f6\u95f4|planned at|time",
  durationMinutes: "\u9884\u8ba1\u65f6\u957f|\u65f6\u957f|duration",
  mode: "\u534f\u540c\u65b9\u5f0f|\u62dc\u8bbf\u65b9\u5f0f|\u65b9\u5f0f|mode",
  attendeeNames: "\u62dc\u8bbf\u5bf9\u8c61|\u53c2\u4e0e\u4eba|\u5bf9\u8c61|attendees|participants",
  location: "\u62dc\u8bbf\u5730\u70b9|\u5730\u70b9|location",
  goal: "\u62dc\u8bbf\u76ee\u6807|\u76ee\u6807|goal",
} as const;
type SuppliedField = keyof typeof labelMap;
const suppliedFields = Object.keys(labelMap) as SuppliedField[];
const nameKeys = /(?:^|[,;\s])(?:\u62dc\u8bbf\u4e3b\u9898|\u4e3b\u9898|subject|title)\s*:/i;
export function isVisitCreation(text: string): boolean {
  if (!text.trim() || text.length > 4000 || /\u4e0d\u8981|\u4e0d\u7528|\u65e0\u9700|\u5982\u4f55|\u600e\u4e48|\u662f\u5426|\u6279\u91cf|\u591a\u4e2a\u62dc\u8bbf|\u591a\u6b21\u62dc\u8bbf|don't|do not|\b(?:how|whether|bulk)\b/i.test(text)) return false;
  if (/(?:\u521b\u5efa|\u65b0\u5efa|\u6dfb\u52a0|\u65b0\u589e|\u767b\u8bb0)(?:\u4e00[\u4e2a\u5bb6\u4f4d\u6761\u6b3e])?(?:\u5ba2\u6237|\u5546\u673a|\u8054\u7cfb\u4eba|\u7ebf\u7d22|\u4ea7\u54c1|\u5408\u540c|\u9879\u76ee|\u6d3b\u52a8)|\b(?:create|add)\s+(?:an?\s+)?(?:customer|opportunity|contact|lead|product|contract|project|campaign)\b/i.test(text)) return false;
  return /(?:\u5b89\u6392|\u8ba1\u5212)\s*(?:\u4eca\u5929|\u660e\u5929|\u540e\u5929|\u672c\u5468|\u4e0b\u5468)?\s*(?:\u4e0a\u5348|\u4e0b\u5348|\u665a\u4e0a)?\s*(?:\u53bb)?(?:\u4e00[\u6b21\u573a])?\u62dc\u8bbf/.test(text) || /(?:\u521b\u5efa|\u65b0\u5efa|\u6dfb\u52a0|\u589e\u52a0|\u65b0\u589e|\u767b\u8bb0|\u5b89\u6392)(?:\u4e00[\u4e2a\u6b21\u6761])?\u62dc\u8bbf/.test(text) || /\b(?:create|add|new|schedule)\s+(?:a\s+)?visit\b/i.test(text);
}
export function validVisitLocal(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return false;
  const date = new Date(`${value}:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 16) === value;
}
function suppliedValue(key: SuppliedField, value: string): string | undefined {
  const text = normalize(value);
  if (!text || text.length > (key === "goal" ? 1000 : key === "attendeeNames" ? 4000 : key === "subject" ? 255 : 500)) return;
  if (key === "plannedAt") {
    const local = text.replace(/\s+/, "T");
    return validVisitLocal(local) ? local : undefined;
  }
  if (key === "durationMinutes") {
    const match = /^(\d+(?:\.\d+)?)(?:\s*(\u5206\u949f|\u5206\u949f\u5de6\u53f3|min|minutes|\u5c0f\u65f6|h|hours))?$/i.exec(text);
    if (!match) return;
    const minutes = Number(match[1]) * (/\u5c0f\u65f6|^h(?:ours)?$/i.test(match[2] ?? "") ? 60 : 1);
    return Number.isSafeInteger(minutes) && minutes >= 15 && minutes <= 480 ? String(minutes) : undefined;
  }
  if (key === "mode") {
    if (/^(?:\u5355\u72ec\u62dc\u8bbf|\u5355\u72ec|solo)$/i.test(text)) return "solo";
    if (/^(?:\u4f19\u4f34\u534f\u540c|\u4e0e\u4f19\u4f34\u534f\u540c|\u534f\u540c|partner)$/i.test(text)) return "partner";
    return;
  }
  return text;
}
/** Input facts only: no history, research, confirmation or inferred attendance. */
export function visitDraftFromInput(text: string, accounts: readonly { id: string; name: string }[]) {
  const input = normalize(text), patch: Partial<VisitCreationValues> = {};
  const label = Object.values(labelMap).join("|");
  const matcher = new RegExp(`(?:^|[\\s,;])(${label})\\s*:\\s*`, "gi");
  const matches = [...input.matchAll(matcher)];
  const consumed: string[] = [];
  let unresolved = false;
  matches.forEach((match, i) => {
    const key = suppliedFields.find(field => new RegExp(`^(?:${labelMap[field]})$`, "i").test(match[1]!));
    const end = matches[i + 1]?.index ?? input.length;
    const raw = input.slice(match.index! + match[0].length, end).split(/[;\n]/, 1)[0]!.trim();
    if (!key) return;
    const value = suppliedValue(key, raw);
    // A native date/number control cannot display arbitrary text. Unknown
    // optional values stay empty, so an unrecognized phrase never blocks save.
    if (value !== undefined) patch[key] = value;
    else if (key === "mode" && /\u7ebf\u4e0a|\u5728\u7ebf|\u89c6\u9891|\u7535\u8bdd|online|video|phone/i.test(raw)) patch.location = raw;
    else if (key === "plannedAt" || key === "durationMinutes") { patch[key] = ""; unresolved = true; }
    consumed.push(input.slice(match.index!, match.index! + match[0].length + raw.length));
  });
  if (!patch.companyName) {
    const exact = accounts.filter(row => input.includes(normalize(row.name)));
    if (exact.length === 1) patch.companyName = exact[0]!.name;
  }
  if (!patch.subject && !nameKeys.test(input)) {
    const subject = /^(?:\u8bf7|\u5e2e\u6211|\u7ed9\u6211|\u6211\u60f3|\u6211\u8981|\s)*(?:\u521b\u5efa|\u65b0\u5efa|\u6dfb\u52a0|\u589e\u52a0|\u65b0\u589e|\u767b\u8bb0|\u5b89\u6392)(?:\u4e00[\u4e2a\u6b21\u6761])?\u62dc\u8bbf\s*:?\s*([^,;\n]+)/.exec(input)?.[1]?.trim();
    if (subject && subject !== patch.companyName && subject.length <= 255 && !/\u5ba2\u6237|\u65f6\u95f4|\u5bf9\u8c61|\u5730\u70b9|\u4e3b\u9898|\u76ee\u6807/.test(subject)) { patch.subject = subject; consumed.push(subject); }
  }
  let remaining = consumed.reduce((rest, part) => rest.replace(part, ""), input);
  if (patch.companyName) remaining = remaining.replace(normalize(patch.companyName), "");
  remaining = remaining.replace(/\u521b\u5efa|\u65b0\u5efa|\u6dfb\u52a0|\u589e\u52a0|\u65b0\u589e|\u767b\u8bb0|\u5b89\u6392|\u62dc\u8bbf|\u4e00\u6b21|\u4e00\u4e2a|\u8bf7|\u5e2e\u6211|\u7ed9\u6211|\u6211\u60f3|\u6211\u8981|\u7ed9|\u4e3a|\b(?:create|add|new|schedule|a|visit|for)\b/gi, "").replace(/[\s\p{P}]/gu, "");
  return { patch, literalOnly: !remaining && Object.keys(patch).length > 0, unresolved };
}
export function visitSuggestionPatch(answer: string, input: string, manualFields: readonly VisitCreationField[] = []): Partial<VisitCreationValues> {
  const answerFields = readAssistantFields(answer)?.fields;
  const patch: Partial<VisitCreationValues> = {};
  const manual = new Set(Array.isArray(manualFields) ? manualFields : []);
  if (!answerFields) return patch;
  suppliedFields.forEach(key => {
    if (manual.has(key) || key === "companyName" && manual.has("accountId")) return;
    const raw = answerFields[key];
    if (typeof raw !== "string" || !normalize(input).includes(normalize(raw))) return;
    const value = suppliedValue(key, raw);
    if (value !== undefined) patch[key] = value;
    else if (key === "mode" && !manual.has("location") && /\u7ebf\u4e0a|\u5728\u7ebf|\u89c6\u9891|\u7535\u8bdd|online|video|phone/i.test(raw)) patch.location = normalize(raw);
  });
  return patch;
}
export function mergeVisitSuggestions<T extends VisitCreationValues>(current: T, patch: Partial<VisitCreationValues>, edited: ReadonlySet<VisitCreationField>, accounts: readonly { id: string; name: string }[]): T {
  const next = { ...current };
  suppliedFields.forEach(key => { if (!edited.has(key) && !(key === "companyName" && edited.has("accountId")) && patch[key] !== undefined) next[key] = patch[key]!; });
  if (patch.companyName !== undefined && !edited.has("companyName") && !edited.has("accountId")) {
    const candidates = accounts.filter(row => normalize(row.name).toLowerCase() === normalize(next.companyName).toLowerCase());
    next.accountId = candidates.length === 1 ? candidates[0]!.id : "";
  }
  return next;
}
/** A draft is not an occurred visit. Existing plan rules own confirmation later. */
export function visitCreationPlan(values: VisitCreationValues, goalId: string, opportunityId?: string): VisitPlanContent {
  const names = [...new Set(values.attendeeNames.split(/[,\uff0c\u3001;\uff1b\n]/).map(name => name.trim()).filter(Boolean))];
  return { schemaVersion: 1, opportunityIds: opportunityId ? [opportunityId] : [],
    goals: values.goal.trim() ? [{ id: goalId, text: values.goal.trim(), expectedResult: "", opportunityId: opportunityId ?? null, expectation: "mostly" }] : [],
    attendees: names.map(externalName => ({ contactId: null, externalName, roleAtTime: null })),
    plannedAt: values.plannedAt ? new Date(`${values.plannedAt}:00+08:00`).toISOString() : null,
    timeZone: "Asia/Shanghai", durationMinutes: Number(values.durationMinutes || 60), mode: values.mode === "partner" ? "partner" : "solo", partners: [], location: values.location.trim() || null,
  };
}
