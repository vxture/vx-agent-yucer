import type { AppSession } from "../../(app)/lib/session";
import type { AccountRecord, AccountTier, AccountPlanDraft } from "../account/store";
import { updateAccountProfile, type AccountBasicsPatch } from "../account/service";
import { operationBase, operationIssue, namedResult, type OperationReply } from "./named-operation-domain";
import { operationNumber, operationText } from "./operation-values";
import type { DirectCreation } from "./lib/direct-creation";

type Issue = { issue: string; field?: string };
function profileBasics(fields: Record<string, string>): { patch: AccountBasicsPatch } | Issue {
  const patch: AccountBasicsPatch = {};
  if (Object.hasOwn(fields, "name")) {
    const name = operationText(fields.name);
    if (!name) return operationIssue("name_required", "name");
    patch.name = name;
  }
  for (const key of ["website", "creditCode", "province", "region"] as const) {
    if (Object.hasOwn(fields, key)) patch[key] = operationText(fields[key]);
  }
  if (Object.hasOwn(fields, "employeeCount")) {
    const value = operationText(fields.employeeCount);
    const count = value === null ? null : operationNumber(value);
    if (value !== null && (count === null || !Number.isInteger(count))) return operationIssue("employee_count_invalid", "employeeCount");
    patch.employeeCount = count;
  }
  return { patch };
}
function profilePlan(fields: Record<string, string>): { plan?: AccountPlanDraft } | Issue {
  if (!fields.period) return {};
  const contact = operationNumber(fields.contactCadenceDays), execution = operationNumber(fields.execCadenceDays);
  if (contact === null) return operationIssue("cadence_positive", "contactCadenceDays");
  if (execution === null) return operationIssue("cadence_positive", "execCadenceDays");
  return { plan: { period: fields.period, targetAmount: operationNumber(fields.targetAmount), contactCadenceDays: contact, execCadenceDays: execution } };
}
export async function writeAccountProfile(s: AppSession, state: DirectCreation, before: AccountRecord): Promise<OperationReply> {
  const basics = profileBasics(state.fields);
  if ("issue" in basics) return basics;
  const plan = profilePlan(state.fields);
  if ("issue" in plan) return plan;
  const designation = state.fields.tier === undefined ? undefined : { tier: state.fields.tier as AccountTier, plan: plan.plan };
  const saved = await updateAccountProfile({ ...operationBase(s), store: s.stores.account() }, before.id, basics.patch, designation);
  if (!saved.ok) return operationIssue(saved.violations[0]!.code, saved.violations[0]!.field);
  const changes = (state.businessOperation?.fields ?? []).filter(key => Object.hasOwn(before, key)).map(field => ({ field,
    before: String(before[field as keyof AccountRecord] ?? ""), after: String(saved.value[field as keyof AccountRecord] ?? "") }));
  return { result: { ...namedResult("account", saved.value, saved.value.accountNo, `/account/${before.id}`), changes } };
}
