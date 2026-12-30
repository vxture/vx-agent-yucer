import { memberDelegationView, currentDelegation } from "./member-delegation";
import { delegationView, effectiveGrantMode, narrowerMode } from "./lib/delegation";
import { can } from "../../authz/decide";
import { createHash } from "node:crypto";
import type { Prisma, AgentExecutionStep, AgentExecutionGrant } from "@prisma/client";
import {
  getPrismaClient,
  prismaEnabled,
  withDomainTransaction,
} from "../../lib/db";
import { readPrivateTask, verifyPrivateTaskSources, type TaskContext } from "./task-service";
import {
  readBusinessForm,
  BUSINESS_FORM_CONTRACT,
  type BusinessForm,
} from "./lib/business-form";
import { UUID, TASK_RULE_VERSION, isTaskObject, type TaskObject } from "./lib/task-contract";
import { isAutonomyMode, type AutonomyMode } from "./lib/autonomy";
import {
  executionAllowed,
  executionRisk,
  needsExecutionConfirmation,
  EXECUTION_RULE_VERSION,
} from "./execution-policy";
import { recordAuditEvent } from "../../audit/lib/record";
import { checkTaskMemory } from "./memory-service";
import { checkTaskKnowledge } from "./knowledge-service";
import type { BusinessReceipt, AccessibleBusinessReceipt } from "./execution-domain";
import { businessPageHref } from "./lib/business-route";
import { isConfirmedSaveBatch } from "./lib/execution-batch";
import { visitTaskOperation } from "./lib/visit-task-form";
import { continuationRequestId, readTaskContinuationLocator, TASK_CONTINUITY_KEY, TASK_CONTINUITY_VERSION } from "./task-continuity";
import { taskCreationFingerprint, taskSeededCreationFingerprint, type TaskSeed } from "./task-store";
export interface ExecutionContext {
  task: TaskContext;
  sessionHash: string;
  write: (
    form: BusinessForm,
    operation: "save" | "publish",
    stepId: string,
  ) => Promise<TaskObject>;
}
async function currentExecutionRisk(live: TaskContext, form: BusinessForm, operation: "save" | "publish") {
  if (form.module !== "opportunity" || form.fields.action !== "advance" || operation === "publish") return executionRisk(form, operation);
  const { getPipelineStore } = await import("../shared/registry");
  const { readStageDefinitions } = await import("../pipeline/stage-read-service");
  const rows = await readStageDefinitions({ workspaceId: live.workspaceId, sub: live.sub, holder: live.holder, entitlement: live.entitlement, store: getPipelineStore() });
  const stage = rows.ok ? rows.value.find(row => row.stageCode === form.fields.to) : null;
  return executionRisk(form, operation, stage?.isTerminal);
}
function canonical(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(canonical);
  if (v && typeof v === "object")
    return Object.fromEntries(
      Object.entries(v)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, value]) => [k, canonical(value)]),
    );
  return v;
}
const digest = (v: unknown) =>
  createHash("sha256")
    .update(JSON.stringify(canonical(v)))
    .digest("hex");
const json = (v: unknown) =>
  JSON.parse(JSON.stringify(v)) as Prisma.InputJsonValue;
const demand = (v: unknown, code: string): void => {
  if (!v) throw Error(code);
};
function body(value: unknown, keys: string[]): Record<string, unknown> {
  demand(
    value && typeof value === "object" && !Array.isArray(value),
    "invalid_execution_request",
  );
  const v = value as Record<string, unknown>;
  demand(
    Object.keys(v).every((k) => keys.includes(k)),
    "invalid_execution_request",
  );
  return v;
}
function formOf(step: AgentExecutionStep): BusinessForm {
  demand(step.ruleVersion === EXECUTION_RULE_VERSION, "rule_changed");
  demand(digest(step.payload) === step.payloadHash, "proposal_changed");
  return readBusinessForm(JSON.stringify(step.payload));
}
const scope = (ctx: ExecutionContext, taskId: string) => ({
  workspaceId: ctx.task.workspaceId,
  actorSub: ctx.task.sub,
  taskId,
});
async function freshAccess(ctx: ExecutionContext, taskId: string) {
  demand(prismaEnabled(), "execution_persistence_required");
  demand(
    UUID.test(taskId) && /^[a-f0-9]{64}$/.test(ctx.sessionHash),
    "invalid_execution_request",
  );
  const now = await ctx.task.refresh();
  demand(
    now && now.workspaceId === ctx.task.workspaceId && now.sub === ctx.task.sub,
    "access_changed",
  );
  if (!now) throw Error("access_changed");
  demand(
    can(now.holder, now.entitlement, "copilot.ask", "data").allowed &&
      now.entitlement.workspace_id === now.workspaceId,
    "permission_denied",
  );
  // This boundary proves ownership only. Loading the full task aggregate here
  // repeats references, turns and checkpoints at every receipt/write check.
  // Pending proposals still load and validate their full context in bundle().
  const metadata = await (await getPrismaClient()).agentTask.findFirst({
    where: { id: taskId, workspaceId: now.workspaceId, actorSub: now.sub },
    select: { id: true },
  });
  demand(metadata, "not_found");
  return now;
}
async function fresh(ctx: ExecutionContext, taskId: string) {
  const now = await freshAccess(ctx, taskId);
  // Pending forms retain the complete private provenance gate. A receipt has
  // only current business object metadata, validated independently below.
  await checkTaskMemory(now, taskId);
  await checkTaskKnowledge(now, taskId);
  return now;
}
async function verifiedTaskBundle(task: TaskContext, taskId: string) {
  const result = await readPrivateTask(task, taskId);
  if (!result.ok) throw Error(result.violations[0]?.code ?? "task_unavailable");
  demand(result.value.task.ruleVersion === TASK_RULE_VERSION, "rule_changed");
  return result.value;
}
async function bundle(ctx: ExecutionContext, taskId: string) {
  return verifiedTaskBundle(await fresh(ctx, taskId), taskId);
}
async function validReceipt(
  ctx: ExecutionContext,
  taskId: string,
  result: unknown,
  allowUpdated = false,
) {
  const live = await freshAccess(ctx, taskId),
    receipt = result as BusinessReceipt;
  demand(receipt && isTaskObject(receipt.object) && typeof receipt.version === "string" && receipt.version &&
    (receipt.operation === "save" || receipt.operation === "publish"), "receipt_source_changed");
  const source = await live.source(receipt.object);
  demand(
    source && (allowUpdated || source.version === receipt.version),
    "receipt_source_changed",
  );
  // Old receipts stay immutable. Derive a current registered destination only
  // after source access verification; the stored version is never relabelled.
  const year = receipt.object.kind === "sales_plan"
    ? new URL(receipt.href, "https://yucer.invalid").searchParams.get("year") : undefined;
  const href = businessPageHref(receipt.object.kind, receipt.object.id, { year });
  demand(href, "receipt_route_unavailable");
  return { object: {kind:receipt.object.kind,id:receipt.object.id}, version: receipt.version, operation: receipt.operation, href: href!,
    ...(allowUpdated && source!.version !== receipt.version ? {recordUpdated:true as const} : {}) };
}
/** Proposals are server-created from an existing immutable private form only.
 * The browser/model never supplies executable payloads or object versions. */
