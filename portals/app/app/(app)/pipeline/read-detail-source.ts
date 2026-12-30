import { fail, violation, type RuleResult } from "../../domains/shared/result";

/** A failed supplementary read must not turn a usable deal into an error page.
 * Log only a named section and exception category, never SQL, input or bodies. */
export async function readDealSource<T>(section: string, read: () => Promise<RuleResult<T>>): Promise<RuleResult<T>> {
  try { return await read(); }
  catch (error) {
    const kind = error instanceof TypeError ? "type_error" : error instanceof RangeError ? "range_error" : "read_unavailable";
    console.warn("[deal-detail] source unavailable", { section, kind });
    return fail(violation("detail_source_unavailable", "detail source unavailable"));
  }
}
