import type { TaskSource } from "./task-contract";

// Task verbs, entity types and common company suffixes identify work, not the
// business subject. Arbitrary CJK bigrams made "customer" or "information"
// sufficient to recall unrelated task graphs before a simple registration.
const GENERIC = new Set<string>(["please", "add", "create", "new", "register", "registration", "customer", "customers", "company", "companies", "account", "accounts", "opportunity", "opportunities", "project", "projects", "contract", "contracts", "visit", "visits", "draft", "save", "fill", "name", "named", "information", "details", "unknown", "optional", "research", "search", "query", "only", "this", "that", "other", "the", "and", "for", "from", "with", "without", "into", "of", "on", "to", "an", "not", "no", "market", "\u8bf7", "\u6dfb\u52a0", "\u65b0\u589e", "\u65b0\u5efa", "\u521b\u5efa", "\u767b\u8bb0", "\u6ce8\u518c", "\u5ba2\u6237", "\u516c\u53f8", "\u4f01\u4e1a", "\u5546\u673a", "\u9879\u76ee", "\u5408\u540c", "\u62dc\u8bbf", "\u8349\u7a3f", "\u4fdd\u5b58", "\u586b\u5199", "\u586b\u5165", "\u540d\u79f0", "\u540d\u5b57", "\u4fe1\u606f", "\u8d44\u6599", "\u8be6\u60c5", "\u67e5\u8be2", "\u67e5\u627e", "\u641c\u7d22", "\u7814\u7a76", "\u8054\u7f51", "\u8865\u5145", "\u5b8c\u5584", "\u5176\u4ed6", "\u672a\u77e5", "\u7559\u7a7a", "\u4ec5", "\u6309\u6b64", "\u5177\u4f53", "\u4e00\u4e2a", "\u4e00\u4e0b", "\u4f60\u6765", "\u5e2e\u6211", "\u7ed9\u6211", "\u6309\u7167", "\u53ef\u4ee5", "\u9700\u8981", "\u5df2\u7ecf", "\u5f53\u524d", "\u8fd9\u4e2a", "\u672c\u6b21", "\u8fd9\u4e9b", "\u5168\u90e8", "\u6240\u6709", "\u6709\u9650\u516c\u53f8", "\u6709\u9650\u8d23\u4efb", "\u80a1\u4efd", "\u96c6\u56e2", "\u79d1\u6280", "\u9a8c\u6536", "explain", "analyze", "analyse", "summarize", "summarise", "describe", "review", "check", "tell", "help", "show", "prepare", "record", "\u89e3\u91ca", "\u5206\u6790", "\u8bc4\u4f30", "\u68b3\u7406", "\u603b\u7ed3", "\u4ecb\u7ecd", "\u8bf4\u660e", "\u67e5\u770b", "\u544a\u8bc9", "\u770b\u770b", "\u68c0\u67e5", "\u6838\u5bf9", "\u51c6\u5907", "\u8bb0\u5f55", "\u8fdb\u884c"]);
const words = new Intl.Segmenter("zh-CN", { granularity: "word" });
function tokens(text: string): string[] {
  const normalized = text.toLowerCase();
  // Preserve mixed business names/codes as complete anchors. Sharing a test
  // prefix or product code alone must not merge distinct named customers.
  const identifiers = (normalized.match(/[\p{L}\p{N}_-]+/gu) ?? []).filter(value => /[a-z]/.test(value) && /\d/.test(value));
  const segmented = [...words.segment(normalized)].filter(part => part.isWordLike).map(part => part.segment)
    .filter(word => word.length >= 2 && !/^\d+$/.test(word) && !GENERIC.has(word));
  return [...new Set([...identifiers, ...segmented])];
}
export function recallTerms(question: string, goal: string): string[] {
  return tokens(`${question} ${goal}`).slice(0, 32);
}
export function recallRelevance(text: string, terms: readonly string[], sources: readonly TaskSource[], references: readonly TaskSource[]): number {
  const linked = sources.some(source => source.kind !== "access" && references.some(reference =>
    reference.kind === source.kind && reference.id === source.id));
  const content = new Set(tokens(text)), hits = terms.filter(term => content.has(term)).length;
  // One generic shared fragment must not import another task's entire memory
  // graph. Explicit business-object links remain useful without a text match.
  const relevant = terms.length > 1 ? hits >= 2 : hits === 1;
  return linked ? 3 + hits : relevant ? hits : 0;
}
