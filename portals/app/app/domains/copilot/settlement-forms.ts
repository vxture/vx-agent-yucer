import type { AppSession } from "../../(app)/lib/session";
import { can } from "../../authz/decide";
import { listSettlementRecords, readSettlementRecord, settlementContext, settlementParents } from "../../api/copilot/tasks/settlement-detail";
import { listAccounts } from "../account/service";
import { listPipeline } from "../pipeline/service";
import { listProductReferences } from "../catalog/service";
import { getCatalogStore } from "../shared/registry";
import { money } from "../shared/money";
import type { RuleResult } from "../shared/result";
import { createProject, editProject, cancelProject, upsertMilestone, createInstalment, transitionInstalment, upsertContract, upsertContractLine, renewContract, recordRenewalOutcome } from "../delivery/service";
import { planContract, planContractLine, planContractRenewal, planRenewalOutcome, type ContractDraft, type ContractLineDraft } from "../delivery/lib/contract";
import { planNewProject, planProjectEdit, planProjectCancel, type ProjectDraft, type NewProjectDraft } from "../delivery/lib/project";
import { planMilestone, changeMilestone, type MilestoneDraft } from "../delivery/lib/milestone";
import { planNewInstalment, type NewInstalmentDraft } from "../delivery/lib/instalment";
import { allowedRevenueMoves, planRevenueTransition, type RevenueStatus, type MilestoneStatus } from "../delivery/lib/revenue";
import type { ContractRecord, MilestoneRecord, ProjectRecord } from "../delivery/store";
import { fieldsFor, type BusinessForm } from "./lib/business-form";
import { formDay } from "./lib/account-opportunity-form";
import { isSettlementModule, settlementAction, settlementFormPermission, validateSettlementFields, SETTLEMENT_ACTION_FIELDS, type SettlementModule } from "./lib/settlement-form";
import { UUID, type TaskObject, type TaskSource } from "./lib/task-contract";
import { PROJECT_FORM_ACTIONS, type BusinessFormContractSelection } from "./business-tools";

const value = <T>(result: RuleResult<T>): T => { if (!result.ok) throw Error(result.violations[0]?.code ?? "business_write_refused"); return result.value; };
const date = (item: unknown): Date | null => item === undefined || item === null ? null : item instanceof Date ? new Date(item) : new Date(`${formDay(item)}T00:00:00Z`);
const day = (item: Date | null) => item ? formDay(item) : null;
const fieldsOfContract = (record: ContractRecord) => ({ contractNo: record.contractNo, name: record.name, accountId: record.accountId, opportunityId: record.opportunityId,
  totalAmount: record.totalAmount, currency: record.currency, termStart: day(record.termStart), termEnd: day(record.termEnd), noticeDays: record.noticeDays, status: record.status, signedAt: day(record.signedAt) });
const fieldsOfProject = (record: ProjectRecord) => ({ projectNo: record.projectNo, name: record.name, accountId: record.accountId, opportunityId: record.opportunityId,
  managerSub: record.managerSub, contractAmount: record.contractAmount?.amount ?? null, currency: record.currency, endsAt: day(record.endsAt), engagementType: record.engagementType });
const fieldsOfMilestone = (record: MilestoneRecord) => ({ milestoneId: record.id, sequence: record.sequence, name: record.name, dueAt: day(record.dueAt), completedAt: day(record.completedAt), status: record.status,
  acceptanceAt: record.acceptance ? day(record.acceptance.at) : null, acceptanceBy: record.acceptance?.by ?? "" });
function contractDraft(fields: Record<string, unknown>): ContractDraft {
  return { contractNo: String(fields.contractNo), name: String(fields.name), accountId: String(fields.accountId), opportunityId: fields.opportunityId as string | null ?? null,
    totalAmount: fields.totalAmount as number | null ?? null, currency: String(fields.currency), termStart: date(fields.termStart), termEnd: date(fields.termEnd), noticeDays: Number(fields.noticeDays),
    status: fields.status as ContractDraft["status"], signedAt: date(fields.signedAt) };
}
function projectDraft(fields: Record<string, unknown>): ProjectDraft {
  return { name: String(fields.name), managerSub: fields.managerSub as string | null ?? null, contractAmount: fields.contractAmount as number | null ?? null,
    currency: String(fields.currency), endsAt: date(fields.endsAt), engagementType: fields.engagementType as ProjectDraft["engagementType"] };
}
interface PreparedOperation { baseline: Record<string, unknown>; refs: TaskObject[]; run(): Promise<TaskObject> }

