export const CONTACT_DRAFT_FIELDS = ["companyName", "name", "title", "department", "email", "mobile", "wechat"] as const;
export type ContactTextField = typeof CONTACT_DRAFT_FIELDS[number];
export type ContactDraftValues = Record<ContactTextField, string> & { accountId: string };
export type ContactDraftField = keyof ContactDraftValues;
export type ContactAccountOption = { id: string; name: string };
export interface ContactAssistInput { text: string; values: ContactDraftValues; manualFields?: readonly ContactDraftField[] }
export type ContactAssistResult = { ok: true; patch: Partial<ContactDraftValues>; partial?: boolean } | { ok: false; error: string };
export const CONTACT_FIELD_LIMITS: Record<ContactTextField, number> = { companyName: 255, name: 255, title: 255, department: 128, email: 255, mobile: 64, wechat: 128 };
export const blankContactDraft: ContactDraftValues = { accountId: "", companyName: "", name: "", title: "", department: "", email: "", mobile: "", wechat: "" };

export function isContactCreation(text: string): boolean {
  if (!text.trim() || text.length > 4000 || /\u4e0d\u8981|\u4e0d\u7528|\u65e0\u9700|\u522b\u65b0\u5efa|\u5982\u4f55|\u600e\u4e48|\u662f\u5426|\u6279\u91cf|\u591a\u4f4d|\b(?:don't|do not|how|whether|bulk)\b/i.test(text)) return false;
  if (/(?:\u521b\u5efa|\u65b0\u5efa|\u6dfb\u52a0|\u589e\u52a0|\u65b0\u589e|\u767b\u8bb0).{0,6}(?:\u5546\u673a|\u5408\u540c|\u62dc\u8bbf|\u9879\u76ee|\u7ebf\u7d22)|\b(?:create|add)\s+(?:a\s+)?(?:deal|contract|visit|project|lead)\b/i.test(text)) return false;
  if (/(?:\u521b\u5efa|\u65b0\u5efa|\u6dfb\u52a0|\u65b0\u589e)(?:\u4e00[\u4e2a\u5bb6])?\u5ba2\u6237(?!\u8054\u7cfb\u4eba)|\b(?:create|add)\s+(?:a\s+)?(?:customer|company)\b/i.test(text)) return false;
  return /(?:\u521b\u5efa|\u65b0\u5efa|\u6dfb\u52a0|\u589e\u52a0|\u65b0\u589e|\u767b\u8bb0).{0,8}(?:\u8054\u7cfb\u4eba)/.test(text) || /\b(?:create|add|register|new)\s+(?:a\s+)?contact\b/i.test(text);
}

const labels: Record<ContactTextField, string> = {
  companyName: "(?:\u6240\u5c5e)?(?:\u5ba2\u6237|\u516c\u53f8)(?:\u540d\u79f0)?|company|customer",
  name: "\u8054\u7cfb\u4eba(?:\u59d3\u540d)?|\u59d3\u540d|contact|name",
  title: "\u804c\u52a1|\u804c\u4f4d|title|position",
  department: "\u90e8\u95e8|department|dept",
  email: "\u90ae\u7bb1|\u7535\u5b50\u90ae\u4ef6|e-?mail",
  mobile: "\u624b\u673a(?:\u53f7)?|\u7535\u8bdd|mobile|phone|tel",
  wechat: "\u5fae\u4fe1(?:\u53f7)?|wechat|weixin",
};
const labelBoundary = new RegExp(`\\s+(?:${Object.values(labels).join("|")})\\s*:`, "i");
const clean = (text: string) => text.trim().replace(/^["\u201c]|["\u201d]$/g, "").trim();
const canonical = (text: string) => text.normalize("NFKC").trim();

/** Literal labels and recognizable supplied channels need no inference. A name
 * becomes editable first even when remaining free text needs one extraction. */
export function contactDraftFromInput(text: string, accounts: readonly ContactAccountOption[] = []): { patch: Partial<ContactDraftValues>; complete: boolean; literalOnly: boolean } {
  const input = canonical(text), patch: Partial<ContactDraftValues> = {};
  let remaining = input;
  for (const field of CONTACT_DRAFT_FIELDS) {
    const found = input.match(new RegExp(`(?:${labels[field]})\\s*:\\s*([^\\n,;\\u3002]+)`, "i"));
    const value = found?.[1] ? clean(found[1].split(labelBoundary)[0]!) : "";
    if (value && value.length <= CONTACT_FIELD_LIMITS[field]) { patch[field] = value; remaining = remaining.replace(value, ""); }
  }
  if (!patch.companyName) {
    const matches = accounts.filter(account => input.includes(canonical(account.name)));
    if (matches.length === 1) { patch.companyName = matches[0]!.name; remaining = remaining.replace(canonical(matches[0]!.name), ""); }
  }
  if (!patch.name) {
    const named = input.match(/(?:\u65b0\u589e|\u65b0\u5efa|\u6dfb\u52a0|\u521b\u5efa|\u767b\u8bb0)(?:\u4e00\u4f4d|\u4e00\u4e2a)?(?:\u5ba2\u6237)?\u8054\u7cfb\u4eba\s*[:\s]?\s*([^\n,;\u3002]{1,255})/);
    const value = named ? clean(named[1]!.split(labelBoundary)[0]!) : "";
    if (value && !/\u4ed6\u662f|\u5979\u662f|\u5c31\u804c|\u62c5\u4efb|\s/.test(value)) { patch.name = value; remaining = remaining.replace(value, ""); }
  }
  if (!patch.email) {
    const value = input.match(/[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0];
    if (value && value.length <= CONTACT_FIELD_LIMITS.email) { patch.email = value; remaining = remaining.replace(value, ""); }
  }
  if (!patch.mobile) {
    const value = input.match(/(?<!\d)(?:\+86[ -]?)?1[3-9]\d{9}(?!\d)/)?.[0];
    if (value) { patch.mobile = value; remaining = remaining.replace(value, ""); }
  }
  remaining = remaining.replace(new RegExp(Object.values(labels).join("|"), "gi"), "")
    .replace(/\u65b0\u589e|\u65b0\u5efa|\u6dfb\u52a0|\u521b\u5efa|\u767b\u8bb0|\u589e\u52a0|\u4e00\u4f4d|\u4e00\u4e2a|\u7ed9|\u4e3a|\u5f53\u524d|\u8fd9\u4e2a|\u8fd9\u5bb6|\b(?:add|create|register|new|a|for|this|current)\b/gi, "").replace(/[\s\p{P}]/gu, "");
  return { patch, complete: !!patch.name && !remaining, literalOnly: !remaining && !!Object.keys(patch).length };
}

/** Contact identity and channels come only from supplied material, never model
 * memory or an unrelated person's profile. A bad field does not reject others. */
export function contactSuggestionPatch(answer: string, text: string, current: ContactDraftValues, manual: readonly ContactDraftField[] = []): Partial<ContactDraftValues> {
  let fields: Record<string, unknown>;
  try {
    const raw = JSON.parse(answer.replace(/^\s*```(?:json)?\s*/, "").replace(/\s*```\s*$/, ""));
    if (!raw?.fields || typeof raw.fields !== "object" || Array.isArray(raw.fields)) return {};
    fields = raw.fields;
  } catch { return {}; }
  const patch: Partial<ContactDraftValues> = {};
  for (const field of CONTACT_DRAFT_FIELDS) {
    const value = typeof fields[field] === "string" ? (fields[field] as string).trim() : "";
    if (!value || value.length > CONTACT_FIELD_LIMITS[field]) continue;
    const supplied = canonical(text).includes(canonical(value));
    if (!supplied && value !== current[field] || manual.includes(field) && value !== current[field] && !supplied) continue;
    patch[field] = value;
  }
  return patch;
}

export function mergeContactSuggestions<T extends ContactDraftValues>(current: T, patch: Partial<ContactDraftValues>, edited: ReadonlySet<ContactDraftField>, accounts: readonly ContactAccountOption[]): T {
  const next = { ...current };
  for (const field of CONTACT_DRAFT_FIELDS) if (patch[field] !== undefined && !edited.has(field)) next[field] = patch[field]!;
  if (next.companyName !== current.companyName && !edited.has("companyName") && !edited.has("accountId")) {
    const exact = accounts.filter(account => canonical(account.name).toLowerCase() === canonical(next.companyName).toLowerCase());
    next.accountId = exact.length === 1 ? exact[0]!.id : "";
  }
  return next;
}
