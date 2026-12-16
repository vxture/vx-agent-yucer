import type { AppSession } from "../../(app)/lib/session";
import { can } from "../../authz/decide";
import { exitSnapshotFor } from "../../(app)/pipeline/exit-snapshot";
import { getAccountDetail, updateAccountBasics } from "../account/service";
import { createCommitment } from "../account/field-service";
import { advanceStage, getOpportunityDetail, updateCommercialTerms } from "../pipeline/service";
import { readStageDefinitions } from "../pipeline/stage-read-service";
import { getFieldStore, getStrategyStore } from "../shared/registry";
import type { RuleResult } from "../shared/result";
import { ACCOUNT_EDIT_FIELDS, formDay, opportunityAction, validateAccountEdit, validateOpportunityFields } from "./lib/account-opportunity-form";
import { fieldsFor, type BusinessForm } from "./lib/business-form";
import type { TaskObject, TaskSource } from "./lib/task-contract";

const value = <T>(result: RuleResult<T>): T => { if (!result.ok) throw Error(result.violations[0]?.code ?? "business_write_refused"); return result.value; };
const baseOf = (session: AppSession) => ({ workspaceId: session.workspaceId, sub: session.user.sub, holder: session.authz, entitlement: session.entitlement });
const accountContext = (session: AppSession) => ({ ...baseOf(session), store: session.stores.account(), strategy: getStrategyStore() });
const pipelineContext = (session: AppSession) => ({ ...baseOf(session), store: session.stores.pipeline() });
const requireGate = (session: AppSession, action: Parameters<typeof can>[2]) => { if (!can(session.authz, session.entitlement, action, "data").allowed) throw Error("permission_denied"); };
async function accountConfiguration(session: AppSession, fields: Record<string, unknown>, baseline: Record<string, unknown>) {
  requireGate(session, "account.view");
  const ctx = accountContext(session), ws = session.workspaceId;
  const selections = [
    ["industryId", () => ctx.store.listIndustries(ws)], ["customerTypeId", () => ctx.store.listCustomerTypes(ws)],
    ["customerSizeId", () => ctx.store.listCustomerSizes(ws)], ["customerNatureId", () => ctx.store.listCustomerNatures(ws)],
  ] as const;
  await Promise.all(selections.filter(([key]) => fields[key] && fields[key] !== baseline[key]).map(async ([key, load]) => {
    if (!(await load()).some(row => row.id === fields[key])) throw new Error("invalid_form_configuration");
  }));
}
async function opportunityConfiguration(session: AppSession, fields: Record<string, unknown>, baseline: Record<string, unknown>) {
  const { types, forms } = await opportunityFormConfiguration(session);
  for (const [key, rows] of [["contractTypeId", types], ["businessFormId", forms]] as const)
    if (fields[key] && fields[key] !== baseline[key] && !rows.some(row => row.id === fields[key])) throw Error("invalid_form_configuration");
}
/** Existing vocabularies only. Draft preparation never seeds configuration. */
export async function opportunityFormConfiguration(session: AppSession) {
  requireGate(session, "pipeline.contracttype.view"); requireGate(session, "pipeline.businessform.view");
  const ctx = pipelineContext(session);
  const [types, forms, stages] = await Promise.all([ctx.store.listContractTypes(session.workspaceId), ctx.store.listBusinessForms(session.workspaceId), readStageDefinitions(ctx)]);
  return { types, forms, stages: value(stages) };
}

export function accountEditFields(record: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(ACCOUNT_EDIT_FIELDS.map(key => [key, key === "region" ? record.regionId ?? record.region ?? null : record[key] ?? null]));
}
export function opportunityEditFields(record: Record<string, unknown>): Record<string, unknown> {
  const amount = record.amount;
  return { action: "edit", name: record.name, requirement: record.requirement,
    amount: amount && typeof amount === "object" ? (amount as { amount: number }).amount : null,
    expectedCloseAt: record.expectedCloseAt ? formDay(record.expectedCloseAt) : null, customerBudget: record.customerBudget ?? null,
    contractTypeId: record.contractTypeId ?? null, businessFormId: record.businessFormId ?? null };
}
export const opportunityFormPermission = (form: BusinessForm) => ({
  edit: "pipeline.opportunity.update", advance: "pipeline.opportunity.advance", commitment: "account.commitment.upsert",
} as const)[opportunityAction(form.fields)];

