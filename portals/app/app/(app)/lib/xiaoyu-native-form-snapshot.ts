import type { FormFields } from "../../domains/copilot/lib/business-form";

/** Compare the complete page's serialized values, separately from the exact
 * request retained by XiaoyuNativeSave. Object key order is not a page edit;
 * added fields, removed fields and ordered relation arrays are. */
export function nativeFormValuesSnapshot(values: FormFields): string {
  const serialized = JSON.parse(JSON.stringify(values)) as unknown;
  function canonical(value: unknown): unknown {
    if (Array.isArray(value)) return value.map(canonical);
    if (value && typeof value === "object") return Object.fromEntries(
      Object.entries(value).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
        .map(([key, item]) => [key, canonical(item)]),
    );
    return value;
  }
  return JSON.stringify(canonical(serialized));
}
