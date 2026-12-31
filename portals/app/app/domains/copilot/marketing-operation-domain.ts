import { businessPageHref } from "./lib/business-route";
import type { AppSession } from "../../(app)/lib/session";
import { can } from "../../authz/decide";
import { getAuthzStore } from "../../authz/store";
import { getPrismaClient, prismaEnabled } from "../../lib/db";
import { getCatalogStore, getStrategyStore } from "../shared/registry";
import { listCampaigns, editCampaign, transitionCampaign, campaignReturn, readCampaignExecutions, upsertExecution, removeExecution } from "../strategy/service";
import { CAMPAIGN_STATUSES, EXECUTION_STATUSES, EXECUTION_ACTION_TYPES, nextCampaignStatuses, type CampaignStatus } from "../strategy/lib/lifecycle";
import { listSignals, listLeads, registerSignal, rescoreSignal, triageSignal, matchSignalAccount, promoteSignal, updateLeadDetails, assignLead, advanceLead, closeLead, deleteLead } from "../signal/service";
import { signalText } from "../signal/lib/intelligence";
import { SIGNAL_TYPES, type SignalType } from "../signal/lib/scoring";
import { EXIT_REASONS, type ExitReason } from "../shared/funnel-exit";
import { convertLeadToOpportunity, amountOf } from "../conversion";
import { readOperationLookup } from "./operation-lookup";
import { operationAccount, operationMember, operationNumber, operationText, operationDay } from "./operation-values";
import { MARKETING_OPERATIONS } from "./lib/marketing-operation";
import { creationReady, type CreationResult, type DirectCreation } from "./lib/direct-creation";
import type { BusinessOperationKey } from "./lib/business-operation";

const base = (s: AppSession) => ({ workspaceId: s.workspaceId, sub: s.user.sub, holder: s.authz, entitlement: s.entitlement });
export const isMarketingOperation = (key: string) => Object.hasOwn(MARKETING_OPERATIONS, key);
const specOf = (key: BusinessOperationKey) => MARKETING_OPERATIONS[key as keyof typeof MARKETING_OPERATIONS];
const issue = (code: string, field?: string) => ({ issue: code, field });
type Reply = { result: CreationResult } | { issue: string; field?: string };

