import type { TurnResult } from "../../../agent/orchestrator/turn";
import { UUID, type TaskSource } from "./task-contract";
import { XIAOYU_ACCOUNT_FACT_TEXT as R } from "../../../(app)/lib/messages";

const FACTS = [
  { key: "subindustry", label: R.subindustry, pattern: /\u7ec6\u5206\u884c\u4e1a/g, fields: [] },
  { key: "industry", label: R.industry, pattern: /\u4e3b\u884c\u4e1a|\u6240\u5c5e\u884c\u4e1a|\u884c\u4e1a/g, fields: ["industry", "industryId"] },
  { key: "tier", label: R.tier, pattern: /\u5ba2\u6237\u7ea7\u522b|\u5ba2\u6237\u7b49\u7ea7|\u7ea7\u522b|\u7b49\u7ea7/g, fields: ["tier"] },
  { key: "employeeCount", label: R.employeeCount, pattern: /\u5458\u5de5\u6570\u91cf|\u5458\u5de5\u4eba\u6570|\u5458\u5de5\u6570/g, fields: ["employeeCount"] },
  { key: "website", label: R.website, pattern: /\u5b98\u65b9\u7f51\u7ad9|\u5b98\u7f51|\u7f51\u5740/g, fields: ["website"] },
  { key: "province", label: R.province, pattern: /\u6240\u5728\u7701\u4efd|\u7701\u4efd/g, fields: ["province"] },
  { key: "region", label: R.region, pattern: /\u6240\u5728\u533a\u57df|\u533a\u57df|\u5927\u533a/g, fields: ["region"] },
] as const;
type FactKey = typeof FACTS[number]["key"];
export interface AccountFactsPlan { name?: string; accountNo?: string; facts: FactKey[] }

/** Recognize only a complete, explicit basic-facts question. Unknown clauses,
 * analysis, research and changes stay with the ordinary assistant. Names are
 * data; this recognizer never runs on history, notes or retrieved content. */