export async function proposeExecution(
  ctx: ExecutionContext,
  taskId: string,
  input: unknown,
) {
  const v = body(input, ["key", "draftId", "operation"]);
  demand(
    typeof v.key === "string" &&
      typeof v.draftId === "string" &&
      UUID.test(v.draftId) &&
      (v.operation === "save" || v.operation === "publish"),
    "invalid_execution_request",
  );
  const live = await fresh(ctx, taskId);
  const b = await bundle({ ...ctx, task: live }, taskId);
  demand(b.task.status === "active", "task_not_active");
  const row = b.drafts.find(
    (d) =>
      d.key === v.key &&
      d.id === v.draftId &&
      d.contractVersion === BUSINESS_FORM_CONTRACT,
  );
  demand(row, "form_changed");
  if (!row) throw Error("form_changed");
  return prepareExecutionProposal(ctx, taskId, row.id, readBusinessForm(row.text), v.operation as "save" | "publish", live);
}
async function prepareExecutionProposal(ctx: ExecutionContext, taskId: string, draftId: string, form: BusinessForm, operation: "save" | "publish", live: TaskContext) {
  demand(form.module!=="visit"||visitTaskOperation(form.fields)===operation,"operation_not_registered");
  demand(
    operation !== "publish" ||
      (["strategy", "sales_plan"].includes(form.module)||form.module==="visit"&&visitTaskOperation(form.fields)==="publish"),
    "operation_not_registered",
  );
  const prepared = await live.business?.prepare(form);
  demand(prepared, "business_adapter_unavailable");
  if (prepared && isReconForm(prepared.module)) validateReconReady(prepared.module,{...prepared.baseline,...prepared.fields});
  const db = await getPrismaClient(),
    owned = scope(ctx, taskId);
  return db.agentExecutionStep.upsert({
    where: {
      taskId_draftId_operation: {
        taskId,
        draftId,
        operation,
      },
    },
    update: {},
    create: {
      ...owned,
      draftId,
      operation,
      payload: json(prepared),
      payloadHash: digest(json(prepared)),
      ruleVersion: EXECUTION_RULE_VERSION,
      expiresAt: new Date(Date.now() + 86400000),
    },
  });
}
/** Explicit user action. Mode is a preference, never the scope credential. */
export async function grantExecution(
  ctx: ExecutionContext,
  taskId: string,
  input: unknown,
) {
  const verified = await fresh(ctx, taskId);
  return withDomainTransaction(async()=>{
    const db=await getPrismaClient();
    await db.$queryRaw`SELECT id FROM yucer_agent.agent_task WHERE id=${taskId}::uuid AND workspace_id=${verified.workspaceId}::uuid AND actor_sub=${verified.sub} FOR UPDATE`;
    await db.agentTask.updateMany({where:{id:taskId,workspaceId:verified.workspaceId,actorSub:verified.sub},data:{updatedAt:new Date()}});
    // Recheck authority after waiting for the task lock. Nested checks share
    // only this operation's identity; task, source, permission, memory,
    // knowledge and expiry validation still run. Nothing is cached across requests.
    const live=await fresh(ctx,taskId);
    const locked:TaskContext={...live,refresh:async()=>locked};
    return grantExecutionLocked({...ctx,task:locked},taskId,input);
  });
}
async function grantExecutionLocked(ctx:ExecutionContext,taskId:string,input:unknown) {
  const v = body(input, [
    "stepIds",
    "confirmedIds",
    "mode",
    "seconds",
    "maxActions",
  ]);
  const ids = v.stepIds as string[],
    confirmed = (v.confirmedIds ?? []) as string[];
  demand(
    Array.isArray(ids) &&
      ids.length > 0 &&
      ids.length <= 20 &&
      ids.every((id) => typeof id === "string" && UUID.test(id)) &&
      new Set(ids).size === ids.length,
    "invalid_execution_request",
  );
  demand(
    Array.isArray(confirmed) &&
      confirmed.every((id) => ids.includes(id)) &&
      (v.mode === undefined || typeof v.mode === "string" && isAutonomyMode(v.mode)),
    "invalid_execution_request",
  );
  const seconds = Number(v.seconds ?? 900),
    maxActions = Number(v.maxActions ?? ids.length);
  demand(
    Number.isInteger(seconds) &&
      seconds >= 1 &&
      seconds <= 3600 &&
      Number.isInteger(maxActions) &&
      maxActions > 0 &&
      maxActions <= ids.length,
    "invalid_execution_request",
  );
  const live = await fresh(ctx, taskId);
  const b = await bundle({ ...ctx, task: live }, taskId);
  demand(b.task.status === "active", "task_not_active");
  demand(
    can(live.holder, live.entitlement, "copilot.action.decide", "data")
      .allowed,
    "permission_denied",
  );
  const db = await getPrismaClient(),
    rows = await db.agentExecutionStep.findMany({
      where: { ...scope(ctx, taskId), id: { in: ids } },
    });
  demand(rows.length === ids.length, "not_found");
  for (const step of rows) {
    formOf(step);
    demand(step.expiresAt > new Date(), "authorization_expired");
    demand(
      b.drafts.some((d) => d.id === step.draftId),
      "form_changed",
    );
  }
  const authority = await currentDelegation(live, true);
  const selectedMode = authority.allowed ? narrowerMode(authority.member?.mode ?? "ask_always", authority.ceiling?.mode ?? "ask_always", (v.mode as AutonomyMode | undefined) ?? "autonomous") : "ask_always";
  for (const step of rows) {
    if (confirmed.includes(step.id)) continue;
    const { delegatedTaskScope } = await import("./lib/delegated-task");
    const message = b.messages.findLast(row => row.role === "user"), draft = b.drafts.find(row => row.id === step.draftId);
    demand(message && draft && draft.createdAt >= message.createdAt && delegatedTaskScope(message.content, formOf(step), b.references.filter(row => row.role === "target")), "task_authorization_required");
    demand(!needsExecutionConfirmation(selectedMode, await currentExecutionRisk(live, formOf(step), step.operation as "save" | "publish")), "human_decision_required");
  }
  const grant = await db.agentExecutionGrant.create({
    data: {
      ...scope(ctx, taskId),
      sessionHash: ctx.sessionHash,
      stepIds: ids,
      confirmedIds: confirmed,
      mode: selectedMode,
      delegationRevision: authority.member?.revision ?? null,
      ceilingUpdatedAt: authority.ceiling?.updatedAt ?? null,
      maxActions,
      ruleVersion: EXECUTION_RULE_VERSION,
      expiresAt: new Date(Date.now() + seconds * 1000),
    },
  });
  return {
    id: grant.id,
    stepIds: grant.stepIds,
    mode: grant.mode,
    expiresAt: grant.expiresAt,
    maxActions: grant.maxActions,
  };
}
export async function revokeExecution(
  ctx: ExecutionContext,
  taskId: string,
  grantId: string,
) {
  await fresh(ctx, taskId);
  demand(UUID.test(grantId), "invalid_execution_request");
  const db = await getPrismaClient();
  const result = await db.agentExecutionGrant.updateMany({
    where: {
      ...scope(ctx, taskId),
      id: grantId,
      sessionHash: ctx.sessionHash,
      revokedAt: null,
    },
    data: { revokedAt: new Date() },
  });
  demand(result.count === 1, "grant_unavailable");
  return { revoked: true };
}
export async function readExecutions(ctx: ExecutionContext, taskId: string) {
  const access = await freshAccess(ctx, taskId);
  const authority = await currentDelegation(access);
  const delegation = delegationView(authority.member, authority.ceiling?.mode ?? "ask_always", authority.allowed);
  const db = await getPrismaClient(),
    where = scope(ctx, taskId);
  const receipts = await db.agentExecutionReceipt.findMany({
    where,
    orderBy: { createdAt: "asc" },
  });
  const safe: Array<
    Omit<(typeof receipts)[number], "result"> & { result: AccessibleBusinessReceipt }
  > = [];
  for (const receipt of receipts) {
    try {
      safe.push({
        ...receipt,
        result: await validReceipt(ctx, taskId, receipt.result, true),
      });
    } catch {
      /* Withhold inaccessible results; do not expose private titles or fields. */
    }
  }
  const steps = await db.agentExecutionStep.findMany({
    where,
    orderBy: { createdAt: "asc" },
  });
  // A completed customer form needs only its current accessible receipt. Do
  // not reload the old private body merely to prove it cannot be edited again.
  // Other modules (including save-then-publish) and any new draft keep the
  // complete proposal provenance path below.
  const latest = await db.agentTaskDraft.findMany({
    where,
    orderBy: { revision: "desc" },
    distinct: ["draftKey"],
    select: { id: true, contractVersion: true },
  });
  const nativeDrafts = latest.filter(draft => draft.contractVersion === BUSINESS_FORM_CONTRACT);
  const savedCustomers = new Set(safe.filter(receipt => receipt.result.operation === "save" && receipt.result.object.kind === "account")
    .map(receipt => steps.find(step => step.id === receipt.stepId)?.draftId));
  const customersComplete = nativeDrafts.length > 0 && nativeDrafts.every(draft => savedCustomers.has(draft.id));
  // Pending proposal content has the original provenance closure; never return
  // it after a source changed. Receipts are checked against the new object.
  let current: Awaited<ReturnType<typeof bundle>> | undefined;
  if (!customersComplete) {
    try {
      current = await bundle(ctx, taskId);
    } catch {
      /* fail closed */
    }
  }
  const grants = await db.agentExecutionGrant.findMany({
    where: { ...where, sessionHash: ctx.sessionHash },
    orderBy: { createdAt: "desc" },
  });
  const draftIds = new Set(current?.drafts.map((d) => d.id));
  const canPrepare = current?.task.status === "active";
  const completed = new Set(receipts.map((r) => r.stepId));
  const visible = new Set(safe.map((r) => r.stepId));
  const used = new Map<string, number>();
  for (const receipt of receipts)
    used.set(receipt.grantId, (used.get(receipt.grantId) ?? 0) + 1);
  const now = new Date();
  return {
    canPrepare,
    completedCustomerDraftIds: customersComplete ? nativeDrafts.map(draft => draft.id) : [],
    steps: await Promise.all(steps.map(async (s) => {
      let form: BusinessForm | undefined;
      if (draftIds.has(s.draftId)) {
        try { form = formOf(s); }
        catch { /* An obsolete or invalid proposal cannot be selected. */ }
      }
      const available = canPrepare && form && s.expiresAt > now;
      const status = visible.has(s.id)
        ? "succeeded"
        : completed.has(s.id)
          ? "result_unavailable"
          : !available
            ? "proposal_unavailable"
            : s.lastError ? "failed" : "pending";
      return {
        id: s.id,
        draftId: s.draftId,
        operation: s.operation,
        expiresAt: s.expiresAt,
        ruleVersion: s.ruleVersion,
        ...(form ? {
          form,
          risk: await currentExecutionRisk(access, form, s.operation as "save" | "publish"),
        } : {}),
        lastError: available && !completed.has(s.id) ? s.lastError : null,
        status,
      };
    })),
    receipts: safe,
    delegation,
    grants: grants.filter((g) => g.ruleVersion === EXECUTION_RULE_VERSION).map((g) => ({
      id: g.id,
      delegationCurrent: g.stepIds.every(id => g.confirmedIds.includes(id)) ||
        (g.delegationRevision === authority.member?.revision &&
          g.ceilingUpdatedAt?.getTime() === authority.ceiling?.updatedAt.getTime() && delegation.effective !== "ask_always"),
      stepIds: g.stepIds,
      confirmedIds: g.confirmedIds,
      mode: g.mode,
      expiresAt: g.expiresAt,
      revokedAt: g.revokedAt,
      maxActions: g.maxActions,
      remainingActions: Math.max(0, g.maxActions - (used.get(g.id) ?? 0)),
    })),
  };
}
async function validateStep(
  step: AgentExecutionStep,
  grant: AgentExecutionGrant, b: Awaited<ReturnType<typeof bundle>>, live: TaskContext, used: number,
) {
  demand(b.task.status === "active", "task_not_active");
  demand(b.drafts.some(d => d.id === step.draftId), "form_changed");
  demand(grant.ruleVersion === EXECUTION_RULE_VERSION, "rule_changed");
  const form = formOf(step), operation = step.operation as "save" | "publish";
  demand(can(live.holder, live.entitlement, "copilot.action.decide", "data").allowed, "permission_denied");
  const confirmed = grant.confirmedIds.includes(step.id);
  let mode = grant.mode as AutonomyMode;
  if (!confirmed) {
    const authority = await currentDelegation(live, true);
    demand(authority.allowed, "permission_denied");
    demand(grant.delegationRevision !== null && grant.delegationRevision === authority.member?.revision && grant.ceilingUpdatedAt?.getTime() === authority.ceiling?.updatedAt.getTime(), "delegation_changed");
    mode = effectiveGrantMode({ ...authority, grantMode: mode, createdAt: grant.createdAt });
  }
  executionAllowed({ mode, risk: await currentExecutionRisk(live, form, operation), confirmed: grant.confirmedIds.includes(step.id),
    expiresAt: grant.expiresAt, revokedAt: grant.revokedAt, stepExpiresAt: step.expiresAt, used, budget: grant.maxActions, now: new Date() });
  for (const ref of form.sources) {
    const source = await live.source(ref);
    demand(source && source.version === ref.version, "source_changed");
  }
  const prepared = await live.business?.prepare(form);
  demand(prepared, "business_adapter_unavailable");
  // The user's confirmation never follows a silently normalized replacement.
  demand(digest(json(prepared)) === step.payloadHash, "proposal_changed");
  return { form, operation };
}
async function writeReceipt(ctx: ExecutionContext, taskId: string, step: AgentExecutionStep, grantId: string,
  form: BusinessForm, operation: "save" | "publish", live: TaskContext, exactTarget = false) {
  const object = await ctx.write(form, operation, step.id);
  if (exactTarget) demand(object.kind === form.module && object.id === form.targetId, "execution_target_changed");
  const source = await live.source(object);
  demand(source, "receipt_source_unavailable");
  const href = businessPageHref(object.kind, object.id, { year: form.fields.year });
  demand(href, "receipt_route_unavailable");
  return (await getPrismaClient()).agentExecutionReceipt.create({ data: {
    ...scope(ctx, taskId), stepId: step.id, grantId, ruleVersion: EXECUTION_RULE_VERSION,
    result: json({ object, version: source!.version, operation, href }),
  } });
}

