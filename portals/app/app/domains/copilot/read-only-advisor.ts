import { runAdvisor, type AdvisorRunRequest, type AdvisorRunOutcome } from "./advisor";
import { runCopilotTurn, type TurnDeps } from "./turn-service";
import type { CopilotContext } from "./service";
import type { AdvisorMeter } from "../../usage/lib/advisor-runs";
import { ADVISOR_RUN_TURN_METER } from "../../usage/lib/copilot-turns";
import { fail, violation, type RuleResult } from "../shared/result";

/** Dynamic OBO research is regenerated: current delegation/source revocation
 * cannot be proved from an unchanged question, actor or local permission set.
 * Credentials are propagated to the tools, never fingerprinted or persisted. */
export async function runReadOnlyAdvisor<T>(
  ctx: CopilotContext,
  input: Readonly<{
    capability: AdvisorRunRequest<T>["capability"];
    kind: AdvisorRunRequest<T>["kind"];
    subject: AdvisorRunRequest<T>["subject"] & { summary?: string };
    question: string;
    tenantId: string;
    subjectToken?: string;
    scope: unknown;
    admit: (answer: string) => RuleResult<T>;
  }>,
  deps: TurnDeps & { advisorMeter?: AdvisorMeter },
): Promise<RuleResult<AdvisorRunOutcome<T>>> {
  if (!input.subjectToken) return fail(violation("member_token_required", "member research requires the current member token", "subjectToken"));
  return runAdvisor<T>(ctx, {
    capability: input.capability,
    kind: input.kind,
    subject: input.subject,
    authorization: { tenantId: input.tenantId, scope: input.scope },
    input: { question: input.question, workspaceId: ctx.workspaceId, tenantId: input.tenantId, actor: ctx.sub,
      scope: input.scope, permissions: [...ctx.holder.permissions].sort((a, b) => a.localeCompare(b)) },
    generate: async ({ runId, atlas }) => {
      const turn = await runCopilotTurn(ctx, {
        question: input.question,
        tenantId: input.tenantId,
        subjectToken: input.subjectToken,
        subject: input.subject.type === "forecast_scope" ? undefined : { ...input.subject, type: input.subject.type },
        capability: input.capability,
        autopilotActive: false,
        draftOnly: true,
        readOnlyTools: true,
        advisorRun: { featureId: atlas.featureId, runId },
      }, { ...deps, meter: ADVISOR_RUN_TURN_METER });
      return turn.ok ? input.admit(turn.value.answer) : turn;
    },
  }, { meter: deps.advisorMeter });
}
