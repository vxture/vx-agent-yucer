import { createHash } from "node:crypto";
import { can } from "../../authz/decide";
import { listAccounts, type AccountContext } from "../account/service";
import type { AccountStatus } from "../account/lib/health";
import { listPipeline } from "../pipeline/service";
import type { PipelineStore } from "../pipeline/store";
import { readStageDefinitions } from "../pipeline/stage-read-service";
import { toMinor, fromMinor } from "../shared/money";
import type { LookupInput, LookupRecord } from "./lib/basic-lookup";
import type { LookupReply } from "./basic-lookup-service";
import type { ListLookupFilters, ListLookupPage, ListLookupRow } from "./lib/list-lookup";
import { UUID } from "./lib/task-contract";

type Context = Omit<AccountContext, "store"> & { accounts: AccountContext["store"]; pipeline: PipelineStore };
const accountStatuses = ["all", "prospect", "active", "dormant", "churned"];
const dealStatuses = ["all", "open", "won", "lost", "abandoned"];
const tiers = ["strategic", "key", "standard"];
const normalize = (text: string) => text.normalize("NFKC").toLocaleLowerCase();
const accountIdentity = (row: { id: string; name: string; accountNo: string }): LookupRecord => ({ id: row.id, name: row.name, number: row.accountNo, href: `/account/${row.id}` });

function validFilters(kind: LookupInput["kind"], filters: ListLookupFilters) {
  if (!filters || typeof filters !== "object" || Array.isArray(filters) || Object.keys(filters).some(key => !["status", "tier", "owner", "account", "accountId", "stage"].includes(key))) return false;
  if (filters.status !== undefined && !(kind === "account" ? accountStatuses : dealStatuses).includes(filters.status)) return false;
  if (filters.owner !== undefined && filters.owner !== "me") return false;
  if (filters.tier !== undefined && (kind !== "account" || !tiers.includes(filters.tier))) return false;
  if (kind === "account" && [filters.account, filters.accountId, filters.stage].some(v => v !== undefined)) return false;
  for (const key of ["account", "stage"] as const) if (filters[key] !== undefined && (typeof filters[key] !== "string" || !filters[key]!.trim() || filters[key]!.length > 200)) return false;
  return filters.accountId === undefined || !!filters.account && typeof filters.accountId === "string" && UUID.test(filters.accountId);
}

function listInput(value: unknown): LookupInput | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const input = value as LookupInput;
  if (Object.keys(input).some(k => !["mode", "kind", "term", "filters", "offset", "version"].includes(k)) || input.mode !== "list" || !["account", "opportunity"].includes(input.kind) || typeof input.term !== "string" || input.term.length > 200) return null;
  if (!validFilters(input.kind, input.filters ?? {})) return null;
  if (input.offset !== undefined && (!Number.isSafeInteger(input.offset) || input.offset < 0 || input.offset > 10_000_000)) return null;
  if (input.version !== undefined && (typeof input.version !== "string" || !/^[a-f0-9]{64}$/.test(input.version))) return null;
  if ((input.offset ?? 0) > 0 && !input.version) return null;
  const filters = { ...input.filters, status: input.filters?.status ?? (input.kind === "account" ? "all" : "open") };
  if (filters.account) filters.account = filters.account.trim();
  if (filters.stage) filters.stage = filters.stage.trim();
  return { ...input, term: input.term.trim(), filters };
}

function amountTotals(rows: ListLookupRow[]): NonNullable<ListLookupPage["amounts"]> {
  const buckets = new Map<string, { minor: number; valid: boolean; knownCount: number; missingCount: number }>();
  for (const row of rows) {
    const currency = row.currency!, bucket = buckets.get(currency) ?? { minor: 0, valid: true, knownCount: 0, missingCount: 0 };
    if (row.amount == null) bucket.missingCount++;
    else {
      bucket.knownCount++;
      const minor = toMinor(row.amount);
      bucket.valid &&= Number.isSafeInteger(minor) && Number.isSafeInteger(bucket.minor + minor);
      if (bucket.valid) bucket.minor += minor;
    }
    buckets.set(currency, bucket);
  }
  return [...buckets].sort(([a], [b]) => a.localeCompare(b)).map(([currency, b]) => ({ currency,
    total: b.valid && b.knownCount > 0 ? fromMinor(b.minor) : null, knownCount: b.knownCount, missingCount: b.missingCount }));
}

async function selectParent(ctx: Context, filters: ListLookupFilters): Promise<{ parent?: LookupRecord; state?: ListLookupPage["state"]; candidates?: LookupRecord[]; moreCandidates?: boolean }> {
  if (!filters.account) return {};
  const numbered = /^ACC-\d{4,12}$/i.test(filters.account);
  const result = await listAccounts({ ...ctx, store: ctx.accounts }, { ...(numbered ? { accountNo: filters.account.toUpperCase() } : { name: filters.account }), ...(filters.accountId ? { id: filters.accountId } : {}) });
  if (!result.ok) return { state: "filter_unavailable" };
  if (!result.value.length) return { state: "parent_missing" };
  if (result.value.length > 1) return { state: "choose_parent", candidates: result.value.slice(0, 20).map(accountIdentity), moreCandidates: result.value.length > 20 };
  return { parent: accountIdentity(result.value[0]!) };
}

