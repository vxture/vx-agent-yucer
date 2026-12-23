import type { AppSession } from "../../../(app)/lib/session";
import type { ContactAssistInput, ContactAssistResult } from "../../../domains/account/lib/contact-draft";
import { nativeDraftHttp } from "../../native-draft-http";
export const contactDraftHttp = (request: Request, deps: {
  session: () => Promise<AppSession | null>;
  prepare: (session: AppSession, input: ContactAssistInput, control: { signal: AbortSignal; deadlineAt: number }) => Promise<ContactAssistResult>;
}): Promise<Response> => nativeDraftHttp(request, deps, "CONTACT_DRAFT");
