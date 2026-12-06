import { errorResponse } from "../../platform/envelope";

/** Human HTTP entrypoints must never turn a missing member ticket into the
 * clients' legitimate service-identity mode for background operations. */
export async function requireCopilotMemberToken(session: { accessToken: () => Promise<string | null> }): Promise<{ subjectToken: string } | Response> {
  let subjectToken: string | null;
  try { subjectToken = await session.accessToken(); }
  catch { return errorResponse(503, "COPILOT_TASK_UNAVAILABLE", "member token unavailable"); }
  if (!subjectToken?.trim()) return errorResponse(401, "COPILOT_MEMBER_TOKEN_REQUIRED", "the current member token is required");
  return { subjectToken };
}