/** This builds and validates the native operation without running it. Both
 * preparation and execution use the same gate, scoped parent checks and rules. */
async function operation(session: AppSession, form: BusinessForm): Promise<PreparedOperation> {
  if (!isSettlementModule(form.module)) throw Error("invalid_form_module");
  const fields = form.fields, module = form.module, action = settlementAction(module, fields), ctx = settlementContext(session);
  validateSettlementFields(module, fields, true);
  if (!can(session.authz, session.entitlement, settlementFormPermission(form), "data").allowed) throw Error("permission_denied");
  const creates = action === "create" || action === "renew";
  if (creates ? form.targetId !== null : !form.targetId) throw Error(creates ? "new_target_required" : "saved_target_required");
  const held = form.targetId ? await readSettlementRecord(session, { kind: module, id: form.targetId }) : null;
  if (form.targetId && !held) throw Error("source_unavailable");
  const refs: TaskObject[] = held ? [{ kind: module, id: form.targetId! }] : [];
  const parentsOf = async (record: { accountId: string; opportunityId: string | null }) => {
    const parents = await settlementParents(session, record);
    if (!parents) throw Error("invalid_form_relation");
    refs.push({ kind: "account", id: record.accountId });
    if (record.opportunityId) refs.push({ kind: "opportunity", id: record.opportunityId });
    return parents;
  };
  if (module === "contract") {
    const contract = held?.kind === "contract" ? held.record : null;
    if (contract) await parentsOf(contract);
    if (action === "create" || action === "edit" || action === "renew") {
      let baseline: Record<string, unknown> = { action }, parent: ContractRecord | null = null;
      if (contract) baseline = { action, ...fieldsOfContract(contract) };
      const input = contractDraft({ ...baseline, ...(contract ? { termStart: contract.termStart, termEnd: contract.termEnd, signedAt: contract.signedAt } : {}), ...fields });
      await parentsOf(input);
      if (action === "renew") {
        const old = await readSettlementRecord(session, { kind: "contract", id: String(fields.parentContractId) });
        if (old?.kind !== "contract") throw Error("invalid_form_relation");
        parent = old.record;
        if (input.accountId !== parent.accountId) throw Error("invalid_form_relation");
        refs.push({ kind: "contract", id: parent.id });
        value(planContractRenewal(parent, input));
        baseline = { action, context: { parentContractId: parent.id, accountId: parent.accountId } };
      } else value(planContract(input, contract));
      if (contract && input.currency !== contract.currency && contract.lines.length) throw Error("currency_mismatch");
      return { baseline, refs, async run() {
        const saved = action === "renew" ? value(await renewContract(ctx, parent!.id, input)) : value(await upsertContract(ctx, input, contract?.id));
        return { kind: "contract", id: saved.id };
      } };
    }
    if (!contract) throw Error("saved_target_required");
    if (action === "line") {
      const old = fields.lineId ? contract.lines.find(item => item.id === fields.lineId) : null;
      if (fields.lineId && !old) throw Error("invalid_form_relation");
      if (old && fields.productId !== undefined && fields.productId !== old.productId) throw Error("invalid_form_relation");
      const merged = { ...(old ? { productId: old.productId, quantity: old.quantity, unitPrice: old.unitPrice, termEnd: old.termEnd } : {}), ...fields };
      const products = value(await listProductReferences({ workspaceId: session.workspaceId, sub: session.user.sub, holder: session.authz, entitlement: session.entitlement, store: getCatalogStore() }));
      const product = products.find(item => item.id === merged.productId);
      if (!product || !old && product.status === "retired") throw Error("invalid_form_relation");
      refs.push({ kind: "product", id: product.id });
      const input: ContractLineDraft = { productId: String(merged.productId), quantity: Number(merged.quantity), unitPrice: Number(merged.unitPrice), termEnd: date(merged.termEnd) };
      value(planContractLine(input, contract, old));
      return { baseline: { action, ...(old ? { lineId: old.id, productId: old.productId, quantity: old.quantity, unitPrice: old.unitPrice, termEnd: day(old.termEnd) } : {}), context: { contractId: contract.id, currency: contract.currency } }, refs,
        async run() { value(await upsertContractLine(ctx, contract.id, input, old?.id)); return { kind: "contract", id: contract.id }; } };
    }
    if (contract.status === "draft") throw Error("contract_not_renewable");
    const input = value(planRenewalOutcome(String(fields.eventType), String(fields.reason)));
    return { baseline: { action, context: { contractId: contract.id, status: contract.status } }, refs,
      async run() { value(await recordRenewalOutcome(ctx, contract.id, input)); return { kind: "contract", id: contract.id }; } };
  }
  if (module === "project") {
    const project = held?.kind === "project" ? held.record : null;
    if (project) await parentsOf(project);
    if (action === "create" || action === "edit") {
      const baseline = { action, ...(project ? fieldsOfProject(project) : {}) }, merged = { ...baseline, ...(project ? { endsAt: project.endsAt } : {}), ...fields }, input = projectDraft(merged);
      if (project) value(planProjectEdit(project, input));
      else {
        const fresh: NewProjectDraft = { ...input, projectNo: String(merged.projectNo), accountId: String(merged.accountId), opportunityId: merged.opportunityId as string | null ?? null };
        const parents = await parentsOf(fresh);
        value(planNewProject(fresh, { accountFound: true, opportunityAccountId: parents.opportunity?.accountId }));
      }
      return { baseline, refs, async run() {
        if (project) { value(await editProject(ctx, project.id, input)); return { kind: "project", id: project.id }; }
        const fresh = { ...input, projectNo: String(merged.projectNo), accountId: String(merged.accountId), opportunityId: merged.opportunityId as string | null ?? null };
        const saved = value(await createProject(ctx, fresh, { accountFound: true, opportunityAccountId: fresh.opportunityId ? fresh.accountId : undefined }));
        return { kind: "project", id: saved.id };
      } };
    }
    if (!project) throw Error("saved_target_required");
    if (action === "cancel") {
      value(planProjectCancel(project, await ctx.store.listInstalments(session.workspaceId, project.id)));
      return { baseline: { action, context: { status: project.status } }, refs,
        async run() { value(await cancelProject(ctx, project.id)); return { kind: "project", id: project.id }; } };
    }
    const milestones = await ctx.store.listMilestones(session.workspaceId, project.id), old = fields.milestoneId ? milestones.find(item => item.id === fields.milestoneId) : null;
    if (fields.milestoneId && !old || old && fields.sequence !== undefined && fields.sequence !== old.sequence || !old && milestones.some(item => item.sequence === fields.sequence)) throw Error("invalid_form_relation");
    const merged: Record<string, unknown> = { ...(old ? { ...fieldsOfMilestone(old), dueAt: old.dueAt, completedAt: old.completedAt, acceptanceAt: old.acceptance?.at ?? null } : { dueAt: null, completedAt: null, acceptanceAt: null, acceptanceBy: "" }), ...fields };
    const acceptanceAt = date(merged.acceptanceAt), acceptanceBy = String(merged.acceptanceBy ?? "").trim();
    if (!!acceptanceAt !== !!acceptanceBy) throw Error("invalid_form_fields");
    const unchangedAcceptance = old?.acceptance && acceptanceAt?.getTime() === old.acceptance.at.getTime() && acceptanceBy === old.acceptance.by;
    const input: MilestoneDraft = { sequence: old?.sequence ?? Number(merged.sequence), name: String(merged.name), dueAt: date(merged.dueAt), completedAt: date(merged.completedAt), status: merged.status as MilestoneStatus,
      baselineDueAt: old?.baselineDueAt ?? null, acceptance: acceptanceAt ? { at: acceptanceAt, by: acceptanceBy, recordedBySub: unchangedAcceptance ? old!.acceptance!.recordedBySub : session.user.sub } : null };
    const planned = value(planMilestone(input, old));
    if (old) value(changeMilestone(old, planned, { reason: String(fields.reason ?? ""), changedBySub: session.user.sub }));
    return { baseline: { action, ...(old ? fieldsOfMilestone(old) : {}), context: { projectId: project.id } }, refs,
      async run() { value(await upsertMilestone(ctx, project.id, input, { reason: String(fields.reason ?? "") })); return { kind: "project", id: project.id }; } };
  }
  if (action === "create") {
    const found = await readSettlementRecord(session, { kind: "project", id: String(fields.projectId) });
    if (found?.kind !== "project") throw Error("invalid_form_relation");
    const project = found.record;
    await parentsOf(project); refs.push({ kind: "project", id: project.id });
    if (fields.currency !== project.currency) throw Error("currency_mismatch");
    const [milestones, instalments] = await Promise.all([ctx.store.listMilestones(session.workspaceId, project.id), ctx.store.listInstalments(session.workspaceId, project.id)]);
    const input: NewInstalmentDraft = { projectId: project.id, milestoneId: String(fields.milestoneId), plannedAmount: Number(fields.plannedAmount), currency: String(fields.currency), dueAt: date(fields.dueAt) };
    value(planNewInstalment(input, { projectStatus: project.status, gateFound: milestones.some(item => item.id === input.milestoneId), nextSequence: instalments.reduce((max, item) => Math.max(max, item.sequence), 0) + 1 }));
    return { baseline: { action, context: { projectId: project.id, currency: project.currency } }, refs,
      async run() { const saved = value(await createInstalment(ctx, input)); return { kind: "instalment", id: saved.id }; } };
  }
  if (held?.kind !== "instalment") throw Error("saved_target_required");
  const instalment = held.record;
  await parentsOf(held.project); refs.push({ kind: "project", id: held.project.id });
  const input = { projectId: held.project.id, instalmentId: instalment.id, to: fields.to as RevenueStatus,
    ...(fields.actualAmount !== undefined ? { actualAmount: money(Number(fields.actualAmount), instalment.plannedAmount.currency) } : {}), ...(fields.at ? { at: date(fields.at)! } : {}) };
  value(planRevenueTransition(instalment, input.to, input));
  return { baseline: { action, to: instalment.status, actualAmount: instalment.actualAmount?.amount ?? null, at: day(instalment.settledAt),
    context: { projectId: held.project.id, currency: instalment.plannedAmount.currency, allowedMoves: allowedRevenueMoves(instalment.status) } }, refs,
    async run() { value(await transitionInstalment(ctx, input)); return { kind: "instalment", id: instalment.id }; } };
}

