import { createHash } from "node:crypto";
import { can } from "../../authz/decide";
import { listAccounts } from "../account/service";
import { listPipeline } from "../pipeline/service";
import type { OpportunityRecord } from "../pipeline/store";
import { readStageDefinitions } from "../pipeline/stage-read-service";
import type { LookupInput, LookupRecord } from "./lib/basic-lookup";
import type { CompareItem, CompareRecord, OpportunityComparison } from "./lib/opportunity-compare";
import { UUID } from "./lib/task-contract";
import { readRelatedLookup, validRelatedLookupInput, type RelatedLookupContext } from "./related-lookup-service";
import type { LookupReply } from "./basic-lookup-service";

function compareInput(value: unknown): LookupInput | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const i = value as LookupInput;
  if (Object.keys(i).some(k => !["kind", "mode", "term", "id", "selections", "offset", "version", "section", "recordId", "textOffset"].includes(k)) ||
    i.kind !== "opportunity" || i.mode !== "compare" || typeof i.term !== "string" || !i.term.trim() || i.term.length > 200 ||
    i.id !== undefined && (typeof i.id !== "string" || !UUID.test(i.id))) return null;
  if (i.selections !== undefined) {
    if (!Array.isArray(i.selections) || i.selections.length < (i.section ? 1 : 2) || i.selections.length > 4 || !validRelatedLookupInput(i)) return null;
    for (const s of i.selections) if (!s || typeof s !== "object" || Array.isArray(s) || Object.keys(s).some(k => !["term", "id"].includes(k)) || typeof s.term !== "string" || !s.term.trim() || s.term.length > 200 || s.id !== undefined && (typeof s.id !== "string" || !UUID.test(s.id))) return null;
  } else if (i.section !== undefined || i.recordId !== undefined || i.textOffset !== undefined ||
    i.offset !== undefined && (!Number.isSafeInteger(i.offset) || i.offset < 0 || i.offset > 10_000_000) ||
    i.version !== undefined && (typeof i.version !== "string" || !/^[a-f0-9]{64}$/.test(i.version)) || (i.offset ?? 0) > 0 && !i.version) return null;
  return i;
}
function exact(raw: string, kind: "account" | "opportunity") {
  const term = raw.trim();
  if (UUID.test(term)) return { id: term.toLowerCase() };
  if ((kind === "account" ? /^ACC-\d{4,12}$/i : /^OPP-(?:\d{4}-)?\d{4,12}$/i).test(term)) return kind === "account" ? { accountNo: term.toUpperCase() } : { opportunityNo: term.toUpperCase() };
  return { name: term };
}

/** One explicit customer and at most four exact deals. No model, task snapshot,
 * portfolio analysis or business write; original scoped adapters stay in charge. */
