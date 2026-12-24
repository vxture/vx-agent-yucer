import type { AppSession } from "../../../(app)/lib/session";
import type { CampaignCreationInput, CampaignCreationResult } from "../../../domains/campaign/lib/creation";
import { nativeDraftHttp } from "../../native-draft-http";
export function campaignDraftHttp(request: Request, deps: {
  session: () => Promise<AppSession | null>;
  prepare: (session: AppSession, input: CampaignCreationInput, control: { signal: AbortSignal; deadlineAt: number }) => Promise<CampaignCreationResult>;
}) { return nativeDraftHttp(request, deps, "CAMPAIGN_DRAFT"); }
