import { readAssistantFields } from "../../shared/assistant-fields";

export interface OpportunityCreationValues {
  companyName: string; accountId: string; name: string; requirement: string;
  territoryName: string; territoryId: string; amount: string; expectedCloseAt: string;
}
export type OpportunityCreationField = keyof OpportunityCreationValues;
export interface OpportunityCreationVocabulary {
  accounts: readonly { id: string; name: string }[];
  territories: readonly { id: string; name: string; status: string }[];
}
export interface OpportunityCreationInput { text: string; values: OpportunityCreationValues; manualFields?: readonly OpportunityCreationField[] }
export type OpportunityCreationResult = { ok: true; patch: Partial<OpportunityCreationValues>; partial?: boolean } | { ok: false; error: string };
export const emptyOpportunityCreation: OpportunityCreationValues = { companyName: "", accountId: "", name: "", requirement: "", territoryName: "", territoryId: "", amount: "", expectedCloseAt: "" };
const canonical = (s: string) => s.normalize("NFKC").trim();
const labels = {
  companyName: "\u6240\u5c5e\u5ba2\u6237|\u5ba2\u6237(?:\u540d\u79f0)?|\u516c\u53f8(?:\u540d\u79f0)?|company|customer",
  name: "\u5546\u673a\u540d\u79f0|\u5546\u673a\u540d|\u540d\u79f0|opportunity name|deal name|name",
  requirement: "\u5ba2\u6237\u9700\u6c42|\u9700\u6c42|requirement|need",
  territoryName: "\u9500\u552e\u533a\u57df|\u9500\u552e\u8f96\u533a|\u8f96\u533a|territory",
  amount: "\u5546\u673a\u91d1\u989d|\u91d1\u989d|amount",
  expectedCloseAt: "\u9884\u8ba1\u6210\u4ea4(?:\u65e5\u671f|\u65f6\u95f4)?|\u6210\u4ea4\u65e5\u671f|close date|expected close",
};
const keys = Object.keys(labels) as (keyof typeof labels)[];
const labelBoundary = new RegExp(String.raw`(?:\s+|,\s*)(?:${Object.values(labels).join("|")})\s*:`, "i");
export function isOpportunityCreation(text: string): boolean {
  if (!text.trim() || text.length > 4000 || /\u4e0d\u8981|\u4e0d\u7528|\u65e0\u9700|\u5982\u4f55|\u600e\u4e48|\u662f\u5426|\u6279\u91cf|\u591a\u6761|\u591a\u4e2a\u5546\u673a|don't|do not|\b(?:how|whether|bulk)\b/i.test(text)) return false;
  if (/(?:\u521b\u5efa|\u65b0\u5efa|\u6dfb\u52a0|\u589e\u52a0|\u65b0\u589e|\u767b\u8bb0)(?:\u4e00[\u4e2a\u5bb6\u6b3e\u4f4d])?(?:\u5ba2\u6237|\u8054\u7cfb\u4eba|\u7ebf\u7d22|\u4ea7\u54c1|\u65b9\u6848|\u5408\u540c|\u62dc\u8bbf|\u9879\u76ee)|\b(?:create|add)\s+(?:a\s+)?(?:customer|contact|lead|product|solution|contract|visit|project)\b/i.test(text)) return false;
  return /(?:\u521b\u5efa|\u65b0\u5efa|\u6dfb\u52a0|\u589e\u52a0|\u65b0\u589e|\u767b\u8bb0)(?:\u4e00[\u4e2a\u6761])?(?:\u6d4b\u8bd5)?\u5546\u673a/.test(text) || /\b(?:create|add|register|new)\s+(?:an?\s+)?(?:opportunity|deal)\b/i.test(text);
}
export function validCloseDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
export function suppliedOpportunityAmount(raw: string): string | undefined {
  const input = canonical(raw).replace(/[。.!]+$/, "").replace(/[,\s]/g, "").replace(/^[\u00a5\uffe5]/, "").replace(/\u5143$/, "");
  const match = /^(\d+(?:\.\d{1,2})?)(\u4e07|\u4ebf)?$/.exec(input);
  if (!match) return;
  const amount = Number(match[1]) * (match[2] === "\u4e07" ? 10000 : match[2] === "\u4ebf" ? 100000000 : 1);
  if (Number.isFinite(amount) && amount < 1e16) return String(Math.round(amount * 100) / 100);
}
/** Literal facts first. No industry research or inferred commercial facts. */
export function opportunityDraftFromInput(text: string, vocabulary: OpportunityCreationVocabulary) {
  const input = canonical(text), patch: Partial<OpportunityCreationValues> = {};
  let rest = input;
  for (const key of keys) {
    const found = new RegExp(String.raw`(?:^|[\s,;])(?:${labels[key]})\s*:\s*([^;\n]+)`, "i").exec(input);
    const raw = found?.[1]?.split(labelBoundary)[0]?.trim();
    if (!raw) continue;
    rest = rest.replace(raw, "");
    if (key === "amount") { const amount = suppliedOpportunityAmount(raw); if (amount !== undefined) patch.amount = amount; }
    else if (key === "expectedCloseAt") { if (validCloseDate(raw)) patch.expectedCloseAt = raw; }
    else if (raw.length <= (key === "requirement" ? 4000 : 255)) patch[key] = raw;
  }
  if (!patch.companyName) {
    const clause = /^(?:请)?(?:给|为)(?:刚登记的|刚创建的)?([^,;\n]{2,255}?)(?:新增|新建|添加|增加|创建|登记)(?:一[个条])?(?:测试)?商机/.exec(input);
    const customer = clause?.[1]?.trim();
    if (customer && !/^(?:当前|这个|这家|该|本)(?:客户)?$/.test(customer)) {
      patch.companyName = customer; rest = rest.replace(clause![0], "");
    }
  }
  if (!patch.companyName) {
    const matched = vocabulary.accounts.filter(row => input.includes(canonical(row.name)));
    if (matched.length === 1) { patch.companyName = matched[0]!.name; rest = rest.replace(canonical(matched[0]!.name), ""); }
  }
  if (!patch.name) {
    const named = /^(?:\u8bf7|\u5e2e\u6211|\u7ed9\u6211|\u6211\u60f3|\u6211\u8981|\s)*(?:\u521b\u5efa|\u65b0\u5efa|\u6dfb\u52a0|\u589e\u52a0|\u65b0\u589e|\u767b\u8bb0)(?:\u4e00[\u4e2a\u6761])?\u5546\u673a\s*:?\s*([^,;\n]+)/.exec(input)?.[1]?.trim();
    if (named && named.length <= 255 && !/\u5ba2\u6237|\u9700\u6c42|\u9884\u7b97|\u9884\u8ba1|\u7528\u4e8e|\u8bf7/.test(named) && !labelBoundary.test(named)) { patch.name = named; rest = rest.replace(named, ""); }
  }
  rest = rest.replace(new RegExp(Object.values(labels).join("|"), "gi"), "")
    .replace(/\u521b\u5efa|\u65b0\u5efa|\u6dfb\u52a0|\u589e\u52a0|\u65b0\u589e|\u767b\u8bb0|\u5546\u673a|\u4e00\u4e2a|\u4e00\u6761|\u8bf7|\u5e2e\u6211|\u7ed9\u6211|\u6211\u60f3|\u6211\u8981|\u4e3a|\u7ed9|\b(?:create|add|register|new|a|an|opportunity|deal|for)\b/gi, "").replace(/[\s\p{P}]/gu, "");
  return { patch, literalOnly: !rest && Object.keys(patch).length > 0 };
}
export function opportunitySuggestionPatch(answer: string, input: string): Partial<OpportunityCreationValues> {
  const raw = readAssistantFields(answer);
  if (!raw) return {};
  const patch: Partial<OpportunityCreationValues> = {};
  for (const key of keys) {
    const value = raw.fields[key];
    if (typeof value !== "string" || !value.trim() || !canonical(input).includes(canonical(value))) continue;
    if (key === "amount") { const amount = suppliedOpportunityAmount(value); if (amount !== undefined) patch.amount = amount; }
    else if (key === "expectedCloseAt") { if (validCloseDate(value)) patch.expectedCloseAt = value; }
    else if (value.length <= (key === "requirement" ? 4000 : 255)) patch[key] = value.trim();
  }
  return patch;
}
export function mergeOpportunitySuggestions<T extends OpportunityCreationValues>(current: T, patch: Partial<OpportunityCreationValues>, edited: ReadonlySet<OpportunityCreationField>, vocabulary: OpportunityCreationVocabulary): T {
  const next = { ...current };
  for (const key of keys) if (patch[key] !== undefined && !edited.has(key)) next[key] = patch[key]!;
  if (patch.companyName !== undefined && !edited.has("companyName") && !edited.has("accountId")) {
    const exact = vocabulary.accounts.filter(row => canonical(row.name).toLowerCase() === canonical(next.companyName).toLowerCase());
    next.accountId = exact.length === 1 ? exact[0]!.id : "";
  }
  if (patch.territoryName !== undefined && !edited.has("territoryName") && !edited.has("territoryId")) {
    const exact = vocabulary.territories.filter(row => row.status === "active" && canonical(row.name).toLowerCase() === canonical(next.territoryName).toLowerCase());
    next.territoryId = exact.length === 1 ? exact[0]!.id : "";
  }
  return next;
}
