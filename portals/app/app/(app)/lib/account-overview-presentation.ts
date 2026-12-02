import type { AccountRecencyBands } from "../../domains/account/overview-recency";

/** Use the same lifecycle tones in the list and the customer workspace. */
export function accountStatusTone(status?: string | null): "neutral" | "success" | "info" | "warning" | "danger" {
  if (status === "active") return "success";
  if (status === "prospect") return "info";
  if (status === "dormant") return "warning";
  if (status === "churned") return "danger";
  return "neutral";
}

/** Product activity dates use the same business calendar as visit records. */
export function contactCalendarDays(at: string | null, asOf: string): number | null {
  if (!at) return null;
  const happened = new Date(at), now = new Date(asOf);
  if (!Number.isFinite(happened.getTime()) || !Number.isFinite(now.getTime()) || happened > now) return null;
  const day = (date: Date) => {
    const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
    const value = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find(part => part.type === type)?.value);
    return Date.UTC(value("year"), value("month") - 1, value("day"));
  };
  return Math.round((day(now) - day(happened)) / 86_400_000);
}

/** Reminder bands follow the workspace policy; missing facts stay neutral. */
export function contactRecencyTone(days: number | null, bands: AccountRecencyBands | null): "neutral" | "success" | "warning" | "danger" {
  if (days === null || !bands) return "neutral";
  if (days > bands.staleDays) return "danger";
  if (days > bands.quietDays) return "warning";
  return "success";
}
