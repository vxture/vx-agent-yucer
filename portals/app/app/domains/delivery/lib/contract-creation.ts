import { readAssistantFields } from "../../shared/assistant-fields";
import { validCloseDate, suppliedOpportunityAmount } from "../../pipeline/lib/opportunity-draft";
import type { ContractDraft } from "./contract";
export interface ContractCreationValues { accountId: string; companyName: string; contractNo: string; name: string; opportunityId: string; opportunityName: string; totalAmount: string; currency: string; termStart: string; termEnd: string; signedAt: string; noticeDays: string }
export type ContractCreationField = keyof ContractCreationValues;
export interface ContractCreationInput { text: string; values: ContractCreationValues; manualFields?: readonly ContractCreationField[] }
export type ContractCreationResult = { ok: true; patch: Partial<ContractCreationValues>; partial?: boolean } | { ok: false; error: string };
export interface ContractChoices { accounts: readonly { id: string; name: string }[]; opportunities: readonly { id: string; name: string; accountId: string }[] }
export const emptyContractCreation: ContractCreationValues = { accountId: "", companyName: "", contractNo: "", name: "", opportunityId: "", opportunityName: "", totalAmount: "", currency: "CNY", termStart: "", termEnd: "", signedAt: "", noticeDays: "30" };
const labels = { companyName: "\u5ba2\u6237\u540d\u79f0|\u6240\u5c5e\u5ba2\u6237|\u5ba2\u6237|\u516c\u53f8|customer|company", contractNo: "\u5408\u540c\u7f16\u53f7|\u5408\u540c\u53f7|\u7f16\u53f7|contract number|contract no|number", name: "\u5408\u540c\u540d\u79f0|\u540d\u79f0|contract name|name", opportunityName: "\u5173\u8054\u5546\u673a|\u5546\u673a|opportunity", totalAmount: "\u5408\u540c\u91d1\u989d|\u91d1\u989d|amount", currency: "\u5e01\u79cd|currency", termStart: "\u5f00\u59cb\u65e5\u671f|\u751f\u6548\u65e5\u671f|\u8d77\u59cb\u65e5\u671f|term start|start", termEnd: "\u7ed3\u675f\u65e5\u671f|\u5230\u671f\u65e5\u671f|\u7ec8\u6b62\u65e5\u671f|term end|end", signedAt: "\u7b7e\u8ba2\u65e5\u671f|\u7b7e\u7f72\u65e5\u671f|\u7b7e\u7ea6\u65e5\u671f|signed date|signed", noticeDays: "\u901a\u77e5\u671f|\u901a\u77e5\u5929\u6570|notice days|notice" } as const;
type Supplied = keyof typeof labels;
const keys = Object.keys(labels) as Supplied[];
const normalize = (s: string) => s.normalize("NFKC").trim();
const createWords = ["\u521b\u5efa", "\u65b0\u5efa", "\u6dfb\u52a0", "\u589e\u52a0", "\u65b0\u589e", "\u767b\u8bb0", "\u5f55\u5165"];
const requestWords = ["\u8bf7", "\u5e2e\u6211", "\u7ed9\u6211", "\u6211\u8981", "\u6211\u60f3"];
const createPrefix = new RegExp(String.raw`^(?:${createWords.join("|")})(?:\u4e00[\u4e2a\u9879\u4efd])?\u5408\u540c`);
export function isContractCreation(text: string) {
  if (!text.trim() || text.length > 4000 || /\u4e0d\u8981|\u4e0d\u7528|\u65e0\u9700|\u5982\u4f55|\u600e\u4e48|\u662f\u5426|\u6279\u91cf|\u591a\u4e2a|don't|do not|\b(?:how|whether|bulk)\b/i.test(text)) return false;
  return /(?:\u521b\u5efa|\u65b0\u5efa|\u6dfb\u52a0|\u589e\u52a0|\u65b0\u589e|\u767b\u8bb0|\u5f55\u5165)(?:\u4e00[\u4e2a\u9879\u4efd])?\u5408\u540c/.test(text) || /\b(?:create|add|new|register)\s+(?:an?\s+)?contract\b/i.test(text);
}
function suppliedDate(value: string): string | undefined {
  const day = value.replace(/[\u5e74\u6708]/g, "-").replace(/\u65e5$/, "").replaceAll("/", "-");
  const parts = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(day);
  if (!parts) return;
  const normalized = [parts[1], parts[2]!.padStart(2, "0"), parts[3]!.padStart(2, "0")].join("-");
  return validCloseDate(normalized) ? normalized : undefined;
}
function supplied(key: Supplied, raw: string): string | undefined {
  const value = normalize(raw);
  if (!value) return;
  if (key === "totalAmount") return suppliedOpportunityAmount(value);
  if (key === "termStart" || key === "termEnd" || key === "signedAt") return suppliedDate(value);
  if (key === "currency") {
    if (/^[a-z]{3}$/i.test(value)) return value.toUpperCase();
    return /^(?:\u4eba\u6c11\u5e01|\u5143)$/.test(value) ? "CNY" : undefined;
  }
  if (key === "noticeDays") {
    const number = value.replace(/(?:\u5929|days?)$/i, "").trim();
    return /^\d{1,3}$/.test(number) && Number(number) <= 365 ? String(Number(number)) : undefined;
  }
  return value;
}
function suppliedName(text: string): string | undefined {
  let input = text;
  for (;;) {
    const prefix = requestWords.find(word => input.startsWith(word));
    if (!prefix) break;
    input = input.slice(prefix.length).trimStart();
  }
  const command = createPrefix.exec(input);
  if (!command) return;
  let remainder = input.slice(command[0].length).trimStart();
  if (remainder.startsWith(":")) remainder = remainder.slice(1).trimStart();
  return remainder.split(/[,;\n]/, 1)[0]?.trim();
}
function remainingInput(input: string, consumed: readonly string[]) {
  const rest = consumed.reduce((value, part) => value.replace(part, ""), input);
  const words = [...createWords, ...requestWords, "\u5408\u540c", "\u4e00\u4e2a", "\u4e00\u9879", "\u4e00\u4efd"];
  return words.reduce((value, word) => value.replaceAll(word, ""), rest)
    .replace(/\b(?:create|add|new|register|a|an|contract)\b/gi, "").replace(/[\s\p{P}]/gu, "");
}
/** Explicit metadata fills before inference. Unknown optional values remain blank. */
export function contractDraftFromInput(text: string) {
  const input = normalize(text), patch: Partial<ContractCreationValues> = {}, consumed: string[] = [];
  const matches = [...input.matchAll(new RegExp(String.raw`(?:^|[\s,;])(${Object.values(labels).join("|")})\s*:\s*`, "gi"))];
  for (const [i, match] of matches.entries()) {
    const key = keys.find(k => new RegExp(`^(?:${labels[k]})$`, "i").test(match[1]!));
    if (!key) continue;
    const raw = input.slice(match.index! + match[0].length, matches[i + 1]?.index ?? input.length).split(/[;\n]/, 1)[0]!.trim();
    const value = supplied(key, raw);
    if (value !== undefined) patch[key] = value;
    consumed.push(input.slice(match.index!, match.index! + match[0].length + raw.length));
  }
  if (!patch.name) {
    const name = suppliedName(input);
    if (name && !/\u5ba2\u6237|\u7f16\u53f7|\u540d\u79f0|\u91d1\u989d|\u5e01\u79cd|\u65e5\u671f|\u901a\u77e5/.test(name)) { patch.name = name; consumed.push(name); }
  }
  const rest = remainingInput(input, consumed);
  return { patch, literalOnly: !rest && (!!Object.keys(patch).length || isContractCreation(text)) };
}
function fieldHeld(key: ContractCreationField, held: ReadonlySet<ContractCreationField>) {
  return held.has(key) || key === "companyName" && held.has("accountId") || key === "opportunityName" && held.has("opportunityId");
}
export function contractSuggestionPatch(answer: string, text: string, manual: readonly ContractCreationField[] = []) {
  const fields = readAssistantFields(answer)?.fields, patch: Partial<ContractCreationValues> = {};
  if (!fields) return patch;
  const held = new Set(Array.isArray(manual) ? manual : []), source = normalize(text);
  for (const key of keys) {
    if (fieldHeld(key, held)) continue;
    const raw = fields[key];
    if (typeof raw !== "string" || !raw.trim() || raw.length > (key === "contractNo" ? 64 : 255) || !source.includes(normalize(raw))) continue;
    const value = supplied(key, raw);
    if (value !== undefined) patch[key] = value;
  }
  return patch;
}
export function mergeContractSuggestions(current: ContractCreationValues, patch: Partial<ContractCreationValues>, edited: ReadonlySet<ContractCreationField>, choices: ContractChoices) {
  const next = { ...current };
  for (const key of keys) if (!fieldHeld(key, edited) && typeof patch[key] === "string") next[key] = patch[key]!;
  if (patch.companyName !== undefined && !fieldHeld("companyName", edited)) {
    const rows = choices.accounts.filter(a => normalize(a.name).toLowerCase() === normalize(next.companyName).toLowerCase());
    next.accountId = rows.length === 1 ? rows[0]!.id : "";
    if (next.accountId !== current.accountId) { next.opportunityId = ""; next.opportunityName = ""; }
  }
  if (patch.opportunityName !== undefined && !fieldHeld("opportunityName", edited)) {
    next.opportunityName = patch.opportunityName;
    const rows = choices.opportunities.filter(o => o.accountId === next.accountId && normalize(o.name).toLowerCase() === normalize(next.opportunityName).toLowerCase());
    next.opportunityId = rows.length === 1 ? rows[0]!.id : "";
  }
  return next;
}
export function sameContractCreation(a: ContractDraft, b: ContractDraft) {
  const canonical = (v: ContractDraft) => ({ no: v.contractNo.trim(), name: v.name.trim(), account: v.accountId, opportunity: v.opportunityId || null, total: v.totalAmount === null ? null : Number(v.totalAmount), currency: v.currency.trim(), status: v.status, notice: v.noticeDays,
    dates: [v.termStart, v.termEnd, v.signedAt].map(d => d?.toISOString().slice(0, 10) ?? null) });
  return JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));
}
