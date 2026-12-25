import type { InstalmentCreationInput, InstalmentCreationResult, InstalmentCreationValues } from "../../domains/delivery/lib/instalment-creation";
import { validCloseDate } from "../../domains/pipeline/lib/opportunity-draft";
import { nativeCreationHandoff, requestNativeDraft } from "./native-creation-client";
const handoff = nativeCreationHandoff("/collection/instalment");
export const stageInstalmentCreation = (scope: string, text: string, projectId?: string, accountId?: string, now = Date.now()) => handoff.stage(scope, text, { ...(projectId ? { project: projectId } : {}), ...(accountId ? { account: accountId } : {}) }, now);
export const readInstalmentCreation = handoff.read;
export const clearInstalmentCreation = handoff.clear;
export const requestInstalmentDraft = (input: InstalmentCreationInput, signal?: AbortSignal): Promise<InstalmentCreationResult> => requestNativeDraft<InstalmentCreationResult>("/api/instalments/draft", input, signal);
export function isInstalmentCreationPage(path: string, params: { has: (key: string) => boolean }) { return path === "/collection/instalment" && !["xyTask", "xyForm"].some(key => params.has(key)); }
export function instalmentCreationValidation(form: InstalmentCreationValues) {
  const missing = (["projectId", "milestoneId", "plannedAmount", "currency"] as const).filter(key => !form[key].trim());
  const invalidAmount = !/^\d+(?:\.\d{1,2})?$/.test(form.plannedAmount) || Number(form.plannedAmount) <= 0 || Number(form.plannedAmount) >= 1e16;
  const invalidCurrency = !/^[a-z]{3}$/i.test(form.currency.trim());
  const invalidDate = !!form.dueAt && !validCloseDate(form.dueAt);
  return { missing, invalidAmount, invalidCurrency, invalidDate, ready: !missing.length && !invalidAmount && !invalidCurrency && !invalidDate };
}
