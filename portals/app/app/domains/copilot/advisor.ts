import { fail, ok, violation, type RuleResult } from "../shared/result";
import { endpointFor } from "../../agent/atlas/endpoints";
import { profileSettings } from "../../agent/atlas/profiles";
import { denied } from "../pipeline/service";
import { defaultAdvisorMeter, type AdvisorMeter } from "../../usage/lib/advisor-runs";
import { canRunAdvisor } from "./lib/advisor-gate";
import { CAPABILITY_SPEC, type Capability } from "./lib/capability";
import {
  inputFingerprint,
  runIdOf,
  type BriefingKind,
  type BriefingSubject,
} from "./lib/briefing";
import type { CopilotContext } from "./service";

// runAdvisor() - THE ONE DOOR an advisor capability reaches the model through
// (YC-042 §04 / §08; deal batch 0b). Five things happen here and nowhere else:
//
//   1. GATE      the capability's host feature and copilot.use (YC-042 §03).
//   2. FINGERPRINT  verified identity + authorization + subject + complete input
//                -> stable business run id. Only a closed snapshot may reuse.
//   3. ADMIT     the platform's answer for yucer.advisor.runs (TD-035: still
//                the pool read until C2 names an admit field). Refused means
//                the caller shows its rule-only part - the product does not
//                decide quota, it presents what the platform said.
//   4. METER     charged at the start, keyed by the run id, before the model.
//   5. CALL      the caller's generation, handed the Atlas tags (featureId =
//                the capability, businessId / applicationId = the run id).
//
// A closed-snapshot result is cached under the fingerprint (agent_briefing,
// incr/0083). Dynamic research has no source revalidation receipt and must
// regenerate even when the question is unchanged. Rules never come through
// here: they are local functions, free, and the fallback when a run is not
// admitted (YC-042 §05).

export interface AdvisorAtlasTags {
  readonly featureId: string;
  readonly businessId: string;
  readonly applicationId: string;
}

export interface AdvisorRunRequest<T> {
  readonly capability: Capability;
  readonly kind: BriefingKind;
  readonly subject: { readonly type: BriefingSubject; readonly id: string };
  /** Current verified authorization, never an access token or client claim. */
  readonly authorization: { readonly tenantId: string; readonly scope: unknown };
  /** Everything the generation reads. Serialised canonically for the fingerprint. */
  readonly input: unknown;
  /**
   * Opt in only for a complete authorized input and snapshotOnly generation:
   * no history, playbooks, external research or dynamic business reads. Other
   * results cannot be revalidated and must never be served from this cache.
   */
  readonly cache?: { readonly mode: "input_snapshot"; readonly version: string };
  /** Called only on a miss, after admission and the charge. */
  readonly generate: (run: {
    readonly runId: string;
    readonly atlas: AdvisorAtlasTags;
  }) => Promise<RuleResult<T>>;
}

export interface AdvisorRunOutcome<T> {
  readonly content: T;
  readonly runId: string;
  /** True when the same input had already been run: no model call, no charge. */
  readonly cached: boolean;
}

export async function runAdvisor<T>(
  ctx: CopilotContext,
  req: AdvisorRunRequest<T>,
  deps: { readonly meter?: AdvisorMeter } = {},
): Promise<RuleResult<AdvisorRunOutcome<T>>> {
  const gate = canRunAdvisor(ctx.holder, ctx.entitlement, req.capability);
  if (!gate.allowed) return denied(gate);
  if (!req.authorization.tenantId) return fail(violation("tenant_required", "the verified tenant is required", "tenantId"));

  const { runId, key } = runKey(ctx, req);
  if (req.cache) {
    const hit = await ctx.store.findBriefing(ctx.workspaceId, key);
    if (hit) return ok({ content: hit.content as T, runId, cached: true });
  }

  const meter = deps.meter ?? defaultAdvisorMeter();
  if (!meter.admit(ctx.entitlement).ok) {
    return fail(violation("advisor_not_admitted", "the platform did not admit this advisor run", "capability"));
  }
  await meter.record(ctx.workspaceId, runId);

  const generated = await req.generate({
    runId,
    atlas: { featureId: req.capability, businessId: runId, applicationId: runId },
  });
  if (!generated.ok) return generated;

  if (req.cache) await ctx.store.saveBriefing(ctx.workspaceId, {
    ...key,
    capability: req.capability,
    content: generated.value,
    // The ROUTE and the thinking mode, not a model name: the product routes
    // by endpoint and the operator decides which model serves it
    // (agent/atlas/endpoints.ts). The model that actually answered is on
    // Atlas's request log under this run's businessId.
    model: routeOf(req.capability),
  });
  return ok({ content: generated.value, runId, cached: false });
}

/**
 * The cached answer for exactly this input, or null - never a model call,
 * never a charge. For a finding the page shows unasked (局势简报, deal batch
 * 8b): the page reads what is already written for the data as it stands, and
 * only a miss asks runAdvisor. An answer to OLDER data is not returned - a
 * stale brief is never shown as the current one.
 */
export async function peekAdvisor<T>(
  ctx: CopilotContext,
  req: Pick<AdvisorRunRequest<T>, "capability" | "kind" | "subject" | "input" | "authorization" | "cache">,
): Promise<AdvisorRunOutcome<T> | null> {
  if (!req.cache || !req.authorization.tenantId) return null;
  if (!canRunAdvisor(ctx.holder, ctx.entitlement, req.capability).allowed) return null;
  const { runId, key } = runKey(ctx, req);
  const hit = await ctx.store.findBriefing(ctx.workspaceId, key);
  return hit ? { content: hit.content as T, runId, cached: true } : null;
}

function runKey(ctx: CopilotContext, req: Pick<AdvisorRunRequest<unknown>, "capability" | "kind" | "subject" | "input" | "authorization" | "cache">) {
  const inputHash = inputFingerprint({
    capability: req.capability,
    kind: req.kind,
    subjectType: req.subject.type,
    subjectId: req.subject.id,
    input: {
      // Separate all legacy rows, including rows created before source closure.
      cacheContract: "advisor-source-closure-v2",
      workspaceId: ctx.workspaceId,
      actorSub: ctx.sub,
      tenantId: req.authorization.tenantId,
      scope: req.authorization.scope,
      // Canonical identifiers keep their existing code-unit order across locales.
      permissions: [...ctx.holder.permissions].sort((a, b) => a < b ? -1 : a > b ? 1 : 0),
      cache: req.cache ?? null,
      value: req.input,
    },
  });
  return {
    runId: runIdOf(inputHash),
    key: { subjectType: req.subject.type, subjectId: req.subject.id, kind: req.kind, inputHash },
  };
}

function routeOf(capability: Capability): string {
  const settings = profileSettings(CAPABILITY_SPEC[capability].profile);
  return `${endpointFor(settings.task)} thinking:${settings.thinking}`;
}
