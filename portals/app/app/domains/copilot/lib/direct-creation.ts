import { businessOperationIntent, continueBusinessOperation, operationAllowsBlank, operationRequiredFields, type BusinessOperation } from "./business-operation";
import { catalogUpdateIntent, continueCatalogUpdate, type CatalogUpdate } from "./catalog-update";
import { SETTLEMENT_CREATION_FIELDS, settlementCreationFields, settlementCreationIntent, settlementCreationPatch, settlementCreationAnswer, isSettlementCreation, type SettlementCreationModule } from "./settlement-creation";
import { customerNameFromInput, isCustomerCreation } from "../../account/lib/customer-draft";
import { isLeadCreation, leadDraftFromInput } from "../../signal/lib/lead-draft";
import { REFERENCE_CREATION_FIELDS, referenceCreationFields, referenceCreationIntent, type ReferenceCreationModule } from "./reference-creation";
import { SALES_CREATION_FIELDS, salesCreationFields, salesCreationIntent, isSalesCreation, type SalesCreationModule } from "./sales-creation";
import type { TaskObject } from "./task-contract";

export const DIRECT_CREATION_KEY = "direct-creation";
// An existing private-draft envelope; the reserved server-owned key and
// explicit rule version distinguish this ledger from editable user notes.
export const DIRECT_CREATION_CONTRACT = "private-notes/1";
export const DIRECT_CREATION_RULE = "xiaoyu-create/1";
export type CreationModule = "signal" | "sales_plan" | "sales_target" | "strategy" | "account" | "lead" | ReferenceCreationModule | SalesCreationModule | SettlementCreationModule;
export type CreationStatus = "needs_input" | "draft" | "ready" | "succeeded" | "existing" | "cancelled";
export interface CreationResult { changes?: Array<{ field: string; before: string; after: string }>; details?: Array<{ key: string; subject?: string; value: string | number | null; currency?: string }>; removed?: true; transferred?: true; change?: { field: string; before: string; after: string }; reportingScope?: { scopeType: "workspace" | "territory" | "owner"; territoryId: string | null; ownerSub: string | null }; operation?: string; kind: CreationModule | "forecast"; id: string; name: string; number: string; href: string; version?: string; accountId?: string; campaignId?: string; projectId?: string }
export interface CreationChoice { value: string; label: string }
export interface DirectCreation {
  ruleVersion: typeof DIRECT_CREATION_RULE;
  requestId: string; taskId: string; revision: number; module: CreationModule;
  command: string; answers: string[]; perform: boolean;
  businessOperation?: BusinessOperation;
  catalogUpdate?: CatalogUpdate;
  fields: Record<string, string>; status: CreationStatus;
  missing: string[]; sources: string[]; result?: CreationResult;
  candidates?: CreationResult[];
  error?: string;
  choices?: Record<string, CreationChoice[]>;
}
const draftOnly = /(?:\u5148\u4e0d|\u6682\u4e0d|\u4e0d\u8981|\u522b)(?:\u81ea\u52a8)?(?:\u4fdd\u5b58|\u63d0\u4ea4|\u767b\u8bb0)|\u53ea(?:\u8981)?(?:\u8349\u7a3f|\u586b\u5199)|\u7b49\u6211(?:\u770b|\u786e\u8ba4)|\b(?:draft only|do not save|don't save|wait for me)\b/i;
const notInstruction = /^(?:["\u201c\u2018]|\u5982\u679c|\u5047\u5982|\u5047\u8bbe|\u6bd4\u5982|\u4f8b\u5982|\u4e3e\u4f8b|\u539f\u6587|\u5f15\u7528|\u7f51\u9875|\u6750\u6599|\u6587\u6863|\u90ae\u4ef6|\b(?:if|suppose|example|quote|document|website)\b)/i;
const help = /\u5982\u4f55|\u600e\u4e48|\u600e\u6837|\u80fd\u5426|\u80fd\u4e0d\u80fd|\u662f\u5426|\b(?:how to|how do|can you explain|whether)\b/i;

const creationNouns = ["\u5ba2\u6237\u8054\u7cfb\u4eba", "\u5ba2\u6237", "\u8054\u7cfb\u4eba", "\u4ea7\u54c1", "\u65b9\u6848", "\u89e3\u51b3\u65b9\u6848", "\u7ec6\u5206\u5e02\u573a", "\u7ebf\u7d22", "\u5546\u673a", "\u62dc\u8bbf", "\u6d3b\u52a8\u6267\u884c\u9879", "\u6d3b\u52a8\u6267\u884c\u4efb\u52a1", "\u6267\u884c\u9879", "\u6267\u884c\u4efb\u52a1", "\u8425\u9500\u6d3b\u52a8", "\u6d3b\u52a8", "\u5408\u540c", "\u4ea4\u4ed8\u9879\u76ee", "\u9879\u76ee", "\u91cc\u7a0b\u7891", "\u56de\u6b3e\u8ba1\u5212", "\u56de\u6b3e\u671f\u6b21"];
const englishCreationNouns = ["customer", "contact", "product", "solution", "segment", "lead", "opportunity", "deal", "visit", "campaign", "execution", "contract", "delivery project", "project", "milestone", "instalment", "installment", "collection plan"];
function visitCreationTail(tail: string): boolean {
  let rest = tail.trimStart().replace(/^(?:\u4eca\u5929|\u660e\u5929|\u540e\u5929|\u672c\u5468|\u4e0b\u5468)/, "").trimStart();
  rest = rest.replace(/^(?:\u4e0a\u5348|\u4e0b\u5348|\u665a\u4e0a)/, "").trimStart();
  return /^\u53bb?(?:\u4e00[\u6b21\u573a])?\u62dc\u8bbf/.test(rest);
}
/** Count named effects in small, independently readable clauses. This does not
 * select tools or turn quoted/help text into authorization. */
export function creationOperationCount(input: string): number {
  const chinese = Array.from(input.matchAll(/\u65b0\u589e|\u65b0\u5efa|\u6dfb\u52a0|\u589e\u52a0|\u521b\u5efa|\u767b\u8bb0|\u5f55\u5165/g)).filter(match => {
    const tail = input.slice(match.index! + match[0].length).replace(/^\u4e00[\u4e2a\u4f4d\u5bb6\u6b3e\u5957\u9879\u4efd\u7b14\u671f]/, "");
    if (tail.startsWith("\u6d4b\u8bd5\u5546\u673a")) return true;
    return !tail.startsWith("\u4ea7\u54c1\u7ec4\u5408") && creationNouns.some(noun => tail.startsWith(noun));
  }).length;
  const visits = Array.from(input.matchAll(/\u5b89\u6392|\u8ba1\u5212/g)).filter(match => visitCreationTail(input.slice(match.index! + match[0].length))).length;
  const english = Array.from(input.matchAll(/\b(?:create|add|register|new|schedule)\s+/gi)).filter(match => {
    const tail = input.slice(match.index! + match[0].length).toLowerCase().replace(/^an?\s+/, "").replace(/\s+/g, " ");
    return englishCreationNouns.some(noun => tail.startsWith(noun) && !/[a-z0-9_]/.test(tail[noun.length] ?? ""));
  }).length;
  return chinese + visits + english;
}

/** A server-rechecked business intent, never a model-supplied approval flag.
 * Existing extraction remains separate from the human's requested effect. */
export function directCreationIntent(text: string): { module: CreationModule; perform: boolean } | null {
  const input = text.normalize("NFKC").trim();
  if (!input || input.length > 4000 || notInstruction.test(input) || help.test(input)) return null;
  if (creationOperationCount(input) > 1) return null;
  const commandStarts = /^(?:(?:\u8bf7\u4f60?|\u9ebb\u70e6\u4f60?|\u5e2e\u6211|\u66ff\u6211|\u7ed9\u6211|\u5e2e\u5fd9|\u6211\u8981|\u6211\u60f3|\u6211\u9700\u8981|\u5c0f\u807f)[,\s]*){0,3}(?:\u521b\u5efa|\u65b0\u5efa|\u6dfb\u52a0|\u589e\u52a0|\u65b0\u589e|\u767b\u8bb0|\u5f55\u5165)/.test(input) ||
    /^(?:(?:please|can you|could you|would you|help me|xiaoyu)[,\s]+){0,3}(?:create|add|register|new|schedule)\b/i.test(input);
  if (!commandStarts && !/^(?:(?:\u8bf7|\u5e2e\u6211|\u7ed9\u6211)[,\s]*)?(?:\u5b89\u6392|\u8ba1\u5212).{0,20}\u62dc\u8bbf/.test(input) && !/^(?:\u8bf7)?(?:\u7ed9|\u4e3a)[^,;\n]{1,255}(?:\u6dfb\u52a0|\u65b0\u589e|\u65b0\u5efa|\u521b\u5efa|\u589e\u52a0|\u767b\u8bb0)(?:\u4e00[\u4e2a\u6761])?(?:\u6d4b\u8bd5)?(?:\u8054\u7cfb\u4eba|\u5546\u673a)/.test(input)) return null;
  const draft = draftOnly.test(input);
  const command = draft ? input.replace(new RegExp(draftOnly.source, "gi"), "") : input;
  const settlement = settlementCreationIntent(command);
  if (settlement) return { module: settlement, perform: !draft };
  const sales = salesCreationIntent(command);
  if (sales) return { module: sales, perform: !draft };
  const reference = referenceCreationIntent(command);
  if (reference) return { module: reference, perform: !draft };
  const account = isCustomerCreation(command), lead = isLeadCreation(command);
  if (account === lead) return null;
  return { module: account ? "account" : "lead", perform: !draft };
}

/** Both are short business operations of the same Xiaoyu, with the original
 * durable request/result protocol. The server re-parses the human command. */
export const directBusinessIntent = (text: string): { module: CreationModule; perform: boolean; businessOperation?: BusinessOperation; catalogUpdate?: CatalogUpdate; fields?: Record<string, string> } | null => businessOperationIntent(text) ?? catalogUpdateIntent(text) ?? directCreationIntent(text);

export const CREATION_FIELDS = {
  signal: [],
  strategy: ["name", "period", "objective", "changeReason"],
  sales_plan: ["year", "assumptions"], sales_target: ["period", "metric", "scopeType", "value", "currency"],
  account: ["name", "website", "creditCode", "province", "region", "industryId", "segmentId", "customerTypeId", "customerSizeId", "customerNatureId", "employeeCount"],
  lead: ["companyName", "subject", "summary", "contactName", "nextFollowUpOn"],
  ...REFERENCE_CREATION_FIELDS,
  ...SALES_CREATION_FIELDS,
  ...SETTLEMENT_CREATION_FIELDS,
} as const;

export function creationFields(module: CreationModule, text: string): Record<string, string> {
  if (["signal", "strategy", "sales_plan", "sales_target"].includes(module)) return {};
  if (isSettlementCreation(module)) return settlementCreationFields(module, text);
  if (isSalesCreation(module)) return salesCreationFields(module, text);
  if (module !== "account" && module !== "lead") return referenceCreationFields(module as ReferenceCreationModule, text);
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
  if (state.businessOperation) {
    const next = continueBusinessOperation(state, text, patch);
    return next.status === "cancelled" ? next : creationReady(next);
  }
  if (state.catalogUpdate) {
    const next = continueCatalogUpdate(state, text, patch);
    return next.status === "cancelled" ? next : creationReady(next);
  }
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
  if (!submitting && !Object.keys(fields).length && state.missing.length === 1 && !patch?.[state.missing[0]!] && !directCreationIntent(answer) && !help.test(answer) && !draftOnly.test(answer) &&
    !/^(?:\u67e5\u8be2|\u67e5\u770b|\u5206\u6790|\u5220\u9664|\u65b0\u589e|\u6dfb\u52a0|\u53d6\u6d88|\u4e0d\u8981|\u5982\u679c|\u4f8b\u5982|\b(?:find|search|analyse|analyze|delete|cancel|do not|how|if)\b)/i.test(answer)) {
    fields[state.missing[0]!] = isSettlementCreation(state.module) ? settlementCreationAnswer(state.module, state.missing[0]!, answer) : answer;
    if (state.module === "lead" && state.missing[0] === "subject") fields.summary = answer;
  }
  // The current form snapshot may add manual values, but it must not erase
  // the answer just supplied in this message (including a required-field reply).
  const supplied = { ...patch, ...fields };
  const changes = isSettlementCreation(state.module) ? settlementCreationPatch(state.module, state.fields, supplied) : supplied;
  for (const [field, value] of Object.entries(changes)) {
    if (!(CREATION_FIELDS[state.module] as readonly string[]).includes(field) || typeof value !== "string" || value.length > creationFieldLimit(field)) throw Error("invalid_creation_fields");
    next.fields[field] = value.trim();
  }
  return creationReady(next);
}

export const creationFieldLimit = (key: string) => ["items", "requirement", "attendeeNames"].includes(key) ? 4000 : key === "goal" ? 1000 : 500;

export function creationReady(state: DirectCreation): DirectCreation {
  const required = creationRequiredFields(state);
  const missing = required.filter(key => {
    if (state.businessOperation && (state.businessOperation.field === key || state.businessOperation.fields?.includes(key)) && operationAllowsBlank(state.businessOperation, key)) return !Object.hasOwn(state.fields, key);
    if (key === "value" && state.catalogUpdate) return !Object.hasOwn(state.fields, "value") || state.catalogUpdate.field === "name" && !state.fields.value?.trim();
    return !state.fields[key]?.trim();
  });
  return { ...state, missing, status: missing.length ? "needs_input" : state.perform ? "ready" : "draft" };
}

export function creationRequiredFields(state: DirectCreation): string[] {
  if (state.businessOperation) return operationRequiredFields(state);
  if (state.catalogUpdate) return ["targetId", "value"];
  if (state.module === "contract") return ["accountId", "contractNo", "name", "currency", "noticeDays"];
  if (state.module === "project") return ["accountId", "projectNo", "name", "currency", "engagementType"];
  if (state.module === "milestone") return ["projectId", "name"];
  if (state.module === "instalment") return ["projectId", "milestoneId", "plannedAmount", "currency"];
  if (state.module === "opportunity") return ["name", "accountId", "requirement"];
  if (state.module === "visit") return ["subject", "accountId"];
  if (state.module === "campaign") return ["name"];
  if (state.module === "execution") return ["title", "campaignId"];
  if (state.module === "lead") return ["companyName", "subject"];
  if (state.module === "contact") return ["name", "accountId"];
  if (state.module === "product") return ["name", "unitId"];
  return state.module === "solution" ? ["name", "items"] : ["name"];
}

/** Child results retain their actual IDs in the request ledger.
 * Their parent customer/campaign is the supported scoped reference anchor.
 * Reading a creation result does not assemble visit analysis/report context. */
export function creationSourceObject(result: CreationResult): TaskObject {
  if (result.kind === "forecast") throw Error("creation_result_unavailable");
  if (result.kind === "execution") {
    if (!result.campaignId) throw Error("creation_result_unavailable");
    return { kind: "campaign", id: result.campaignId };
  }
  if (!isSettlementCreation(result.kind) && result.kind !== "contact" && result.kind !== "visit") return { kind: result.kind, id: result.id };
  if (!result.accountId) throw Error("creation_result_unavailable");
  return { kind: "account", id: result.accountId };
}
