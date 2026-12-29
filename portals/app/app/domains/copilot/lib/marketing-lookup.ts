export const MARKETING_LOOKUP_TERM_LIMIT = 255;
export type MarketingLookupKind = "campaign" | "execution";
export const isMarketingLookupKind = (kind: unknown): kind is MarketingLookupKind => kind === "campaign" || kind === "execution";
const ambiguous = /\u5f53\u524d|\u8fd9\u4e2a|\u521a\u624d|\u4ee5\u4e0a|\u548c|\u4ee5\u53ca|\u5e76|\u7136\u540e|\u518d|\u5206\u6790|\u4fee\u6539|\u5220\u9664|\u65b0\u5efa|\u8054\u7f51|\u8f6c\u4e3a|\u4fdd\u5b58/;
const token = (quoted1?: string, quoted2?: string, bare?: string) => {
  const text = (quoted1 ?? quoted2 ?? bare ?? "").trim();
  return text && (!bare || !ambiguous.test(text)) ? text : null;
};

/** Only complete literal reads. The activity identifies a parent, never a
 * context/history guess. A missing parent is collected in the shared form. */
export function marketingLookupFromInput(question: string): { kind: MarketingLookupKind; term: string; parentTerm?: string } | null {
  const child = question.trim().match(/^(?:\u8bf7)?(?:\u67e5\u8be2|\u67e5\u770b|\u67e5\u4e00\u4e0b|\u67e5\u4e0b)\s*(?:\u8425\u9500)?\u6d3b\u52a8\s*(?:\u201c([^\u201d\n]{1,255})\u201d|"([^"\n]{1,255})"|([^\s\u201c\u201d"\u3002\uff0c,;\uff1b\n]{1,255}?))\u7684\u6267\u884c\u9879\s*(?:\u201c([^\u201d\n]{1,255})\u201d|"([^"\n]{1,255})"|([^\s\u201c\u201d"\u3002\uff0c,;\uff1b\n]{1,255}?))(?:\u7684)?(\u57fa\u672c\u4fe1\u606f|\u57fa\u7840\u8d44\u6599|\u57fa\u672c\u8d44\u6599|\u72b6\u6001|\u5230\u671f\u65e5\u671f)?[\u3002?\uff1f]?$/);
  if (child) {
    const parentTerm = token(child[1], child[2], child[3]), term = token(child[4], child[5], child[6]);
    return parentTerm && term && (!child[6] || !!child[7]) ? { kind: "execution", term, parentTerm } : null;
  }
  const match = question.trim().match(/^(?:\u8bf7)?(?:\u67e5\u8be2|\u67e5\u770b|\u67e5\u4e00\u4e0b|\u67e5\u4e0b)\s*(\u8425\u9500\u6d3b\u52a8|\u6d3b\u52a8|\u6267\u884c\u9879)\s*(?:\u201c([^\u201d\n]{1,255})\u201d|"([^"\n]{1,255})"|([^\s\u201c\u201d"\u3002\uff0c,;\uff1b\n]{1,255}?))(?:\u7684)?(\u57fa\u672c\u4fe1\u606f|\u57fa\u7840\u8d44\u6599|\u57fa\u672c\u8d44\u6599|\u72b6\u6001|\u9884\u7b97|\u65e5\u671f|\u5230\u671f\u65e5\u671f)?[\u3002?\uff1f]?$/);
  if (!match) return null;
  const kind = match[1] === "\u6267\u884c\u9879" ? "execution" : "campaign", term = token(match[2], match[3], match[4]);
  if (!term || match[4] && !match[5] && !/^[A-Z]+-[A-Z0-9-]+$/i.test(term)) return null;
  if (kind === "execution" && match[5] === "\u9884\u7b97") return null;
  return { kind, term };
}
