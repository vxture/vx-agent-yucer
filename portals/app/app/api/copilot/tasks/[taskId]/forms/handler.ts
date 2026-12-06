import { readPrivateTask, type TaskContext } from "../../../../../domains/copilot/task-service";
import type { AppSession } from "../../../../../(app)/lib/session";
import { errorResponse } from "../../../../../platform/envelope";
import { privateRequest, readTaskBody, taskResponse } from "../../http";
import { formReviewCatalog } from "../../form-review";
import { mergeForm, readBusinessForm } from "../../../../../domains/copilot/lib/business-form";
import { isTaskObject, UUID, type TaskObject, type TaskSource } from "../../../../../domains/copilot/lib/task-contract";
import { fail, violation } from "../../../../../domains/shared/result";
import { isSettlementModule } from "../../../../../domains/copilot/lib/settlement-form";

type Access = { context: TaskContext; session: AppSession };
type Resolver = () => Promise<Access | null>;
export async function formReviewHttp(taskId: string, resolve: Resolver, load = formReviewCatalog): Promise<Response> {
  try {
    const access = await resolve();
    if (!access) return errorResponse(403, "COPILOT_TASK_ACCESS_DENIED", "task access refused");
    const result = await readPrivateTask(access.context, taskId);
    if (!result.ok) return taskResponse(result);
    const catalogs = await load(access.session, result.value);
    const current = await readPrivateTask(access.context, taskId);
    if (!current.ok) return taskResponse(current);
    if (current.value.task.revision !== result.value.task.revision) return errorResponse(409, "COPILOT_TASK_CONFLICT", "task changed");
    return Response.json({ revision: result.value.task.revision, catalogs }, { headers: { "Cache-Control": "private, no-store" } });
  } catch { return errorResponse(503, "COPILOT_TASK_UNAVAILABLE", "form review unavailable"); }
}
function previewRefusal(error: unknown): Response {
  const code = error instanceof Error ? error.message : "";
  if (["not_found", "source_unavailable", "permission_denied", "source_changed", "task_conflict", "task_not_active", "invalid_form_fields", "invalid_form_target", "invalid_form_action", "form_action_fields_mixed", "form_action_changed", "form_target_changed", "invalid_form_relation"].includes(code))
    return taskResponse(fail(violation(code, "form preview refused", "fields")));
  return errorResponse(503, "COPILOT_TASK_UNAVAILABLE", "form preview unavailable");
}
function previewObjects(form: ReturnType<typeof readBusinessForm>): TaskObject[] {
  const objects: TaskObject[] = form.targetId ? [{ kind: form.module, id: form.targetId } as TaskObject] : [];
  const kinds = { accountId: "account", opportunityId: "opportunity", projectId: "project", parentContractId: "contract", productId: "product" } as const;
  for (const [field, kind] of Object.entries(kinds)) {
    const id = form.fields[field];
    if (typeof id === "string" && id) objects.push({ kind, id });
  }
  return objects;
}
/** Read-only candidate preview for unsaved controls. The selected private draft
 * supplies module/target/action; input may change registered fields only. No
 * preparation, task mutation, business write or execution grant happens here. */
export async function formReviewPreviewHttp(request: Request, taskId: string, resolve: Resolver, load = formReviewCatalog): Promise<Response> {
  if (request.method !== "POST") return Response.json({ error: "method_not_allowed" }, { status: 405, headers: { "Cache-Control": "private, no-store" } });
  const rejected = privateRequest(request);
  if (rejected) return rejected;
  const parsed = await readTaskBody(request);
  if (!parsed.ok) return parsed.response;
  try {
    const input = parsed.value as Record<string, unknown>;
    if (!input || typeof input !== "object" || Array.isArray(input) || Object.keys(input).some(key => !["key", "draftId", "fields"].includes(key)) ||
      typeof input.key !== "string" || !/^[a-zA-Z0-9_-]{1,64}$/.test(input.key) || typeof input.draftId !== "string" || !UUID.test(input.draftId)) throw Error("invalid_form_fields");
    const access = await resolve();
    if (!access) return errorResponse(403, "COPILOT_TASK_ACCESS_DENIED", "task access refused");
    const result = await readPrivateTask(access.context, taskId);
    if (!result.ok) return taskResponse(result);
    if (result.value.task.status !== "active") throw Error("task_not_active");
    const row = result.value.drafts.find(item => item.key === input.key && item.contractVersion === "business-form/1");
    if (!row || row.id !== input.draftId) throw Error("task_conflict");
    const existing = readBusinessForm(row.text);
    if (!isSettlementModule(existing.module)) throw Error("invalid_form_fields");
    const preview = mergeForm(existing, existing.module, existing.targetId, input.fields, true);
    const sources = new Map<string, TaskSource>();
    for (const expected of [...existing.sources, ...(access.context.business ? [access.context.business.access] : [])]) {
      if (!isTaskObject({ kind: expected.kind, id: expected.id })) throw Error("source_unavailable");
      const current = await access.context.source(expected);
      if (!current) throw Error("source_unavailable");
      if (current.kind !== expected.kind || current.id !== expected.id || current.version !== expected.version) throw Error("source_changed");
      sources.set(`${current.kind}:${current.id}`, current);
    }
    for (const object of previewObjects(preview)) {
      if (!isTaskObject(object)) throw Error("invalid_form_relation");
      if (sources.has(`${object.kind}:${object.id}`)) continue;
      const current = await access.context.source(object);
      if (!current) throw Error("source_unavailable");
      if (current.kind !== object.kind || current.id !== object.id) throw Error("source_changed");
      sources.set(`${object.kind}:${object.id}`, current);
    }
    // Resolve only the selected settlement draft. Older module catalogues can
    // initialize defaults, so they do not enter this strictly read-only path.
    const bundle = { ...result.value, drafts: [{ ...row, text: JSON.stringify(preview) }] };
    const catalogs = await load(access.session, bundle);
    const resolved = await resolve(), currentContext = await resolved?.context.refresh();
    if (!resolved || !currentContext || currentContext.workspaceId !== access.context.workspaceId || currentContext.sub !== access.context.sub)
      return errorResponse(403, "COPILOT_TASK_ACCESS_DENIED", "task access refused");
    const current = await readPrivateTask(currentContext, taskId);
    if (!current.ok) return taskResponse(current);
    if (current.value.task.status !== "active" || current.value.task.revision !== result.value.task.revision) throw Error("task_conflict");
    for (const expected of sources.values()) {
      const now = await currentContext.source(expected);
      if (!now) throw Error("source_unavailable");
      if (now.kind !== expected.kind || now.id !== expected.id || now.version !== expected.version) throw Error("source_changed");
    }
    return Response.json({ revision: result.value.task.revision, catalogs }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) { return previewRefusal(error); }
}
