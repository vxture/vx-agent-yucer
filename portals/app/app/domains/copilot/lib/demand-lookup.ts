export type DemandLookupKind = "lead" | "signal";
export const isDemandLookupKind = (kind: unknown): kind is DemandLookupKind => kind === "lead" || kind === "signal";
export const DEMAND_LOOKUP_TERM_LIMIT = 255;

/** Complete existing-record reads only; quoted subjects remain literal data. */
export function demandLookupFromInput(question: string): { kind: DemandLookupKind; term: string } | null {
  const match = question.trim().match(/^(?:\u8bf7)?(?:\u67e5\u8be2|\u67e5\u770b|\u67e5\u4e00\u4e0b|\u67e5\u4e0b)\s*(\u7ebf\u7d22|\u4fe1\u53f7)\s*(?:\u201c([^\u201d\n]{1,255})\u201d|"([^"\n]{1,255})"|([^\s\u201c\u201d"\u3002\uff0c,;\uff1b\n]{1,255}?))(?:\u7684)?(\u57fa\u672c\u4fe1\u606f|\u57fa\u7840\u8d44\u6599|\u57fa\u672c\u8d44\u6599|\u72b6\u6001|\u6765\u6e90|\u6458\u8981)?[\u3002?\uff1f]?$/);
  if (!match) return null;
  const kind = match[1] === "\u7ebf\u7d22" ? "lead" : "signal";
  const term = (match[2] ?? match[3] ?? match[4] ?? "").trim();
  if (!term) return null;
  if (match[4]) {
    if (/\u5f53\u524d|\u8fd9\u4e2a|\u521a\u624d|\u4ee5\u4e0a|\u548c|\u4ee5\u53ca|\u5e76|\u7136\u540e|\u518d|\u5206\u6790|\u4fee\u6539|\u5220\u9664|\u65b0\u5efa|\u8054\u7f51|\u8bc4\u5206|\u8f6c\u4e3a|\u8f6c\u6210|\u4fdd\u5b58/.test(term)) return null;
    if (!match[5] && !(kind === "lead" ? /^LEAD-\d{4,12}$/i : /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i).test(term)) return null;
  }
  return { kind, term: /^LEAD-\d{4,12}$/i.test(term) ? term.toUpperCase() : term };
}