/** Distinct existing targets share a preflight, never a relaxed source check.
 * All original sources and exact payloads must validate before the first write.
 * Non-batch shapes retain the existing per-step execution and partial recovery. */
export async function executeConfirmedSaveBatch(ctx: ExecutionContext, taskId: string, grantId: string, requestedStepId?: string) {
  demand(UUID.test(grantId), "invalid_execution_request");
  await fresh(ctx, taskId);
  const owned = scope(ctx, taskId);
  let affectedIds: string[] = [];
  try {
    const receipts = await withDomainTransaction(async () => {
      const db = await getPrismaClient();
      await db.$queryRaw`SELECT id FROM yucer_agent.agent_task WHERE id=${taskId}::uuid AND workspace_id=${owned.workspaceId}::uuid AND actor_sub=${owned.actorSub} FOR UPDATE`;
      const grant = await db.agentExecutionGrant.findFirst({ where: { ...owned, id: grantId, sessionHash: ctx.sessionHash } });
      demand(grant, "grant_unavailable");
      if (!grant) throw Error("grant_unavailable");
      demand(requestedStepId === undefined || grant.stepIds.includes(requestedStepId), "grant_unavailable");
      if (grant.stepIds.length < 2 || grant.stepIds.length > 20 || !grant.stepIds.every(id => grant.confirmedIds.includes(id))) return null;
      await db.$queryRaw`SELECT id FROM yucer_agent.agent_execution_grant WHERE id=${grant.id}::uuid FOR UPDATE`;
      const rows = await db.agentExecutionStep.findMany({ where: { ...owned, id: { in: grant.stepIds } } });
      demand(rows.length === grant.stepIds.length, "not_found");
      const steps = grant.stepIds.map(id => rows.find(step => step.id === id)!);
      const forms = steps.map(formOf);
      const targets = forms.map(form => `${form.module}:${form.targetId}`);
      if (!isConfirmedSaveBatch(grant, steps.map((step, index) => ({ ...step, form: forms[index]! })))) return null;
      affectedIds = steps.map(step => step.id);
      // Advance the locked row so a concurrent Serializable execution restarts
      // rather than missing a batch receipt committed while it waited.
      await db.agentTask.updateMany({ where: { id: taskId, workspaceId: owned.workspaceId, actorSub: owned.actorSub }, data: { updatedAt: new Date() } });
      const previous = await db.agentExecutionReceipt.findMany({ where: { ...owned, stepId: { in: grant.stepIds } } });
      if (previous.length) {
        demand(previous.length === steps.length && previous.every(receipt => receipt.grantId === grantId), "batch_incomplete");
        const ordered = steps.map(step => previous.find(receipt => receipt.stepId === step.id)!);
        for (const receipt of ordered) await validReceipt(ctx, taskId, receipt.result);
        return ordered;
      }
      const live = await fresh(ctx, taskId);
      const locked: TaskContext = { ...live, refresh: async () => locked };
      const b = await bundle({ ...ctx, task: locked }, taskId);
      // Task-wide provenance may contain every target read in the turn. Actual
      // prepared form relations may not depend on another target this batch edits.
      for (const form of forms) demand(!form.sources.some(source =>
        `${source.kind}:${source.id}` !== `${form.module}:${form.targetId}` && targets.includes(`${source.kind}:${source.id}`)), "unsupported_batch_dependency");
      const used = await db.agentExecutionReceipt.count({ where: { grantId } });
      const prepared = [];
      for (const [index, step] of steps.entries()) prepared.push(await validateStep(step, grant, b, live, used + index));
      const completed = [];
      for (const [index, step] of steps.entries()) {
        const { form, operation } = prepared[index]!;
        completed.push(await writeReceipt(ctx, taskId, step, grantId, form, operation, live, true));
      }
      // A later write may not invalidate an earlier receipt inside this batch.
      for (const receipt of completed) {
        const result = receipt.result as unknown as BusinessReceipt;
        demand((await live.source(result.object))?.version === result.version, "receipt_source_changed");
      }
      return completed;
    });
    const safe: Array<Omit<NonNullable<typeof receipts>[number], "result"> & { result: BusinessReceipt }> | null = receipts ? [] : null;
    if (receipts) for (const receipt of receipts) {
      safe!.push({ ...receipt, result: await validReceipt(ctx, taskId, receipt.result) });
      await recordAuditEvent({ workspaceId: owned.workspaceId, actorId: owned.actorSub, objectType: "xiaoyu_execution", objectId: receipt.id,
        taskId, action: EXECUTION_RULE_VERSION, outcome: "success" });
    }
    return safe;
  } catch (error) {
    if (affectedIds.length) {
      const code = error instanceof Error && /^[a-z_]{1,64}$/.test(error.message) ? error.message : "execution_interrupted";
      await (await getPrismaClient()).agentExecutionStep.updateMany({ where: { ...owned, id: { in: affectedIds } }, data: { lastError: code, attemptedAt: new Date() } });
      for (const stepId of affectedIds) await recordAuditEvent({ workspaceId: owned.workspaceId, actorId: owned.actorSub, objectType: "xiaoyu_execution",
        objectId: stepId, taskId, action: EXECUTION_RULE_VERSION, outcome: "denied" });
    }
    throw error;
  }
}
/** A bound native page's Save is an explicit confirmation of its exact visible
 * values. Never dispatch the page's direct mutation as a fallback. The same
 * transaction owns proposal, grant, native service write and durable receipt. */
