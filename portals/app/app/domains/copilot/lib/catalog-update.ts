import { CATALOG_TEXT_LIMITS } from "../../catalog/lib/text-limits";
import { SEGMENT_TEXT_LIMITS } from "../../strategy/lib/segment-text-limits";
import type { DirectCreation } from "./direct-creation";

export type CatalogUpdateModule = "product" | "solution" | "segment";
export type CatalogUpdateField = "name" | "summary" | "scenario" | "needSummary" | "customerNeed" | "buyingScenario" | "expectedOutcome" | "entryBarrier";
export interface CatalogUpdate { field: CatalogUpdateField; originalTarget: string }
const kinds: Record<string, CatalogUpdateModule> = { product: "product", solution: "solution", segment: "segment", "\u4ea7\u54c1": "product", "\u65b9\u6848": "solution", "\u89e3\u51b3\u65b9\u6848": "solution", "\u7ec6\u5206\u5e02\u573a": "segment" };
const fields: Record<string, CatalogUpdateField> = {
  name: "name", summary: "summary", scenario: "scenario", "need summary": "needSummary", "customer need": "customerNeed", "buying scenario": "buyingScenario", "expected outcome": "expectedOutcome", "entry barrier": "entryBarrier",
  "\u540d\u79f0": "name", "\u540d\u5b57": "name", "\u7b80\u4ecb": "summary", "\u6458\u8981": "summary", "\u9002\u7528\u573a\u666f": "scenario", "\u5171\u6027\u9700\u6c42": "needSummary", "\u9700\u6c42\u6982\u8ff0": "needSummary", "\u5ba2\u6237\u75db\u70b9": "customerNeed", "\u5ba2\u6237\u9700\u6c42": "customerNeed", "\u91c7\u8d2d\u573a\u666f": "buyingScenario", "\u8d2d\u4e70\u573a\u666f": "buyingScenario", "\u9884\u671f\u6210\u679c": "expectedOutcome", "\u8fdb\u5165\u95e8\u69db": "entryBarrier",
};
const DRAFT_PHRASES: readonly string[] = ["\u5148\u4e0d\u4fdd\u5b58", "\u6682\u4e0d\u4fdd\u5b58", "\u4e0d\u8981\u4fdd\u5b58", "\u5148\u522b\u4fdd\u5b58", "\u522b\u4fdd\u5b58", "\u5148\u4e0d\u63d0\u4ea4", "\u6682\u4e0d\u63d0\u4ea4", "\u4e0d\u8981\u63d0\u4ea4", "\u5148\u522b\u63d0\u4ea4", "\u522b\u63d0\u4ea4", "\u4e0d\u8981\u81ea\u52a8\u4fdd\u5b58", "\u4e0d\u8981\u81ea\u52a8\u63d0\u4ea4", "\u5148\u4e0d\u81ea\u52a8\u4fdd\u5b58", "\u6682\u4e0d\u81ea\u52a8\u4fdd\u5b58", "\u522b\u81ea\u52a8\u4fdd\u5b58", "\u53ea\u8981\u8349\u7a3f", "\u53ea\u8349\u7a3f", "\u7b49\u6211\u770b", "\u7b49\u6211\u770b\u4e00\u4e0b", "\u7b49\u6211\u786e\u8ba4", "draft only", "do not save", "don't save", "wait for me"];
const quoted = (text: string) => /^(?:"[\s\S]*"|'[\s\S]*'|\u201c[\s\S]*\u201d|\u2018[\s\S]*\u2019)$/.test(text);
const unquote = (text: string) => quoted(text) ? text.slice(1, -1).trim() : text.trim();
export function catalogUpdateLimit(module: CatalogUpdateModule, field: CatalogUpdateField): number | null {
  if (module === "product") return field === "name" ? CATALOG_TEXT_LIMITS.name : null;
  if (module === "solution") return field === "name" || field === "summary" || field === "scenario" ? CATALOG_TEXT_LIMITS[field] : null;
  return Object.hasOwn(SEGMENT_TEXT_LIMITS, field) ? SEGMENT_TEXT_LIMITS[field as keyof typeof SEGMENT_TEXT_LIMITS] : null;
}

