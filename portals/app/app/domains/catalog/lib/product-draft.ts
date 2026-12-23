import { CATALOG_TEXT_LIMITS } from "./text-limits";
import { readAssistantFields } from "../../shared/assistant-fields";
import type { ProductTypeRecord, ProductUnitRecord } from "../store";

export interface ProductCreationValues { name: string; unitId: string; typeId: string; novelty: "existing" | "new" | null }
export type ProductCreationField = keyof ProductCreationValues;
export interface ProductCreationVocabulary {
  units: readonly Pick<ProductUnitRecord, "id" | "name">[];
  types: readonly Pick<ProductTypeRecord, "id" | "name" | "parentId" | "status">[];
}
export interface ProductCreationInput { text: string; values: ProductCreationValues; manualFields?: readonly ProductCreationField[] }
export type ProductCreationResult = { ok: true; patch: Partial<ProductCreationValues>; partial?: boolean } | { ok: false; error: string };
export const emptyProductCreation: ProductCreationValues = { name: "", unitId: "", typeId: "", novelty: null };
const canonical = (value: string) => value.normalize("NFKC").trim();
const LABELS = { name: "\u4ea7\u54c1\u540d\u79f0|\u4ea7\u54c1\u540d|\u540d\u79f0|product name|name", unit: "\u8ba1\u4ef7\u5355\u4f4d|\u8ba1\u91cf\u5355\u4f4d|\u5355\u4f4d|unit", type: "\u4ea7\u54c1\u5206\u7c7b|\u5206\u7c7b|\u7c7b\u522b|category|type", novelty: "\u65b0\u65e7\u5c5e\u6027|\u65b0\u65e7|novelty" };
const LABEL_START = new RegExp(String.raw`\s+(?:${Object.values(LABELS).join("|")})\s*:`, "i");

