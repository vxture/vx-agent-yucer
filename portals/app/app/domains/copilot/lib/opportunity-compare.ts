import type { LookupInput, LookupRecord } from "./basic-lookup";
import type { RelatedLookupPage } from "./related-lookup";

export interface CompareSelection { term: string; id?: string }
export interface CompareRecord extends LookupRecord {
  status: string; stage: string | null; amount: number | null; currency: string;
  expectedCloseAt: string | null; probability: number | null; requirement: string | null;
  requirementTruncated?: boolean;
}
export interface CompareItem {
  selection: CompareSelection;
  state: "found" | "choose" | "missing" | "unavailable" | "duplicate";
  record?: CompareRecord; candidates?: CompareRecord[]; more?: boolean;
  related?: RelatedLookupPage;
}
export interface OpportunityComparison {
  state: "choose_parent" | "parent_missing" | "select" | "changed" | "available";
  parent?: LookupRecord; candidates?: LookupRecord[]; moreCandidates?: boolean;
  rows: CompareRecord[]; items: CompareItem[];
  offset: number; nextOffset: number | null; total?: number; version?: string;
}

/** Complete same-customer fact requests only; no implied analysis or writes. */
export function opportunityCompareFromInput(question: string): LookupInput | null {
  const text = question.trim();
  if (!text || text.length > 500) return null;
  const match = /^(?:\u8bf7)?(?:\u6bd4\u8f83|\u5bf9\u6bd4)\u5ba2\u6237\s*(?:[\u201c"]([^\u201d"\n]{1,200})[\u201d"]|(ACC-\d{4,12})|([^\s\u201c\u201d"\u3002\uff0c,;\uff1b\n]{1,200}?))\u7684\u5546\u673a(.*?)[\u3002?\uff1f]?$/i.exec(text);
  if (!match) return null;
  const term = match[1] ?? match[2]?.toUpperCase() ?? match[3]!;
  if (match[3] && /\u5f53\u524d|\u8fd9\u4e2a|\u521a\u624d|\u548c|\u4ee5\u53ca|\u5e76|\u7136\u540e/.test(term)) return null;
  let rest = match[4]!.trim().replace(/\u7684\u57fa\u672c\u4fe1\u606f$/, "");
  if (!rest) return { kind: "opportunity", mode: "compare", term };
  const selections: CompareSelection[] = [];
  while (rest) {
    const name = /^(?:[\u201c"]([^\u201d"\n]{1,200})[\u201d"]|(OPP-(?:\d{4}-)?\d{4,12}))(.*)$/i.exec(rest);
    if (!name || selections.length === 4) return null;
    selections.push({ term: name[1] ?? name[2]!.toUpperCase() });
    rest = name[3]!.trim();
    if (!rest) break;
    if (!/^(?:\u548c|\u4e0e|\u3001)/.test(rest)) return null;
    rest = rest.slice(1).trim();
    if (!rest) return null;
  }
  return selections.length >= 2 ? { kind: "opportunity", mode: "compare", term, selections } : null;
}
