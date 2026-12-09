import { createHash } from "node:crypto";
import type { BusinessReceipt } from "./execution-domain";
import { EXECUTION_RULE_VERSION } from "./execution-policy";
import { businessPageHref } from "./lib/business-route";
import { isTaskObject, TASK_RULE_VERSION, UUID, type TaskObject, type TaskSource } from "./lib/task-contract";
import { readSourceBatches } from "./lib/source-read-batches";
import type { TaskBundle, TaskStore } from "./task-store";

export const TASK_CONTINUITY_KEY = "task-continuity";
export const TASK_CONTINUITY_VERSION = "task-continuity/1";
export const isReservedTaskDraftKey = (key: string): boolean =>
  [TASK_CONTINUITY_KEY, "execution-receipt", "task-inheritance", "task-brief"].includes(key);

/** Read only immutable server execution rows. Confirmation is computed from
 * the persisted grant's confirmedIds, never from a draft or model answer. */
export interface ContinuationReceipt {
  id: string;
  workspaceId: string;
  actorSub: string;
  taskId: string;
  stepId: string;
  ruleVersion: string;
  createdAt: Date | string;
  result: BusinessReceipt;
  confirmedByUser: boolean;
}
export interface TaskContinuationPort {
  readReceipts: (ids: readonly string[]) => Promise<readonly ContinuationReceipt[]>;
  checkDependencies: (taskId: string) => Promise<void>;
}
export interface TaskContinuityContext {
  workspaceId: string;
  sub: string;
  store: TaskStore;
  source: (object: TaskObject) => Promise<TaskSource | null>;
  continuity?: TaskContinuationPort;
}
export interface TaskContinuationLocator {
  version: typeof TASK_CONTINUITY_VERSION;
  sourceTaskId: string;
  receiptIds: string[];
}
export interface VerifiedContinuationResult extends BusinessReceipt {
  receiptId: string;
  sourceTaskId: string;
  recordedAt: string;
  status: "verified_current_business_receipt";
}
export interface TaskContinuationContext {
  version: "verified-task-continuation/1";
  previousTask: { id: string; goal: string; goalStatus: "user_stated_goal" };
  completedResults: VerifiedContinuationResult[];
  explicitDecisions: Array<{
    kind: "execution_confirmation";
    actorSub: string;
    receiptId: string;
    sourceTaskId: string;
    object: TaskObject;
    operation: "save" | "publish";
    approvedForNextSteps: false;
  }>;
  remainingSteps: never[];
  remainingStepsStatus: "not_inherited";
  historicalContentCopied: false;
  grantsCopied: false;
}

export class TaskContinuityError extends Error {
  constructor(readonly code: string) { super(code); this.name = "TaskContinuityError"; }
}
function demand(value: unknown, code = "invalid_task_continuity"): asserts value {
  if (!value) throw new TaskContinuityError(code);
}
const keyOf = (object: TaskObject) => `${object.kind}:${object.id.toLowerCase()}`;
const sameId = (left: string, right: string) => left.toLowerCase() === right.toLowerCase();
const object = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);

