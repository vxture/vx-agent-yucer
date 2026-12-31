import type { BusinessOperation } from "../../domains/copilot/lib/business-operation";

/** A visible field explicitly named by the user can be submitted empty without
 * requiring an artificial edit. Unmentioned fields keep their original values. */
export function businessOperationInputPatch(op: BusinessOperation, fields: Record<string, string>, keys: readonly string[], target: boolean): Record<string, string> {
  return Object.fromEntries([...(target ? ["targetRef"] : []), ...keys]
    .filter(key => Object.hasOwn(fields, key) || op.field === key || op.fields?.includes(key))
    .map(key => [key, fields[key] ?? ""]));
}
