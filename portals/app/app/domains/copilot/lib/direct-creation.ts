import { customerNameFromInput, isCustomerCreation } from "../../account/lib/customer-draft";
import { isLeadCreation, leadDraftFromInput } from "../../signal/lib/lead-draft";

export const DIRECT_CREATION_KEY = "direct-creation";
// An existing private-draft envelope; the reserved server-owned key and
// explicit rule version distinguish this ledger from editable user notes.
export const DIRECT_CREATION_CONTRACT = "private-notes/1";
export const DIRECT_CREATION_RULE = "xiaoyu-create/1";
export type CreationModule = "account" | "lead";
export type CreationStatus = "needs_input" | "draft" | "ready" | "succeeded" | "existing" | "cancelled";
export interface CreationResult { kind: CreationModule; id: string; name: string; number: string; href: string; version?: string }
export interface DirectCreation {
  ruleVersion: typeof DIRECT_CREATION_RULE;
  requestId: string; taskId: string; revision: number; module: CreationModule;
  command: string; answers: string[]; perform: boolean;
  fields: Record<string, string>; status: CreationStatus;
  missing: string[]; sources: string[]; result?: CreationResult;
  candidates?: CreationResult[];
  error?: string;
}
const draftOnly = /(?:\u5148\u4e0d|\u6682\u4e0d|\u4e0d\u8981|\u522b)(?:\u81ea\u52a8)?(?:\u4fdd\u5b58|\u63d0\u4ea4|\u767b\u8bb0)|\u53ea(?:\u8981)?(?:\u8349\u7a3f|\u586b\u5199)|\u7b49\u6211(?:\u770b|\u786e\u8ba4)|\b(?:draft only|do not save|don't save|wait for me)\b/i;
const notInstruction = /^(?:["\u201c\u2018]|\u5982\u679c|\u5047\u5982|\u5047\u8bbe|\u6bd4\u5982|\u4f8b\u5982|\u4e3e\u4f8b|\u539f\u6587|\u5f15\u7528|\u7f51\u9875|\u6750\u6599|\u6587\u6863|\u90ae\u4ef6|\b(?:if|suppose|example|quote|document|website)\b)/i;
const help = /\u5982\u4f55|\u600e\u4e48|\u600e\u6837|\u80fd\u5426|\u80fd\u4e0d\u80fd|\u662f\u5426|\b(?:how to|how do|can you explain|whether)\b/i;

/** A server-rechecked business intent, never a model-supplied approval flag.
 * Existing extraction remains separate from the human's requested effect. */
export function directCreationIntent(text: string): { module: CreationModule; perform: boolean } | null {
  const input = text.normalize("NFKC").trim();
  if (!input || input.length > 4000 || notInstruction.test(input) || help.test(input)) return null;
  const commandStarts = /^(?:(?:\u8bf7\u4f60?|\u9ebb\u70e6\u4f60?|\u5e2e\u6211|\u66ff\u6211|\u7ed9\u6211|\u5e2e\u5fd9|\u6211\u8981|\u6211\u60f3|\u6211\u9700\u8981|\u5c0f\u807f)[,\s]*){0,3}(?:\u521b\u5efa|\u65b0\u5efa|\u6dfb\u52a0|\u589e\u52a0|\u65b0\u589e|\u767b\u8bb0)/.test(input) ||
    /^(?:(?:please|can you|could you|would you|help me|xiaoyu)[,\s]+){0,3}(?:create|add|register|new)\b/i.test(input);
  if (!commandStarts) return null;
  const draft = draftOnly.test(input);
  const command = draft ? input.replace(new RegExp(draftOnly.source, "gi"), "") : input;
  const account = isCustomerCreation(command), lead = isLeadCreation(command);
  if (account === lead) return null;
  return { module: account ? "account" : "lead", perform: !draft };
}

export const CREATION_FIELDS = {
  account: ["name", "website", "creditCode", "province", "region", "industryId", "segmentId", "customerTypeId", "customerSizeId", "customerNatureId", "employeeCount"],
  lead: ["companyName", "subject", "summary", "contactName", "nextFollowUpOn"],
} as const;

export function creationFields(module: CreationModule, text: string): Record<string, string> {
  if (module === "lead") return Object.fromEntries(Object.entries(leadDraftFromInput(text).patch).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
  const named = isCustomerCreation(text) || /(?:\u516c\u53f8|\u5ba2\u6237)(?:\u540d\u79f0|\u5168\u79f0)?\s*[:\uff1a]/.test(text);
  const name = named ? customerNameFromInput(text).replace(/(?:\u8fd9\u4e2a|\u8fd9\u5bb6)?\u5ba2\u6237$/, "").trim() : "";
  const website = text.match(/(?:\u5b98\u7f51|\u7f51\u5740|website)\s*[:\uff1a]?\s*(https?:\/\/[^\s,;\u3002\uff0c]+)/i)?.[1];
  return { ...(name ? { name } : {}), ...(website ? { website } : {}) };
}

/** The original operation survives a required-field answer. No extra create
 * command or second authorization is needed after that answer. */
export function continueCreation(state: DirectCreation, text: string, patch?: Record<string, string>): DirectCreation {
  if (["succeeded", "existing", "cancelled"].includes(state.status)) throw Error("creation_finished");
  const answer = text.trim();
  if (!answer || answer.length > 4000) throw Error("invalid_creation_input");
  if (!patch && /^(?:\u67e5\u8be2|\u67e5\u770b|\u5206\u6790|\u5220\u9664|\b(?:find|search|analyse|analyze|delete)\b)/i.test(answer)) return state;
  const next = structuredClone(state);
  next.answers.push(answer);
  delete next.error;
  const submitting = /^(?:\u4fdd\u5b58|\u767b\u8bb0|\u521b\u5efa|\u65b0\u589e|\u53ef\u4ee5[\uff0c,\s]*(?:\u6309\u8fd9\u4e2a\u505a)?|\u6309\u8fd9\u4e2a\u505a|save|create|go ahead)[\s\u3002.!]*$/i.test(answer);
  if (/^(?:\u53d6\u6d88|\u505c\u6b62|\u4e0d\u767b\u8bb0\u4e86|cancel|stop)[\s\u3002.!]*$/i.test(answer)) return { ...next, status: "cancelled", perform: false };
  if (draftOnly.test(answer)) next.perform = false;
  else if (submitting) next.perform = true;
  const fields = creationFields(state.module, answer);
  if (!submitting && !Object.keys(fields).length && state.missing.length === 1 && !directCreationIntent(answer) && !help.test(answer) && !draftOnly.test(answer) &&
    !/^(?:\u67e5\u8be2|\u67e5\u770b|\u5206\u6790|\u5220\u9664|\u65b0\u589e|\u6dfb\u52a0|\u53d6\u6d88|\u4e0d\u8981|\u5982\u679c|\u4f8b\u5982|\b(?:find|search|analyse|analyze|delete|cancel|do not|how|if)\b)/i.test(answer)) {
    fields[state.missing[0]!] = answer;
    if (state.missing[0] === "subject") fields.summary = answer;
  }
  // The current form snapshot may add manual values, but it must not erase
  // the answer just supplied in this message (including a required-field reply).
  for (const [field, value] of Object.entries({ ...patch, ...fields })) {
    if (!(CREATION_FIELDS[state.module] as readonly string[]).includes(field) || typeof value !== "string" || value.length > 500) throw Error("invalid_creation_fields");
    next.fields[field] = value.trim();
  }
  return creationReady(next);
}

export function creationReady(state: DirectCreation): DirectCreation {
  const required = state.module === "account" ? ["name"] : ["companyName", "subject"];
  const missing = required.filter(key => !state.fields[key]?.trim());
  return { ...state, missing, status: missing.length ? "needs_input" : state.perform ? "ready" : "draft" };
}
