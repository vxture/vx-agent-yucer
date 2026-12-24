import { readAssistantFields } from "../../shared/assistant-fields";
import { validCampaignDay } from "./creation";

export interface ExecutionCreationValues {
  campaignId: string; campaignName: string; title: string; actionType: string; assigneeSub: string; assigneeName: string; dueAt: string;
}
export type ExecutionCreationField = keyof ExecutionCreationValues;
export interface ExecutionCreationInput { text: string; values: ExecutionCreationValues; manualFields?: readonly ExecutionCreationField[] }
export type ExecutionCreationResult = { ok: true; patch: Partial<ExecutionCreationValues>; partial?: boolean } | { ok: false; error: string };
export interface ExecutionChoices {
  campaigns: readonly { id: string; name: string; status: string }[];
  members: readonly { sub: string; name: string; active?: boolean }[];
}
export const emptyExecutionCreation: ExecutionCreationValues = { campaignId: "", campaignName: "", title: "", actionType: "outreach", assigneeSub: "", assigneeName: "", dueAt: "" };
const normalized = (v: string) => v.normalize("NFKC").trim();
const labels = {
  campaignName: "\u6240\u5c5e\u6d3b\u52a8|\u8425\u9500\u6d3b\u52a8|\u6d3b\u52a8\u540d\u79f0|\u6d3b\u52a8|campaign name|campaign",
  title: "\u6267\u884c\u9879\u6807\u9898|\u6267\u884c\u9879\u540d\u79f0|\u6267\u884c\u9879|\u52a8\u4f5c\u540d\u79f0|\u6807\u9898|\u540d\u79f0|execution title|title|name",
  actionType: "\u52a8\u4f5c\u7c7b\u578b|\u6267\u884c\u7c7b\u578b|\u7c7b\u578b|action type|type",
  assigneeName: "\u8d1f\u8d23\u4eba|\u6267\u884c\u4eba|assignee|owner",
  dueAt: "\u8ba1\u5212\u5b8c\u6210|\u622a\u6b62\u65e5\u671f|\u622a\u6b62\u65f6\u95f4|\u5230\u671f\u65e5|\u65e5\u671f|due date|due",
} as const;
type Fact = keyof typeof labels;
const facts = Object.keys(labels) as Fact[];
const ids = { campaignName: "campaignId", assigneeName: "assigneeSub" } as const;
const types: Record<string, string> = { outreach: "outreach", content: "content", event: "event", nurture: "nurture", handoff: "handoff", "\u89e6\u8fbe": "outreach", "\u5ba2\u6237\u89e6\u8fbe": "outreach", "\u5185\u5bb9": "content", "\u5185\u5bb9\u5236\u4f5c": "content", "\u5185\u5bb9\u4ea7\u51fa": "content", "\u5185\u5bb9\u6295\u653e": "content", "\u5916\u547c\u89e6\u8fbe": "outreach", "\u8f6c\u4ea4\u9500\u552e": "handoff", "\u6d3b\u52a8": "event", "\u6d3b\u52a8\u7ec4\u7ec7": "event", "\u57f9\u80b2": "nurture", "\u6301\u7eed\u57f9\u80b2": "nurture", "\u79fb\u4ea4": "handoff", "\u9500\u552e\u79fb\u4ea4": "handoff" };
function valueOf(key: Fact, raw: string): string | undefined {
  const value = normalized(raw);
  if (!value || value.length > (key === "title" || key === "campaignName" ? 255 : 128)) return;
  if (key === "dueAt") return validCampaignDay(value) ? value : undefined;
  if (key === "actionType") return types[value.toLowerCase()];
  return value;
}
export function isExecutionCreation(text: string): boolean {
  if (!text.trim() || text.length > 4000 || /\u4e0d\u8981|\u4e0d\u7528|\u65e0\u9700|\u5982\u4f55|\u600e\u4e48|\u662f\u5426|\u6279\u91cf|\u591a\u4e2a|don't|do not|\b(?:how|whether|bulk)\b/i.test(text)) return false;
  if (/(?:\u521b\u5efa|\u65b0\u5efa|\u6dfb\u52a0|\u589e\u52a0|\u65b0\u589e|\u767b\u8bb0)(?:\u4e00[\u4e2a\u5bb6\u4f4d\u6761\u6b3e])?(?:\u5ba2\u6237|\u5546\u673a|\u8054\u7cfb\u4eba|\u7ebf\u7d22|\u4ea7\u54c1|\u5408\u540c|\u9879\u76ee|\u62dc\u8bbf)|\b(?:create|add)\s+(?:an?\s+)?(?:customer|opportunity|contact|lead|product|contract|project|visit)\b/i.test(text)) return false;
  return /(?:\u521b\u5efa|\u65b0\u5efa|\u6dfb\u52a0|\u589e\u52a0|\u65b0\u589e|\u767b\u8bb0)(?:\u4e00[\u4e2a\u6761\u9879])?(?:\u6d3b\u52a8)?\u6267\u884c(?:\u9879|\u4efb\u52a1)/.test(text) || /\b(?:create|add|new)\s+(?:an?\s+)?(?:campaign\s+)?execution(?:\s+item)?\b/i.test(text);
}
/** Local literal fields arrive immediately; a missing reference stays selectable. */
export function executionDraftFromInput(text: string) {
  const input = normalized(text), patch: Partial<ExecutionCreationValues> = {}, consumed: string[] = [];
  const matches = [...input.matchAll(new RegExp(`(?:^|[\\s,;])(${Object.values(labels).join("|")})\\s*:\\s*`, "gi"))];
  let unresolved = false;
  matches.forEach((match, i) => {
    const key = facts.find(k => new RegExp(`^(?:${labels[k]})$`, "i").test(match[1]!));
    if (!key) return;
    const raw = input.slice(match.index! + match[0].length, matches[i + 1]?.index ?? input.length).split(/[;\n]/, 1)[0]!.trim();
    const value = valueOf(key, raw);
    if (value !== undefined) patch[key] = value;
    else { unresolved = true; if (key === "dueAt") patch.dueAt = ""; }
    consumed.push(input.slice(match.index!, match.index! + match[0].length + raw.length));
  });
  if (!patch.title) {
    const title = /^(?:\u8bf7|\u5e2e\u6211|\u7ed9\u6211|\u6211\u8981|\u6211\u60f3|\s)*(?:\u521b\u5efa|\u65b0\u5efa|\u6dfb\u52a0|\u589e\u52a0|\u65b0\u589e|\u767b\u8bb0)(?:\u4e00[\u4e2a\u6761\u9879])?(?:\u6d3b\u52a8)?\u6267\u884c(?:\u9879|\u4efb\u52a1)\s*:?\s*([^,;\n]+)/.exec(input)?.[1]?.trim();
    if (title && !/\u6807\u9898|\u540d\u79f0|\u6d3b\u52a8|\u7c7b\u578b|\u65e5\u671f|\u8d1f\u8d23\u4eba|\u6267\u884c\u4eba/.test(title) && title.length <= 255) { patch.title = title; consumed.push(title); }
  }
  const rest = consumed.reduce((value, part) => value.replace(part, ""), input).replace(/\u521b\u5efa|\u65b0\u5efa|\u6dfb\u52a0|\u589e\u52a0|\u65b0\u589e|\u767b\u8bb0|\u6d3b\u52a8|\u6267\u884c\u9879|\u6267\u884c\u4efb\u52a1|\u4e00\u4e2a|\u4e00\u6761|\u4e00\u9879|\u8bf7|\u5e2e\u6211|\u7ed9\u6211|\u6211\u8981|\u6211\u60f3|\b(?:create|add|new|a|an|campaign|execution|item)\b/gi, "").replace(/[\s\p{P}]/gu, "");
  return { patch, literalOnly: !rest && (Object.keys(patch).length > 0 || isExecutionCreation(text)), unresolved };
}
export function executionSuggestionPatch(answer: string, input: string, manualFields: readonly ExecutionCreationField[] = []) {
  const fields = readAssistantFields(answer)?.fields, patch: Partial<ExecutionCreationValues> = {};
  const manual = new Set(Array.isArray(manualFields) ? manualFields : []);
  if (!fields) return patch;
  for (const key of facts) {
    if (manual.has(key) || key in ids && manual.has(ids[key as keyof typeof ids])) continue;
    const raw = fields[key];
    if (typeof raw !== "string" || !normalized(input).includes(normalized(raw))) continue;
    const value = valueOf(key, raw); if (value !== undefined) patch[key] = value;
  }
  return patch;
}
export function mergeExecutionSuggestions<T extends ExecutionCreationValues>(current: T, patch: Partial<ExecutionCreationValues>, edited: ReadonlySet<ExecutionCreationField>, choices: ExecutionChoices): T {
  const next = { ...current };
  for (const key of facts) if (!edited.has(key) && !(key in ids && edited.has(ids[key as keyof typeof ids])) && patch[key] !== undefined) next[key] = patch[key]!;
  const same = (a: string, b: string) => normalized(a).toLowerCase() === normalized(b).toLowerCase();
  if (patch.campaignName !== undefined && !edited.has("campaignName") && !edited.has("campaignId")) {
    const found = choices.campaigns.filter(c => !["completed", "cancelled"].includes(c.status) && same(c.name, next.campaignName)); next.campaignId = found.length === 1 ? found[0]!.id : "";
  }
  if (patch.assigneeName !== undefined && !edited.has("assigneeName") && !edited.has("assigneeSub")) {
    const found = choices.members.filter(m => m.active !== false && same(m.name, next.assigneeName)); next.assigneeSub = found.length === 1 ? found[0]!.sub : "";
  }
  return next;
}
