/** Per-account, product-local DS display preference. Never a tenant setting. */
export type ContentWidth = "narrow" | "default" | "wide";

/** Existing standard/wide cookies stay readable across the framework upgrade. */
export function contentWidthPreference(value: string | undefined | null): ContentWidth {
  return value === "wide" || value === "narrow" ? value : "default";
}

/** A different signed-in account must not inherit the previous user's choice. */
export function contentWidthCookieName(subject: string): string {
  return `yucer_content_width_${encodeURIComponent(subject)}`;
}
