import { resolveFreshAppSession } from "../../../(app)/lib/session";
import { directCreationHttp } from "./handler";
import { runDirectBusinessRequest } from "./run";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const POST = (request: Request) => directCreationHttp(request, {
  session: resolveFreshAppSession,
  run: (session, input) => runDirectBusinessRequest(session, input, request.signal),
});