export async function saveNativeTaskForm(ctx:ExecutionContext,taskId:string,input:unknown) {
  const v=body(input,["key","draftId","module","targetId","fields","reviewedForm"]);
  demand(typeof v.key==="string"&&/^[a-zA-Z0-9_-]{1,64}$/.test(v.key)&&typeof v.draftId==="string"&&UUID.test(v.draftId)&&
    typeof v.module==="string"&&(v.targetId===null||typeof v.targetId==="string"&&UUID.test(v.targetId))&&
    v.fields&&typeof v.fields==="object"&&!Array.isArray(v.fields)&&JSON.stringify(v.fields).length<=20000,"invalid_execution_request");
  const reviewed = v.reviewedForm === undefined ? null : readBusinessForm(JSON.stringify(v.reviewedForm));
  if (reviewed) demand(reviewed.module === v.module && reviewed.targetId === v.targetId && digest(reviewed.fields) === digest(v.fields), "native_form_changed");
  const checkReviewed = (form: BusinessForm, draftId: string, prepared = false) => {
    if (!reviewed) return;
    const { sources, ...values } = form, { sources: originalSources, ...originalValues } = reviewed;
    demand(draftId === v.draftId && digest(values) === digest(originalValues) &&
      (prepared ? sources.every(source => originalSources.some(original => digest(source) === digest(original))) : digest(sources) === digest(originalSources)), "native_form_changed");
  };
  const verified = await freshAccess(ctx, taskId);
  // The native Save is one confirmed operation. Reuse its verified identity
  // while the transaction re-reads task rows, source versions and exact fields;
  // nested proposal/grant/execute helpers must not repeatedly call the remote
  // identity chain while holding the task lock. Recheck current authorization
  // and exact provenance once at the write boundary; the registered writer
  // retains its independent fresh member check before the domain write.
  const locked: TaskContext = { ...verified, refresh: async () => locked };
  const execution: ExecutionContext = { ...ctx, task: locked, write: async (form, operation, stepId) => {
    const member = await freshAccess(ctx, taskId);
    const writingTask: TaskContext = { ...member, refresh: async () => writingTask };
    // Recheck the complete provenance at the actual write boundary without
    // rebuilding the analysis body or repeating proposal/grant dispatch.
    const checked = await verifyPrivateTaskSources(writingTask, taskId);
    if (!checked.ok) throw Error(checked.violations[0]?.code ?? "source_changed");
    const latest = writingTask;
    demand(can(latest.holder, latest.entitlement, "copilot.action.decide", "data").allowed, "permission_denied");
    for (const ref of form.sources) {
      const source = await latest.source(ref);
      demand(source && source.version === ref.version, "source_changed");
    }
    const prepared = await latest.business?.prepare(form);
    demand(prepared, "business_adapter_unavailable");
    demand(digest(json(prepared)) === digest(json(form)), "proposal_changed");
    return ctx.write(form, operation, stepId);
  } };
  return withDomainTransaction(async()=>{
    await freshAccess(execution,taskId);
    const db=await getPrismaClient(), owned=scope(execution,taskId);
    await db.$queryRaw`SELECT id FROM yucer_agent.agent_task WHERE id=${taskId}::uuid AND workspace_id=${owned.workspaceId}::uuid AND actor_sub=${owned.actorSub} FOR UPDATE`;
    await db.agentTask.updateMany({where:{id:taskId,workspaceId:owned.workspaceId,actorSub:owned.actorSub},data:{updatedAt:new Date()}});
    const supplied=await db.agentTaskDraft.findFirst({where:{...owned,id:v.draftId as string},select:{draftKey:true}});
    demand(supplied?.draftKey===v.key,"native_form_changed");
    if(v.targetId===null){
      const steps=await db.agentExecutionStep.findMany({where:{...owned,operation:"save"}});
      for(const step of steps){
        const form=formOf(step);
        if(form.module!==v.module||form.targetId!==null)continue;
        const identity=await db.agentTaskDraft.findFirst({where:{...owned,id:step.draftId},select:{draftKey:true}});
        if(identity?.draftKey!==v.key)continue;
        const receipt=await db.agentExecutionReceipt.findUnique({where:{stepId:step.id}});
        if(!receipt)continue;
        demand(digest(form.fields)===digest(v.fields),"native_creation_already_saved");
        checkReviewed(form, step.draftId, true);
        const grant=await db.agentExecutionGrant.findFirst({where:{...owned,id:receipt.grantId,sessionHash:ctx.sessionHash}});
        demand(grant,"grant_unavailable");
        return {...receipt,result:await validReceipt(ctx,taskId,receipt.result)};
      }
    }
    const prior=await db.agentExecutionStep.findFirst({where:{...owned,draftId:v.draftId as string,operation:"save"}});
    if(prior){
      const identity=await db.agentTaskDraft.findFirst({where:{...owned,id:prior.draftId},select:{draftKey:true}});
      demand(identity?.draftKey===v.key,"native_form_changed");
      const form=formOf(prior);
      demand(form.module===v.module&&form.targetId===v.targetId&&digest(form.fields)===digest(v.fields),"native_form_changed");
      checkReviewed(form, prior.draftId, true);
      const grants=await db.agentExecutionGrant.findMany({where:{...owned,stepIds:{has:prior.id}}});
      demand(!grants.some(grant=>grant.stepIds.length>1),"native_batch_requires_review");
      const receipt=await db.agentExecutionReceipt.findUnique({where:{stepId:prior.id}});
      if(receipt){
        const grant=grants.find(grant=>grant.id===receipt.grantId&&grant.sessionHash===ctx.sessionHash);
        demand(grant,"grant_unavailable");
        return {...receipt,result:await validReceipt(ctx,taskId,receipt.result)};
      }
    }
    // Replaying a committed receipt does not revive its old private context.
    // Every pending write still validates that context before preparing a step.
    const live = locked, b = await verifiedTaskBundle(live, taskId);
    demand(b.task.status === "active", "task_not_active");
    const draft=b.drafts.find(draft=>draft.key===v.key&&draft.id===v.draftId&&draft.contractVersion===BUSINESS_FORM_CONTRACT);
    demand(draft,"form_changed");
    const form=readBusinessForm(draft!.text);
    demand(form.module===v.module&&form.targetId===v.targetId&&digest(form.fields)===digest(v.fields),"native_form_changed");
    checkReviewed(form, draft!.id);
    // One confirmed native save already owns the task lock and verified form.
    // Reuse the core validators instead of re-entering the public proposal,
    // grant, batch and execute routes with another full analysis read each time.
    const step = prior ?? await prepareExecutionProposal(execution, taskId, draft!.id, form, "save", live);
    checkReviewed(formOf(step), step.draftId, true);
    demand(can(live.holder, live.entitlement, "copilot.action.decide", "data").allowed, "permission_denied");
    const grant = await db.agentExecutionGrant.create({ data: {
      ...owned, sessionHash: ctx.sessionHash, stepIds: [step.id], confirmedIds: [step.id],
      mode: "ask_always", maxActions: 1, ruleVersion: EXECUTION_RULE_VERSION,
      expiresAt: new Date(Date.now() + 900000),
    } });
    const prepared = await validateStep(step, grant, b, live, 0);
    const receipt = await writeReceipt(execution, taskId, step, grant.id, prepared.form, prepared.operation, live);
    const result = await validReceipt(execution, taskId, receipt.result);
    demand(result.object.kind===form.module&&(!form.targetId||result.object.id===form.targetId),"execution_target_changed");
    await recordAuditEvent({ workspaceId: owned.workspaceId, actorId: owned.actorSub, objectType: "xiaoyu_execution",
      objectId: receipt.id, taskId, action: EXECUTION_RULE_VERSION, outcome: "success" });
    return { ...receipt, result };
  });
}