export function isProductCreation(text: string): boolean {
  if (!text.trim() || text.length > 4000) return false;
  if (/\u4e0d\u8981|\u4e0d\u7528|\u65e0\u9700|\u5982\u4f55|\u600e\u4e48|\u662f\u5426|\u6279\u91cf|\u591a\u6b3e|\u591a\u79cd|don't|do not|\b(?:how|whether|bulk)\b/i.test(text)) return false;
  const creation = /\u521b\u5efa|\u65b0\u5efa|\u6dfb\u52a0|\u589e\u52a0|\u65b0\u589e|\u767b\u8bb0|\b(?:create|add|register|new)\b/i;
  if (!creation.test(text)) return false;
  if (/(?:\u521b\u5efa|\u65b0\u5efa|\u6dfb\u52a0|\u65b0\u589e|\u767b\u8bb0).{0,6}(?:\u5ba2\u6237|\u8054\u7cfb\u4eba|\u5546\u673a|\u65b9\u6848|\u5408\u540c|\u62dc\u8bbf|\u7ebf\u7d22)|\b(?:create|add)\s+(?:a\s+)?(?:customer|contact|deal|solution|contract|visit|lead)\b/i.test(text)) return false;
  return /(?:\u521b\u5efa|\u65b0\u5efa|\u6dfb\u52a0|\u589e\u52a0|\u65b0\u589e|\u767b\u8bb0)(?:\u4e00[\u4e2a\u6b3e\u79cd])?\u4ea7\u54c1/.test(text) || /\b(?:create|add|register|new)\s+(?:a\s+)?product\b/i.test(text);
}
function labelled(text: string, label: string): string {
  const found = new RegExp(String.raw`(?:^|[\s,;]|\u4ea7\u54c1)(?:${label})\s*:\s*([^\n,;]+)`, "i").exec(text);
  return found?.[1]?.split(LABEL_START)[0]?.trim() ?? "";
}
function exactId(name: string, rows: readonly { id: string; name: string }[]): string {
  const matches = rows.filter(row => canonical(row.name).toLowerCase() === canonical(name).toLowerCase());
  return matches.length === 1 ? matches[0]!.id : "";
}
function noveltyOf(value: unknown): ProductCreationValues["novelty"] | undefined {
  if (value === "new" || value === "\u65b0\u4ea7\u54c1") return "new";
  if (value === "existing" || value === "\u65e2\u6709\u4ea7\u54c1" || value === "\u73b0\u6709\u4ea7\u54c1") return "existing";
}
/** Known fields become editable immediately. Unknown units/categories stay for
 * human selection; a complete literal command spends no model request. */
export function productDraftFromInput(text: string, vocab: ProductCreationVocabulary) {
  const input = canonical(text), patch: Partial<ProductCreationValues> = {};
  const literalName = labelled(input, LABELS.name);
  const named = /^(?:\u8bf7|\u5e2e\u6211|\u7ed9\u6211|\u6211\u60f3|\u6211\u8981|\s)*(?:\u521b\u5efa|\u65b0\u5efa|\u6dfb\u52a0|\u589e\u52a0|\u65b0\u589e|\u767b\u8bb0)(?:\u4e00[\u4e2a\u6b3e\u79cd])?\u4ea7\u54c1\s*[:\uff1a]?\s*([^,;\n]+)/.exec(input)?.[1]?.trim();
  const name = literalName || (named && !LABEL_START.test(named) && !/\u5355\u4f4d|\u5206\u7c7b|\u7528\u4e8e|\u9700\u8981|\u8bf7|\bis\b/i.test(named) ? named : "");
  if (name && name.length <= CATALOG_TEXT_LIMITS.name) patch.name = name;
  const unit = labelled(input, LABELS.unit), type = labelled(input, LABELS.type), novelty = labelled(input, LABELS.novelty);
  if (unit) patch.unitId = exactId(unit, vocab.units);
  if (type) patch.typeId = exactId(type, vocab.types.filter(row => row.status === "active"));
  const parsedNovelty = noveltyOf(novelty);
  if (parsedNovelty !== undefined) patch.novelty = parsedNovelty;
  let rest = input;
  for (const value of [name, unit, type, novelty]) if (value) rest = rest.replace(value, "");
  rest = rest.replace(new RegExp(Object.values(LABELS).join("|"), "gi"), "")
    .replace(/\u521b\u5efa|\u65b0\u5efa|\u6dfb\u52a0|\u589e\u52a0|\u65b0\u589e|\u767b\u8bb0|\u4ea7\u54c1|\u4e00[\u4e2a\u6b3e\u79cd]|\u8bf7|\u5e2e\u6211|\u7ed9\u6211|\u6211\u60f3|\u6211\u8981|\b(?:create|add|register|new|a|product)\b/gi, "")
    .replace(/[\s\p{P}]/gu, "");
  return { patch, literalOnly: !rest && Object.keys(patch).length > 0 };
}
/** Model output carries names rather than opaque reference IDs. Selection is
 * exact in this workspace and manual edits made in flight remain authoritative. */
export function productSuggestionPatch(answer: string, text: string, current: ProductCreationValues, vocab: ProductCreationVocabulary): Partial<ProductCreationValues> {
  const raw = readAssistantFields(answer);
  if (!raw) return {};
  const fields = raw.fields, patch: Partial<ProductCreationValues> = {};
  const name = typeof fields.name === "string" ? fields.name.trim() : "";
  if (name && name.length <= CATALOG_TEXT_LIMITS.name && (canonical(text).includes(canonical(name)) || name === current.name)) patch.name = name;
  if (typeof fields.unit === "string" && canonical(text).includes(canonical(fields.unit)) && fields.unit.trim()) {
    const id = exactId(fields.unit, vocab.units); if (id) patch.unitId = id;
  }
  if (typeof fields.category === "string" && canonical(text).includes(canonical(fields.category)) && fields.category.trim()) {
    const id = exactId(fields.category, vocab.types.filter(row => row.status === "active")); if (id) patch.typeId = id;
  }
  const parsedNovelty = noveltyOf(fields.novelty);
  if (parsedNovelty !== undefined && /\u65b0\u4ea7\u54c1|\u65e2\u6709\u4ea7\u54c1|\u73b0\u6709\u4ea7\u54c1|\b(?:new|existing)\b/i.test(text)) patch.novelty = parsedNovelty;
  return patch;
}
export function mergeProductSuggestions<T extends ProductCreationValues>(current: T, patch: Partial<ProductCreationValues>, edited: ReadonlySet<ProductCreationField>, vocab: ProductCreationVocabulary): T {
  const next = { ...current };
  if (patch.name !== undefined && !edited.has("name")) next.name = patch.name;
  if (patch.unitId !== undefined && !edited.has("unitId") && (!patch.unitId || vocab.units.some(row => row.id === patch.unitId))) next.unitId = patch.unitId;
  if (patch.typeId !== undefined && !edited.has("typeId") && (!patch.typeId || vocab.types.some(row => row.id === patch.typeId && row.status === "active"))) next.typeId = patch.typeId;
  if (patch.novelty !== undefined && !edited.has("novelty")) next.novelty = patch.novelty;
  return next;
}
