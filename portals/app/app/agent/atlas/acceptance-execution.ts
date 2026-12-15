/**
 * Single-use QA execution on the existing durable request-control sidecar.
 * @package @yucer/app
 * @layer Domain
 * @category acceptance
 * @author AI-Generated
 * @date 2026-12-15
 */
import { watchTaskRun, type TaskRun, type TaskRunStore } from "../../domains/copilot/lib/task-run";
import type { AtlasContext, AtlasClient } from "./client";
import { ACCEPTANCE_CASES, ACCEPTANCE_SCOPE, acceptanceIdentity, acceptanceInput, type AcceptanceCase } from "./acceptance-plan";

export interface AcceptanceExecutionDeps {
  runs: TaskRunStore;
  client: Pick<AtlasClient, "chat">;
  context: Omit<AtlasContext, "requestId" | "taskId" | "observeTransport">;
  checkCurrent: () => Promise<void>;
}

/** No reset, resume-generation or delete path exists. Unknown results stay spent. */
export async function executeAcceptanceCase(value: AcceptanceCase, deps: AcceptanceExecutionDeps): Promise<{ reused: boolean; run: TaskRun | null }> {
  const scope = { workspaceId: ACCEPTANCE_SCOPE.workspaceId, actorSub: ACCEPTANCE_SCOPE.actorSub };
  const taskId = ACCEPTANCE_SCOPE.taskId;
  const identity = acceptanceIdentity(value);
  await deps.checkCurrent();
  const index = ACCEPTANCE_CASES.indexOf(value);
  if (index > 0) {
    const previous = acceptanceIdentity(ACCEPTANCE_CASES[index - 1]);
    const run = await deps.runs.read(scope, taskId, previous.requestId);
    if (!run || !["succeeded", "failed", "interrupted"].includes(run.status)) throw Error("acceptance_previous_incomplete");
  }
  const claim = await deps.runs.open(scope, taskId, identity.requestId, identity.questionHash);
  if (!claim.acquired) return { reused: true, run: claim.run };

  const watcher = watchTaskRun(deps.runs, scope, taskId, identity.requestId, deps.context.signal);
  try {
    const { inputBytes: _bytes, ...request } = acceptanceInput(value);
    await deps.client.chat("dialogue", { ...request, requestId: identity.logicalCallId }, {
      ...deps.context,
      taskId,
      requestId: identity.logicalCallId,
      featureId: "copilot.acceptance",
      businessId: identity.requestId,
      signal: watcher.signal,
      deadlineAt: Date.now() + 40_000,
      beforeDispatch: async () => { await deps.checkCurrent(); await watcher.check(); },
      observeTransport: async event => {
        await deps.runs.event(scope, taskId, identity.requestId, { ...event, purpose: "foreground" });
      },
    });
    await deps.runs.event(scope, taskId, identity.requestId, { phase: "complete" });
    await deps.runs.close(scope, taskId, identity.requestId, "succeeded");
  } catch {
    // This is the model-call outcome, not a declaration that the anomaly test
    // passed or failed. Production lifecycle/raw accounting decides acceptance.
    await deps.runs.close(scope, taskId, identity.requestId, watcher.signal.aborted ? "interrupted" : "failed");
  } finally {
    await watcher.dispose();
  }
  return { reused: false, run: await deps.runs.read(scope, taskId, identity.requestId) };
}
