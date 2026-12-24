import { readAssistantFields } from "../../shared/assistant-fields";
import { CATALOG_TEXT_LIMITS } from "./text-limits";
import type { ProductRecord } from "../store";

export interface SolutionCreationRow { productId: string; productRef: string; quantity: string; optional: boolean; note: string }
export interface SolutionCreationValues { name: string; summary: string; scenario: string; novelty: "existing" | "new" | null; items: readonly SolutionCreationRow[] }
export type SolutionCreationField = keyof SolutionCreationValues;
export interface SolutionCreationInput { text: string; values: SolutionCreationValues; manualFields?: readonly SolutionCreationField[] }
export type SolutionCreationResult = { ok: true; patch: Partial<SolutionCreationValues>; partial?: boolean } | { ok: false; error: string };
export type SolutionProductChoice = Pick<ProductRecord, "id" | "name" | "productCode">;
const normalize = (s: string) => s.normalize("NFKC").trim();
const labels = { name: "\u65b9\u6848\u540d\u79f0|\u89e3\u51b3\u65b9\u6848\u540d\u79f0|\u540d\u79f0|solution name|name", summary: "\u65b9\u6848\u6458\u8981|\u6458\u8981|summary", scenario: "\u9002\u7528\u573a\u666f|\u573a\u666f|scenario", items: "\u4ea7\u54c1\u7ec4\u5408|\u7ec4\u5408|\u4ea7\u54c1|products|items", quantity: "\u6570\u91cf|quantity" };
const textFields = ["name", "summary", "scenario"] as const;
export const blankSolutionRow = (): SolutionCreationRow => ({ productId: "", productRef: "", quantity: "", optional: false, note: "" });
export function isSolutionCreation(text: string) {
  if (!text.trim() || text.length > 4000 || /\u4e0d\u8981|\u4e0d\u7528|\u65e0\u9700|\u5982\u4f55|\u600e\u4e48|\u662f\u5426|\u6279\u91cf|\u591a\u4e2a|don't|do not|\b(?:how|whether|bulk)\b/i.test(text)) return false;
  return /(?:\u521b\u5efa|\u65b0\u5efa|\u6dfb\u52a0|\u589e\u52a0|\u65b0\u589e|\u767b\u8bb0)(?:\u4e00[\u4e2a\u9879\u5957])?(?:\u89e3\u51b3\u65b9\u6848|\u65b9\u6848|\u4ea7\u54c1\u7ec4\u5408)/.test(text) || /\b(?:create|add|new)\s+(?:an?\s+)?(?:solution|bundle)\b/i.test(text);
}
/** Explicit names and quantities fill immediately; missing references remain editable rows. */
export function solutionDraftFromInput(text: string) {
  const input = normalize(text), patch: Partial<SolutionCreationValues> = {}, consumed: string[] = [];
  const matches = [...input.matchAll(new RegExp(`(?:^|[\\s,;])(${Object.values(labels).join("|")})\\s*:\\s*`, "gi"))];
  let quantity = "";
  for (const [i, match] of matches.entries()) {
    const key = (Object.keys(labels) as (keyof typeof labels)[]).find(k => new RegExp(`^(?:${labels[k]})$`, "i").test(match[1]!));
    const raw = input.slice(match.index! + match[0].length, matches[i + 1]?.index ?? input.length).split(/[;\n]/, 1)[0]!.trim();
    if (key === "items" && raw) patch.items = raw.split(/[,、+\n]/).map(value => {
      const part = value.trim(), row = blankSolutionRow();
      const pair = /^(.*?)\s*[×x*]\s*(-?\d+(?:\.\d+)?)\s*$/i.exec(part);
      return { ...row, productRef: pair ? pair[1]!.trim() : part, quantity: pair?.[2] ?? "" };
    }).filter(row => !!row.productRef);
    else if (key === "quantity") quantity = raw;
    else if (key && key !== "items" && raw) patch[key] = raw;
    consumed.push(input.slice(match.index!, match.index! + match[0].length + raw.length));
  }
  if (quantity && patch.items?.length === 1) patch.items = [{ ...patch.items[0]!, quantity }];
  if (!patch.name) {
    const name = /^(?:\u8bf7|\u5e2e\u6211|\u7ed9\u6211|\u6211\u8981|\u6211\u60f3|\s)*(?:\u521b\u5efa|\u65b0\u5efa|\u6dfb\u52a0|\u589e\u52a0|\u65b0\u589e|\u767b\u8bb0)(?:\u4e00[\u4e2a\u9879\u5957])?(?:\u89e3\u51b3\u65b9\u6848|\u65b9\u6848|\u4ea7\u54c1\u7ec4\u5408)\s*:?\s*([^,;\n]+)/.exec(input)?.[1]?.trim();
    if (name && !/\u540d\u79f0|\u4ea7\u54c1|\u6458\u8981|\u573a\u666f|\u6570\u91cf/.test(name)) { patch.name = name; consumed.push(name); }
  }
  const rest = consumed.reduce((v, part) => v.replace(part, ""), input).replace(/\u521b\u5efa|\u65b0\u5efa|\u6dfb\u52a0|\u589e\u52a0|\u65b0\u589e|\u767b\u8bb0|\u89e3\u51b3\u65b9\u6848|\u4ea7\u54c1\u7ec4\u5408|\u65b9\u6848|\u4e00\u4e2a|\u4e00\u9879|\u4e00\u5957|\u8bf7|\u5e2e\u6211|\u7ed9\u6211|\u6211\u8981|\u6211\u60f3|\b(?:create|add|new|a|an|solution|bundle)\b/gi, "").replace(/[\s\p{P}]/gu, "");
  return { patch, literalOnly: !rest && (!!Object.keys(patch).length || isSolutionCreation(text)) };
}
function suppliedQuantity(value: unknown, text: string): string {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return "";
  const number = String(value), escaped = number.replace(/\./g, "\\.");
  const chinese = ["", "\u4e00", "\u4e8c", "\u4e09", "\u56db", "\u4e94", "\u516d", "\u4e03", "\u516b", "\u4e5d", "\u5341"][value];
  return new RegExp(`(?:^|[^\\d.])${escaped}(?![\\d.])`).test(text) || !!chinese && text.includes(chinese) || value === 2 && text.includes("\u4e24") ? number : "";
}
/** The model returns input phrases, never catalog IDs or a newly designed bundle. */
export function solutionSuggestionPatch(answer: string, text: string, manual: readonly SolutionCreationField[] = []) {
  const fields = readAssistantFields(answer)?.fields, patch: Partial<SolutionCreationValues> = {};
  if (!fields) return patch;
  const source = normalize(text), held = new Set(Array.isArray(manual) ? manual : []);
  for (const key of textFields) {
    const value = fields[key];
    if (!held.has(key) && typeof value === "string" && value.trim() && value.trim().length <= CATALOG_TEXT_LIMITS[key] && source.includes(normalize(value))) patch[key] = value.trim();
  }
  if (!held.has("items") && Array.isArray(fields.items) && fields.items.length <= 100) {
    const items: SolutionCreationRow[] = [];
    for (const item of fields.items) {
      if (!item || typeof item !== "object" || typeof item.productRef !== "string" || !item.productRef.trim() || !source.includes(normalize(item.productRef))) continue;
      const note = typeof item.note === "string" && item.note.length <= CATALOG_TEXT_LIMITS.note && source.includes(normalize(item.note)) ? item.note.trim() : "";
      items.push({ productId: "", productRef: item.productRef.trim(), quantity: suppliedQuantity(item.quantity, source), optional: item.optional === true && /\u53ef\u9009|\u9009\u914d|optional|add-on/i.test(source), note });
    }
    if (items.length) patch.items = items;
  }
  return patch;
}
export function mergeSolutionSuggestions(current: SolutionCreationValues, patch: Partial<SolutionCreationValues>, edited: ReadonlySet<SolutionCreationField>, products: readonly SolutionProductChoice[]): SolutionCreationValues {
  const next = { ...current };
  for (const key of textFields) if (!edited.has(key) && typeof patch[key] === "string") next[key] = patch[key]!;
  if (!edited.has("items") && patch.items?.length) next.items = patch.items.map(row => {
    const ref = normalize(row.productRef).toLocaleLowerCase(), matches = products.filter(p => [p.name, p.productCode].some(v => normalize(v).toLocaleLowerCase() === ref));
    return { ...row, productId: matches.length === 1 ? matches[0]!.id : "" };
  });
  return next;
}
type SavedComposition = { solution: { name: string; summary?: string | null; scenario?: string | null; novelty?: string | null; status: string }; items: readonly { productId: string; quantity: number; optional?: boolean; note?: string | null }[] };
/** A retry confirms the original creation; it cannot replace its composition. */
export function sameSolutionCreation(a: SavedComposition, b: SavedComposition) {
  const canonical = (v: SavedComposition) => ({ name: v.solution.name.trim(), summary: v.solution.summary?.trim() || "", scenario: v.solution.scenario?.trim() || "", novelty: v.solution.novelty ?? null, status: v.solution.status,
    items: v.items.map(i => ({ productId: i.productId, quantity: Number(i.quantity), optional: i.optional ?? false, note: i.note?.trim() || "" })).sort((left, right) => left.productId.localeCompare(right.productId)) });
  return JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));
}
