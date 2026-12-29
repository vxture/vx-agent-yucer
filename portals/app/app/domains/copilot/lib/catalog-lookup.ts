export const CATALOG_LOOKUP_KINDS = ["product", "solution", "segment"] as const;
export type CatalogLookupKind = typeof CATALOG_LOOKUP_KINDS[number];
export const isCatalogLookupKind = (kind: unknown): kind is CatalogLookupKind => CATALOG_LOOKUP_KINDS.includes(kind as CatalogLookupKind);
export interface LookupComposition {
  unavailable?: boolean;
  total: number;
  items: Array<{ name: string | null; number: string | null; href: string | null; quantity: number; optional: boolean; note: string | null }>;
}

/** Only complete literal reads. Quoted names are data, never instructions. */
export function catalogLookupFromInput(question: string): { kind: CatalogLookupKind; term: string } | null {
  const match = question.trim().match(/^(?:\u8bf7)?(?:\u67e5\u8be2|\u67e5\u770b|\u67e5\u4e00\u4e0b|\u67e5\u4e0b)\s*(\u4ea7\u54c1|\u65b9\u6848|\u7ec6\u5206\u5e02\u573a)\s*(?:\u201c([^\u201d\n]{1,200})\u201d|"([^"\n]{1,200})"|([^\s\u201c\u201d"\u3002\uff0c,;\uff1b\n]{1,200}?))(?:\u7684)?(\u57fa\u672c\u4fe1\u606f|\u57fa\u7840\u8d44\u6599|\u57fa\u672c\u8d44\u6599|\u72b6\u6001|\u7ec4\u6210|\u9002\u7528\u573a\u666f)?[\u3002?\uff1f]?$/);
  if (!match) return null;
  const kind = match[1] === "\u4ea7\u54c1" ? "product" : match[1] === "\u65b9\u6848" ? "solution" : "segment";
  if (match[5] === "\u7ec4\u6210" && kind !== "solution" || match[5] === "\u9002\u7528\u573a\u666f" && kind !== "solution") return null;
  const term = (match[2] ?? match[3] ?? match[4] ?? "").trim();
  if (!term) return null;
  if (match[4] && (/\u5f53\u524d|\u8fd9\u4e2a|\u521a\u624d|\u4ee5\u4e0a|\u548c|\u4ee5\u53ca|\u5e76|\u7136\u540e|\u518d|\u5206\u6790|\u4fee\u6539|\u5220\u9664|\u65b0\u5efa|\u8054\u7f51/.test(term) || !match[5] && !/^(?:PRD|SOL|SEG)-[A-Z0-9-]+$/i.test(term))) return null;
  return { kind, term };
}