export function continuationRequestId(sourceTaskId: string, receiptIds: readonly string[]): string {
  demand(UUID.test(sourceTaskId));
  demand(receiptIds.length > 0 && receiptIds.length <= 20 && receiptIds.every(id => UUID.test(id)));
  const ids = receiptIds.map(id => id.toLowerCase()).sort((a, b) => a.localeCompare(b, "en"));
  demand(new Set(ids).size === ids.length);
  if (ids.length === 1) return ids[0]!;
  const hash = createHash("sha256").update(JSON.stringify({ taskId: sourceTaskId.toLowerCase(), receiptIds: ids })).digest("hex");
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-a${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}

/** Both old editable notes and the new reserved marker are locators only.
 * Their claimed results, grant flags and prose never establish completion. */
export function readTaskContinuationLocator(bundle: Pick<TaskBundle, "drafts">): TaskContinuationLocator | null {
  const marker = bundle.drafts.find(draft => draft.key === TASK_CONTINUITY_KEY)
    ?? bundle.drafts.find(draft => draft.key === "execution-receipt");
  if (!marker) return null;
  demand(marker.contractVersion === "private-notes/1" && marker.text.length <= 10000);
  let value: unknown;
  try { value = JSON.parse(marker.text); } catch { throw new TaskContinuityError("invalid_task_continuity"); }
  demand(object(value) && typeof value.sourceTaskId === "string" && UUID.test(value.sourceTaskId));
  if (marker.key === TASK_CONTINUITY_KEY) demand(value.version === TASK_CONTINUITY_VERSION &&
    Object.keys(value).every(key => ["version", "sourceTaskId", "receiptIds"].includes(key)));
  const raw = value.receiptIds ?? (typeof value.receiptId === "string" ? [value.receiptId] : null);
  demand(Array.isArray(raw) && raw.length > 0 && raw.length <= 20 && raw.every(id => typeof id === "string" && UUID.test(id)));
  const ids = (raw as string[]).map(id => id.toLowerCase()).sort((a, b) => a.localeCompare(b, "en"));
  demand(new Set(ids).size === ids.length);
  if (value.receiptId !== undefined) demand(typeof value.receiptId === "string" && ids.includes(value.receiptId.toLowerCase()));
  return { version: TASK_CONTINUITY_VERSION, sourceTaskId: value.sourceTaskId.toLowerCase(), receiptIds: ids };
}

/** Construct a narrow, current receipt context. No parent transcript, old form,
 * material, memory body or grant is copied; user-confirmed plans are separate. */
export async function buildTaskContinuationContext(
  ctx: TaskContinuityContext,
  bundle: TaskBundle,
): Promise<TaskContinuationContext | null> {
  const locator = readTaskContinuationLocator(bundle);
  if (!locator) return null;
  demand(ctx.continuity, "task_continuity_unavailable");
  demand(bundle.task.workspaceId === ctx.workspaceId && bundle.task.actorSub === ctx.sub, "task_continuity_unavailable");
  demand(bundle.task.ruleVersion === TASK_RULE_VERSION, "rule_changed");
  demand(!sameId(locator.sourceTaskId, bundle.task.id));
  demand(typeof bundle.task.requestId === "string" && sameId(bundle.task.requestId, continuationRequestId(locator.sourceTaskId, locator.receiptIds)), "task_continuity_identity_changed");
  const port = ctx.continuity;
  await port.checkDependencies(bundle.task.id);
  await port.checkDependencies(locator.sourceTaskId);
  const scope = { workspaceId: ctx.workspaceId, actorSub: ctx.sub };
  // Load metadata only. A saved target legitimately obsoletes the parent's
  // old versions; that never authorizes replaying its historical body.
  const parent = await ctx.store.load(scope, locator.sourceTaskId);
  demand(parent && parent.task.workspaceId === ctx.workspaceId && parent.task.actorSub === ctx.sub && sameId(parent.task.id, locator.sourceTaskId), "task_continuity_unavailable");
  demand(parent.task.ruleVersion === TASK_RULE_VERSION, "rule_changed");
  const rows = await port.readReceipts(locator.receiptIds);
  demand(rows.length === locator.receiptIds.length && rows.every(row => typeof row.id === "string" && UUID.test(row.id)) &&
    new Set(rows.map(row => row.id.toLowerCase())).size === rows.length, "task_continuity_unavailable");
  const sources = new Map<string, TaskSource>();
  const currentSources = await readSourceBatches(bundle.references, async ref => {
    const current = await ctx.source({ kind: ref.kind, id: ref.id });
    demand(current && keyOf(current) === keyOf(ref) && current.version === ref.version, "source_changed");
    return current;
  });
  for (const current of currentSources) sources.set(keyOf(current), current);
  // A forged locator cannot drop the parent's dependency closure to reveal
  // its private goal through a more weakly scoped child task.
  for (const ref of parent.references) demand(sources.has(keyOf(ref)), "task_continuity_scope_changed");
  const completedResults: VerifiedContinuationResult[] = [];
  const explicitDecisions: TaskContinuationContext["explicitDecisions"] = [];
  for (const id of locator.receiptIds) {
    const receipt = rows.find(row => sameId(row.id, id));
    demand(receipt && receipt.workspaceId === ctx.workspaceId && receipt.actorSub === ctx.sub &&
      sameId(receipt.taskId, locator.sourceTaskId) && UUID.test(receipt.stepId), "task_continuity_unavailable");
    demand(receipt.ruleVersion === EXECUTION_RULE_VERSION, "rule_changed");
    const result = receipt.result;
    demand(object(result) && isTaskObject(result.object) && typeof result.version === "string" && result.version.length > 0 &&
      (result.operation === "save" || result.operation === "publish"), "invalid_task_continuity");
    const current = sources.get(keyOf(result.object));
    demand(current && current.version === result.version, "receipt_source_changed");
    const recorded = new Date(receipt.createdAt);
    demand(Number.isFinite(recorded.getTime()), "invalid_task_continuity");
    let year: string | null = null;
    if (result.object.kind === "sales_plan") {
      demand(typeof result.href === "string", "invalid_task_continuity");
      try { year = new URL(result.href, "https://yucer.invalid").searchParams.get("year"); } catch { throw new TaskContinuityError("invalid_task_continuity"); }
    }
    const href = businessPageHref(result.object.kind, result.object.id, { year });
    demand(href, "receipt_route_unavailable");
    completedResults.push({ receiptId: receipt.id, sourceTaskId: parent.task.id, object: { ...result.object },
      version: result.version, operation: result.operation, href, recordedAt: recorded.toISOString(), status: "verified_current_business_receipt" });
    if (receipt.confirmedByUser === true) explicitDecisions.push({ kind: "execution_confirmation", actorSub: ctx.sub,
      receiptId: receipt.id, sourceTaskId: parent.task.id, object: { ...result.object }, operation: result.operation, approvedForNextSteps: false });
  }
  // Dependency revocation during receipt assembly refuses the whole context.
  await port.checkDependencies(locator.sourceTaskId);
  await port.checkDependencies(bundle.task.id);
  await readSourceBatches(bundle.references, async ref => {
    const current = await ctx.source({ kind: ref.kind, id: ref.id });
    demand(current && keyOf(current) === keyOf(ref) && current.version === ref.version, "source_changed");
  });
  const currentParent = await ctx.store.load(scope, locator.sourceTaskId);
  demand(currentParent && currentParent.task.revision === parent.task.revision, "task_conflict");
  return { version: "verified-task-continuation/1", previousTask: { id: parent.task.id, goal: parent.task.goal, goalStatus: "user_stated_goal" },
    completedResults, explicitDecisions, remainingSteps: [], remainingStepsStatus: "not_inherited", historicalContentCopied: false, grantsCopied: false };
}
