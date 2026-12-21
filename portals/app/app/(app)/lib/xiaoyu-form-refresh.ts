import { mergeFormFields, type FormFields } from "../../domains/copilot/lib/business-form";
const object = (value: unknown): value is FormFields => !!value && typeof value === "object" && !Array.isArray(value);
const equal = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Accept a newer server draft without replacing edits made in this editor.
 * Nested fields merge independently; ordered relation arrays remain atomic. */
export function refreshTaskFormFields(current: FormFields, previous: FormFields, incoming: FormFields) {
  const patch: FormFields = {}, baseline: FormFields = {};
  for (const key of new Set([...Object.keys(previous), ...Object.keys(incoming)])) {
    const next = Object.hasOwn(incoming, key) ? incoming[key] : null;
    if (object(current[key]) && object(previous[key]) && object(next)) {
      const nested = refreshTaskFormFields(current[key], previous[key], next);
      baseline[key] = nested.baseline;
      if (Object.keys(nested.patch).length) patch[key] = nested.patch;
    } else {
      baseline[key] = structuredClone(next);
      if (equal(current[key], previous[key])) patch[key] = structuredClone(next);
    }
  }
  const values = mergeFormFields(current, patch);
  const dirty = new Set([...Object.keys(values), ...Object.keys(baseline)]);
  return { patch, baseline, dirty: [...dirty].some(key => !equal(values[key], baseline[key])) };
}
