import { contactDraftFromInput, isContactCreation } from "../../account/lib/contact-draft";
import { isProductCreation, productDraftFromInput } from "../../catalog/lib/product-draft";
import { isSolutionCreation, solutionDraftFromInput, type SolutionCreationRow } from "../../catalog/lib/solution-creation";
import { isSegmentCreation, segmentDraftFromInput } from "../../strategy/lib/segment-creation";

export type ReferenceCreationModule = "contact" | "product" | "segment" | "solution";
export const REFERENCE_CREATION_FIELDS = {
  contact: ["accountId", "companyName", "name", "title", "department", "email", "mobile", "wechat"],
  product: ["name", "unitId", "typeId", "novelty"],
  segment: ["name", "industries", "regions", "sizes", "needSummary", "customerNeed", "buyingScenario", "expectedOutcome", "entryBarrier", "productIds", "solutionIds"],
  solution: ["name", "summary", "scenario", "novelty", "items", "quantity"],
} as const;
export function referenceCreationIntent(text: string): ReferenceCreationModule | null {
  if (/(?:\u66f4\u6539|\u4fee\u6539|\u8c03\u6574|\u8bbe\u4e3a|\u6807\u4e3a|\u72b6\u6001|\u53d1\u5e03|\u5b9a\u4ef7|\u552e\u4ef7|\u5e95\u4ef7|\u81ea\u5b9a\u4e49\u7f16\u53f7)|\b(?:publish|price|pricing|status|set code)\b/i.test(text)) return null;
  if ([isContactCreation, isProductCreation, isSegmentCreation, isSolutionCreation].filter(test => test(text)).length > 1) return null;
  // The bundle's word \u201cproduct\u201d is part of its name, not a second action.
  if (isSolutionCreation(text)) return "solution";
  if (isSegmentCreation(text)) return "segment";
  if (isContactCreation(text)) return "contact";
  return isProductCreation(text) ? "product" : null;
}
export const referenceCreationText = (text: string) => text.normalize("NFKC").trim()
  .replace(/(?:\u5148\u4e0d|\u6682\u4e0d|\u4e0d\u8981)(?:\u4fdd\u5b58|\u63d0\u4ea4|\u767b\u8bb0)|\u53ea(?:\u8981)?(?:\u8349\u7a3f|\u586b\u5199)|\u7b49\u6211(?:\u770b|\u786e\u8ba4)|\b(?:draft only|do not save|don't save|wait for me)\b/gi, "")
  .replace(/[,;\s]+$/, "");
const strings = (patch: object): Record<string, string> => Object.fromEntries(Object.entries(patch)
  .filter(([, value]) => typeof value === "string" || Array.isArray(value))
  .map(([key, value]) => [key, Array.isArray(value) ? value.join("\u3001") : value]));
export function referenceCreationFields(module: ReferenceCreationModule, text: string): Record<string, string> {
  const input = referenceCreationText(text);
  if (module === "contact") {
    const patch = strings(contactDraftFromInput(input).patch);
    const company = /^(?:\u8bf7)?(?:\u7ed9|\u4e3a)(.+?)(?:\u6dfb\u52a0|\u65b0\u589e|\u589e\u52a0|\u767b\u8bb0)\u8054\u7cfb\u4eba/.exec(input)?.[1]?.trim();
    if (company) patch.companyName = company;
    return patch;
  }
  if (module === "product") {
    const patch = strings(productDraftFromInput(input, { units: [], types: [] }).patch);
    for (const [key, label] of [["unitId", "\u8ba1\u4ef7\u5355\u4f4d|\u8ba1\u91cf\u5355\u4f4d|\u5355\u4f4d|unit"], ["typeId", "\u4ea7\u54c1\u5206\u7c7b|\u5206\u7c7b|\u7c7b\u522b|category|type"]]) {
      const value = new RegExp(`(?:${label})\\s*:\\s*([^,;\\n]+)`, "i").exec(input)?.[1]?.trim();
      if (value) patch[key!] = value;
    }
    return patch;
  }
  if (module === "segment") return strings(segmentDraftFromInput(input).patch);
  const patch = solutionDraftFromInput(input).patch;
  const quantity = /(?:\u6570\u91cf|quantity)\s*:\s*(-?\d+(?:\.\d+)?)/i.exec(input)?.[1];
  return { ...strings({ ...patch, items: undefined }), ...(patch.items ? { items: JSON.stringify(patch.items) } : {}), ...(quantity ? { quantity } : {}) };
}

/** Internal composition can preserve native rows. The editor displays names
 * and quantities, never the serialized payload or opaque product IDs. */
function compositionParts(value: string): string[] {
  const parts: string[] = [];
  let depth = 0, start = 0;
  for (let i = 0; i < value.length; i++) {
    const char = value[i]!;
    if (/[\uff08(]/.test(char)) depth++;
    else if (/[\uff09)]/.test(char)) depth = Math.max(0, depth - 1);
    else if (!depth && /[,\u3001;+\n]/.test(char)) { parts.push(value.slice(start, i)); start = i + 1; }
  }
  return [...parts, value.slice(start)].filter(part => !!part.trim());
}
export function creationItems(value: string | undefined): SolutionCreationRow[] {
  if (!value?.trim()) return [];
  if (!value.trim().startsWith("[")) return compositionParts(value).map(part => {
    const note = /[\uff08(](?:\u5907\u6ce8|note)[:\uff1a](.*)[\uff09)]/i.exec(part)?.[1] ?? "";
    const optional = /[\uff08(](?:\u53ef\u9009|optional)[\uff09)]/i.test(part);
    const core = part.replace(/[\uff08(](?:\u5907\u6ce8|note)[:\uff1a].*[\uff09)]/i, "").replace(/[\uff08(](?:\u53ef\u9009|optional)[\uff09)]/i, "").trim();
    const row = solutionDraftFromInput(`\u4ea7\u54c1\u7ec4\u5408: ${core}`).patch.items?.[0];
    return { productId: "", productRef: "", quantity: "", ...row, note, optional };
  });
  try {
    const rows: unknown = JSON.parse(value);
    if (!Array.isArray(rows) || rows.length > 100) return [];
    const valid = (row: unknown): row is SolutionCreationRow => !!row && typeof row === "object" &&
      ["productId", "productRef", "quantity", "note"].every(key => typeof (row as Record<string, unknown>)[key] === "string") && typeof (row as Record<string, unknown>).optional === "boolean";
    return rows.every(valid) ? rows : [];
  } catch { return []; }
}
export const creationItemsText = (value: string | undefined) => creationItems(value)
  .map(row => `${row.productRef}${row.quantity ? ` \u00d7 ${row.quantity}` : ""}${row.optional ? "\uff08\u53ef\u9009\uff09" : ""}${row.note ? `\uff08\u5907\u6ce8\uff1a${row.note}\uff09` : ""}`).join("\u3001");