/** Persisted steps can be resumed after a lost HTTP response. No effect is
 * inferred from text and no completed request is blindly sent again. */
export async function executeStep(
  ctx: ExecutionContext,
  taskId: string,
  input: unknown,
) {
  const v = body(input, ["stepId", "grantId"]);
  demand(
    typeof v.stepId === "string" &&
      UUID.test(v.stepId) &&
      typeof v.grantId === "string" &&
      UUID.test(v.grantId),
    "invalid_execution_request",
  );
  const owned = scope(ctx, taskId);
  await fresh(ctx, taskId);
  // A retry never changes the semantics of an already granted batch. The
  // dispatcher derives its shape from the immutable grant and exact payloads,
  // before the single-step path can commit any partial business effect.
  const batch = await executeConfirmedSaveBatch(ctx, taskId, v.grantId as string, v.stepId as string);
  if (batch) return batch.find(receipt => receipt.stepId === v.stepId)!;
  try {
    const receipt = await withDomainTransaction(async () => {
      const db = await getPrismaClient();
      // Serialize cancellation, revocation, budgets and duplicate submissions.
      await db.$queryRaw`SELECT id FROM yucer_agent.agent_task WHERE id=${taskId}::uuid AND workspace_id=${owned.workspaceId}::uuid AND actor_sub=${owned.actorSub} FOR UPDATE`;
      // Advance the row even though execution state lives separately. A
      // concurrent Serializable transaction must restart its stale snapshot
      // after waiting, rather than miss the just-committed receipt.
      await db.agentTask.updateMany({
        where: {
          id: taskId,
          workspaceId: owned.workspaceId,
          actorSub: owned.actorSub,
        },
        data: { updatedAt: new Date() },
      });
      const step = await db.agentExecutionStep.findFirst({
        where: { ...owned, id: v.stepId as string },
      });
      demand(step, "not_found");
      if (!step) throw Error("not_found");
      const grant = await db.agentExecutionGrant.findFirst({
        where: {
          ...owned,
          id: v.grantId as string,
          sessionHash: ctx.sessionHash,
        },
      });
      demand(grant && grant.stepIds.includes(step.id), "grant_unavailable");
      if (!grant) throw Error("grant_unavailable");
      await db.$queryRaw`SELECT id FROM yucer_agent.agent_execution_grant WHERE id=${grant.id}::uuid FOR UPDATE`;
      const previous = await db.agentExecutionReceipt.findUnique({
        where: { stepId: step.id },
      });
      if (previous) {
        await validReceipt(ctx, taskId, previous.result);
        return previous;
      }
      const live = await fresh(ctx, taskId);
      // One current identity snapshot per locked validation; source records are
      // still re-read in the transaction. The write adapter refreshes identity
      // again immediately before calling the original domain service.
      const locked: TaskContext = { ...live, refresh: async () => locked };
      const b = await bundle({ ...ctx, task: locked }, taskId);
      const { form, operation } = await validateStep(step, grant, b, live,
        await db.agentExecutionReceipt.count({ where: { grantId: grant.id } }));
      return writeReceipt(ctx, taskId, step, grant.id, form, operation, live);
    });
    const result = await validReceipt(ctx, taskId, receipt.result);
    await recordAuditEvent({
      workspaceId: owned.workspaceId,
      actorId: owned.actorSub,
      objectType: "xiaoyu_execution",
      objectId: receipt.id,
      taskId,
      action: EXECUTION_RULE_VERSION,
      outcome: "success",
    });
    return { ...receipt, result };
  } catch (error) {
    const code =
      error instanceof Error && /^[a-z_]{1,64}$/.test(error.message)
        ? error.message
        : "execution_interrupted";
    await (
      await getPrismaClient()
    ).agentExecutionStep.updateMany({
      where: { ...owned, id: v.stepId as string },
      data: { lastError: code, attemptedAt: new Date() },
    });
    await recordAuditEvent({
      workspaceId: owned.workspaceId,
      actorId: owned.actorSub,
      objectType: "xiaoyu_execution",
      objectId: v.stepId as string,
      taskId,
      action: EXECUTION_RULE_VERSION,
      outcome: "denied",
    });
    throw error;
  }
}

