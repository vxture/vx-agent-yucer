import type { LookupInput, LookupKind, LookupRecord } from "./basic-lookup";

export interface ListLookupFilters {
  status?: "all" | "prospect" | "active" | "dormant" | "churned" | "open" | "won" | "lost" | "abandoned";
  tier?: "strategic" | "key" | "standard";
  owner?: "me";
  account?: string;
  accountId?: string;
  stage?: string;
}
export interface ListLookupRow extends LookupRecord {
  status: string;
  tier?: string;
  stage?: string | null;
  amount?: number | null;
  currency?: string;
  expectedCloseAt?: string | null;
}
export interface ListLookupPage {
  state: "available" | "empty" | "changed" | "choose_parent" | "parent_missing" | "filter_unavailable" | "stage_missing";
  filters: ListLookupFilters;
  query: string;
  rows: ListLookupRow[];
  offset: number;
  nextOffset: number | null;
  total?: number;
  version?: string;
  parent?: LookupRecord;
  candidates?: LookupRecord[];
  moreCandidates?: boolean;
  stagesUnavailable?: boolean;
  amounts?: Array<{ currency: string; total: number | null; knownCount: number; missingCount: number }>;
}

/** A small, complete literal grammar. Unrecognized filters stay in conversation;
 * they are never silently removed from a supposedly exact list request. */
export function listLookupFromInput(question: string): LookupInput | null {
  const text = question.normalize("NFKC").trim();
  if (!text || text.length > 500) return null;
  const request = /^(?:\u8bf7)?(\u67e5\u8be2|\u67e5\u770b|\u5217\u51fa|\u7edf\u8ba1|\u6c47\u603b|\u67e5\u4e00\u4e0b|\u67e5\u4e0b)\s*(.*?)[\u3002?\uff1f]?$/.exec(text);
  if (!request) return null;
  let body = request[2]!, term = "";
  const filters: ListLookupFilters = {};
  const name = /^\u540d\u79f0\u5305\u542b[\u201c\u300c"]([^\u201d\u300d"\n]{1,200})[\u201d\u300d"]\u7684?/.exec(body);
  if (name) { term = name[1]!; body = body.slice(name[0].length); }
  const parent = /^\u5ba2\u6237(?:[\u201c\u300c"]([^\u201d\u300d"\n]{1,200})[\u201d\u300d"]|([^\s\u201c\u201d"\u3001,;\n]{1,200}?))\u7684(.+\u5546\u673a.*|\u5546\u673a.*)$/.exec(body);
  if (parent) {
    const raw = parent[1] ?? parent[2]!;
    if (!parent[1] && /\u5f53\u524d|\u8fd9\u4e2a|\u521a\u624d|\u548c|\u4ee5\u53ca|\u5e76/.test(raw)) return null;
    filters.account = raw; body = parent[3]!;
  }
  const match = /^(.*?)(\u5ba2\u6237|\u5546\u673a)(?:\u7684)?(\u5217\u8868|\u6e05\u5355|\u6570\u91cf\u548c\u91d1\u989d|\u6570\u91cf|\u91d1\u989d)?$/.exec(body);
  if (!match || !match[3] && !["\u5217\u51fa", "\u7edf\u8ba1", "\u6c47\u603b"].includes(request[1]!)) return null;
  const kind: LookupKind = match[2] === "\u5ba2\u6237" ? "account" : "opportunity";
  if (kind === "account" && (filters.account || match[3]?.includes("\u91d1\u989d"))) return null;
  let rest = match[1]!.replace(/\s/g, "");
  const tokens: Array<[string, keyof ListLookupFilters, string]> = [
    ["\u6211\u8d1f\u8d23\u7684", "owner", "me"], ["\u6211\u7684", "owner", "me"],
    ["\u5168\u90e8", "status", "all"], ["\u6240\u6709", "status", "all"],
    ...(kind === "account" ? [
      ["\u6f5c\u5728", "status", "prospect"], ["\u6d3b\u8dc3", "status", "active"], ["\u4f11\u7720", "status", "dormant"], ["\u6d41\u5931", "status", "churned"],
      ["\u6218\u7565\u7ea7", "tier", "strategic"], ["\u5173\u952e\u7ea7", "tier", "key"], ["\u666e\u901a\u7ea7", "tier", "standard"],
    ] : [["\u8fdb\u884c\u4e2d", "status", "open"], ["\u5df2\u8d62\u5355", "status", "won"], ["\u5df2\u4e22\u5355", "status", "lost"], ["\u5df2\u653e\u5f03", "status", "abandoned"]]) as Array<[string, keyof ListLookupFilters, string]>,
  ];
  while (rest) {
    const token = tokens.find(([word]) => rest.startsWith(word));
    if (!token || filters[token[1]] !== undefined) return null;
    Object.assign(filters, { [token[1]]: token[2] }); rest = rest.slice(token[0].length);
  }
  return { mode: "list", kind, term, filters };
}
