export const PLANNING_LOOKUP_TERM_LIMIT = 255;
export type PlanningLookupKind = "strategy" | "sales_plan" | "sales_target";
export const isPlanningLookupKind = (kind: unknown): kind is PlanningLookupKind => typeof kind === "string" && ["strategy", "sales_plan", "sales_target"].includes(kind);
export type PlanningRevisionState = "current" | "scheduled" | "historical" | "draft";
export interface PlanningTargetLine { period: string; metric: string; scopeName: string | null; workspaceScope: boolean; target: string | null; currency: string | null }
export interface PlanningLookupDetails {
  versions: Array<{ id: string; state: PlanningRevisionState; version: number | null; href: string }>;
  versionTotal: number; targets: PlanningTargetLine[]; targetTotal: number;
}
export interface TargetLookupIdentity { metric: string; scopeType: string; scopeName: string | null; status: string; amount: number; currency: string | null }

/** Complete literal reads only: year/period and exact names, never inferred context. */
export function planningLookupFromInput(question: string): { kind: PlanningLookupKind; term: string } | null {
  const m = question.trim().match(/^(?:\u8bf7)?(?:\u67e5\u8be2|\u67e5\u770b|\u67e5\u4e00\u4e0b|\u67e5\u4e0b)\s*(\u5e02\u573a\u6218\u7565|\u6218\u7565|\u9500\u552e\u89c4\u5212|\u9500\u552e\u76ee\u6807)\s*(?:\u201c([^\u201d\n]{1,255})\u201d|"([^"\n]{1,255})"|([^\s\u201c\u201d"\u3002\uff0c,;\uff1b\n]{1,255}?))(?:\u7684)?(\u57fa\u672c\u4fe1\u606f|\u57fa\u7840\u8d44\u6599|\u57fa\u672c\u8d44\u6599|\u72b6\u6001|\u7248\u672c|\u76ee\u6807\u503c)?[\u3002?\uff1f]?$/);
  if (!m) return null;
  const kind = m[1] === "\u9500\u552e\u89c4\u5212" ? "sales_plan" : m[1] === "\u9500\u552e\u76ee\u6807" ? "sales_target" : "strategy";
  const term = (m[2] ?? m[3] ?? m[4] ?? "").trim();
  if (!term || m[4] && /\u5f53\u524d|\u8fd9\u4e2a|\u521a\u624d|\u4ee5\u4e0a|\u548c|\u4ee5\u53ca|\u5e76|\u7136\u540e|\u518d|\u5206\u6790|\u4fee\u6539|\u5220\u9664|\u65b0\u5efa|\u8054\u7f51|\u53d1\u5e03/.test(term)) return null;
  if (kind === "sales_plan") return /^(?:20\d{2}|21\d{2}|2200)(?:\u5e74)?$/.test(term) && m[5] !== "\u76ee\u6807\u503c" ? { kind, term: term.replace(/\u5e74$/, "") } : null;
  if (kind === "sales_target") return (!m[4] || /^(?:Y?\d{4}(?:Q[1-4])?|[a-f0-9]{8}-[a-f0-9-]{27})$/i.test(term)) && m[5] !== "\u7248\u672c" ? { kind, term } : null;
  if (m[5] === "\u76ee\u6807\u503c" || m[4] && !m[5] && !/^(?:STR|PLAN)-[A-Z0-9-]+$/i.test(term)) return null;
  return { kind, term };
}