/** Explicit new phase. Old text and sources stay immutable and are never
 * silently relabelled as current. No task grant follows into the new phase. */
export async function continueExecution(
  ctx: ExecutionContext,
  taskId: string,
  receiptId: string,
  receiptIds?: string[],
) {
  demand(UUID.test(receiptId), "invalid_execution_request");
  if (receiptIds !== undefined) demand(Array.isArray(receiptIds) && receiptIds.length > 0 && receiptIds.length <= 20
    && receiptIds.every(id => typeof id === "string" && UUID.test(id)), "invalid_execution_request");
  const anchor = receiptId.toLowerCase();
  const ids = receiptIds ? receiptIds.map(id => id.toLowerCase()).sort((a, b) => a.localeCompare(b, "en")) : [anchor];
  demand(new Set(ids).size === ids.length && ids.includes(anchor), "invalid_execution_request");
  const live = await fresh(ctx, taskId),
    db = await getPrismaClient();
  const rows = await db.agentExecutionReceipt.findMany({
    where: { ...scope(ctx, taskId), id: { in: ids } },
  });
  demand(rows.length === ids.length, "not_found");
  const receipts = ids.map(id => rows.find(receipt => receipt.id === id)!);
  const results: BusinessReceipt[] = [];
  for (const receipt of receipts) results.push(await validReceipt(ctx, taskId, receipt.result));
  const result = results[ids.indexOf(anchor)]!;
  const previous = await live.store.load(
    { workspaceId: live.workspaceId, actorSub: live.sub },
    taskId,
  );
  demand(previous, "not_found");
  if (!previous) throw Error("not_found");
  const references = [];
  for (const old of previous.references) {
    const source = await live.source(old);
    demand(source, "source_unavailable");
    if (source) references.push({ ...source, role: old.role });
  }
  for (const completed of results) if (!references.some(r => r.id === completed.object.id && r.kind === completed.object.kind))
    references.push({ ...completed.object, version: completed.version, role: "target" as const });
  demand(references.length <= 100, "task_source_limit");
  for (const completed of results) demand(references.some(reference => reference.id === completed.object.id
    && reference.kind === completed.object.kind && reference.version === completed.version), "receipt_source_changed");
  // Multiple receipts get one deterministic identity, independent of order or
  // anchor. Singletons keep their original UUID with either API shape.
  const requestId = continuationRequestId(taskId, ids);
  const taskScope = { workspaceId: live.workspaceId, actorSub: live.sub };
  const seed: TaskSeed = { drafts: [
    { key: "execution-receipt", text: JSON.stringify({ sourceTaskId: taskId, receiptId, completed: result,
      ...(receiptIds ? { receiptIds: ids, completedResults: results } : {}), historicalContentCopied: false, grantsCopied: false }) },
    { key: TASK_CONTINUITY_KEY, text: JSON.stringify({ version: TASK_CONTINUITY_VERSION, sourceTaskId: taskId.toLowerCase(), receiptIds: ids }) },
  ] };
  let next;
  try {
    // New children, their source closure and both locators commit together.
    // A lost response cannot expose an unseeded child as a successful phase.
    next = await live.store.createSeeded(taskScope, previous.task.goal, TASK_RULE_VERSION, references, requestId, seed);
  } catch (error) {
    if (!(error instanceof Error) || error.message !== "request_conflict") throw error;
    // Deployed children used the legacy creation fingerprint. Also tolerate
    // replays of an atomic child with a different multi-receipt anchor: its
    // original marker bytes stay intact, while the exact receipt set is fixed.
    next = await live.store.create(taskScope, previous.task.goal, TASK_RULE_VERSION, references, requestId);
    const existing = await live.store.load(taskScope, next.id, true);
    demand(existing && next.goal === previous.task.goal && next.ruleVersion === TASK_RULE_VERSION &&
      next.requestId?.toLowerCase() === requestId && references.every(reference => existing.references.some(old =>
        old.kind === reference.kind && old.id === reference.id && old.role === reference.role && old.version === reference.version)), "request_conflict");
    if (!existing) throw Error("request_conflict");
    const storedSeed: TaskSeed = { drafts: existing.drafts.filter(draft => seed.drafts.some(item => item.key === draft.key))
      .map(draft => ({ key: draft.key, text: draft.text, contractVersion: draft.contractVersion })) };
    const legacy = next.requestHash === taskCreationFingerprint(previous.task.goal, references);
    const atomic = storedSeed.drafts.length === seed.drafts.length &&
      next.requestHash === taskSeededCreationFingerprint(previous.task.goal, references, storedSeed);
    demand(legacy || atomic, "request_conflict");
    const locator = readTaskContinuationLocator(existing);
    demand(!locator || locator.sourceTaskId === taskId.toLowerCase() &&
      locator.receiptIds.length === ids.length && locator.receiptIds.every((id, index) => id === ids[index]), "request_conflict");
    for (const draft of seed.drafts) {
      const current = await live.store.load(taskScope, next.id, true);
      demand(current, "task_conflict");
      if (current!.drafts.some(row => row.key === draft.key)) continue;
      const saved = await live.store.mutate(taskScope, next.id, current!.task.revision, { ruleVersion: TASK_RULE_VERSION, draft });
      if (!saved) {
        const recovered = await live.store.load(taskScope, next.id, true);
        demand(recovered?.drafts.some(row => row.key === draft.key), "task_conflict");
      }
    }
  }
  return {
    taskId: next.id,
    sourceTaskId: taskId,
    receiptId,
    ...(receiptIds ? { receiptIds: ids } : {}),
    grantsCopied: false,
  };
}
import { isReconForm, validateReconReady } from "./lib/recon-form";