export async function resolveMarketingOperation(session: AppSession, state: DirectCreation): Promise<DirectCreation> {
  const op = state.businessOperation!, spec = specOf(op.key), fields = { ...state.fields };
  const aliases: Record<string, string> = { "\u8fdb\u884c\u4e2d": "in_progress", "\u5df2\u5b8c\u6210": "done", "\u5df2\u8df3\u8fc7": "skipped", "\u5f85\u529e": "pending", "\u8ddf\u8fdb\u4e2d": "working", "\u5df2\u5408\u683c": "qualified", "\u4e0d\u5339\u914d": "not_a_fit", "\u65e0\u9884\u7b97": "no_budget", "\u5ba2\u6237\u64a4\u56de": "customer_withdrew", "\u65e0\u6cd5\u8054\u7cfb": "unreachable", "\u91cd\u590d": "duplicate", "\u5176\u4ed6": "other" };
  for (const key of ["status", "reasonCode"]) if (fields[key] && aliases[fields[key]!]) fields[key] = aliases[fields[key]!]!;
  if (state.module === "campaign") {
    const statusAliases:Record<string,string>={"\u8fdb\u884c\u4e2d":"running","\u5df2\u5b8c\u6210":"completed","\u5b8c\u6210":"completed","\u5df2\u6682\u505c":"paused","\u5df2\u53d6\u6d88":"cancelled","\u5df2\u6392\u671f":"scheduled","\u8349\u7a3f":"draft"};
    const mapped=statusAliases[state.fields.status!];if(mapped)fields.status=mapped;
  }
  if (!spec.target) return creationReady({ ...state, fields });
  const kind = spec.module, term = fields.targetRef ?? op.originalTarget;
  if (kind === "execution" && !fields.campaignRef) return { ...state, fields, status: "needs_input", missing: ["campaignRef"] };
  const read = await readOperationLookup(session, { kind, term, ...(fields.targetId ? { id: fields.targetId } : {}), ...(kind === "execution" ? { parentTerm: fields.campaignRef, ...(fields.parentId ? { parentId: fields.parentId } : {}) } : {}) });
  if (!read.ok) throw Error(read.error === "denied" ? "creation_denied" : "creation_result_unavailable");
  const result = read.result;
  if (result.state !== "found") {
    const parent = result.state === "choose" && result.selection === "parent", choices = result.state === "choose" ? result.candidates : [], key = parent ? "parentId" : "targetId";
    delete fields.targetId;
    return { ...state, fields, status: "needs_input", missing: [key], error: choices.length ? "operation_choose_target" : "operation_target_missing", choices: { [key]: choices.map(row => ({ value: row.id, label: `${row.name}${row.number ? ` \u00b7 ${row.number}` : ""}${row.evidence ? ` / ${row.evidence.detectedAt}` : ""}` })) } };
  }
  fields.targetId = result.record.id; fields.targetHref = result.record.href;
  const campaignStatus=result.fields.find(row=>row.key==="campaignStatus")?.value;
  const choices = op.key === "campaign.transition" && typeof campaignStatus === "string" ? { status:nextCampaignStatuses(campaignStatus as CampaignStatus).map(value=>({value,label:value})) } : undefined;
  if (result.parent) { fields.parentId = result.parent.id; fields.campaignId = result.parent.id; }
  if (op.key === "lead.convert" && !fields.requirement) {
    const lead = await session.stores.signal().getLead(session.workspaceId, fields.targetId);
    if (lead) fields.requirement = lead.subject || lead.summary || "";
  }
  if (op.key === "signal.promote" && !fields.companyName) {
    const signal = await session.stores.signal().getSignal(session.workspaceId, fields.targetId);
    if (signal) fields.companyName = signalText(signal.payload, "company_name", "companyName") ?? "";
  }
  return creationReady({ ...state, fields, ...(choices ? {choices} : {}) });
}

async function lockTarget(session: AppSession, state: DirectCreation) {
  if (!prismaEnabled() || !state.fields.targetId) return;
  const p = await getPrismaClient(), id = state.fields.targetId, ws = session.workspaceId;
  if (state.module === "campaign") await p.$queryRaw`SELECT id FROM yucer_gtm.campaign WHERE workspace_id=${ws}::uuid AND id=${id}::uuid FOR UPDATE`;
  else if (state.module === "execution") await p.$queryRaw`SELECT id FROM yucer_gtm.campaign_execution WHERE workspace_id=${ws}::uuid AND campaign_id=${state.fields.campaignId}::uuid AND id=${id}::uuid FOR UPDATE`;
  else if (state.module === "lead") await p.$queryRaw`SELECT id FROM yucer_pipeline.lead WHERE workspace_id=${ws}::uuid AND id=${id}::uuid FOR UPDATE`;
  else await p.$queryRaw`SELECT id FROM yucer_pipeline.signal WHERE workspace_id=${ws}::uuid AND id=${id}::uuid FOR UPDATE`;
}

export async function writeMarketingOperation(session: AppSession, state: DirectCreation): Promise<Reply> {
  await lockTarget(session, state);
  const checked = await resolveMarketingOperation(session, state);
  if (checked.status !== "ready") return issue(checked.error ?? "definition_invalid", checked.missing[0]);
  if (state.module === "campaign" || state.module === "execution") return writeCampaign(session, checked);
  return writeDemand(session, checked);
}

