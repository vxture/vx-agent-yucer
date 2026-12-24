"use server";

import { createNativeExecution, type NativeExecutionInput } from "../../domains/campaign/native-execution-service";
import { getAuthzStore } from "../../authz/store";
import { revalidatePath } from "next/cache";
import { resolveAppSession } from "../lib/session";
import { getStrategyStore } from "../../domains/shared/registry";
import { removeExecution, upsertExecution, transitionCampaign } from "../../domains/strategy/service";
import { CAMPAIGN_STATUSES, type CampaignStatus } from "../../domains/strategy/lib/lifecycle";

// Moving a campaign through its lifecycle.
//
// Completing is the one that carries a guard: a campaign with outstanding
// executions cannot be completed, because "we finished" and "we stopped looking"
// are different claims and only one of them belongs in an attribution report.
// The service enforces it; the surface reports the count back.

export interface TransitionResult {
  ok: boolean;
  error?: string;
}

export async function moveCampaign(id: string, to: string): Promise<TransitionResult> {
  const session = await resolveAppSession();
  if (!session) return { ok: false, error: "not_authenticated" };

  if (!(CAMPAIGN_STATUSES as readonly string[]).includes(to)) {
    return { ok: false, error: "unknown_status" };
  }

  const result = await transitionCampaign(
    {
      workspaceId: session.workspaceId,
      sub: session.user.sub,
      holder: session.authz,
      entitlement: session.entitlement,
      store: getStrategyStore(),
    },
    id,
    to as CampaignStatus,
  );

  if (!result.ok) return { ok: false, error: result.violations[0]?.code ?? "denied" };
  revalidatePath("/campaign");
  return { ok: true };
}

export async function deleteExecution(
  campaignId: string,
  id: string,
): Promise<{ ok: boolean; error?: string }> {
  const session = await resolveAppSession();
  if (!session) return { ok: false, error: "not_authenticated" };
  const result = await removeExecution(
    {
      workspaceId: session.workspaceId,
      sub: session.user.sub,
      holder: session.authz,
      entitlement: session.entitlement,
      store: getStrategyStore(),
    },
    campaignId,
    id,
  );
  if (!result.ok) return { ok: false, error: result.violations[0]?.code ?? "denied" };
  revalidatePath("/campaign");
  return { ok: true };
}

/**
 * Creating or editing one execution.
 *
 * The neighbour of `moveCampaign` above, which shipped first and could be
 * BLOCKED by rows nothing could write: `canCompleteCampaign` refuses while any
 * execution is outstanding.
 */
export async function saveExecution(
  campaignId: string,
  input: {
    id: string | null;
    title: string;
    actionType: string;
    assigneeSub: string | null;
    dueAt: string | null;
    status: string;
  },
): Promise<{ ok: boolean; error?: string }> {
  const session = await resolveAppSession();
  if (!session) return { ok: false, error: "not_authenticated" };

  let dueAt: Date | null = null;
  if (input.dueAt) {
    const parsed = new Date(`${input.dueAt}T00:00:00Z`);
    if (Number.isNaN(parsed.getTime())) return { ok: false, error: "invalid_date" };
    dueAt = parsed;
  }

  const result = await upsertExecution(
    {
      workspaceId: session.workspaceId,
      sub: session.user.sub,
      holder: session.authz,
      entitlement: session.entitlement,
      store: getStrategyStore(),
    },
    campaignId,
    {
      id: input.id,
      title: input.title,
      actionType: input.actionType as never,
      assigneeSub: input.assigneeSub,
      dueAt,
      status: input.status as never,
    },
  );

  if (!result.ok) {
    return { ok: false, error: result.violations[0]?.code ?? "denied" };
  }
  revalidatePath("/campaign");
  return { ok: true };
}

/** A simple new item is pending; completion remains an explicit later edit. */
export async function createExecutionAction(input: NativeExecutionInput): Promise<{ ok: boolean; error?: string; execution?: { id: string; campaignId: string; title: string } }> {
  const session = await resolveAppSession();
  if (!session) return { ok: false, error: "not_authenticated" };
  const result = await createNativeExecution({ workspaceId: session.workspaceId, sub: session.user.sub, holder: session.authz,
    entitlement: session.entitlement, store: getStrategyStore(), memberDirectory: getAuthzStore() }, input);
  if (!result.ok) return { ok: false, error: result.violations[0]?.code ?? "denied" };
  revalidatePath("/campaign");
  return { ok: true, execution: { id: result.value.id, campaignId: result.value.campaignId, title: result.value.title } };
}