export function planAccountFacts(question: string): AccountFactsPlan | null {
  if (!/(\u67e5\u8be2|\u67e5\u770b|\u6838\u5bf9|\u8bfb\u53d6|\u662f\u4ec0\u4e48|\u662f\u591a\u5c11|\u767b\u8bb0\u4e86\u5417)/.test(question)) return null;
  let rest = question;
  const names = [...rest.matchAll(/[\u201c\u300c"]([^\u201d\u300d"\n]{1,200})[\u201d\u300d"]/g)];
  if (names.length > 1) return null;
  const name = names[0]?.[1]?.trim();
  if (names[0]) rest = rest.replace(names[0][0], "");
  const numbers = [...rest.matchAll(/\bACC-\d{4,12}\b/gi)];
  if (numbers.length > 1 || !name && !numbers.length) return null;
  const accountNo = numbers[0]?.[0].toUpperCase();
  if (numbers[0]) rest = rest.replace(numbers[0][0], "");
  const facts: FactKey[] = [];
  for (const fact of FACTS) {
    const remaining = rest.replace(fact.pattern, "");
    if (remaining !== rest) facts.push(fact.key);
    rest = remaining;
  }
  if (!facts.length) return null;
  rest = rest
    .replace(/(?:\u4e0d\u8981|\u4e0d)(?:\u8054\u7f51\u7814\u7a76|\u8054\u7f51|\u4fee\u6539\u4efb\u4f55\u8d44\u6599|\u4fee\u6539\u4efb\u4f55\u5185\u5bb9|\u4fee\u6539\u8d44\u6599|\u4fee\u6539|\u6539\u52a8|\u4fdd\u5b58)/g, "")
    .replace(/\u7cfb\u7edf\u73b0\u6709\u8d44\u6599|\u7cfb\u7edf\u73b0\u6709\u4fe1\u606f|\u7cfb\u7edf\u73b0\u6709\u8bb0\u5f55|\u5ba2\u6237\u8d44\u6599\u5165\u53e3|\u5ba2\u6237\u5165\u53e3|\u6253\u5f00\u5ba2\u6237\u7684\u5165\u53e3|\u6253\u5f00\u8be5\u5ba2\u6237\u7684\u5165\u53e3|\u5ba2\u6237\u8d44\u6599|\u73b0\u6709\u8d44\u6599|\u5f53\u524d\u7cfb\u7edf|\u57fa\u672c\u4fe1\u606f|\u57fa\u7840\u8d44\u6599/g, "")
    .replace(/\u5df2\u767b\u8bb0|\u767b\u8bb0\u4e86\u5417|\u662f\u5426\u767b\u8bb0|\u662f\u5426\u6709\u767b\u8bb0|\u662f\u591a\u5c11|\u662f\u4ec0\u4e48|\u672a\u767b\u8bb0|\u8bf7\u67e5\u8be2|\u8bf7\u67e5\u770b|\u8bf7\u6838\u5bf9|\u53ea\u8bfb\u53d6|\u53ea\u67e5\u8be2|\u53ea\u67e5|\u8bfb\u53d6|\u67e5\u8be2|\u67e5\u770b|\u6838\u5bf9|\u5e76\u7ed9\u6211|\u7ed9\u6211|\u7f3a\u9879\u5199|\u5c31\u5199|\u5ba2\u6237|\u5f53\u524d|\u73b0\u5728|\u76ee\u524d|\u521a\u624d|\u7684|\u548c|\u4e0e|\u53ca|\u4ee5\u53ca|\u5e76|\u53ea|\u8bf7/g, "")
    .replace(/[\s\uff0c,\u3002.!\uff01?\uff1f:\uff1a;\uff1b\u3001()\uff08\uff09/]+/g, "");
  const order: FactKey[] = ["tier", "industry", "subindustry", "employeeCount", "website", "province", "region"];
  return rest ? null : { ...(name ? { name } : {}), ...(accountNo ? { accountNo } : {}), facts: facts.sort((a, b) => order.indexOf(a) - order.indexOf(b)) };
}

interface QueryResult { records: unknown[]; sources: TaskSource[]; limited: boolean; recordState: string }
type Query = (input: Record<string, unknown>) => Promise<QueryResult>;
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const text = (value: unknown) => typeof value === "string" && value.trim() ? value.trim() : null;
const display = (value: string) => value.replace(/[\u0000-\u001f\[\]<>`*_\\]/g, " ").toWellFormed();
function record(row: unknown): Record<string, unknown> | null { return object(row) && object(row.record) ? row.record : null; }
function factValue(key: FactKey, row: Record<string, unknown>): string {
  if (key === "subindustry") return R.unsupportedSubindustry;
  if (key === "tier") return (R.tiers as Record<string, string>)[String(row.tier)] ?? R.unconfirmed;
  if (key === "industry") return text(row.industry) ?? (row.industryId ? R.unreadableIndustry : R.missing);
  if (key === "employeeCount") return Number.isSafeInteger(row.employeeCount) && Number(row.employeeCount) >= 0 ? R.headcount(Number(row.employeeCount)) : R.missing;
  return text(row[key]) ?? R.missing;
}
function combineSources(pages: QueryResult[]): TaskSource[] {
  const sources = new Map<string, TaskSource>();
  for (const source of pages.flatMap(page => page.sources)) {
    const key = `${source.kind}:${source.id}`, previous = sources.get(key);
    if (previous && previous.version !== source.version) throw Error("source_changed");
    sources.set(key, source);
  }
  return [...sources.values()];
}

/** Uses the registered, authorized domain query, never storage or a model.
 * The caller still verifies the task and every returned source before delivery. */
export async function readAccountFacts(plan: AccountFactsPlan, query: Query) {
  const lookup = await query({ kind: "account", query: plan.accountNo ?? plan.name, limit: 20, fields: ["id", "name", "accountNo"] });
  const candidates = lookup.records.map(record).filter(row => row && UUID.test(String(row.id)) &&
    (!plan.accountNo || row.accountNo === plan.accountNo) && (!plan.name || row.name === plan.name));
  const sources = combineSources([lookup]);
  const subject = display(plan.name ?? plan.accountNo!);
  if (!candidates.length && !lookup.limited) return { answer: `${R.missingCustomer(subject)}\n\n[${R.list}](/account)`, sources };
  if (candidates.length !== 1 || lookup.limited) return {
    answer: `${R.selectCustomer(lookup.limited)}\n\n${candidates.map(row => `- [${R.identity(display(String(row!.name)), display(String(row!.accountNo)))}](/account/${row!.id})`).join("\n")}\n\n[${R.list}](/account)`, sources,
  };
  const selected = candidates[0]!;
  const fields = [...new Set(["name", "accountNo", ...FACTS.filter(fact => plan.facts.includes(fact.key)).flatMap(fact => [...fact.fields])])];
  const detail = await query({ kind: "account", id: selected.id, fields });
  const combined = combineSources([lookup, detail]);
  const row = record(detail.records[0]);
  if (!row || detail.records.length !== 1 || detail.limited || !detail.sources.some(source => source.kind === "account" && source.id === selected.id)) {
    return { answer: `${R.unreadableCustomer(subject)}\n\n[${R.open}](/account/${selected.id})`, sources: combined };
  }
  if (row.name !== selected.name || row.accountNo !== selected.accountNo) throw Error("source_changed");
  const detailRow = detail.records[0] as Record<string, unknown>;
  const truncated = Array.isArray(detailRow.truncatedPaths) ? detailRow.truncatedPaths : [];
  const lines = plan.facts.map(key => {
    const fact = FACTS.find(fact => fact.key === key)!;
    const incomplete = fact.fields.some(field => !Object.hasOwn(row, field) || truncated.includes(field));
    return R.factLine(fact.label, incomplete ? R.incomplete : display(factValue(key, row)));
  });
  return { answer: `${R.customerHeader(display(String(row.name)), display(String(row.accountNo)))}\n\n${lines.join("\n")}\n\n[${R.open}](/account/${selected.id})`, sources: combined };
}

export function accountFactsResult(answer: string): TurnResult {
  return { answer, proposals: [], invocations: [], proposalOnlyCapabilities: [], toolRounds: 0, truncated: false, totalTokens: 0, modelCodes: [], readEvidence: [] };
}
