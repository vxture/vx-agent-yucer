import { fail, violation, type RuleResult } from "../../domains/shared/result";

/** A failed supplementary read must not turn a usable deal into an error page.
 * Log only a named section and exception category, never SQL, input or bodies. */
function sourceFailureKind(error: unknown) {
  if (error instanceof TypeError) return "type_error";
  if (error instanceof RangeError) return "range_error";
  return "read_unavailable";
}
export async function readDealSource<T>(section: string, read: () => Promise<RuleResult<T>>): Promise<RuleResult<T>> {
  try { return await read(); }
  catch (error) {
    const kind = sourceFailureKind(error);
    console.warn("[deal-detail] source unavailable", { section, kind });
    return fail(violation("detail_source_unavailable", "detail source unavailable"));
  }
}