function matchCorrection(input: string) {
  const prefix = "(?:(?:\\u8bf7|\\u5e2e\\u6211|\\u7ed9\\u6211|\\u9ebb\\u70e6|please)\\s*){0,3}";
  const kind = "(\\u89e3\\u51b3\\u65b9\\u6848|\\u7ec6\\u5206\\u5e02\\u573a|\\u4ea7\\u54c1|\\u65b9\\u6848)", field = "(" + Object.keys(fields).filter(key => /[^a-z ]/.test(key)).join("|") + ")";
  let match = new RegExp("^" + prefix + "(?:\\u628a|\\u5c06)?" + kind + "\\s*(.+?)\\s*(?:\\u7684)?" + field + "\\s*(?:\\u4fee\\u6539\\u4e3a|\\u66f4\\u65b0\\u4e3a|\\u66f4\\u6539\\u4e3a|\\u8bbe\\u7f6e\\u4e3a|\\u6539\\u4e3a|\\u8bbe\\u4e3a)\\s*([\\s\\S]*)$").exec(input);
  if (!match) match = new RegExp("^" + prefix + "(?:\\u4fee\\u6539|\\u66f4\\u65b0|\\u66f4\\u6539)" + kind + "\\s*(.+?)\\s*(?:\\u7684)?" + field + "\\s*(?:\\u4e3a|:)\\s*([\\s\\S]*)$").exec(input);
  let clear = false;
  if (!match) {
    match = new RegExp("^" + prefix + "\\u6e05\\u7a7a" + kind + "\\s*(.+?)\\s*(?:\\u7684)?" + field + "$").exec(input); clear = !!match;
  }
  if (!match) match = /^(?:please\s+)?(?:set|change|update)\s+(product|solution|segment)\s+(.+?)\s+(name|summary|scenario|need summary|customer need|buying scenario|expected outcome|entry barrier)\s+(?:to|=|:)\s*([\s\S]*)$/i.exec(input);
  return match ? { match, clear } : null;
}

