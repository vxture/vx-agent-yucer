import { readAssistantFields } from "../../shared/assistant-fields";

export interface CampaignCreationValues {
  campaignNo: string; name: string; channel: string; budget: string; currency: string;
  startsAt: string; endsAt: string; planName: string; planId: string;
  segmentName: string; segmentId: string; ownerName: string; ownerSub: string;
}
export type CampaignCreationField = keyof CampaignCreationValues;
export interface CampaignCreationInput { text: string; values: CampaignCreationValues; manualFields?: readonly CampaignCreationField[] }
export type CampaignCreationResult = { ok: true; patch: Partial<CampaignCreationValues>; partial?: boolean } | { ok: false; error: string };
export interface CampaignChoices {
  plans: readonly { id: string; name: string; targetIds: readonly string[] }[];
  segments: readonly { id: string; name: string }[];
  members: readonly { sub: string; name: string; active?: boolean }[];
}
export const emptyCampaignCreation: CampaignCreationValues = { campaignNo: "", name: "", channel: "", budget: "", currency: "CNY", startsAt: "", endsAt: "", planName: "", planId: "", segmentName: "", segmentId: "", ownerName: "", ownerSub: "" };
const normalized = (v: string) => v.normalize("NFKC").trim();
const labels = {
  campaignNo: "\u6d3b\u52a8\u7f16\u53f7|\u7f16\u53f7|campaign number|code", name: "\u8425\u9500\u6d3b\u52a8\u540d\u79f0|\u6d3b\u52a8\u540d\u79f0|\u540d\u79f0|campaign name|name|title",
  channel: "\u6d3b\u52a8\u6e20\u9053|\u6e20\u9053|channel", budget: "\u6d3b\u52a8\u9884\u7b97|\u9884\u7b97|budget", currency: "\u5e01\u79cd|currency",
  startsAt: "\u5f00\u59cb\u65e5\u671f|\u5f00\u59cb\u65f6\u95f4|start date|starts at", endsAt: "\u7ed3\u675f\u65e5\u671f|\u7ed3\u675f\u65f6\u95f4|end date|ends at",
  planName: "\u5173\u8054\u6218\u7565|\u6240\u5c5e\u6218\u7565|\u6218\u7565|strategy", segmentName: "\u76ee\u6807\u5e02\u573a|\u7ec6\u5206\u5e02\u573a|\u5e02\u573a|market|segment",
  ownerName: "\u8d1f\u8d23\u4eba|owner",
} as const;
type Fact = keyof typeof labels;
const facts = Object.keys(labels) as Fact[];
const ids = { planName: "planId", segmentName: "segmentId", ownerName: "ownerSub" } as const;
export function validCampaignDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value;
}
function valueOf(key: Fact, value: string): string | undefined {
  const v = normalized(value);
  if (!v || v.length > (key === "name" ? 255 : key === "ownerName" ? 128 : 64)) return;
  if (key === "startsAt" || key === "endsAt") return validCampaignDay(v) ? v : undefined;
  if (key === "currency") return /^[a-z]{3}$/i.test(v) ? v.toUpperCase() : ({ "\u4eba\u6c11\u5e01": "CNY", "\u7f8e\u5143": "USD", "\u6b27\u5143": "EUR" } as Record<string, string>)[v];
  if (key === "budget") {
    const match = /^(?:[\u00a5\uffe5$]\s*)?(\d+(?:\.\d+)?)\s*(\u4e07|\u4ebf)?(?:\u5143)?$/.exec(v.replace(/,/g, ""));
    if (!match) return;
    const n = Number(match[1]) * (match[2] === "\u4e07" ? 10000 : match[2] === "\u4ebf" ? 100000000 : 1);
    return Number.isFinite(n) && n >= 0 && n <= 999999999999.99 ? String(n) : undefined;
  }
  if (key === "channel") return ({ "\u90ae\u4ef6": "email", "\u7535\u5b50\u90ae\u4ef6": "email", "\u7ebf\u4e0a\u7814\u8ba8\u4f1a": "webinar", "\u7814\u8ba8\u4f1a": "webinar", "\u7ebf\u4e0b\u6d3b\u52a8": "event", "\u5c55\u4f1a": "event", "\u6d3b\u52a8": "event", "\u5916\u547c": "outbound", "\u793e\u4ea4\u5a92\u4f53": "social", "\u5408\u4f5c\u4f19\u4f34": "partner" } as Record<string, string>)[v] ?? v;
  return v;
}
export function isCampaignCreation(text: string): boolean {
  if (!text.trim() || text.length > 4000 || /\u4e0d\u8981|\u4e0d\u7528|\u65e0\u9700|\u5982\u4f55|\u600e\u4e48|\u662f\u5426|\u6279\u91cf|\u591a\u4e2a|don't|do not|\b(?:how|whether|bulk)\b/i.test(text)) return false;
  if (/\u6267\u884c\u9879|\u6267\u884c\u4efb\u52a1|\u6267\u884c\u8ba1\u5212|\u6d3b\u52a8\u65b9\u6848|\u6d3b\u52a8\u7b56\u7565|\b(?:execution|strategy|plan)\b/i.test(text)) return false;
  if (/(?:\u521b\u5efa|\u65b0\u5efa|\u6dfb\u52a0|\u589e\u52a0|\u65b0\u589e|\u767b\u8bb0)(?:\u4e00[\u4e2a\u5bb6\u4f4d\u6761\u6b3e])?(?:\u5ba2\u6237|\u5546\u673a|\u8054\u7cfb\u4eba|\u7ebf\u7d22|\u4ea7\u54c1|\u5408\u540c|\u9879\u76ee|\u62dc\u8bbf)|\b(?:create|add)\s+(?:an?\s+)?(?:customer|opportunity|contact|lead|product|contract|project|visit)\b/i.test(text)) return false;
  return /(?:\u521b\u5efa|\u65b0\u5efa|\u6dfb\u52a0|\u589e\u52a0|\u65b0\u589e|\u767b\u8bb0)(?:\u4e00[\u4e2a\u573a\u6b21])?(?:\u8425\u9500)?\u6d3b\u52a8/.test(text) || /\b(?:create|add|new)\s+(?:a\s+)?campaign\b/i.test(text);
}
/** Only supplied facts. Unknown optional dates and amounts stay empty. */
export function campaignDraftFromInput(text: string) {
  const input = normalized(text), patch: Partial<CampaignCreationValues> = {};
  const matcher = new RegExp(`(?:^|[\\s,;])(${Object.values(labels).join("|")})\\s*:\\s*`, "gi");
  const matches = [...input.matchAll(matcher)], consumed: string[] = [];
  let unresolved = false;
  matches.forEach((match, i) => {
    const key = facts.find(k => new RegExp(`^(?:${labels[k]})$`, "i").test(match[1]!));
    if (!key) return;
    const raw = input.slice(match.index! + match[0].length, matches[i + 1]?.index ?? input.length).split(/[;\n]/, 1)[0]!.trim();
    const value = valueOf(key, raw);
    if (value !== undefined) patch[key] = value;
    else { unresolved = true; if (["startsAt", "endsAt", "budget"].includes(key)) patch[key] = ""; }
    consumed.push(input.slice(match.index!, match.index! + match[0].length + raw.length));
  });
  if (!patch.name) {
    const name = /^(?:\u8bf7|\u5e2e\u6211|\u7ed9\u6211|\u6211\u8981|\u6211\u60f3|\s)*(?:\u521b\u5efa|\u65b0\u5efa|\u6dfb\u52a0|\u589e\u52a0|\u65b0\u589e|\u767b\u8bb0)(?:\u4e00[\u4e2a\u573a\u6b21])?(?:\u8425\u9500)?\u6d3b\u52a8\s*:?\s*([^,;\n]+)/.exec(input)?.[1]?.trim();
    if (name && !/\u540d\u79f0|\u7f16\u53f7|\u6e20\u9053|\u9884\u7b97|\u65e5\u671f|\u8d1f\u8d23\u4eba/.test(name) && name.length <= 255) { patch.name = name; consumed.push(name); }
  }
  const rest = consumed.reduce((v, part) => v.replace(part, ""), input).replace(/\u521b\u5efa|\u65b0\u5efa|\u6dfb\u52a0|\u589e\u52a0|\u65b0\u589e|\u767b\u8bb0|\u8425\u9500|\u6d3b\u52a8|\u4e00\u4e2a|\u4e00\u573a|\u4e00\u6b21|\u8bf7|\u5e2e\u6211|\u7ed9\u6211|\u6211\u8981|\u6211\u60f3|\b(?:create|add|new|a|campaign)\b/gi, "").replace(/[\s\p{P}]/gu, "");
  return { patch, literalOnly: !rest && Object.keys(patch).length > 0, unresolved };
}
export function campaignSuggestionPatch(answer: string, input: string, manualFields: readonly CampaignCreationField[] = []) {
  const fields = readAssistantFields(answer)?.fields, patch: Partial<CampaignCreationValues> = {};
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
export function mergeCampaignSuggestions<T extends CampaignCreationValues>(current: T, patch: Partial<CampaignCreationValues>, edited: ReadonlySet<CampaignCreationField>, choices: CampaignChoices): T {
  const next = { ...current };
  for (const key of facts) if (!edited.has(key) && !(key in ids && edited.has(ids[key as keyof typeof ids])) && patch[key] !== undefined) next[key] = patch[key]!;
  const same = (a: string, b: string) => normalized(a).toLowerCase() === normalized(b).toLowerCase();
  if (patch.planName !== undefined && !edited.has("planName") && !edited.has("planId")) {
    const found = choices.plans.filter(p => same(p.name, next.planName)); next.planId = found.length === 1 ? found[0]!.id : "";
  }
  const segments = choices.segments.filter(s => !next.planId || choices.plans.find(p => p.id === next.planId)?.targetIds.includes(s.id));
  if (patch.segmentName !== undefined && !edited.has("segmentName") && !edited.has("segmentId")) {
    const found = segments.filter(s => same(s.name, next.segmentName)); next.segmentId = found.length === 1 ? found[0]!.id : "";
  }
  if (next.planId !== current.planId && !segments.some(s => s.id === next.segmentId)) next.segmentId = "";
  if (patch.ownerName !== undefined && !edited.has("ownerName") && !edited.has("ownerSub")) {
    const found = choices.members.filter(m => m.active !== false && same(m.name, next.ownerName)); next.ownerSub = found.length === 1 ? found[0]!.sub : "";
  }
  return next;
}