export async function readOpportunityComparison(ctx: RelatedLookupContext, value: unknown): Promise<LookupReply> {
  const input = compareInput(value);
  if (!input) return { ok: false, error: "invalid_input" };
  if (ctx.entitlement.workspace_id !== ctx.workspaceId || !["copilot.ask", "account.view", "pipeline.view"].every(p => can(ctx.holder, ctx.entitlement, p as "copilot.ask" | "account.view" | "pipeline.view", "data").allowed)) return { ok: false, error: "denied" };
  const page: OpportunityComparison = { state: "parent_missing", rows: [], items: [], offset: 0, nextOffset: null };
  const reply = (): LookupReply => ({ ok: true, result: { state: "comparison", kind: "opportunity", comparison: page, readAt: new Date().toISOString() } });
  try {
    const termFilter = exact(input.term, "account");
    // A selected id never replaces a different id already supplied as the term.
    if ("id" in termFilter && input.id && termFilter.id !== input.id.toLowerCase()) return reply();
    const accounts = await listAccounts({ ...ctx, store: ctx.accounts }, { ...termFilter, ...(input.id ? { id: input.id.toLowerCase() } : {}) });
    if (!accounts.ok) return { ok: false, error: "denied" };
    const identity = (a: typeof accounts.value[number]): LookupRecord => ({ id: a.id, name: a.name, number: a.accountNo, href: `/account/${a.id}` });
    if (!accounts.value.length) return reply();
    if (accounts.value.length > 1) { page.state = "choose_parent"; page.candidates = accounts.value.slice(0, 20).map(identity); page.moreCandidates = accounts.value.length > 20; return reply(); }
    page.parent = identity(accounts.value[0]!);
    const selected = input.selections;
    const readDeals = (filter: Parameters<typeof listPipeline>[1]) => listPipeline({ ...ctx, store: ctx.pipeline }, { ...filter, accountId: page.parent!.id, includeClosed: true });
    const catalog = () => readStageDefinitions({ ...ctx, store: ctx.pipeline }).catch(() => null);
    const sources = selected ? await Promise.allSettled(selected.map(s => {
      const filter = exact(s.term, "opportunity");
      if ("id" in filter && s.id && filter.id !== s.id.toLowerCase()) return Promise.resolve({ ok: true as const, value: [] as OpportunityRecord[] });
      return readDeals({ ...filter, ...(s.id ? { id: s.id.toLowerCase() } : {}) });
    })) : [await Promise.resolve(readDeals({})).then(value => ({ status: "fulfilled" as const, value }))];
    const hasRows = sources.some(r => r.status === "fulfilled" && r.value.ok && r.value.value.length > 0);
    const stages = selected && !input.section && hasRows ? await catalog() : null;
    const project = (row: OpportunityRecord): CompareRecord => ({ id: row.id, name: row.name, number: row.opportunityNo, href: `/pipeline/${row.id}`,
      status: row.status, stage: stages?.ok ? stages.value.find(s => s.stageCode === row.stage)?.name ?? null : null,
      amount: row.amount?.amount ?? null, currency: row.amount?.currency ?? row.currency, probability: row.probability,
      expectedCloseAt: row.expectedCloseAt?.toISOString().slice(0, 10) ?? null, requirement: row.requirement?.slice(0, 1600) || null,
      ...(row.requirement.length > 1600 ? { requirementTruncated: true } : {}) });
    if (!selected) {
      const result = sources[0]!;
      if (result.status !== "fulfilled" || !result.value.ok) return { ok: false, error: "unavailable" };
      const rows = result.value.value.map(project).sort((a, b) => a.number.localeCompare(b.number) || a.id.localeCompare(b.id));
      const version = createHash("sha256").update(JSON.stringify({ parent: page.parent, rows })).digest("hex"), offset = input.offset ?? 0;
      if (input.version && version !== input.version || offset > 0 && offset >= rows.length) { page.state = "changed"; return reply(); }
      page.state = "select"; page.rows = rows.slice(offset, offset + 10); page.total = rows.length; page.offset = offset;
      page.version = version; page.nextOffset = offset + page.rows.length < rows.length ? offset + page.rows.length : null; return reply();
    }
    page.state = "available";
    const seen = new Set<string>();
    page.items = await Promise.all(selected.map(async (selection, index): Promise<CompareItem> => {
      const source = sources[index]!, base = { selection };
      if (source.status !== "fulfilled" || !source.value.ok) return { ...base, state: "unavailable" };
      const rows = source.value.value;
      if (!rows.length) return { ...base, state: "missing" };
      if (rows.length > 1) return { ...base, state: "choose", candidates: rows.slice(0, 20).map(project), more: rows.length > 20 };
      const row = rows[0]!;
      if (seen.has(row.id)) return { ...base, state: "duplicate" };
      seen.add(row.id);
      return { ...base, state: "found", record: project(row), ...(input.section ? { related: await readRelatedLookup(ctx, { kind: "opportunity", term: row.opportunityNo, id: row.id, section: input.section,
        ...(input.offset !== undefined ? { offset: input.offset } : {}), ...(input.recordId ? { recordId: input.recordId } : {}), ...(input.textOffset !== undefined ? { textOffset: input.textOffset } : {}), ...(input.version ? { version: input.version } : {}) }, row) } : {}) };
    }));
    return reply();
  } catch { return { ok: false, error: "unavailable" }; }
}
