import type { LookupInput, LookupKind, LookupRecord } from "./basic-lookup";

export const RELATED_LOOKUP_SECTIONS = ["contacts", "interactions", "commitments", "buying_roles", "competition"] as const;
export type RelatedLookupSection = typeof RELATED_LOOKUP_SECTIONS[number];
export type RelatedField = "title" | "department" | "email" | "mobile" | "wechat" | "status" | "occurredAt" | "channel" | "direction" | "dueAt" | "buyingRole" | "stance" | "influence" | "isPrimary" | "relationType" | "present" | "isIncumbent" | "onlyUs" | "correction" | "shapedBy" | "fit" | "fitNote";
export interface RelatedRow {
  id: string;
  title: string;
  fields: Array<{ key: RelatedField; value: string | number | boolean | null }>;
  text?: { value: string; offset: number; nextOffset: number | null; totalLength: number };
  source: { kind: "contact" | "interaction" | "commitment" | "buying_role" | "relation" | "competitor" | "criterion"; id: string; accountId: string; opportunity?: LookupRecord; href: string };
}
export interface RelatedLookupPage {
  section: RelatedLookupSection;
  state: "available" | "empty" | "denied" | "unavailable" | "changed" | "missing";
  scope: "customer" | "opportunity" | "customer_roster";
  rows: RelatedRow[];
  total?: number;
  offset: number;
  nextOffset: number | null;
  version?: string;
  namesUnavailable?: boolean;
}
export const isRelatedLookupSection = (v: unknown): v is RelatedLookupSection => typeof v === "string" && (RELATED_LOOKUP_SECTIONS as readonly string[]).includes(v);

/** Route only a complete read. Unknown clauses, multiple subjects and writes
 * stay with the existing conversation instead of being silently discarded. */
export function relatedLookupFromInput(question: string): LookupInput | null {
  const text = question.normalize("NFKC").trim();
  if (!text || text.length > 500) return null;
  const sections: Record<string, RelatedLookupSection> = {
    "\u8054\u7cfb\u4eba": "contacts", "\u8054\u7cfb\u4eba\u540d\u518c": "contacts",
    "\u8ddf\u8fdb": "interactions", "\u8ddf\u8fdb\u8bb0\u5f55": "interactions", "\u8ddf\u8fdb\u539f\u6587": "interactions",
    "\u6c9f\u901a\u8bb0\u5f55": "interactions", "\u627f\u8bfa": "commitments", "\u7ea6\u5b9a": "commitments",
    "\u91c7\u8d2d\u89d2\u8272": "buying_roles", "\u51b3\u7b56\u94fe": "buying_roles", "\u7ade\u4e89\u8bb0\u5f55": "competition", "\u7ade\u4e89\u60c5\u51b5": "competition",
  };
  const match = /^(?:\u8bf7)?(?:\u67e5\u8be2|\u67e5\u770b|\u67e5\u4e00\u4e0b|\u67e5\u4e0b|\u5217\u51fa)\s*(\u5ba2\u6237|\u516c\u53f8|\u5546\u673a)?\s*(.+?)\s*\u7684\s*(\S+?)[\u3002?\uff1f]?$/.exec(text);
  if (!match || !sections[match[3]!]) return null;
  const raw = match[2]!.trim(), quoted = /^[\u201c\u300c"]([^\u201d\u300d"\n]{1,200})[\u201d\u300d"]$/.exec(raw);
  const term = quoted?.[1] ?? raw;
  if (!term || term.length > 200 || !quoted && /[\s,;\n\u201c\u201d"\u3001]|\u5f53\u524d|\u8fd9\u4e2a|\u521a\u624d|\u4ee5\u4e0a|\u7136\u540e|\u4ee5\u53ca|\u5e76|\u548c/.test(term)) return null;
  if (!match[1] && !/^(?:ACC-\d{4,12}|OPP-(?:\d{4}-)?\d{4,12})$/i.test(term)) return null;
  const kind: LookupKind = match[1] === "\u5546\u673a" || /^OPP-/i.test(term) ? "opportunity" : "account";
  if (match[1] && (kind === "opportunity") !== (match[1] === "\u5546\u673a")) return null;
  return { kind, term: /^(?:ACC|OPP)-/i.test(term) ? term.toUpperCase() : term, section: sections[match[3]!]! };
}
