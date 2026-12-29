import { strategyOperationAnalysis } from "./strategy-analysis-operation";
import { isFieldOperation, resolveFieldOperation, writeFieldOperation, readFieldOperationResult } from "./field-operation-domain";
import { isDeliveryOperation, resolveDeliveryOperation, writeDeliveryOperation, readDeliveryOperationResult } from "./delivery-operation-domain";
import { isPlanningOperation, resolvePlanningOperation, writePlanningOperation, readPlanningOperationResult } from "./planning-operation-domain";
import { isMarketingOperation, resolveMarketingOperation, writeMarketingOperation, readMarketingOperationResult } from "./marketing-operation-domain";
import type { AppSession } from "../../(app)/lib/session";
import { getPrismaClient, prismaEnabled } from "../../lib/db";
import { getAuthzStore } from "../../authz/store";
import { getCatalogStore, getStrategyStore } from "../shared/registry";
import { createPlan, editPlan, readStrategyBasics, reviseStrategy, publishStrategy, discardStrategyDraft } from "../strategy/service";
import { creationReady, type CreationResult, type DirectCreation } from "./lib/direct-creation";
import { operationDefinition } from "./lib/business-operation";
import { UUID } from "./lib/task-contract";

const base = (s: AppSession) => ({ workspaceId: s.workspaceId, sub: s.user.sub, holder: s.authz, entitlement: s.entitlement });

/** Same short request ledger; only the named owning-domain verb may write. */
export async function resolveBusinessOperation(session: AppSession, state: DirectCreation): Promise<DirectCreation> {
  const op = state.businessOperation!, spec = operationDefinition(op);
  if (isFieldOperation(op.key)) return resolveFieldOperation(session, state);
  if (isDeliveryOperation(op.key)) return resolveDeliveryOperation(session, state);
  if (isPlanningOperation(op.key)) return resolvePlanningOperation(session, state);
  if (isMarketingOperation(op.key)) return resolveMarketingOperation(session, state);
  if (!spec.target) return creationReady(state);
  const fields = { ...state.fields }, term = fields.targetRef ?? op.originalTarget;
  if (!term || fields.targetId && !UUID.test(fields.targetId)) return { ...state, status: "needs_input", missing: ["targetId"], error: "operation_target_missing" };
  const rows = await readStrategyBasics({ ...base(session), store: getStrategyStore() }, { term, ...(fields.targetId ? { id: fields.targetId } : {}) });
  if (!rows.ok) throw Error("creation_denied");
  const choices = rows.value.slice(0, 20).map(row => ({ value: row.id, label: `${row.name} \u00b7 ${row.planNo} \u00b7 ${row.versionNo ? `v${row.versionNo}` : "Draft"}` }));
  if (rows.value.length !== 1) {
    delete fields.targetId;
    return { ...state, fields, choices: { targetId: choices }, status: "needs_input", missing: ["targetId"], error: rows.value.length ? "operation_choose_target" : "operation_target_missing" };
  }
  fields.targetId = rows.value[0]!.id; fields.targetHref = `/strategy/${fields.targetId}`;
  if (!fields.editToken && ["strategy.publish", "strategy.discard"].includes(op.key)) {
    const plan = await getStrategyStore().getPlan(session.workspaceId, fields.targetId);
    if (!plan) throw Error("creation_result_unavailable");
    fields.editToken = String(plan.editToken ?? 1);
  }
  return creationReady({ ...state, fields, choices: { targetId: choices } });
}

export async function writeBusinessOperation(session: AppSession, state: DirectCreation): Promise<{ result: CreationResult } | { issue: string; field?: string }> {
  const op = state.businessOperation!;
  try {
    const result = isFieldOperation(op.key) ? await writeFieldOperation(session, state) : isDeliveryOperation(op.key) ? await writeDeliveryOperation(session, state) : isPlanningOperation(op.key) ? await writePlanningOperation(session, state) : isMarketingOperation(op.key) ? await writeMarketingOperation(session, state) : await writeStrategyOperation(session, state);
    return "result" in result ? { result: { ...result.result, operation: op.key } } : result;
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && typeof error.code === "string" && /^[a-z][a-z_]+$/.test(error.code)) return { issue: error.code };
    throw error;
  }
}

