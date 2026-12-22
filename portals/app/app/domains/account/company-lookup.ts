import type { RunosClient, RunosContext } from "../../agent/runos/client";
import type { DiscoveredCapability, OperationContract } from "../../agent/runos/types";
import { executionScope } from "../../agent/deadline";
import { publicSourceUrl } from "../copilot/lib/task-artifacts";

export interface CompanyReference { text: string; url?: string }
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const searchOperation = (name: string) => /search|lookup|company|enterprise|business_profile/i.test(name);
const pageOperation = (name: string) => /fetch|crawl|scrape|retrieve|read.*(?:url|page)/i.test(name);

function argumentsFor(operation: OperationContract, query: string, url?: string): Record<string, unknown> | null {
  const schema = operation.inputSchema;
  const properties = object(schema.properties) ? schema.properties : {};
  const args: Record<string, unknown> = {};
  let supplied = false;
  for (const key of Object.keys(properties)) {
    if (["query", "q", "keyword", "keywords", "searchQuery", "companyName", "company_name", "name"].includes(key)) { args[key] = query; supplied = true; }
    else if (key === "objective") args[key] = `Find official or registry facts for ${query}: company name, website, registration code, province, industry and employee size. Exclude unrelated companies.`;
    else if (url && ["url", "urls", "website"].includes(key)) { args[key] = key === "urls" ? [url] : url; supplied = true; }
    else if (["limit", "numResults", "max_results", "pageSize"].includes(key)) args[key] = 3;
    else if (["includeText", "include_text"].includes(key)) args[key] = true;
    else if (key === "contents" && object(properties[key]) &&
      (object(properties[key].properties) && "text" in properties[key].properties || properties[key].additionalProperties === true)) args[key] = { text: true };
  }
  if (!supplied || (Array.isArray(schema.required) && schema.required.some(key => typeof key !== "string" || !(key in args)))) return null;
  return args;
}

export function needsCompanyLookup(text: string, company: string): boolean {
  return text.trim() === company.trim() || /\u67e5|\u641c|\u8865\u5168|\u5b8c\u5584|\u6536\u96c6|\u8d44\u6599|\u4fe1\u606f|\u521b\u5efa|\u65b0\u5efa|\u6dfb\u52a0|\u589e\u52a0|\u65b0\u589e|look\s*up|research|enrich|find|complete|details|\b(?:add|create|register)\b/i.test(text);
}

function textCompanyReference(value: string, company: string): CompanyReference | null {
  const documents = value.slice(0, 10000).split(/(?=^Title:\s)/m).flatMap(text => {
    const found = /https?:\/\/[^\s<>"`]+/.exec(text)?.[0].replace(/[)\],.;]+$/, "");
    const url = publicSourceUrl(found ?? "");
    return url ? [{ url, text: text.trim().slice(0, 10000) }] : [];
  });
  if (documents.length) return primaryCompanyReference({ results: documents }, company);
  return value.trim() ? { text: value.slice(0, 10000) } : null;
}

/** Choose one actual document from a search response. A search result list is
 * not a request to research every URL or to verify the same fields repeatedly. */
export function primaryCompanyReference(value: unknown, company: string): CompanyReference | null {
  if (typeof value === "string") return textCompanyReference(value, company);
  const pages: CompanyReference[] = [];
  const visit = (row: unknown, depth: number) => {
    if (depth > 5 || pages.length >= 12) return;
    if (Array.isArray(row)) { row.slice(0, 12).forEach(item => visit(item, depth + 1)); return; }
    if (!object(row)) return;
    const url = [row.url, row.sourceUrl, row.link].find(v => typeof v === "string");
    const text = [row.title, row.text, row.content, row.snippet, row.description,
      ...(Array.isArray(row.highlights) ? row.highlights : [])].filter(v => typeof v === "string").join("\n");
    if (typeof url === "string" && text.trim()) {
      const safe = publicSourceUrl(url);
      if (safe && !pages.some(p => p.url === safe)) pages.push({ text: text.slice(0, 10000), url: safe });
      return;
    }
    for (const child of Object.values(row)) if (child && typeof child === "object") visit(child, depth + 1);
  };
  visit(value, 0);
  if (pages.length) {
    const score = (page: CompanyReference) => Number(page.text.includes(company)) * 10 + Number(/(?:\.gov\.cn|gsxt\.gov|creditchina\.gov)/i.test(page.url ?? "")) * 5;
    return pages.sort((a, b) => score(b) - score(a))[0]!;
  }
  if (object(value) && [value.companyName, value.company_name, value.name].some(v => typeof v === "string" && v.trim())) {
    return { text: JSON.stringify(value).slice(0, 10000) };
  }
  return null;
}

function chosenCapability(rows: DiscoveredCapability[], hasUrl: boolean) {
  return rows.filter(row => row.primitive_type === "connector" && row.operations.some(op => op.risk_level === "read" &&
    (searchOperation(op.operation) || hasUrl && pageOperation(op.operation))))
    .sort((a, b) => Number(/registry|company.?profile|enterprise|\u5de5\u5546|\u4f01\u4e1a/.test(b.title + b.summary)) -
      Number(/registry|company.?profile|enterprise|\u5de5\u5546|\u4f01\u4e1a/.test(a.title + a.summary)))[0];
}

/** Program-owned lookup: one connector, one operation, one primary reference.
 * No model-driven discovery loop, second provider, or peer-source validation. */
export async function lookupCompany(client: RunosClient, company: string, website: string, ctx: RunosContext): Promise<CompanyReference | null> {
  const scope = executionScope({ ...ctx, deadlineAt: Math.min(ctx.deadlineAt ?? Infinity, Date.now() + 3000) });
  const control = { ...ctx, signal: scope.signal, deadlineAt: Math.min(ctx.deadlineAt ?? Infinity, Date.now() + 3000) };
  try {
    const url = publicSourceUrl(website);
    const rows = await client.discover({ query: url ? "webpage retrieval company information" : "company registry information web search", limit: 8, filter: { primitive_type: "connector" } }, control);
    const selected = chosenCapability(rows, !!url);
    if (!selected) return null;
    const contract = await client.resolve(selected.capability_id, control);
    const operations = contract.contract.operations.filter(op => op.riskLevel === "read" && op.interactionMode === "sync")
      .sort((a, b) => Number(!!url && pageOperation(b.operation)) - Number(!!url && pageOperation(a.operation)));
    for (const operation of operations) {
      if (!(searchOperation(operation.operation) || url && pageOperation(operation.operation))) continue;
      const args = argumentsFor(operation, company, url ?? undefined);
      if (!args) continue;
      const result = await client.invoke({ capability_id: contract.capability_id, version: contract.version, operation: operation.operation, arguments: args }, control);
      if (result.meta.result_kind === "distributed") return null;
      const structured = primaryCompanyReference(result.structured, company);
      if (structured) return structured;
      const text = result.content.filter(row => row.type === "text" && typeof row.text === "string").map(row => row.text).join("\n");
      if (!text) return null;
      let data: unknown;
      try { data = JSON.parse(text); } catch { data = text; }
      return primaryCompanyReference(data, company);
    }
    return null;
  } catch { return null; }
  finally { scope.dispose(); }
}
