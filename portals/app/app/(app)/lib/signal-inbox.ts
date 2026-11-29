import type { SignalRecord } from "../../domains/signal/store";
import { scoreSignal } from "../../domains/signal/lib/scoring";
import { isPendingSignal, signalText } from "../../domains/signal/lib/intelligence";

export interface QueueSignal {
  readonly record: SignalRecord;
  readonly recomputed: number | null;
  readonly baseWeight: number;
  readonly decay: number;
  readonly bonus: number;
  readonly ageDays: number;
}

export function enrichSignals(signals: readonly SignalRecord[], now = new Date()): QueueSignal[] {
  return signals.map(record => {
    const scored = scoreSignal({ ...record, now });
    return { record, recomputed: scored.ok ? scored.value.score : null,
      baseWeight: scored.ok ? scored.value.baseWeight : 0,
      decay: scored.ok ? scored.value.decayMultiplier : 0,
      bonus: scored.ok ? scored.value.matchBonus : 0,
      ageDays: scored.ok ? scored.value.ageDays : 0 };
  });
}

export type SignalScope = "pending" | "processed" | "all";

/** Current relationships do not rewrite original targeting or evidence. */
export function relateSignalFocus(signals: readonly SignalRecord[], accounts: readonly { id: string; name: string; segmentId: string | null }[],
  focusIds: ReadonlySet<string>, markets: ReadonlyMap<string, string>) {
  const byId = new Map(accounts.map(a => [a.id, a]));
  return Object.fromEntries(signals.map(r => {
    const account = r.accountId ? byId.get(r.accountId) : undefined;
    return [r.id, account && focusIds.has(account.id) ? { kind: "named" as const, name: account.name }
      : account?.segmentId && markets.has(account.segmentId) ? { kind: "domain" as const, name: markets.get(account.segmentId)! }
      : { kind: "none" as const, name: null }];
  }));
}

export function filterSignalInbox(signals: readonly QueueSignal[], filter: {
  scope: SignalScope; query: string; type: string; match: string;
}, accountNames: Readonly<Record<string, string>>): QueueSignal[] {
  const query = filter.query.trim().toLocaleLowerCase();
  return signals.filter(({ record: r }) => {
    if (filter.scope === "pending" && !isPendingSignal(r)) return false;
    if (filter.scope === "processed" && isPendingSignal(r)) return false;
    if (filter.type && r.signalType !== filter.type) return false;
    if (filter.match === "matched" && !r.accountId) return false;
    if (filter.match === "unmatched" && r.accountId) return false;
    return !query || [r.subject, signalText(r.payload, "company_name", "companyName"),
      signalText(r.payload, "summary", "abstract", "description", "brief"), r.accountId ? accountNames[r.accountId] : ""]
      .some(text => text?.toLocaleLowerCase().includes(query));
  });
}