export async function prepareSettlementForm(session: AppSession, form: BusinessForm, source: (object: TaskObject) => Promise<TaskSource | null>, access: TaskSource): Promise<BusinessForm | null> {
  if (!isSettlementModule(form.module)) return null;
  const before = form.targetId ? await source({ kind: form.module, id: form.targetId }) : null;
  if (form.targetId && !before) throw Error("source_unavailable");
  if (form.baseVersion && form.baseVersion !== before?.version) throw Error("source_changed");
  const plan = await operation(session, form), sources: TaskSource[] = [access];
  if (before) sources.push(before);
  for (const ref of plan.refs) {
    if (sources.some(item => item.kind === ref.kind && item.id === ref.id)) continue;
    const current = await source(ref);
    if (!current) throw Error("source_unavailable");
    sources.push(current);
  }
  // Selected product/parent references on a create were discovered during the
  // first pass. Validate again after their versions have been acquired, so an
  // older validation cannot be paired with a newly read version.
  const validated = await operation(session, form);
  if (validated.refs.some(ref => !sources.some(item => item.kind === ref.kind && item.id === ref.id))) throw Error("source_changed");
  // Check every dependency again after native rule validation, including access,
  // parent relations, the target's entire authorized detail and selected product.
  for (const ref of sources) {
    const current = await source(ref);
    if (!current || current.version !== ref.version) throw Error("source_changed");
  }
  return { ...form, baseline: validated.baseline, baseVersion: before?.version ?? null, sources };
}
/** Called only inside the executor's receipt transaction. Native services have
 * no step-id API; receipt deduplication and transactionality remain outside. */
