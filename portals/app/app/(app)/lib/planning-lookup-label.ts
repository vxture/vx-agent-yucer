import type { TargetLookupIdentity } from "../../domains/copilot/lib/planning-lookup";
import type { Dictionary } from "./i18n/dictionary";

/** A candidate is selected by its private ID, but described in business terms.
 * The position keeps otherwise identical visible choices distinguishable. */
export function planningTargetChoiceText(target: TargetLookupIdentity, position: number, messages: Dictionary): string {
  const P = messages.PLANNING_LOOKUP_TEXT, unknown = messages.BASIC_LOOKUP_TEXT.notReadable;
  return [P.choice(position), messages.TARGET_METRIC_LABEL[target.metric] ?? unknown,
    P.scope[target.scopeType as keyof typeof P.scope] ?? unknown, target.scopeName,
    messages.TARGET_STATUS_LABEL[target.status] ?? unknown,
    target.currency ? `${target.currency} ${target.amount}` : P.count(target.amount)].filter(Boolean).join(" / ");
}
