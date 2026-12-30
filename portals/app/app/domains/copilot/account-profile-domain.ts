import type { AppSession } from "../../(app)/lib/session";
import type { AccountRecord, AccountTier, AccountPlanDraft } from "../account/store";
import { updateAccountProfile, type AccountBasicsPatch } from "../account/service";
import { operationBase, operationIssue, namedResult, type OperationReply } from "./named-operation-domain";
import { operationNumber, operationText } from "./operation-values";
import type { DirectCreation } from "./lib/direct-creation";

export async function writeAccountProfile(s: AppSession, state: DirectCreation, before: AccountRecord): Promise<OperationReply> {
  const f = state.fields, patch: AccountBasicsPatch = {};
  for (const key of ["name", "website", "creditCode", "province", "region"] as const) {
    if (!Object.hasOwn(f, key)) continue;
    const value = operationText(f[key]);
    if (key === "name") { if (!value) return operationIssue("name_required", key); patch.name = value; }
    else patch[key] = value;
  }
  if (Object.hasOwn(f, "employeeCount")) {
    const value = operationText(f.employeeCount), number = value === null ? null : operationNumber(value);
    if (value !== null && (number === null || !Number.isInteger(number))) return operationIssue("employee_count_invalid", "employeeCount");
    patch.employeeCount = number;
  }
  let plan: AccountPlanDraft | undefined;
  if (f.period) {
    const target = operationNumber(f.targetAmount), contact = operationNumber(f.contactCadenceDays), execution = operationNumber(f.execCadenceDays);
    if (contact === null || execution === null) return operationIssue("cadence_positive", contact === null ? "contactCadenceDays" : "execCadenceDays");
    plan = { period: f.period, targetAmount: target, contactCadenceDays: contact, execCadenceDays: execution };
  }
  const saved = await updateAccountProfile({ ...operationBase(s), store: s.stores.account() }, before.id, patch,
    f.tier === undefined ? undefined : { tier: f.tier as AccountTier, plan });
  if (!saved.ok) return operationIssue(saved.violations[0]!.code, saved.violations[0]!.field);
  const changes = (state.businessOperation?.fields ?? []).filter(key => key in before).map(field => ({ field,
    before: String(before[field as keyof AccountRecord] ?? ""), after: String(saved.value[field as keyof AccountRecord] ?? "") }));
  return { result: { ...namedResult("account", saved.value, saved.value.accountNo, `/account/${before.id}`), changes } };
}
