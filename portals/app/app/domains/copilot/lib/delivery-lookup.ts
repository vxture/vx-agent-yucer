export type DeliveryLookupKind = "visit" | "contract" | "project" | "instalment";
export const DELIVERY_LOOKUP_TERM_LIMIT = 255;
export const isDeliveryLookupKind = (kind: unknown): kind is DeliveryLookupKind => typeof kind === "string" && ["visit", "contract", "project", "instalment"].includes(kind);
export interface DeliveryLookupChoice { status: string; sequence?: number; dueAt?: string | null }

export function instalmentSequence(term: string): number | undefined {
  const match = term.match(/^(?:\u7b2c)?(\d{1,9})(?:\u671f)?$/);
  return match && Number(match[1]) > 0 ? Number(match[1]) : undefined;
}

/** Complete literal read only. A child never borrows its project from history. */
export function deliveryLookupFromInput(question: string): { kind: DeliveryLookupKind; term: string; parentTerm?: string } | null {
  const child = question.trim().match(/^(?:\u8bf7)?(?:\u67e5\u8be2|\u67e5\u770b|\u67e5\u4e00\u4e0b|\u67e5\u4e0b)\s*(?:\u4ea4\u4ed8)?\u9879\u76ee\s*(?:\u201c([^\u201d\n]{1,255})\u201d|"([^"\n]{1,255})"|([^\s\u201c\u201d"\u3002\uff0c,;\uff1b\n]{1,255}?))\u7684\u56de\u6b3e\u8ba1\u5212\s*(?:\u7b2c)?(\d{1,9})(?:\u671f)(?:\u7684)?(\u57fa\u672c\u4fe1\u606f|\u72b6\u6001|\u91d1\u989d|\u65e5\u671f)?[\u3002?\uff1f]?$/);
  const unsafe = /\u5f53\u524d|\u8fd9\u4e2a|\u521a\u624d|\u4ee5\u4e0a|\u548c|\u4ee5\u53ca|\u5e76|\u7136\u540e|\u518d|\u5206\u6790|\u4fee\u6539|\u5220\u9664|\u65b0\u5efa|\u8054\u7f51|\u6536\u6b3e|\u4fdd\u5b58/;
  if (child) { const parentTerm = (child[1] ?? child[2] ?? child[3] ?? "").trim(); return parentTerm && (!child[3] || !unsafe.test(parentTerm)) && Number(child[4]) > 0 ? { kind: "instalment", term: child[4]!, parentTerm } : null; }
  const m = question.trim().match(/^(?:\u8bf7)?(?:\u67e5\u8be2|\u67e5\u770b|\u67e5\u4e00\u4e0b|\u67e5\u4e0b)\s*(\u62dc\u8bbf|\u5408\u540c|\u4ea4\u4ed8\u9879\u76ee|\u9879\u76ee|\u56de\u6b3e\u8ba1\u5212)\s*(?:\u201c([^\u201d\n]{1,255})\u201d|"([^"\n]{1,255})"|([^\s\u201c\u201d"\u3002\uff0c,;\uff1b\n]{1,255}?))(?:\u7684)?(\u57fa\u672c\u4fe1\u606f|\u57fa\u7840\u8d44\u6599|\u57fa\u672c\u8d44\u6599|\u72b6\u6001|\u91d1\u989d|\u65e5\u671f)?[\u3002?\uff1f]?$/);
  if (!m) return null;
  const kind = m[1] === "\u62dc\u8bbf" ? "visit" : m[1] === "\u5408\u540c" ? "contract" : m[1] === "\u56de\u6b3e\u8ba1\u5212" ? "instalment" : "project";
  const term = (m[2] ?? m[3] ?? m[4] ?? "").trim();
  if (!term || m[4] && (unsafe.test(term) || !m[5] && !/^(?:[A-Z]+-[A-Z0-9-]+|[a-f0-9]{8}-[a-f0-9-]{27}|\d{1,9})$/i.test(term))) return null;
  if (kind === "visit" && m[5] === "\u91d1\u989d") return null;
  if (kind === "instalment") return instalmentSequence(term) !== undefined ? { kind, term: String(instalmentSequence(term)) } : /^[a-f0-9]{8}-[a-f0-9-]{27}$/i.test(term) ? { kind, term } : null;
  return { kind, term };
}