function correctionTarget(raw: string): string | null {
  const rawTarget = raw.trim();
  if (!quoted(rawTarget) && /[,;\n!?\u3002\uff1f]/.test(rawTarget)) return null;
  if (/^["\u201c\u2018]/.test(rawTarget) && !quoted(rawTarget)) return null;
  const target = unquote(rawTarget);
  if (!target || target.length > 200 || /[\r\n]/.test(target)) return null;
  return /^(?:prd|sol|mkt)-[a-z0-9-]+$/i.test(target) ? target.toUpperCase() : target;
}
function correctionValue(raw: string, clear: boolean): Record<string, string> | null {
  const rawValue = raw.trim();
  if (/^["\u201c\u2018]/.test(rawValue) && !quoted(rawValue)) return null;
  if (!quoted(rawValue) && /(?:\u7136\u540e|\u518d|\u5e76(?:\u4e14)?|\u540c\u65f6)(?:\u628a|\u5c06|\u5220\u9664|\u65b0\u589e|\u4fee\u6539|\u53d1\u5e03|\u542f\u7528|\u505c\u7528)|(?:[,;\n]\s*(?:\u7136\u540e|\u518d|\u5e76|\u540c\u65f6|\u5220\u9664|\u53d1\u5e03|\u65b0\u589e|\u4fee\u6539|\u66f4\u65b0|\u8bbe\u4e3a|and\b|then\b))|(?:\u600e\u4e48|\u5982\u4f55|\u662f\u5426|\u80fd\u5426)|[?\uff1f]/i.test(rawValue)) return null;
  if (!quoted(rawValue) && /\b(?:and|then)\s+(?:create|delete|update|change|publish|set)\b|[,;\n]\s*(?:\u4ef7\u683c|\u72b6\u6001|\u540d\u79f0|\u7b80\u4ecb|\u7ec4\u6210|\u573a\u666f).*(?:\u6539\u4e3a|\u8bbe\u4e3a|:)/i.test(rawValue)) return null;
  if (clear || /^(?:\u6e05\u7a7a|\u7559\u7a7a|\u7f6e\u7a7a|empty|blank)$/i.test(rawValue)) return { value: "" };
  const value = unquote(rawValue);
  return value ? { value } : {};
}

/** Only a whole, explicit human correction selects this short workflow.
 * Other operations and multi-effect instructions remain in the conversation. */
export function catalogUpdateIntent(text: string): {
  module: CatalogUpdateModule; perform: boolean; catalogUpdate: CatalogUpdate; fields: Record<string, string>;
} | null {
  let input = text.normalize("NFKC").trim();
  if (!input || input.length > 4000) return null;
  const tail = input.replace(/[\s\u3002.!]+$/, "");
  const phrase = DRAFT_PHRASES.find(value => tail.toLowerCase().endsWith(value));
  const perform = !phrase;
  if (phrase) input = tail.slice(0, -phrase.length).replace(/[,;\s]+$/, "");
  const parsed = matchCorrection(input);
  if (!parsed) return null;
  const { match, clear } = parsed;
  const module = kinds[match[1]!.toLowerCase()], key = fields[match[3]!.toLowerCase()];
  if (!module || !key || catalogUpdateLimit(module, key) === null) return null;
  const target = correctionTarget(match[2]!);
  const replacement = correctionValue(match[4] ?? "", clear);
  if (!target || !replacement) return null;
  return { module, perform, catalogUpdate: { field: key, originalTarget: target }, fields: { targetRef: target, ...replacement } };
}

export function continueCatalogUpdate(state: DirectCreation, text: string, patch?: Record<string, string>): DirectCreation {
  const next = structuredClone(state), answer = text.trim();
  if (!answer || answer.length > 4000) throw Error("invalid_creation_input");
  if (!patch && /^(?:\u67e5\u8be2|\u67e5\u770b|\u5206\u6790|\u5220\u9664|\u65b0\u589e|\u4fee\u6539|\u66f4\u65b0|\u53d1\u5e03|\u628a|\u5c06|\u5982\u4f55|\u600e\u4e48|\u5982\u679c|\u4f8b\u5982|\b(?:find|search|analyse|analyze|delete|update|change|publish|how|if)\b)/i.test(answer)) return state;
  if (!patch && /(?:\u4ea7\u54c1|\u65b9\u6848|\u5ba2\u6237|\u5e02\u573a).*(?:\u6539\u4e3a|\u8bbe\u4e3a)|\bset\s+(?:product|solution|segment|price|status)\b/i.test(answer)) return state;
  next.answers.push(answer); delete next.error;
  if (/^(?:\u53d6\u6d88|\u505c\u6b62|cancel|stop)[\s\u3002.!]*$/i.test(answer)) return { ...next, perform: false, status: "cancelled" };
  if (DRAFT_PHRASES.includes(answer.replace(/[\s\u3002.!]+$/, "").toLowerCase())) return { ...next, perform: false };
  const submitting = /^(?:\u4fdd\u5b58(?:\u4fee\u6539)?|save(?: changes)?|go ahead)[\s\u3002.!]*$/i.test(answer);
  if (submitting) next.perform = true;
  const supplied = patch ?? correctionAnswerFields(state, answer, submitting);
  applyCorrectionFields(next, supplied, state.fields.targetRef);
  return next;
}

function correctionAnswerFields(state: DirectCreation, answer: string, submitting: boolean): Record<string, string> {
  const supplied: Record<string, string> = {};
  if (!submitting && state.missing.length === 1 && state.missing[0] === "value") supplied.value = answer;
  if (state.missing.includes("targetId")) {
    const choices = state.choices?.targetId?.filter(row => row.label === answer || row.label.endsWith(" \u00b7 " + answer));
    if (choices?.length === 1) supplied.targetId = choices[0]!.value;
  }
  return supplied;
}
function applyCorrectionFields(next: DirectCreation, supplied: Record<string, string>, previousTarget: string | undefined) {
  for (const [key, value] of Object.entries(supplied)) {
    if (!["targetRef", "targetId", "value"].includes(key) || typeof value !== "string" || value.length > 1000) throw Error("invalid_creation_fields");
    if (key === "targetRef" && value.trim() !== previousTarget) delete next.fields.targetId;
    next.fields[key] = value.trim();
  }
}