async function writeCampaign(session: AppSession, state: DirectCreation): Promise<Reply> {
  const f = state.fields, op = state.businessOperation!, ctx = { ...base(session), store: getStrategyStore() }, id = f.targetId!;
  const read = await listCampaigns(ctx, { id: state.module === "execution" ? f.campaignId! : id });
  if (!read.ok || read.value.length !== 1) return issue("operation_target_missing", "targetId");
  const parent = read.value[0]!;
  const identity: CreationResult = { kind: "campaign", id: parent.id, name: parent.name, number: parent.campaignNo, href: businessPageHref("campaign", parent.id)! };
  if (op.key === "campaign.analyse") {
    const report = await campaignReturn(ctx, id);
    return report.ok ? { result: { ...identity, details: [{ key: "status", value: report.value.campaign.status }, { key: "executionCount", value: report.value.executions.length }, { key: "executionDone", value: report.value.progress.done }, { key: "attributedCount", value: report.value.attributedCount }, { key: "wonCount", value: report.value.wonCount }, ...report.value.attributedAmounts.map(m => ({ key: "attributedAmount", value: m.amount, currency: m.currency })), ...report.value.wonAmounts.map(m => ({ key: "wonAmount", value: m.amount, currency: m.currency }))] } } : issue(report.violations[0]!.code);
  }
  if (op.key === "campaign.transition") {
    if (!(CAMPAIGN_STATUSES as readonly string[]).includes(f.status!)) return issue("unknown_status", "status");
    if (parent.status === f.status) return { result: identity };
    let suppliedStart = false;
    if (!parent.startsAt && ["scheduled", "running"].includes(f.status!)) {
      const date = operationDay(f.startsAt);
      if (!date) return issue(f.startsAt ? "date_invalid" : "start_required", "startsAt");
      const updated = await editCampaign(ctx, id, { ...parent, budgetAmount: parent.budgetAmount?.amount ?? null, startsAt: date });
      if (!updated.ok) return issue(updated.violations[0]!.code, "startsAt");
      suppliedStart = true;
    }
    const saved = await transitionCampaign(ctx, id, f.status as CampaignStatus);
    if (!saved.ok && suppliedStart) throw Error("operation_rolled_back");
    return saved.ok ? { result: {...identity,details:[{key:"status",value:saved.value.status}]} } : issue(saved.violations[0]!.code, saved.violations[0]!.field);
  }
  if (op.key === "campaign.edit") {
    const field = op.field!;
    if (!(specOf(op.key).fields as readonly string[]).includes(field)) return issue("definition_invalid");
    let next: unknown = operationText(f[field]);
    if (field === "budgetAmount") { next = operationText(f[field]) === null ? null : operationNumber(f[field]); if (next === null && operationText(f[field]) !== null) return issue("amount_invalid", field); }
    if (field === "startsAt" || field === "endsAt") { next = operationDay(f[field]); if (next === undefined) return issue("date_invalid", field); }
    if (field === "ownerName") { next = operationText(f[field]) === null ? null : await operationMember(session, f[field]!); if (next === null && operationText(f[field]) !== null) return issue("member_unavailable", field); }
    const input = { name: parent.name, planId: parent.planId, segmentId: parent.segmentId, channel: parent.channel, budgetAmount: parent.budgetAmount?.amount ?? null, currency: parent.currency, ownerSub: parent.ownerSub, startsAt: parent.startsAt, endsAt: parent.endsAt };
    const key = field === "ownerName" ? "ownerSub" : field;
    const saved = await editCampaign(ctx, id, { ...input, [key]: next });
    return saved.ok ? { result: { ...identity, name: field === "name" ? f.name!.trim() : parent.name } } : issue(saved.violations[0]!.code, field);
  }
  const rows = await readCampaignExecutions(ctx, parent.id, { id }), current = rows.ok ? rows.value[0] : null;
  if (!current) return issue("operation_target_missing", "targetId");
  const child: CreationResult = { kind: "execution", id, campaignId: parent.id, name: current.title, number: "", href: businessPageHref("execution", id)! };
  if (op.key === "execution.delete") { const saved = await removeExecution(ctx, parent.id, id); return saved.ok ? { result: { ...child, removed: true, href: businessPageHref("campaign", parent.id)! } } : issue(saved.violations[0]!.code); }
  const field = op.field!;
  if (!field || !(specOf(op.key).fields as readonly string[]).includes(field) || field === "campaignRef") return issue("definition_invalid");
  if (field === "status" && !(EXECUTION_STATUSES as readonly string[]).includes(f.status!)) return issue("unknown_status", field);
  if (field === "actionType" && !(EXECUTION_ACTION_TYPES as readonly string[]).includes(f.actionType!)) return issue("unknown_action_type", field);
  let next: unknown = operationText(f[field]);
  if (field === "dueAt") { next = operationDay(f[field]); if (next === undefined) return issue("date_invalid", field); }
  if (field === "assigneeName") { next = operationText(f[field]) === null ? null : await operationMember(session, f[field]!); if (next === null && operationText(f[field]) !== null) return issue("member_unavailable", field); }
  const saved = await upsertExecution(ctx, parent.id, { ...current, [field === "assigneeName" ? "assigneeSub" : field]: next });
  return saved.ok ? { result: { ...child, name: saved.value.title } } : issue(saved.violations[0]!.code, field);
}

