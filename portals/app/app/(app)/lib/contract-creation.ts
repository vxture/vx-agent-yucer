import type { ContractCreationInput, ContractCreationResult, ContractCreationValues } from "../../domains/delivery/lib/contract-creation";
import { validCloseDate } from "../../domains/pipeline/lib/opportunity-draft";
import { nativeCreationHandoff, requestNativeDraft } from "./native-creation-client";
const handoff = nativeCreationHandoff("/account/contract/new");
export const stageContractCreation = (scope: string, text: string, accountId?: string, opportunityId?: string, now = Date.now()) => handoff.stage(scope, text, { ...(accountId ? { account: accountId } : {}), ...(opportunityId ? { opportunity: opportunityId } : {}) }, now);
export const readContractCreation = handoff.read;
export const clearContractCreation = handoff.clear;
export const requestContractDraft = (input: ContractCreationInput, signal?: AbortSignal): Promise<ContractCreationResult> => requestNativeDraft<ContractCreationResult>("/api/contracts/draft", input, signal);
export const contractCreationReturnHref = (accountId: string) => `/account/${encodeURIComponent(accountId)}?ledger=contracts#account-business`;
export function contractCreationValidation(form: ContractCreationValues) {
  const required = ["accountId", "contractNo", "name", "currency"] as const;
  const missing = required.filter(key => !form[key].trim());
  const errors = {
    invalidDates: [form.termStart, form.termEnd, form.signedAt].some(d => !!d && !validCloseDate(d)) || !!form.termStart && !!form.termEnd && form.termEnd < form.termStart,
    invalidAmount: !!form.totalAmount.trim() && (!/^\d+(?:\.\d{1,2})?$/.test(form.totalAmount) || Number(form.totalAmount) >= 1e16),
    invalidNotice: !/^\d{1,3}$/.test(form.noticeDays) || Number(form.noticeDays) > 365,
    invalidCurrency: !/^[A-Z]{3}$/.test(form.currency),
    longNo: form.contractNo.trim().length > 64,
    longName: form.name.trim().length > 255,
  };
  return { missing, ...errors, ready: !missing.length && Object.values(errors).every(error => !error) };
}
export function isContractCreationPage(path: string, params: { has: (key: string) => boolean }) { return path === "/account/contract/new" && !["xyTask", "xyForm"].some(k => params.has(k)); }
