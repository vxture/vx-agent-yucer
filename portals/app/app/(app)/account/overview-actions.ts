"use server";

import { readAccountOpportunities } from "../../domains/account/overview-opportunities";
import { resolveAppSession } from "../lib/session";

export async function loadAccountOpportunities(accountId: string) {
  try {
    if (typeof accountId !== "string" || !accountId || accountId.length > 128) return { ok: false as const };
    const session = await resolveAppSession();
    if (!session) return { ok: false as const };
    const result = await readAccountOpportunities({
      workspaceId: session.workspaceId, sub: session.user.sub,
      holder: session.authz, entitlement: session.entitlement,
      store: session.stores.account(), pipeline: session.stores.pipeline(),
    }, accountId);
    return result.ok ? { ok: true as const, data: result.value } : { ok: false as const };
  } catch { return { ok: false as const }; }
}