async function writeDemand(session: AppSession, state: DirectCreation): Promise<Reply> {
  const f = state.fields, op = state.businessOperation!, ctx = { ...base(session), store: session.stores.signal(), accounts: session.stores.account(), members: getAuthzStore() };
  if (op.key === "signal.register") {
    if (!(SIGNAL_TYPES as readonly string[]).includes(f.signalType!)) return issue("unknown_signal_type", "signalType");
    const saved = await registerSignal(ctx, { requestId: state.requestId, subject: f.subject!, companyName: f.companyName!, summary: f.summary!, signalType: f.signalType as SignalType, detectedAt: f.detectedAt!, ...(f.sourceUrl ? { sourceUrl: f.sourceUrl } : {}) });
    if (!saved.ok) return issue(saved.violations[0]!.code, saved.violations[0]!.field);
    let row = saved.value.signal;
    if (!row) { const existing = await listSignals(ctx); if (existing.ok) row = existing.value.find(row => row.source === "manual" && row.sourceRef === state.requestId) ?? null; }
    return row ? { result: { kind: "signal", id: row.id, name: row.subject, number: row.id, href: `/signal?focus=${row.id}` } } : issue("creation_result_unavailable");
  }
  const id = f.targetId!;
  if (state.module === "signal") {
    const read = await listSignals(ctx, { id, term: f.targetRef! }), current = read.ok ? read.value[0] : null;
    if (!current) return issue("operation_target_missing", "targetId");
    const identity: CreationResult = { kind: "signal", id, name: current.subject, number: current.id, href: `/signal?focus=${id}` };
    if (op.key === "signal.score") { const saved = await rescoreSignal(ctx, id); return saved.ok ? { result: { ...identity, details: [{ key: "score", value: saved.value.signal.score }] } } : issue(saved.violations[0]!.code); }
    if (op.key === "signal.match") {
      const accountId = await operationAccount(session, f.companyName!); if (!accountId) return issue("account_unavailable", "companyName");
      const saved = await matchSignalAccount(ctx, id, accountId); return saved.ok ? { result: identity } : issue(saved.violations[0]!.code);
    }
    if (op.key === "signal.promote") {
      const saved = await promoteSignal(ctx, id, { companyName: f.companyName || undefined, manualConfirmed: true });
      return saved.ok ? { result: { kind: "lead", id: saved.value.lead.id, name: saved.value.lead.subject || saved.value.lead.companyName, number: saved.value.lead.leadNo, href: `/lead?focus=${saved.value.lead.id}` } } : issue(saved.violations[0]!.code, saved.violations[0]!.field);
    }
    if (op.key !== "signal.duplicate" && !(EXIT_REASONS as readonly string[]).includes(f.reasonCode!)) return issue("unknown_exit_reason", "reasonCode");
    const saved = await triageSignal(ctx, id, op.key === "signal.duplicate" ? "duplicate" : "dismissed", { reasonCode: op.key === "signal.duplicate" ? "duplicate" : f.reasonCode as ExitReason, note: f.note || null });
    return saved.ok ? { result: identity } : issue(saved.violations[0]!.code);
  }
  const read = await listLeads(ctx, { id, term: f.targetRef! }), current = read.ok ? read.value[0] : null;
  if (!current) return issue("operation_target_missing", "targetId");
  const identity: CreationResult = { kind: "lead", id, name: current.subject || current.companyName, number: current.leadNo, href: `/lead?focus=${id}` };
  if (op.key === "lead.delete") { const saved = await deleteLead(ctx, id); return saved.ok ? { result: { ...identity, removed: true, href: "/lead" } } : issue(saved.violations[0]!.code); }
  if (op.key === "lead.assign") {
    const owner = await operationMember(session, f.ownerName!); if (!owner) return issue("member_unavailable", "ownerName");
    const saved = await assignLead(ctx, id, owner);
    return saved.ok ? { result: { ...identity, ...(!await ctx.store.getLead(ctx.workspaceId, id) ? { transferred: true } : {}) } } : issue(saved.violations[0]!.code);
  }
  if (op.key === "lead.advance") {
    if (!["new", "working", "qualified"].includes(f.status!)) return issue("unknown_status", "status");
    const saved = await advanceLead(ctx, id, f.status as "new" | "working" | "qualified"); return saved.ok ? { result: identity } : issue(saved.violations[0]!.code);
  }
  if (op.key === "lead.close") {
    if (!(EXIT_REASONS as readonly string[]).includes(f.reasonCode!)) return issue("unknown_exit_reason", "reasonCode");
    const saved = await closeLead(ctx, id, { reasonCode: f.reasonCode as ExitReason, note: f.note || null }); return saved.ok ? { result: identity } : issue(saved.violations[0]!.code);
  }
  if (op.key === "lead.convert") {
    const accountId = f.companyName ? await operationAccount(session, f.companyName) : current.accountId;
    if (!accountId) return issue("account_unavailable", "companyName");
    if (f.amount && operationNumber(f.amount) === null) return issue("amount_invalid", "amount");
    const currency = f.currency || (await getCatalogStore().getPricingPolicy(session.workspaceId)).defaultCurrency;
    const saved = await convertLeadToOpportunity({ ...base(session), signalStore: ctx.store, pipelineStore: session.stores.pipeline(), catalogStore: getCatalogStore() }, { leadId: id, accountId, requirement: f.requirement!, name: f.name || undefined, amount: amountOf(f.amount ? operationNumber(f.amount) : null, currency), currency });
    return saved.ok ? { result: { kind: "opportunity", id: saved.value.opportunity.id, name: saved.value.opportunity.name, number: saved.value.opportunity.opportunityNo, href: `/pipeline/${saved.value.opportunity.id}` } } : issue(saved.violations[0]!.code, saved.violations[0]!.field);
  }
  const field = op.field!;
  if (!field || !(specOf(op.key).fields as readonly string[]).includes(field)) return issue("definition_invalid");
  const saved = await updateLeadDetails(ctx, id, { companyName: current.companyName, contactName: current.contactName, [field]: operationText(f[field]) });
  return saved.ok ? { result: { ...identity, name: saved.value.subject || saved.value.companyName } } : issue(saved.violations[0]!.code, field);
}