/** Same live domain reads, validations and source versions used again before save. */
export async function prepareAccountOpportunityForm(session: AppSession, form: BusinessForm,
  source: (object: TaskObject) => Promise<TaskSource | null>, access: TaskSource): Promise<BusinessForm | null> {
  if (form.module !== "opportunity" && !(form.module === "account" && form.targetId)) return null;
  if (!form.targetId) throw Error("saved_target_required");
  const target: TaskObject = { kind: form.module, id: form.targetId };
  const own = await source(target);
  if (!own) throw Error("source_unavailable");
  if (form.baseVersion && form.baseVersion !== own.version) throw Error("source_changed");
  const sources = [access, own];
  let baseline: Record<string, unknown>;
  if (form.module === "account") {
    requireGate(session, "account.upsert"); validateAccountEdit(form.fields);
    const ctx = accountContext(session), account = value(await getAccountDetail(ctx, form.targetId));
    baseline = accountEditFields(account.account as unknown as Record<string, unknown>);
    await accountConfiguration(session, form.fields, baseline);
    if (form.fields.segmentId) {
      const ref = await source({ kind: "segment", id: String(form.fields.segmentId) });
      if (!ref) throw Error("source_unavailable"); sources.push(ref);
    }
  } else {
    validateOpportunityFields(form.fields, true); requireGate(session, opportunityFormPermission(form));
    const ctx = pipelineContext(session), deal = value(await getOpportunityDetail(ctx, form.targetId));
    const account = value(await getAccountDetail(accountContext(session), deal.accountId));
    const accountSource = await source({ kind: "account", id: deal.accountId });
    if (!accountSource) throw Error("source_unavailable"); sources.push(accountSource);
    const action = opportunityAction(form.fields);
    if (action === "edit") {
      baseline = opportunityEditFields(deal as unknown as Record<string, unknown>);
      await opportunityConfiguration(session, form.fields, baseline);
      baseline.context = { currency: deal.currency, accountId: deal.accountId };
    } else if (action === "advance") {
      const stages = value(await readStageDefinitions(ctx)), current = stages.find(stage => stage.stageCode === deal.stage),
        next = stages.find(stage => stage.stageCode === form.fields.to);
      if (deal.status !== "open" || !current || current.isTerminal || !next || next.isTerminal || next.sortOrder <= current.sortOrder) throw Error("stage_action_not_registered");
      const exitCheck = await exitSnapshotFor(session, deal.id);
      if (!exitCheck) throw Error("stage_check_unavailable");
      baseline = { action, to: deal.stage, reason: "", context: { accountId: deal.accountId, stages, exitCheck } };
    } else {
      if (deal.status !== "open") throw Error("plan_deal_closed");
      if (form.fields.counterpartContactId && !account.contacts.some(contact => contact.id === form.fields.counterpartContactId && contact.status === "active")) throw Error("invalid_form_relation");
      baseline = { action, context: { accountId: deal.accountId, opportunityId: deal.id } };
    }
  }
  for (const ref of sources) {
    const current = await source(ref);
    if (!current || current.version !== ref.version) throw Error("source_changed");
  }
  return { ...form, baseVersion: own.version, baseline, sources };
}

/** The outer execution transaction owns immutable proposal/grant/receipt. */
export async function writeAccountOpportunityForm(session: AppSession, form: BusinessForm): Promise<TaskObject | null> {
  if (form.module !== "opportunity" && !(form.module === "account" && form.targetId)) return null;
  fieldsFor(form.module, form.fields);
  if (!form.targetId) throw Error("saved_target_required");
  if (form.module === "account") {
    validateAccountEdit(form.fields);
    const current = value(await getAccountDetail(accountContext(session), form.targetId));
    await accountConfiguration(session, form.fields, accountEditFields(current.account as unknown as Record<string, unknown>));
    value(await updateAccountBasics(accountContext(session), form.targetId, form.fields));
    return { kind: "account", id: form.targetId };
  }
  validateOpportunityFields(form.fields, true);
  requireGate(session, opportunityFormPermission(form));
  const ctx = pipelineContext(session), deal = value(await getOpportunityDetail(ctx, form.targetId)), fields = form.fields;
  const action = opportunityAction(fields);
  if (action === "edit") {
    await opportunityConfiguration(session, fields, opportunityEditFields(deal as unknown as Record<string, unknown>));
    const patch: Parameters<typeof updateCommercialTerms>[2] = {};
    if (fields.name !== undefined) patch.name = String(fields.name);
    if (fields.requirement !== undefined) patch.requirement = String(fields.requirement);
    if (fields.amount !== undefined) patch.amount = fields.amount === null ? null : { amount: Number(fields.amount), currency: deal.currency };
    if (fields.expectedCloseAt !== undefined) patch.expectedCloseAt = fields.expectedCloseAt === null ? null : new Date(`${formDay(fields.expectedCloseAt)}T00:00:00Z`);
    if (fields.customerBudget !== undefined) patch.customerBudget = fields.customerBudget as number | null;
    if (fields.contractTypeId !== undefined) patch.contractTypeId = fields.contractTypeId as string | null;
    if (fields.businessFormId !== undefined) patch.businessFormId = fields.businessFormId as string | null;
    value(await updateCommercialTerms(ctx, deal.id, patch, new Date(), { source: "proposal" }));
  } else if (action === "advance") {
    const stages = value(await readStageDefinitions(ctx)), current = stages.find(stage => stage.stageCode === deal.stage), next = stages.find(stage => stage.stageCode === fields.to);
    if (deal.status !== "open" || !current || current.isTerminal || !next || next.isTerminal || next.sortOrder <= current.sortOrder) throw Error("stage_action_not_registered");
    const exitCheck = await exitSnapshotFor(session, deal.id);
    if (!exitCheck) throw Error("stage_check_unavailable");
    value(await advanceStage(ctx, deal.id, { to: String(fields.to), reason: typeof fields.reason === "string" ? fields.reason : undefined, exitCheck }));
  } else {
    if (deal.status !== "open") throw Error("plan_deal_closed");
    const account = value(await getAccountDetail(accountContext(session), deal.accountId));
    if (fields.counterpartContactId && !account.contacts.some(contact => contact.id === fields.counterpartContactId && contact.status === "active")) throw Error("invalid_form_relation");
    value(await createCommitment({ ...baseOf(session), store: getFieldStore(), pipelineStore: session.stores.pipeline() }, {
      accountId: deal.accountId, opportunityId: deal.id, statement: String(fields.statement), direction: fields.direction as "we_owe" | "they_owe",
      dueAt: new Date(`${formDay(fields.dueAt)}T00:00:00Z`), counterpartContactId: fields.counterpartContactId as string | null | undefined,
    }));
  }
  return { kind: "opportunity", id: deal.id };
}
