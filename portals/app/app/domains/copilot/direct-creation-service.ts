import { operationDefinition, type BusinessOperation } from "./lib/business-operation";
import { can, type PermissionHolder } from "../../authz/decide";
import type { Entitlement } from "../../entitlement/types";
import type { DirectCreationStore } from "./direct-creation-store";
import { UUID, type TaskScope } from "./lib/task-contract";
import { currentAccountReference } from "./lib/account-profile";
import { creationFieldLimit, creationFields, creationReady, creationRequiredFields, continueCreation, directBusinessIntent, CREATION_FIELDS, DIRECT_CREATION_RULE, type CreationModule, type CreationResult, type DirectCreation } from "./lib/direct-creation";

export interface DirectCreationContext {
  workspaceId: string; sub: string; holder: PermissionHolder; entitlement: Entitlement;
}
export interface DirectCreationDeps {
  store: DirectCreationStore;
  prepare: (state: DirectCreation) => Promise<{ fields: Record<string, string>; sources: string[] }>;
  write: (state: DirectCreation) => Promise<{ result: CreationResult; existing?: boolean } | { issue: string; field?: string; candidates?: CreationResult[] }>;
  result: (result: CreationResult) => Promise<CreationResult | null>;
  refresh: () => Promise<DirectCreationContext | null>;
  resolve?: (state: DirectCreation) => Promise<DirectCreation>;
}

const scope = (ctx: DirectCreationContext): TaskScope => ({ workspaceId: ctx.workspaceId, actorSub: ctx.sub });
function creationPermission(module: CreationModule, field?: string, operation?: BusinessOperation) {
  const permission = { signal: "signal.triage", sales_plan: "planning.target.update", sales_target: "planning.target.update", strategy: "strategy.plan.update", account: "account.upsert", lead: "signal.lead.upsert", contact: "account.contact.upsert", product: "catalog.product.upsert", segment: "strategy.segment.upsert", solution: "catalog.solution.upsert", opportunity: "pipeline.opportunity.create", visit: "account.interaction.record", campaign: "campaign.upsert", execution: "campaign.execution.upsert", contract: "delivery.contract.upsert", project: "delivery.project.upsert", milestone: "delivery.milestone.upsert", instalment: "delivery.revenue.upsert" } as const;
  if (operation) return operationDefinition(operation).permission;
  if (module === "product" && ["price", "priceRemoval"].includes(field ?? "")) return "catalog.pricebook.upsert";
  return permission[module];
}
function gate(ctx: DirectCreationContext, module: CreationModule, field?: string, operation?: BusinessOperation) {
  if (ctx.entitlement.workspace_id !== ctx.workspaceId || !can(ctx.holder, ctx.entitlement, "copilot.ask", "data").allowed ||
    !can(ctx.holder, ctx.entitlement, creationPermission(module, field, operation), "data").allowed) throw new Error("creation_denied");
}

async function current(ctx: DirectCreationContext, state: DirectCreation, deps: DirectCreationDeps) {
  const live = await deps.refresh();
  if (live?.workspaceId !== ctx.workspaceId || live.sub !== ctx.sub) throw new Error("creation_denied");
  gate(live, state.module, state.catalogUpdate?.field, state.businessOperation);
}
async function deliver(state: DirectCreation, deps: DirectCreationDeps) {
  if (!state.result) return state;
  const result = await deps.result(state.result);
  if (!result) throw new Error("creation_result_unavailable");
  return { ...state, result };
}
async function prepareCreation(ctx: DirectCreationContext, state: DirectCreation, deps: DirectCreationDeps) {
  // Optional external work stays outside the business transaction. Human
  // fields and a concurrent cancellation remain authoritative when it ends.
  let prepared = { fields: {} as Record<string, string>, sources: [] as string[] };
  try { prepared = await deps.prepare(state); } catch { /* Partial data is useful. */ }
  return deps.store.change(scope(ctx), state.requestId, state.revision, async original =>
    creationReady({ ...original, fields: { ...prepared.fields, ...original.fields }, sources: prepared.sources }));
}

/** Handles one explicitly requested creation and its required-data answers.
 * No autonomy setting, model reply or old conversation can grant this action. */
