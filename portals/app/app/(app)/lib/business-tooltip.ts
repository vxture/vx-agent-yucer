/** Read-only business facts. Values are already scoped and localized by callers. */
export type BusinessTooltipTone = "info" | "warn" | "bad" | "good";
export interface BusinessTooltipRow {
  readonly label: string;
  readonly value: string;
  readonly tone?: BusinessTooltipTone;
  readonly emphasis?: boolean;
}
export interface BusinessTooltipData {
  readonly description?: string;
  readonly rows: readonly BusinessTooltipRow[];
  readonly note?: string;
  readonly noteTone?: BusinessTooltipTone;
}