export async function writeSettlementForm(session: AppSession, form: BusinessForm, _stepId?: string): Promise<TaskObject | null> {
  if (!isSettlementModule(form.module)) return null;
  fieldsFor(form.module, form.fields);
  return (await operation(session, form)).run();
}

/** Read-only option catalogue. Every business selector comes from the same
 * scoped native reads used by preparation; unavailable vocabularies are named. */
export async function settlementFormConfiguration(session: AppSession, module: SettlementModule, selection?: BusinessFormContractSelection) {
  const base = { workspaceId: session.workspaceId, sub: session.user.sub, holder: session.authz, entitlement: session.entitlement };
  const actions = Object.keys(SETTLEMENT_ACTION_FIELDS[module]).filter(action => can(session.authz, session.entitlement, settlementFormPermission({ module, fields: { action } }), "data").allowed);
  if (!actions.length) throw Error("permission_denied");
  if(selection){
    if(module!=="project"||Object.keys(selection).some(key=>!["targetId","action"].includes(key))||typeof selection.targetId!=="string"||
      !UUID.test(selection.targetId)||!(PROJECT_FORM_ACTIONS as readonly string[]).includes(selection.action))throw Error("invalid_form_fields");
    if(!actions.includes(selection.action))throw Error("permission_denied");
    const held=await readSettlementRecord(session,{kind:"project",id:selection.targetId});
    if(held?.kind!=="project")throw Error("source_unavailable");
    const project=held.record, vocabulary:Record<string,unknown[]>={};
    if(selection.action==="milestone")vocabulary.milestoneStatuses=["pending","in_progress","done","missed"].map(id=>({id,name:id}));
    if(selection.action==="edit")vocabulary.engagementTypes=["one_off","subscription"].map(id=>({id,name:id}));
    return {actions:[selection.action],actionFields:{[selection.action]:SETTLEMENT_ACTION_FIELDS.project[selection.action]},vocabulary,
      members:selection.action==="edit"?[{sub:session.user.sub,name:session.user.displayName||"Current user"}]:[],unavailable:[],dates:"YYYY-MM-DD",
      target:{id:project.id,name:project.name,currency:project.currency,status:project.status},
      targetContract:"Existing project targetId is fixed; parent customer/opportunity/currency cannot be changed.",
      ...(selection.action==="milestone"?{milestoneQuery:{kind:"project",id:project.id,section:"milestones",limit:20},
        milestoneRules:{existing:"Use the exact saved milestoneId; sequence is immutable.",reason:"A user-provided reason is required when name or dueAt changes, including null to a date. Never invent it.",
          completion:"done requires completedAt; every other status requires completedAt null.",acceptance:"Only reported customer sign-off; acceptanceAt and acceptanceBy must appear together."}}:{}),
      readOnlyConfiguration:true,targetScoped:true};
  }
  const vocabulary: Record<string, unknown[]> = {}, unavailable: string[] = [];
  const accounts = await listAccounts({ ...base, store: session.stores.account() });
  if (accounts.ok) vocabulary.accounts = accounts.value.map(item => ({ id: item.id, name: item.name }));
  else unavailable.push("accounts");
  const customerIds = new Set(accounts.ok ? accounts.value.map(item => item.id) : []);
  const deals = await listPipeline({ ...base, store: session.stores.pipeline() }, { includeClosed: true });
  if (deals.ok && accounts.ok) vocabulary.opportunities = deals.value.filter(item => customerIds.has(item.accountId)).map(item => ({ id: item.id, name: item.name, accountId: item.accountId }));
  else unavailable.push("opportunities");
  for (const [key, kind, gate] of [["projects", "project", "delivery.project.view"], ["contracts", "contract", "delivery.contract.view"]] as const) {
    if (can(session.authz, session.entitlement, gate, "data").allowed && accounts.ok) vocabulary[key] = (await listSettlementRecords(session, kind)).map(item => {
      const data = item.data as Record<string, unknown>;
      return { id: item.object.id, name: data.name, accountId: data.accountId, opportunityId: data.opportunityId, currency: data.currency, status: data.status };
    });
    else unavailable.push(key);
  }
  if (module === "contract" && can(session.authz, session.entitlement, "catalog.product.view", "data").allowed) vocabulary.products = value(await listProductReferences({ ...base, store: getCatalogStore() })).filter(item => item.status === "active");
  else if (module === "contract") unavailable.push("products");
  const options = (items: string[]) => items.map(id => ({ id, name: id }));
  vocabulary.contractStatuses = options(["draft", "active", "terminated"]);
  vocabulary.revenueStatuses = options(["planned", "invoiced", "settled", "overdue", "written_off"]);
  vocabulary.milestoneStatuses = options(["pending", "in_progress", "done", "missed"]);
  vocabulary.engagementTypes = options(["one_off", "subscription"]);
  vocabulary.renewalOutcomes = options(["downgraded", "lost"]);
  vocabulary.renewalEvents = vocabulary.renewalOutcomes;
  return { actions, actionFields: SETTLEMENT_ACTION_FIELDS[module], vocabulary,
    members: [{ sub: session.user.sub, name: session.user.displayName || "Current user" }], unavailable,
    dates: "YYYY-MM-DD", targetContract: "create/renew require null target; all other actions name their saved parent target", readOnlyConfiguration: true };
}

