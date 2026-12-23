import type { LeadDetails } from "./lead-workspace";

export type LeadDraftValues = Required<LeadDetails>;
export type LeadDraftField = keyof LeadDraftValues;
export type LeadAccountOption = { id: string; name: string };
export const LEAD_DRAFT_FIELDS = ["companyName", "subject", "summary", "contactName", "nextFollowUpOn"] as const;
export interface LeadDraftInput { text: string; values: LeadDraftValues; manualFields?: readonly LeadDraftField[] }
export type LeadDraftResult = { ok: true; patch: Partial<LeadDraftValues>; partial?: boolean } | { ok: false; error: string };

/** Only explicit single-lead creation goes straight to a form. */
export function isLeadCreation(text: string): boolean {
  if (!text.trim() || text.length > 4000 || /\u4e0d\u8981|\u4e0d\u7528|\u65e0\u9700|\u522b\u65b0\u5efa|\u5982\u4f55|\u600e\u4e48|\u662f\u5426|\u6279\u91cf|\u591a\u6761|\b(?:don't|do not|how|whether|bulk)\b/i.test(text)) return false;
  if (/(?:\u521b\u5efa|\u65b0\u5efa|\u6dfb\u52a0|\u589e\u52a0|\u65b0\u589e|\u767b\u8bb0).{0,8}(?:\u5546\u673a|\u5408\u540c|\u8054\u7cfb\u4eba|\u62dc\u8bbf|\u9879\u76ee|\u5ba2\u6237)|\b(?:create|add)\s+(?:a\s+)?(?:deal|contract|contact|visit|project|customer)\b/i.test(text)) return false;
  return /(?:\u521b\u5efa|\u65b0\u5efa|\u6dfb\u52a0|\u589e\u52a0|\u65b0\u589e|\u767b\u8bb0).{0,8}(?:\u9700\u6c42)?\u7ebf\u7d22/.test(text) || /\b(?:create|add|register|new)\s+(?:a\s+)?lead\b/i.test(text);
}

const clean = (value: string) => value.trim().replace(/^["\u201c]|["\u201d]$/g, "").trim();
const dateValid = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;

/** Cheap, literal input mapping. No website can establish a buyer's demand. */
export function leadDraftFromInput(text: string, accounts: readonly LeadAccountOption[] = []): { patch: Partial<LeadDraftValues>; complete: boolean; companyOnly: boolean } {
  const input = text.normalize("NFKC").trim();
  const patch: Partial<LeadDraftValues> = {};
  const labelledCompany = input.match(/(?:(?:\u516c\u53f8|\u5ba2\u6237)(?:\u540d\u79f0)?|company|customer)\s*:\s*([^\n,;\u3002]+)/i)?.[1];
  const named = accounts.filter(account => input.includes(account.name));
  const company = labelledCompany ? clean(labelledCompany.split(/\s+(?:\u9700\u6c42(?:\u4e3b\u9898)?|\u4e3b\u9898|\u8054\u7cfb\u4eba|demand|subject|contact)\s*:/i)[0]!) : named.length === 1 ? named[0]!.name : "";
  if (company && company.length <= 255) patch.companyName = company;
  const labelledDemand = input.match(/(?:\u9700\u6c42(?:\u4e3b\u9898)?|\u4e3b\u9898|demand|subject)\s*:\s*([^\n;\u3002]+)/i)?.[1];
  const afterCompany = company ? input.slice(input.indexOf(company) + company.length).match(/^\s*[,;:]?\s*(?:\u9700\u8981|\u60f3\u8981|\u8ba1\u5212|needs?|wants?)\s*([^\n;\u3002]+)/i)?.[1] : undefined;
  const demand = clean(labelledDemand ?? afterCompany ?? "").split(/(?:[,;]|\s+)\s*(?:\u8054\u7cfb\u4eba|\u4e0b\u6b21|\u8d1f\u8d23\u4eba|contact|follow.up)/i)[0]!.trim();
  if (demand) { patch.subject = demand.slice(0, 160); patch.summary = demand.slice(0, 500); }
  const contact = input.match(/(?:\u8054\u7cfb\u4eba|contact)\s*:\s*([^\n,;\u3002]+)/i)?.[1];
  if (contact && contact.length <= 255) patch.contactName = clean(contact);
  const date = input.match(/(?:\u4e0b\u6b21(?:\u8ddf\u8fdb)?|\u8ddf\u8fdb(?:\u65e5\u671f)?|follow.up)\s*:\s*(\d{4}-\d{2}-\d{2})/i)?.[1];
  if (date && dateValid(date)) patch.nextFollowUpOn = date;
  const remaining = company ? input.replace(company, "").replace(/\u65b0\u589e|\u6dfb\u52a0|\u767b\u8bb0|\u521b\u5efa|\u65b0\u5efa|\u4e00\u6761|\u4e00\u4e2a|\u9700\u6c42\u7ebf\u7d22|\u7ebf\u7d22|\u516c\u53f8|\u5ba2\u6237|\u540d\u79f0|\b(?:add|create|register|new|a|lead|company|customer|for)\b/gi, "").replace(/[\s\p{P}]/gu, "") : input;
  return { patch, complete: !!patch.companyName && !!patch.subject, companyOnly: !!company && !remaining };
}

/** A malformed optional value must not discard the other editable fields. */
export function leadSuggestionPatch(answer: string, text: string, current: LeadDraftValues, manual: readonly LeadDraftField[] = []): Partial<LeadDraftValues> {
  let fields: Record<string, unknown>;
  try {
    const parsed = JSON.parse(answer.replace(/^\s*```(?:json)?\s*/, "").replace(/\s*```\s*$/, ""));
    if (!parsed?.fields || typeof parsed.fields !== "object" || Array.isArray(parsed.fields)) return {};
    fields = parsed.fields;
  } catch { return {}; }
  const patch: Partial<LeadDraftValues> = {};
  for (const field of LEAD_DRAFT_FIELDS) {
    if (typeof fields[field] !== "string") continue;
    const value = (fields[field] as string).trim();
    if (!value || value.length > (field === "summary" ? 500 : field === "subject" ? 160 : 255)) continue;
    if (manual.includes(field) && value !== current[field] && !text.includes(value)) continue;
    if (field === "nextFollowUpOn" && (!dateValid(value) || !text.includes(value))) continue;
    if ((field === "companyName" || field === "contactName") && !text.includes(value) && value !== current[field]) continue;
    // A company-only request has no new demand to invent. Leave it for the user.
    if ((field === "subject" || field === "summary") && !current.subject && leadDraftFromInput(text, current.companyName ? [{ id: "current", name: current.companyName }] : []).companyOnly) continue;
    patch[field] = value;
  }
  return patch;
}

/** Human changes, including clearing a field, win over every late suggestion. */
export function mergeLeadSuggestions(current: LeadDraftValues, patch: Partial<LeadDraftValues>, edited: ReadonlySet<LeadDraftField>, accounts: readonly LeadAccountOption[]): LeadDraftValues {
  const next = { ...current };
  for (const field of LEAD_DRAFT_FIELDS) if (patch[field] !== undefined && !edited.has(field)) Object.assign(next, { [field]: patch[field] });
  if (next.companyName !== current.companyName && !edited.has("contactName") && patch.contactName === undefined) next.contactName = null;
  if (next.companyName !== current.companyName && !edited.has("accountId") && !edited.has("contactId") && !edited.has("companyName") && next.companyName) {
    const exact = accounts.filter(account => account.name.normalize("NFKC").trim().toLowerCase() === next.companyName.normalize("NFKC").trim().toLowerCase());
    const accountId = exact.length === 1 ? exact[0]!.id : null;
    if (accountId !== next.accountId) { next.accountId = accountId; next.contactId = null; }
  }
  return next;
}
