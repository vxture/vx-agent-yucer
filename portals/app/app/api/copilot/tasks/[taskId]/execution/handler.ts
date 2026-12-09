import {
  continueExecution, proposeExecution, grantExecution, executeStep, executeConfirmedSaveBatch, readExecutions, revokeExecution, saveNativeTaskForm, type ExecutionContext,
} from "../../../../../domains/copilot/execution-service";
import { violationEnvelope } from "../../../../../platform/envelope";
import { privateRequest, readTaskBody } from "../../http";
import { executionDiagnostics } from "../../execution-diagnostics";
function refused(error: unknown, diagnostic?: ReturnType<typeof executionDiagnostics>) {
  const code =
    error instanceof Error && /^[a-z_]{1,64}$/.test(error.message)
      ? error.message
      : "execution_unavailable";
  const status = ["not_found"].includes(code)
    ? 404
    : [
          "access_changed",
          "permission_denied",
          "grant_unavailable",
          "grant_revoked",
        ].includes(code)
      ? 403
      : code === "execution_unavailable"
        ? 503
        : 409;
  const message = "execution request refused";
  return Response.json(violationEnvelope(code, message, "COPILOT_EXECUTION", false), {
    status: code === "invalid_execution_request" ? 400 : code === "method_not_allowed" ? 405 : status,
    headers: { "Cache-Control": "private, no-store", ...diagnostic?.headers(error) },
  });
}
export async function executionHttp(
  request: Request,
  taskId: string,
  resolve: () => Promise<ExecutionContext | null>,
): Promise<Response> {
  if (request.method === "GET") return read(taskId, resolve);
  if (request.method !== "POST") return refused(Error("method_not_allowed"));
  return mutate(request, taskId, resolve);
}
async function read(taskId: string, resolve: () => Promise<ExecutionContext | null>) {
  const diagnostic = executionDiagnostics();
  try {
    const ctx = await resolve();
    if (!ctx)
      return refused(Error("access_changed"));
    diagnostic.stage("read");
    const result = await readExecutions(ctx, taskId);
    diagnostic.stage("response");
    return Response.json(
      result,
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return refused(error, diagnostic);
  }
}
async function mutate(request: Request, taskId: string, resolve: () => Promise<ExecutionContext | null>) {
  const rejection = privateRequest(request);
  if (rejection) return rejection;
  const parsed = await readTaskBody(request);
  if (!parsed.ok) return parsed.response;
  const diagnostic = executionDiagnostics();
  try {
    const ctx = await resolve();
    if (!ctx)
      return refused(Error("access_changed"));
    const value = parsed.value as Record<string, unknown>;
    if (!value || typeof value !== "object" || Array.isArray(value))
      throw Error("invalid_execution_request");
    const { action, ...input } = value;
    let result: unknown;
    if(action==="native_save") { diagnostic.stage("native_save"); result=await saveNativeTaskForm(ctx,taskId,input); }
    else if (action === "propose") {
      diagnostic.stage("propose");
      result = await proposeExecution(ctx, taskId, input);
    }
    else if (action === "grant") {
      diagnostic.stage("grant");
      const grant = await grantExecution(ctx, taskId, input);
      diagnostic.stage("batch");
      const batch = await executeConfirmedSaveBatch(ctx, taskId, grant.id);
      if (batch) {
        diagnostic.stage("response");
        return Response.json({ grant, completed: batch, state: "succeeded" }, { headers: { "Cache-Control": "private, no-store" } });
      }
      const completed = [];
      for (const stepId of grant.stepIds) {
        diagnostic.stage("execute");
        try {
          completed.push(
            await executeStep(ctx, taskId, { stepId, grantId: grant.id }),
          );
        } catch (error) {
          const headers = { "Cache-Control": "private, no-store", ...diagnostic.headers(error) };
          diagnostic.stage("response");
          return Response.json(
            { grant, completed, state: "partial_or_waiting" },
            { headers },
          );
        }
      }
      result = { grant, completed, state: "succeeded" };
    } else if (
      action === "continue" &&
      Object.keys(input).every(key => ["receiptId", "receiptIds"].includes(key)) &&
      typeof input.receiptId === "string" &&
      (input.receiptIds === undefined || Array.isArray(input.receiptIds))
    ) {
      diagnostic.stage("continue");
      result = await continueExecution(ctx, taskId, input.receiptId, input.receiptIds as string[] | undefined);
    }
    else if (action === "execute") {
      diagnostic.stage("execute");
      result = await executeStep(ctx, taskId, input);
    }
    else if (
      action === "revoke" &&
      Object.keys(input).length === 1 &&
      typeof input.grantId === "string"
    ) {
      diagnostic.stage("revoke");
      result = await revokeExecution(ctx, taskId, input.grantId);
    }
    else throw Error("invalid_execution_request");
    diagnostic.stage("response");
    return Response.json(result, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return refused(error, diagnostic);
  }
}
