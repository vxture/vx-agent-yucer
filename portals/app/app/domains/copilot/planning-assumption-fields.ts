import { prerequisiteGroups, readPrerequisites } from "../planning/plan-prerequisites";
import type { LookupField, LookupResult } from "./lib/basic-lookup";

type Fields = Extract<LookupResult, { state: "found" }>["fields"];
const fieldsByGroup = {
  general: "assumptions", customers: "customerPrerequisites", products: "productPrerequisites",
  people: "peoplePrerequisites", services: "servicePrerequisites",
} as const satisfies Record<typeof prerequisiteGroups[number], LookupField>;

/** Decode the complete stored format before applying the ordinary excerpt cap.
 * Unknown storage versions remain private; other plan facts are still useful. */
export function planningAssumptionFields(stored: string): Fields {
  const groups = readPrerequisites(stored);
  if (stored.startsWith("@yucer/plan-prerequisites:") && groups.general[0] === stored) {
    return [{ key: "assumptions", value: null, unavailable: true }];
  }
  const fields = prerequisiteGroups.filter(group => groups[group].length).map(group => {
    const value = groups[group].join("\n");
    return { key: fieldsByGroup[group], value: value.slice(0, 1600) || null,
      ...(value.length > 1600 ? { truncated: true } : {}) };
  });
  return fields.length ? fields : [{ key: "assumptions", value: null }];
}
