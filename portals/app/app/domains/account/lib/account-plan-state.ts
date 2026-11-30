import { createHash } from "node:crypto";
import { periodRange, within, type PeriodRange } from "../../shared/period";
import type { AccountPlanRecord, AccountPlanTarget, AccountPlanWrite } from "../store";

/** Compatibility is read-only: historical identities are never renamed. */
export function accountPlanRange(period: string): PeriodRange | null {
  return periodRange(period) ?? (/^\d{4}Y$/i.test(period.trim())
    ? periodRange(`Y${period.trim().slice(0, 4)}`) : null);
}

export function sameAccountPlanRange(a: string, b: string): boolean {
  const left = accountPlanRange(a);
  const right = accountPlanRange(b);
  return !!left && !!right && left.start.getTime() === right.start.getTime()
    && left.end.getTime() === right.end.getTime();
}

/** Full business fingerprint, including fields edited outside this drawer. */
export function accountPlanRevision(plan: AccountPlanRecord): string {
  return createHash("sha256").update(JSON.stringify([
    plan.id, plan.workspaceId, plan.accountId, plan.period,
    plan.targetAmount == null ? null : (plan.targetAmountExact ?? plan.targetAmount.toFixed(2)),
    plan.currency ?? "CNY", plan.contactCadenceDays, plan.execCadenceDays,
    plan.ownerSub ?? null, plan.presalesSub ?? null, plan.deliverySub ?? null,
    plan.chainGoal ?? null, plan.targetLines ?? null, plan.status, plan.closeReason ?? null,
    plan.updatedAt ? new Date(plan.updatedAt).toISOString() : null,
  ])).digest("hex");
}

export function versionedAccountPlan(plan: AccountPlanRecord): AccountPlanRecord {
  const exact = plan.targetAmount == null ? null : plan.targetAmountExact != null
    && Number(plan.targetAmountExact) === Number(plan.targetAmount)
    ? plan.targetAmountExact : Number(plan.targetAmount).toFixed(2);
  const row = { ...plan, targetAmount: plan.targetAmount == null ? null : Number(plan.targetAmount),
    ownerSub: plan.ownerSub ?? null, presalesSub: plan.presalesSub ?? null,
    deliverySub: plan.deliverySub ?? null, closeReason: plan.closeReason ?? null,
    currency: plan.currency ?? "CNY", chainGoal: plan.chainGoal ?? null,
    targetLines: plan.targetLines ?? null, targetAmountExact: exact };
  return { ...row, revision: accountPlanRevision(row) };
}

/** Use this normalization before BOTH memory and PostgreSQL writes. */
export function accountPlanWrite(plan: AccountPlanWrite): AccountPlanWrite {
  return { period: plan.period,
    targetAmount: plan.targetAmount == null ? null : Number(plan.targetAmount.toFixed(2)),
    contactCadenceDays: plan.contactCadenceDays, execCadenceDays: plan.execCadenceDays,
    ownerSub: plan.ownerSub ?? null, presalesSub: plan.presalesSub ?? null,
    deliverySub: plan.deliverySub ?? null, status: plan.status,
    closeReason: plan.status === "closed" ? (plan.closeReason ?? null) : null };
}

export function isAccountPlanTarget(value: unknown): value is AccountPlanTarget {
  if (!value || typeof value !== "object") return false;
  const row = value as Partial<AccountPlanTarget>;
  return typeof row.id === "string" && row.id.length > 0 && row.id.length <= 128
    && typeof row.period === "string" && row.period.length > 0 && row.period.length <= 16
    && typeof row.revision === "string" && /^[a-f0-9]{64}$/.test(row.revision);
}

export function matchesAccountPlan(plan: AccountPlanRecord | null, target: AccountPlanTarget | null | undefined): boolean {
  return !!plan && isAccountPlanTarget(target) && plan.id === target.id && plan.period === target.period
    && accountPlanRevision(plan) === target.revision;
}

/** Current is temporal, then most specific; an alias collision is not a tie-break. */
export function selectAccountPlan(plans: readonly AccountPlanRecord[], now = new Date()): {
  plan: AccountPlanRecord | null; conflict: boolean;
} {
  const effective = plans.flatMap((plan) => {
    const range = accountPlanRange(plan.period);
    return plan.status === "active" && range && within(range, now) ? [{ plan, range }] : [];
  });
  const ranges = new Set<string>();
  for (const { range } of effective) {
    const key = `${range.start.getTime()}/${range.end.getTime()}`;
    if (ranges.has(key)) return { plan: null, conflict: true };
    ranges.add(key);
  }
  effective.sort((a, b) => (a.range.end.getTime() - a.range.start.getTime())
    - (b.range.end.getTime() - b.range.start.getTime()));
  return { plan: effective[0]?.plan ?? null, conflict: false };
}

/** Stable history order is by dates, with opaque labels kept separately. */
export function accountPlanHistoryOrder(a: AccountPlanRecord, b: AccountPlanRecord): number {
  const left = accountPlanRange(a.period);
  const right = accountPlanRange(b.period);
  if (left && right) return right.start.getTime() - left.start.getTime()
    || left.end.getTime() - right.end.getTime() || a.id.localeCompare(b.id);
  if (left) return -1;
  if (right) return 1;
  return a.id.localeCompare(b.id);
}
