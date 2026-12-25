import { executionScope } from "../../agent/deadline";
import type { AtlasClient } from "../../agent/atlas/client";
import type { CopilotStore } from "../copilot/store";
import type { TurnMeter } from "../../usage/lib/copilot-turns";
import { recordAuditEvent } from "../../audit/lib/record";

export interface DraftExtractionDeps {
  tenantId: string | null; subjectToken?: string; signal?: AbortSignal; deadlineAt?: number;
  atlasClient: AtlasClient; copilotStore: CopilotStore; meter?: TurnMeter;
}
/** One short provider request using the existing usage identity. There are no
 * history reads, tools, retries, research or business writes in extraction. */
export async function extractDraftOnce<T>(actor: { workspaceId: string; sub: string }, text: string, options: {
  kind: "contact" | "product" | "opportunity" | "visit" | "campaign" | "execution" | "segment" | "solution" | "contract" | "project" | "milestone" | "instalment"; prompt: string; data: unknown; maxTokens: number;
  read: (content: string) => T;
}, deps: DraftExtractionDeps & { tenantId: string; meter: TurnMeter }): Promise<T | undefined> {
  const deadlineAt = Math.min(deps.deadlineAt ?? Infinity, Date.now() + 7000);
  const scope = executionScope({ signal: deps.signal, deadlineAt });
  let extracted: T | undefined;
  try {
    scope.signal.throwIfAborted();
    const session = await deps.copilotStore.createSession(actor.workspaceId, {
      actorSub: actor.sub, subjectType: null, subjectId: null, title: `[${options.kind}-draft] ${text.slice(0, 90)}`,
    });
    const message = await deps.copilotStore.appendMessage(actor.workspaceId, { sessionId: session.id, role: "user", content: text.trim() });
    await deps.meter.record(actor.workspaceId, message.id);
    scope.signal.throwIfAborted();
    const response = await deps.atlasClient.chat("drafting", {
      thinking: "off", maxTokens: options.maxTokens, timeoutMs: Math.min(5000, Math.max(1, deadlineAt - Date.now())),
      messages: [{ role: "system", content: options.prompt }, { role: "user", content: JSON.stringify(options.data) }],
    }, {
      workspaceId: actor.workspaceId, tenantId: deps.tenantId, subjectToken: deps.subjectToken,
      applicationId: session.id, requestId: message.id, taskId: `${session.id}:${message.id}`.slice(0, 128),
      featureId: "copilot.chat", businessId: message.id, signal: scope.signal, deadlineAt,
    });
    extracted = response.message.toolCalls?.length ? undefined : options.read(response.message.content);
    await deps.copilotStore.appendMessage(actor.workspaceId, { sessionId: session.id, role: "assistant", content: JSON.stringify({ fields: extracted ?? {} }) });
    await recordAuditEvent({ workspaceId: actor.workspaceId, actorId: actor.sub, objectType: "copilot_turn", objectId: session.id,
      action: `copilot.${options.kind}_draft`, outcome: "success", costAmount: response.usage.totalTokens, costUnit: "tokens" });
    return extracted;
  } catch { return extracted; }
  finally { scope.dispose(); }
}
