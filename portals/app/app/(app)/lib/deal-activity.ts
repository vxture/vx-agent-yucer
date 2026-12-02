import type { InteractionRecord } from "../../domains/account/field-store";

/** Only actual, currently effective interactions inform recency and momentum.
 * Keep the complete authorized input separately for source/history readers. */
export function dealActivity(items: readonly InteractionRecord[], now: Date) {
  const actual = items.filter(item => Number.isFinite(item.occurredAt.getTime()) && item.occurredAt <= now);
  const corrected = new Set(actual.flatMap(item => item.correctsInteractionId ? [item.correctsInteractionId] : []));
  const effective = actual.filter(item => !corrected.has(item.id));
  const latest = effective.reduce<Date | null>((at, item) => at === null || item.occurredAt > at ? item.occurredAt : at, null);
  const recentCount = effective.filter(item => now.getTime() - item.occurredAt.getTime() <= 30 * 86_400_000).length;
  return { effective, latest, recentCount };
}