export async function readMarketingOperationResult(session: AppSession, receipt: CreationResult): Promise<CreationResult | null> {
  const permission = receipt.kind === "lead" ? "signal.lead.view" : receipt.kind === "signal" ? "signal.view" : receipt.kind === "execution" ? "campaign.execution.view" : receipt.kind === "campaign" ? "campaign.view" : "pipeline.view";
  if (!can(session.authz, session.entitlement, permission, "data").allowed) return null;
  if (receipt.removed) return receipt;
  if (receipt.transferred) return { ...receipt, name: "", number: "", href: "/lead", details: [{ key: "access", value: "transferred" }], change: undefined };
  if (receipt.kind === "execution") {
    if (!receipt.campaignId) return null;
    const rows = await readCampaignExecutions({ ...base(session), store: getStrategyStore() }, receipt.campaignId, { id: receipt.id });
    const row = rows.ok ? rows.value[0] : null;
    return row ? { ...receipt, name: row.title } : null;
  }
  if (!["campaign", "signal", "lead", "opportunity"].includes(receipt.kind)) return null;
  const kind = receipt.kind as "campaign" | "signal" | "lead" | "opportunity";
  const read = await readOperationLookup(session, { kind, term: receipt.number || receipt.name, id: receipt.id });
  return read.ok && read.result.state === "found" ? { ...receipt, name: read.result.record.name } : null;
}
