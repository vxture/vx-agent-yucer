import { ALL_PROVINCES } from "../../shared/provinces";
import { REGISTRATION_FIELDS, type RegistrationDraftValues, type RegistrationField, type RegistrationVocab } from "./registration-draft";

/** Route an explicit, single customer creation request, never an analysis or a
 * multi-object command. The original text is handed to the same native form. */
export function isCustomerCreation(text: string): boolean {
  if (text.includes("\u600e\u6837") || /\u4e0d(?:\u8981|\u7528)?(?:\u521b\u5efa|\u65b0\u5efa|\u6dfb\u52a0|\u589e\u52a0|\u65b0\u589e|\u767b\u8bb0)/.test(text)) return false;
  if (!text.trim() || text.length > 4000 || /(?:\u4e0d\u8981|\u4e0d\u7528|\u65e0\u9700|\u522b)(?:.{0,5})(?:\u521b\u5efa|\u65b0\u5efa|\u6dfb\u52a0|\u589e\u52a0|\u65b0\u589e|\u767b\u8bb0)|\b(?:do not|don't)\s+(?:add|create)/i.test(text)) return false;
  if (/(?:\u5982\u4f55|\u600e\u4e48|\u662f\u5426\u652f\u6301|\u5206\u6790.{0,8}\u6d41\u7a0b|\u521b\u5efa\u6d41\u7a0b)|\bhow (?:do|to)\b/i.test(text)) return false;
  if (/(?:\u521b\u5efa|\u65b0\u5efa|\u6dfb\u52a0|\u589e\u52a0|\u65b0\u589e|\u767b\u8bb0).{0,8}(?:\u5546\u673a|\u5408\u540c|\u8054\u7cfb\u4eba|\u62dc\u8bbf|\u9879\u76ee|\u7ebf\u7d22)|\b(?:create|add)\s+(?:a\s+)?(?:deal|contract|contact|visit|project|lead)\b/i.test(text)) return false;
  return /(?:\u521b\u5efa|\u65b0\u5efa|\u6dfb\u52a0|\u589e\u52a0|\u65b0\u589e|\u767b\u8bb0)/.test(text) && /\u5ba2\u6237|\u516c\u53f8|\u4f01\u4e1a/.test(text) || /\b(?:create|add|register|new)\s+(?:a\s+)?(?:customer|client|account|company)\b/i.test(text);
}

export function isCustomerBasicsRequest(text: string): boolean {
  if (text.includes("\u600e\u6837") || /(?:\u4e0d(?:\u8981|\u7528)?|\u522b|\u65e0\u9700)(?:\u4fee\u6539|\u66f4\u65b0|\u8865\u5145|\u8865\u5168|\u5b8c\u5584|\u8c03\u6574|\u586b\u5199|\u586b\u5165)/.test(text)) return false;
  if (/\u5982\u4f55|\u600e\u4e48|\bhow (?:do|to)\b/i.test(text)) return false;
  return !isCustomerCreation(text) && /\u5f53\u524d|\u8fd9\u4e2a|\u8fd9\u5bb6|\u672c\u5ba2\u6237|\u6b64\u5ba2\u6237|\b(?:this|current)\b/i.test(text) && text.length <= 4000 && !/\u5206\u6790|\u8bc4\u4f30|\u5386\u53f2|\u7b56\u7565|\u5546\u673a|\u62dc\u8bbf|\u5408\u540c|\u8054\u7cfb\u4eba|\u5220\u9664|\u5f52\u6863|\u4e0d\u8981|\u4e0d\u7528|\banaly|\bdelete|\barchive|\bdon't\b|\bdo not\b/i.test(text) &&
    /\u8865\u5168|\u5b8c\u5584|\u8865\u5145|\u4fee\u6539|\u66f4\u65b0|\u8c03\u6574|\u6539\u6210|\u6539\u4e3a|\u586b\u5165|\b(?:enrich|update|edit|complete|fill|change)\b/i.test(text) &&
    /\u5ba2\u6237|\u516c\u53f8|\u8d44\u6599|\u4fe1\u606f|\u5b98\u7f51|\u7f51\u5740|\u7701\u4efd|\u884c\u4e1a|\u4eba\u6570|\u5458\u5de5|\u4fe1\u7528\u4ee3\u7801|\b(?:customer|company|details|website|province|industry|employees)\b/i.test(text);
}

/** A useful initial field is local and immediate, before optional enrichment. */
export function customerNameFromInput(text: string): string {
  let value = text.normalize("NFKC").trim();
  const labelled = value.match(/(?:\u516c\u53f8|\u5ba2\u6237|\u4f01\u4e1a)(?:\u540d\u79f0|\u5168\u79f0)?\s*:\s*["\u201c]?([^\n,\u3002;"\u201d]{2,200})/);
  if (labelled) value = labelled[1]!;
  else {
    value = value.replace(/^.*?(?:\u521b\u5efa|\u65b0\u5efa|\u6dfb\u52a0|\u589e\u52a0|\u65b0\u589e|\u767b\u8bb0|\b(?:create|add|register)\b)\s*/i, "");
    for (let i = 0; i < 3; i++) value = value.replace(/^(?:(?:\u4e00\u4e2a|\u4e00\u5bb6|\u5ba2\u6237|\u516c\u53f8|\u4f01\u4e1a|\u540d\u4e3a|\u53eb\u505a|\u53eb)|(?:a\s+|customer\s*|company\s*|client\s*|named\s*|called\s*))\s*[:\s]*/i, "");
    value = value.replace(/^(?:\u5ba2\u6237|\u516c\u53f8|\u4f01\u4e1a|\u540d\u4e3a|\u53eb\u505a)\s*[:\s]*/, "");
  }
  value = value.replace(/^[,\s]+/, "");
  value = value.split(/[\n,\u3002;]|\s+(?:and|with)\s+/i)[0]!.trim().replace(/^["\u201c\u2018]|["\u201d\u2019]$/g, "");
  if (value.length < 2 || value.length > 200 || /^(?:\u4f60|\u8bf7|\u5e2e|\u67e5\u8be2|\u5177\u4f53|\u8d44\u6599|\u57fa\u672c|\u4e00\u4e2a|\u4e00\u5bb6|\u5ba2\u6237$|\u516c\u53f8$|\u4f01\u4e1a$)/.test(value)) return "";
  return value;
}

const choices = { region: "regions", industryId: "industries", segmentId: "segments", customerTypeId: "customerTypes", customerSizeId: "customerSizes", customerNatureId: "customerNatures" } as const;
/** Shape/choice validation only. Uncertain suggestions are editable drafts,
 * not verified facts; a missing quote must not discard unrelated fields. */
export function customerSuggestionPatch(answer: string, current: RegistrationDraftValues, vocab: RegistrationVocab,
  text: string, manual: readonly RegistrationField[]): Partial<RegistrationDraftValues> {
  let raw: unknown;
  try { raw = JSON.parse(answer.replace(/^\s*```(?:json)?\s*/, "").replace(/\s*```\s*$/, "")); } catch { return {}; }
  if (!raw || typeof raw !== "object" || !("fields" in raw)) return {};
  const fields = raw.fields;
  const rows = Array.isArray(fields) ? fields.map(row => row && typeof row === "object" ? [row.field, row.value] : [])
    : fields && typeof fields === "object" ? Object.entries(fields) : [];
  const patch: Partial<RegistrationDraftValues> = {};
  for (const [key, candidate] of rows.slice(0, 30)) {
    if (!REGISTRATION_FIELDS.includes(key as RegistrationField) || (typeof candidate !== "string" && typeof candidate !== "number")) continue;
    const field = key as RegistrationField;
    let value = String(candidate).trim();
    if (!value || value.length > 500 || value === current[field]) continue;
    if (manual.includes(field) && !text.includes(value)) continue;
    if (field === "name" && current.name && !text.includes(value)) continue;
    if (field in choices) {
      const options = vocab[choices[field as keyof typeof choices]];
      const found = options.filter(option => option.id === value || option.name === value);
      if (found.length !== 1) continue;
      value = found[0]!.id;
    } else if (field === "province") {
      const province = ALL_PROVINCES.find(p => p === value || p.replace(/\u7701$|\u5e02$/, "") === value);
      if (!province) continue;
      value = province;
    } else if (field === "employeeCount" && (!/^\d+$/.test(value) || Number(value) > 2147483647)) continue;
    else if (field === "creditCode" && !/^[0-9A-HJ-NPQRTUWXY]{18}$/i.test(value)) continue;
    else if (field === "website") {
      try {
        const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(value) ? value : `https://${value}`);
        if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || !url.hostname.includes(".")) continue;
        value = url.href;
      } catch { continue; }
    }
    patch[field] = value;
  }
  return patch;
}

export function mergeCustomerSuggestions<T extends Record<RegistrationField, string>>(current: T,
  patch: Partial<RegistrationDraftValues>, editedAfterRequest: ReadonlySet<RegistrationField>): T {
  return { ...current, ...Object.fromEntries(REGISTRATION_FIELDS.filter(key => patch[key] !== undefined && !editedAfterRequest.has(key)).map(key => [key, patch[key]])) };
}
