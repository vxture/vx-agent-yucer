import { can } from "../../authz/decide";
import { listLeads, listSignals, type SignalContext } from "../signal/service";
import type { LeadRecord, SignalRecord, SignalStore } from "../signal/store";
import { signalText } from "../signal/lib/intelligence";
import { UUID } from "./lib/task-contract";
import type { LookupReply } from "./basic-lookup-service";
import type { LookupInput, LookupRecord, LookupResult } from "./lib/basic-lookup";
import { DEMAND_LOOKUP_TERM_LIMIT, isDemandLookupKind } from "./lib/demand-lookup";

export interface DemandLookupContext { signalStore?: () => SignalStore }
type Context = Omit<SignalContext, "store"> & DemandLookupContext;
type Fields = Extract<LookupResult, { state: "found" }>["fields"];
const identity = (row: LeadRecord | SignalRecord): LookupRecord => "leadNo" in row
  ? { id: row.id, name: row.companyName, number: row.leadNo, href: `/lead?focus=${encodeURIComponent(row.id)}` }
  : { id: row.id, name: row.subject, number: "", evidence: { source: row.source, detectedAt: row.detectedAt.toISOString() }, href: `/signal?focus=${encodeURIComponent(row.id)}` };
const text = (key: Fields[number]["key"], value: string | null | undefined): Fields[number] => ({ key,
  value: value ? value.slice(0, 1600) : null, ...(value && value.length > 1600 ? { truncated: true } : {}) });

/** One original scoped domain read. No discovery, enrichment, scoring, model,
 * task/history/context loading or conversion/write. Evidence stays evidence. */
export async function readDemandLookup(ctx: Context, value: unknown): Promise<LookupReply> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return { ok: false, error: "invalid_input" };
  const input = value as LookupInput;
  if (!isDemandLookupKind(input.kind) || Object.keys(input).some(key => !["kind", "term", "id"].includes(key)) ||
    typeof input.term !== "string" || !input.term.trim() || input.term.length > DEMAND_LOOKUP_TERM_LIMIT ||
    input.id !== undefined && (typeof input.id !== "string" || !UUID.test(input.id))) return { ok: false, error: "invalid_input" };
  if (ctx.entitlement.workspace_id !== ctx.workspaceId || !can(ctx.holder, ctx.entitlement, "copilot.ask", "data").allowed) return { ok: false, error: "denied" };
  const kind = input.kind, raw = input.term.trim();
  const term = kind === "lead" && /^LEAD-\d{4,12}$/i.test(raw) ? raw.toUpperCase() : kind === "signal" && UUID.test(raw) ? raw.toLowerCase() : raw;
  const filter = { term, ...(input.id ? { id: input.id.toLowerCase() } : {}) };
  try {
    if (!ctx.signalStore) return { ok: false, error: "unavailable" };
    const source = { ...ctx, store: ctx.signalStore() };
    const selected = kind === "lead" ? await listLeads(source, filter) : await listSignals(source, filter);
    if (!selected.ok) return { ok: false, error: "denied" };
    if (!selected.value.length) return { ok: true, result: { state: "missing", kind } };
    if (selected.value.length > 1) return { ok: true, result: { state: "choose", kind, candidates: selected.value.slice(0, 20).map(identity), more: selected.value.length > 20 } };
    const row = selected.value[0]!;
    const payload = "payload" in row && row.payload && typeof row.payload === "object" && !Array.isArray(row.payload) ? row.payload : {};
    const fields: Fields = "leadNo" in row ? [
      text("companyName", row.companyName), text("leadSubject", row.subject), text("contactName", row.contactName),
      { key: "leadStatus", value: row.status }, text("leadSummary", row.summary),
      { key: "leadOrigin", value: row.signalId && row.campaignId ? "signal_campaign" : row.signalId ? "signal" : row.campaignId ? "campaign" : "manual" },
      { key: "storedScore", value: row.score }, text("nextFollowUpOn", row.nextFollowUpOn),
      { key: "createdAt", value: row.createdAt.toISOString() },
    ] : [
      { key: "signalStatus", value: row.status }, { key: "signalType", value: row.signalType },
      text("signalSource", row.source), text("sourceRef", row.sourceRef),
      { key: "detectedAt", value: row.detectedAt.toISOString() }, { key: "storedScore", value: row.score },
      text("companyName", signalText(payload, "company_name", "companyName")),
      text("evidenceSummary", signalText(payload, "summary", "abstract", "description", "brief")),
    ];
    return { ok: true, result: { state: "found", kind, record: identity(row), fields, readAt: new Date().toISOString() } };
  } catch { return { ok: false, error: "unavailable" }; }
}