async function writeStrategyOperation(session: AppSession, state: DirectCreation): Promise<{ result: CreationResult } | { issue: string; field?: string }> {
  const op = state.businessOperation!, fields = state.fields, ctx = { ...base(session), store: getStrategyStore(), catalog: getCatalogStore(), memberDirectory: getAuthzStore() };
  const id = fields.targetId;
  if (id && prismaEnabled()) {
    const p = await getPrismaClient();
    await p.$queryRaw`SELECT id FROM yucer_gtm.strategy_plan WHERE workspace_id=${session.workspaceId}::uuid AND id=${id}::uuid FOR UPDATE`;
  }
  if (op.key !== "strategy.create") {
    const visible = await readStrategyBasics(ctx, { term: fields.targetRef ?? op.originalTarget, id });
    if (!visible.ok) throw Error("creation_denied");
    if (visible.value.length !== 1 || visible.value[0]!.id !== id) return { issue: "operation_target_missing", field: "targetId" };
  }
  const current = id ? await ctx.store.getPlan(ctx.workspaceId, id) : null;
  if (op.key === "strategy.create") {
    if ((fields.name?.length ?? 0) > 200) return { issue: "text_invalid", field: "name" };
    const saved = await createPlan(ctx, { name: fields.name!, period: fields.period!, objective: fields.objective || null, ownerSub: null, planNo: "" }, { autoNumber: true });
    return saved.ok ? { result: strategyResult(saved.value) } : { issue: saved.violations[0]!.code, field: saved.violations[0]!.field };
  }
  if (!current || !id) return { issue: "operation_target_missing", field: "targetId" };
  if (op.key === "strategy.analyse") return { result: { ...strategyResult(current), details: await strategyOperationAnalysis(session,current) } };
  if (op.key === "strategy.edit") {
    if (!op.field || !["name", "period", "objective", "changeReason"].includes(op.field)) return { issue: "definition_invalid" };
    if (op.field === "name" && fields[op.field]!.length > 200) return { issue: "text_invalid", field: op.field };
    const value = fields[op.field]!, before = String(current[op.field as "name" | "period" | "objective" | "changeReason"] ?? "");
    const saved = await editPlan(ctx, id, { name: current.name, period: current.period, objective: current.objective, ownerSub: current.ownerSub,
      [op.field]: value, ...(fields.changeReason ? { changeReason: fields.changeReason } : {}) }, { expectedEditToken: current.editToken ?? 1 });
    return saved.ok ? { result: { ...strategyResult(saved.value), change: { field: op.field, before, after: value } } } : { issue: saved.violations[0]!.code, field: op.field };
  }
  const saved = op.key === "strategy.revise" ? await reviseStrategy(ctx, id)
    : op.key === "strategy.publish" ? await publishStrategy(ctx, id, Number(fields.editToken))
    : await discardStrategyDraft(ctx, id, Number(fields.editToken));
  return saved.ok ? { result: strategyResult(saved.value) } : { issue: saved.violations[0]!.code, field: saved.violations[0]!.field };
}

function strategyResult(row: { id: string; name: string; planNo: string }): CreationResult {
  return { kind: "strategy", id: row.id, name: row.name, number: row.planNo, href: `/strategy/${row.id}` };
}

export async function readBusinessOperationResult(session: AppSession, receipt: CreationResult): Promise<CreationResult | null> {
  if (receipt.operation && isFieldOperation(receipt.operation)) return readFieldOperationResult(session, receipt);
  if (receipt.operation && isDeliveryOperation(receipt.operation)) return readDeliveryOperationResult(session, receipt);
  if (receipt.operation && isPlanningOperation(receipt.operation)) return readPlanningOperationResult(session, receipt);
  if (receipt.operation && isMarketingOperation(receipt.operation)) return readMarketingOperationResult(session, receipt);
  if (receipt.kind !== "strategy") return null;
  const read = await readStrategyBasics({ ...base(session), store: getStrategyStore() }, { id: receipt.id, term: receipt.number });
  const row = read.ok ? read.value.find(row => row.id === receipt.id) : null;
  return row ? { ...receipt, name: row.name, number: row.planNo } : null;
}
