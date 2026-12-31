import type { LookupKind } from "../../domains/copilot/lib/basic-lookup";
import { isDeliveryLookupKind } from "../../domains/copilot/lib/delivery-lookup";
import type { Dictionary } from "./i18n/dictionary";

export function lookupChoiceTitle(kind: LookupKind, selection: "parent" | undefined, messages: Dictionary): string {
  if (selection !== "parent") return messages.BASIC_LOOKUP_TEXT.choose;
  return kind === "instalment" ? messages.DELIVERY_LOOKUP_TEXT.chooseParent : messages.BASIC_LOOKUP_TEXT.chooseParent;
}
export function lookupChoiceMore(kind: LookupKind, selection: "parent" | undefined, messages: Dictionary): string {
  if (isDeliveryLookupKind(kind)) return messages.DELIVERY_LOOKUP_TEXT.more;
  if (kind === "sales_target") return messages.PLANNING_LOOKUP_TEXT.moreTargets;
  if (kind === "signal") return messages.BASIC_LOOKUP_TEXT.moreSignals;
  if (kind === "execution" && selection !== "parent") return messages.BASIC_LOOKUP_TEXT.moreExecutions;
  return messages.BASIC_LOOKUP_TEXT.more;
}
export function lookupStrategyVersionText(version: number | null | undefined, messages: Dictionary): string {
  if (version === undefined) return "";
  return version === null ? messages.PLANNING_LOOKUP_TEXT.draft : messages.PLANNING_LOOKUP_TEXT.version(version);
}
