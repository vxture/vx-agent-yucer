import { errorResponse } from "../../../platform/envelope";
import type { AppSession } from "../../../(app)/lib/session";
import type { LookupReply } from "../../../domains/copilot/basic-lookup-service";
import { privateRequest, readTaskBody } from "../tasks/http";

export async function basicLookupHttp(request: Request, deps: {
  session: () => Promise<AppSession | null>;
  read: (session: AppSession, input: unknown) => Promise<LookupReply>;
}): Promise<Response> {
  const headers = { "Cache-Control": "private, no-store" };
  const refuse = (status: number) => errorResponse(status, `BASIC_LOOKUP_${status === 403 ? "DENIED" : "UNAVAILABLE"}`, "basic lookup unavailable");
  try {
    const rejected = privateRequest(request);
    if (rejected) return rejected;
    const body = await readTaskBody(request);
    if (!body.ok) return body.response;
    const session = await deps.session();
    if (!session) return refuse(401);
    if (request.signal.aborted) return refuse(408);
    const result = await deps.read(session, body.value);
    if (request.signal.aborted) return refuse(408);
    if (!result.ok) return refuse(result.error === "denied" ? 403 : result.error === "invalid_input" ? 400 : 503);
    return Response.json(result, { headers });
  } catch { return refuse(503); }
}
