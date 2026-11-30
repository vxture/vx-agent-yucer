import type { VisitBundle } from "../../domains/account/visit-store";
import type { VisitContext } from "../../domains/account/visit-service";
import type { RuleResult } from "../../domains/shared/result";
import { visitResponse } from "./http";
/** Actual participation belongs to the immutable feedback revision, never its plan. */
export async function visitViewResponse<T extends VisitBundle>(ctx: VisitContext, result: RuleResult<T>): Promise<Response> {
  if (!result.ok) return visitResponse(result);
  const feedback = await Promise.all(result.value.feedback.map(async row => ({...row,
    participants: await ctx.fieldStore!.listParticipants(ctx.workspaceId,row.interactionId),
  })));
  return visitResponse({...result,value:{...result.value,feedback}});
}