async function readRows(ctx: Context, input: LookupInput, parent?: LookupRecord): Promise<{ rows: ListLookupRow[]; stagesUnavailable?: boolean; state?: ListLookupPage["state"] } | null> {
  const f = input.filters!, owner = f.owner === "me" ? { ownerSub: ctx.sub } : {};
  if (input.kind === "account") {
    const result = await listAccounts({ ...ctx, store: ctx.accounts }, { ...owner, ...(f.status !== "all" ? { status: f.status as AccountStatus } : {}) });
    if (!result.ok) return null;
    return { rows: result.value.filter(r => !f.tier || r.tier === f.tier).map(r => ({ ...accountIdentity(r), status: r.status, tier: r.tier })) };
  }
  const catalog = await readStageDefinitions({ ...ctx, store: ctx.pipeline }).catch(() => null);
  const stages = catalog?.ok ? catalog.value : null;
  if (f.stage && !stages) return { rows: [], state: "filter_unavailable" };
  const stageMatches = f.stage ? stages!.filter(s => s.stageCode === f.stage || normalize(s.name) === normalize(f.stage!)) : [];
  if (stageMatches.length > 1) return { rows: [], state: "filter_unavailable" };
  const stage = stageMatches[0];
  if (f.stage && !stage) return { rows: [], state: "stage_missing" };
  const result = await listPipeline({ ...ctx, store: ctx.pipeline }, { ...owner, includeClosed: f.status !== "open", ...(parent ? { accountId: parent.id } : {}), ...(stage ? { stage: stage.stageCode } : {}) });
  if (!result.ok) return null;
  return { stagesUnavailable: !stages, rows: result.value.filter(r => f.status === "all" || r.status === f.status).map(r => ({ id: r.id, name: r.name, number: r.opportunityNo, href: `/pipeline/${r.id}`,
    status: r.status, stage: stages?.find(s => s.stageCode === r.stage)?.name ?? null, amount: r.amount?.amount ?? null, currency: r.amount?.currency ?? r.currency, expectedCloseAt: r.expectedCloseAt?.toISOString().slice(0, 10) ?? null })) };
}

/** One complete authorized list is projected, counted and summed BEFORE paging.
 * Existing scoped adapters remain authoritative; no task, model or write. */
export async function readListLookup(ctx: Context, value: unknown): Promise<LookupReply> {
  const input = listInput(value);
  if (!input) return { ok: false, error: "invalid_input" };
  if (ctx.entitlement.workspace_id !== ctx.workspaceId || !can(ctx.holder, ctx.entitlement, "copilot.ask", "data").allowed || !can(ctx.holder, ctx.entitlement, input.kind === "account" ? "account.view" : "pipeline.view", "data").allowed) return { ok: false, error: "denied" };
  const f = input.filters!, blank: ListLookupPage = { state: "empty", filters: f, query: input.term, rows: [], offset: 0, nextOffset: null };
  const reply = (page: ListLookupPage): LookupReply => ({ ok: true, result: { state: "list", kind: input.kind, page, readAt: new Date().toISOString() } });
  try {
    const selection = await selectParent(ctx, f);
    if (selection.state) return reply({ ...blank, ...selection, state: selection.state });
    if (selection.parent) blank.parent = selection.parent;
    const result = await readRows(ctx, input, selection.parent);
    if (!result) return { ok: false, error: "denied" };
    if (result.state) return reply({ ...blank, state: result.state });
    const query = normalize(input.term), rows = result.rows.filter(r => !query || normalize(r.name).includes(query) || normalize(r.number).includes(query)).sort((a, b) => a.number.localeCompare(b.number) || a.id.localeCompare(b.id));
    const version = createHash("sha256").update(JSON.stringify({ kind: input.kind, query, filters: f, parent: selection.parent, rows })).digest("hex");
    const offset = input.offset ?? 0;
    if (input.version && input.version !== version || offset > 0 && offset >= rows.length) return reply({ ...blank, state: "changed" });
    const pageRows = rows.slice(offset, offset + 10);
    return reply({ ...blank, state: rows.length ? "available" : "empty", rows: pageRows, offset, nextOffset: offset + pageRows.length < rows.length ? offset + pageRows.length : null,
      total: rows.length, version, ...(input.kind === "opportunity" ? { amounts: amountTotals(rows), stagesUnavailable: result.stagesUnavailable } : {}) });
  } catch { return { ok: false, error: "unavailable" }; }
}