export async function settlementFormReviewCatalog(session: AppSession, form: BusinessForm) {
  if (!isSettlementModule(form.module)) return null;
  const configuration = await settlementFormConfiguration(session, form.module), vocabulary = { ...configuration.vocabulary };
  const selected = form.targetId ? await readSettlementRecord(session, { kind: form.module, id: form.targetId }) : null;
  if (form.targetId && !selected) throw Error("source_unavailable");
  const projectId = selected?.kind === "project" ? selected.record.id : selected?.kind === "instalment" ? selected.project.id : typeof form.fields.projectId === "string" ? form.fields.projectId : null;
  const project = projectId ? await readSettlementRecord(session, { kind: "project", id: projectId }) : null;
  const accountId = selected?.kind === "contract" || selected?.kind === "project" ? selected.record.accountId : selected?.kind === "instalment" ? selected.project.accountId : project?.kind === "project" ? project.record.accountId : typeof form.fields.accountId === "string" ? form.fields.accountId : null;
  if (accountId) {
    if (selected) vocabulary.accounts = vocabulary.accounts?.filter(item => (item as { id: string }).id === accountId) ?? [];
    for (const key of ["opportunities", "projects", "contracts"]) {
      // A new instalment may move to any authorized project; only that
      // project's dependent milestone selector is narrowed below.
      if (key === "projects" && form.module === "instalment" && !form.targetId) continue;
      vocabulary[key] = vocabulary[key]?.filter(item => (item as { accountId: string }).accountId === accountId) ?? [];
    }
  }
  if (projectId) {
    if (project?.kind !== "project") throw Error("invalid_form_relation");
    if (selected) vocabulary.projects = vocabulary.projects?.filter(item => (item as { id: string }).id === projectId) ?? [];
    vocabulary.milestones = (await settlementContext(session).store.listMilestones(session.workspaceId, projectId)).map(item => ({ id: item.id, name: item.name, projectId, sequence: item.sequence, status: item.status }));
  }
  if (selected?.kind === "contract") {
    const base = { workspaceId: session.workspaceId, sub: session.user.sub, holder: session.authz, entitlement: session.entitlement };
    const products = can(session.authz, session.entitlement, "catalog.product.view", "data").allowed ? value(await listProductReferences({ ...base, store: getCatalogStore() })) : [];
    const retainedIds = new Set(selected.record.lines.map(item => item.productId));
    vocabulary.products = products.filter(item => item.status === "active" || retainedIds.has(item.id));
    vocabulary.lines = selected.record.lines.map((item, index) => ({ id: item.id, name: products.find(product => product.id === item.productId)?.name ?? `Contract line ${index + 1}`, productId: item.productId, quantity: item.quantity, unitPrice: item.unitPrice, termEnd: day(item.termEnd) }));
  }
  if (selected?.kind === "instalment") vocabulary.revenueStatuses = allowedRevenueMoves(selected.record.status).map(id => ({ id, name: id }));
  return { ...configuration, vocabulary };
}
