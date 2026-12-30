import { after } from "next/server";
import { captureTaskMemories } from "../../../../../domains/copilot/memory-service";
import { AtlasClient } from "../../../../../agent/atlas/client";
import { RunosClient } from "../../../../../agent/runos/client";
import { taskRequestContext } from "../../context";
import { taskTurnHttp } from "./handler";
import { runDirectBusinessRequest } from "../../../create/run";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function POST(
  request: Request,
  route: { params: Promise<{ taskId: string }> },
): Promise<Response> {
  return taskTurnHttp(request, (await route.params).taskId, taskRequestContext,
    { atlasClient: new AtlasClient(), runosClient: new RunosClient() }, (context, taskId, deps) => {
      after(async () => {
        // Extraction is best-effort; it never changes the completed chat receipt.
        // The explicit retry uses the same source-message keys and cannot revive
        // a stopped/corrected memory. Do not log private model text on failure.
        try {
          await captureTaskMemories(context, taskId, deps);
        } catch {
          /* Audit/refusal paths keep the task available. */
        }
      });
    }, runDirectBusinessRequest);
}