/** Called once by the fresh turn, never by restoration, polling or a mode change. */
export async function dispatchDelegatedTaskForm(ctx: ExecutionContext, taskId: string, input: { key: string; draftId: string; operation: "save" | "publish"; requestId: string }) {
  await freshAccess(ctx, taskId);
  const db = await getPrismaClient();
  const existing = await db.agentExecutionStep.findFirst({ where: { ...scope(ctx, taskId), draftId: input.draftId, operation: input.operation } });
  const previous = existing && await db.agentExecutionReceipt.findFirst({ where: { ...scope(ctx, taskId), stepId: existing.id } });
  if (previous) return { state: "succeeded" as const, proposal: existing, receipt: { ...previous, result: await validReceipt(ctx, taskId, previous.result, true) } };
  const live = await fresh(ctx, taskId), task = await bundle({ ...ctx, task: live }, taskId);
  const turn = task.turns.find(row => row.requestId === input.requestId);
  const message = turn && task.messages.find(row => row.id === turn.userMessageId && row.role === "user");
  const draft = task.drafts.find(row => row.id === input.draftId && row.key === input.key);
  const step = await proposeExecution(ctx, taskId, { key: input.key, draftId: input.draftId, operation: input.operation });
  const waiting = { state: "waiting_authorization" as const, proposal: step };
  if (!turn || turn.status !== "succeeded" || !message || !draft || draft.createdAt < message.createdAt || task.messages.findLast(row => row.role === "user")?.id !== message.id) return waiting;
  const form = readBusinessForm(draft.text), authority = await memberDelegationView(live);
  const { delegatedTaskScope } = await import("./lib/delegated-task");
  if (!delegatedTaskScope(message.content, form, task.references.filter(row => row.role === "target")) || needsExecutionConfirmation(authority.effective, await currentExecutionRisk(live, form, input.operation))) return waiting;
  const grant = await grantExecution(ctx, taskId, { stepIds: [step.id], confirmedIds: [] });
  const receipt = await executeStep(ctx, taskId, { stepId: step.id, grantId: grant.id });
  return { state: "succeeded" as const, proposal: step, receipt };
}