export async function directCreation(ctx: DirectCreationContext, input: unknown, deps: DirectCreationDeps): Promise<DirectCreation> {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("invalid_creation_input");
  const v = input as Record<string, unknown>;
  if (Object.keys(v).some(key => !["action", "requestId", "text", "revision", "fields", "target"].includes(key)) || typeof v.requestId !== "string" || !UUID.test(v.requestId)) throw new Error("invalid_creation_input");
  if (v.action === "start") {
    if (typeof v.text !== "string" || v.revision !== undefined) throw new Error("invalid_creation_input");
    const intent = directBusinessIntent(v.text);
    if (!intent) throw new Error("invalid_creation_intent");
    if (v.target !== undefined) {
      const target = v.target as Record<string, unknown>;
      if (!target || typeof target !== "object" || Object.keys(target).some(key => !["kind", "id"].includes(key)) || target.kind !== "account" || typeof target.id !== "string" || !UUID.test(target.id) || intent.businessOperation?.key !== "account.profile" || !currentAccountReference(intent.businessOperation.originalTarget)) throw new Error("invalid_creation_fields");
      intent.fields = { ...intent.fields, targetId: target.id };
    }
    if ((intent.catalogUpdate || intent.businessOperation) && v.fields !== undefined) throw new Error("invalid_creation_fields");
    if (v.fields !== undefined && (!v.fields || typeof v.fields !== "object" || Array.isArray(v.fields) ||
      Object.entries(v.fields).some(([key, value]) => !(CREATION_FIELDS[intent.module] as readonly string[]).includes(key) || typeof value !== "string" || value.length > creationFieldLimit(key)))) throw new Error("invalid_creation_fields");
    gate(ctx, intent.module, intent.catalogUpdate?.field, intent.businessOperation);
    const initial = creationReady({ ruleVersion: DIRECT_CREATION_RULE, requestId: v.requestId, taskId: "", revision: 1, command: v.text.trim(), answers: [], ...intent,
      fields: intent.catalogUpdate || intent.businessOperation ? intent.fields ?? {} : { ...(v.fields as Record<string, string> | undefined), ...creationFields(intent.module, v.text) }, sources: [], status: "needs_input", missing: [] });
    const started = await deps.store.start(scope(ctx), v.requestId, initial.command, initial);
    let state = started.state;
    if (state.result || state.status === "cancelled") return deliver(state, deps);
    // A duplicate start observes the first request. It must not race that
    // request's enrichment or silently resume an interrupted pending write.
    if (!started.created) return deliver(state, deps);
    if (!state.catalogUpdate && !state.businessOperation) state = await prepareCreation(ctx, state, deps);
    return perform(ctx, state, deps);
  }
  const state = await deps.store.read(scope(ctx), v.requestId);
  if (v.target !== undefined) throw new Error("invalid_creation_input");
  if (!state) throw new Error("creation_not_found");
  gate(ctx, state.module, state.catalogUpdate?.field, state.businessOperation);
  if (v.action === "check") {
    if (v.text !== undefined || v.fields !== undefined || v.revision !== undefined) throw new Error("invalid_creation_input");
    // A check never resumes pending work or writes business data.
    return deliver(state, deps);
  }
  if (v.action !== "answer" || typeof v.text !== "string" || typeof v.revision !== "number" || !Number.isInteger(v.revision)) throw new Error("invalid_creation_input");
  if (v.fields !== undefined && (!v.fields || typeof v.fields !== "object" || Array.isArray(v.fields) || Object.values(v.fields).some(value => typeof value !== "string"))) throw new Error("invalid_creation_fields");
  let next = await deps.store.change(scope(ctx), state.requestId, v.revision, async original => {
    const selected = original.module === "account" && !v.fields ? original.candidates?.filter(row => row.number === (v.text as string).trim()) : [];
    if (selected?.length === 1) {
      const result = await deps.result(selected[0]!);
      if (!result) throw new Error("creation_result_unavailable");
      return { ...original, answers: [...original.answers, v.text as string], result, status: "existing", candidates: undefined };
    }
    return continueCreation(original, v.text as string, v.fields as Record<string, string> | undefined);
  });
  if (next.answers.length === state.answers.length && !v.fields) return deliver(next, deps);
  // A required-name reply completes the original request, including its
  // request for research. Do not research again on subsequent answers/checks.
  if (next.module === "account" && !state.fields.name?.trim() && next.fields.name?.trim() && next.status !== "cancelled") {
    next = await prepareCreation(ctx, next, deps);
  }
  return perform(ctx, next, deps);
}

async function perform(ctx: DirectCreationContext, state: DirectCreation, deps: DirectCreationDeps): Promise<DirectCreation> {
  if (deps.resolve && !state.result && state.status !== "cancelled") {
    const resolved = await deps.resolve(state);
    if (resolved !== state) state = await deps.store.change(scope(ctx), state.requestId, state.revision, async () => resolved);
  }
  if (state.status !== "ready") return deliver(state, deps);
  await current(ctx, state, deps);
  const saved = await deps.store.change(scope(ctx), state.requestId, state.revision, async original => {
    if (original.status !== "ready" || !original.perform) return original;
    const written = await deps.write(original);
    if ("issue" in written) {
      let missing = creationRequiredFields(original);
      if (original.businessOperation) {
        const allowed: readonly string[] = operationDefinition(original.businessOperation).fields;
        missing = written.issue === "allocation_note_required" ? ["allocationNote"] : written.issue === "capacity_note_required" ? ["capacityNote"] : written.issue === "strategy_draft_conflict" ? ["targetId"] : written.field && allowed.includes(written.field) ? [written.field] : [];
      }
      else if (original.catalogUpdate) missing = [written.field === "targetId" ? "targetId" : "value"];
      else if (written.field && (CREATION_FIELDS[original.module] as readonly string[]).includes(written.field)) missing = [written.field];
      return { ...original, status: "needs_input", error: written.issue, candidates: written.candidates, missing };
    }
    return { ...original, result: written.result, status: written.existing ? "existing" : "succeeded" };
  });
  return deliver(saved, deps);
}
