/**
 * Drop one completed response at the QA caller, never a supplier request.
 * @package @yucer/app
 * @layer Domain
 * @category acceptance
 * @author AI-Generated
 * @date 2026-12-15
 */
import type { FetchLike } from "../../platform/s2s";
import { errorResponse } from "../../platform/envelope";

export function loseCompletedAcceptanceResponse(baseUrl: string, fetchImpl: FetchLike): FetchLike {
  let dropped = false;
  const chatUrl = `${baseUrl.replace(/\/$/, "")}/v1/chat`;
  return async (url, init) => {
    const response = await fetchImpl(url, init);
    if (!dropped && url === chatUrl && init.method === "POST" && response.ok) {
      dropped = true;
      // Completion is real. Do not abort the upstream or replace its usage.
      // Only the caller loses the response; exact lifecycle GET remains real.
      await response.arrayBuffer();
      // A gateway can replace a completed response with a retryable 502.
      // Keep this outside Atlas: no fabricated provider fact enters its logs.
      return errorResponse(502, "AI05_CONTROLLED_RESPONSE_LOSS", "AI05 controlled completed-response loss at gateway", { retryable: true });
    }
    return response;
  };
}
