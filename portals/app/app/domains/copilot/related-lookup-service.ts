import { createHash } from "node:crypto";
import { can } from "../../authz/decide";
import type { AccountContext } from "../account/service";
import type { AccountRecord } from "../account/store";
import type { OpportunityRecord, PipelineStore } from "../pipeline/store";
import type { FieldStore } from "../account/field-store";
import { listInteractions, listCommitments } from "../account/field-service";
import type { LookupInput, LookupRecord } from "./lib/basic-lookup";
import { isRelatedLookupSection, type RelatedField, type RelatedLookupPage, type RelatedRow } from "./lib/related-lookup";

export interface RelatedLookupContext extends Omit<AccountContext, "store"> {
  accounts: AccountContext["store"];
  pipeline: PipelineStore;
  field?: () => FieldStore;
}
type FullRow = Omit<RelatedRow, "text"> & { rawText?: string };
type Parent = AccountRecord | OpportunityRecord;
const allowed = (ctx: RelatedLookupContext, permission: Parameters<typeof can>[2]) => can(ctx.holder, ctx.entitlement, permission, "data").allowed;
const identity = (deal: OpportunityRecord): LookupRecord => ({ id: deal.id, name: deal.name, number: deal.opportunityNo, href: `/pipeline/${deal.id}` });
const fields = (data: Partial<Record<RelatedField, string | number | boolean | null>>): RelatedRow["fields"] => Object.entries(data).map(([key, value]) => ({ key: key as RelatedField, value }));

export function validRelatedLookupInput(input: LookupInput) {
  const extras = ["offset", "recordId", "textOffset", "version"] as const;
  if (input.section === undefined) return extras.every(key => input[key] === undefined);
  if (!isRelatedLookupSection(input.section)) return false;
  for (const key of ["offset", "textOffset"] as const) if (input[key] !== undefined && (!Number.isSafeInteger(input[key]) || input[key]! < 0 || input[key]! > 10_000_000)) return false;
  if (input.recordId !== undefined && (typeof input.recordId !== "string" || !/^[A-Za-z0-9][A-Za-z0-9:_.-]{0,159}$/.test(input.recordId))) return false;
  if (input.textOffset !== undefined && !input.recordId) return false;
  if (input.version !== undefined && (typeof input.version !== "string" || !/^[a-f0-9]{64}$/.test(input.version))) return false;
  return !((input.offset ?? 0) > 0 || (input.textOffset ?? 0) > 0) || !!input.version;
}

/** The parent has already passed the fresh, exact scoped lookup. Only the
 * requested section is read; no task graph, history prompt, model or write. */
export async function readRelatedLookup(ctx: RelatedLookupContext, input: LookupInput, parent: Parent): Promise<RelatedLookupPage> {
  const section = input.section!, accountId = "accountNo" in parent ? parent.id : parent.accountId;
  const scope = section === "contacts" && input.kind === "opportunity" ? "customer_roster" : input.kind === "account" ? "customer" : "opportunity";
  const empty = (state: RelatedLookupPage["state"]): RelatedLookupPage => ({ section, state, scope, rows: [], offset: 0, nextOffset: null });
  if (!allowed(ctx, "account.view") || section === "buying_roles" && !allowed(ctx, "account.graph.view") || section === "competition" && !allowed(ctx, "pipeline.view")) return empty("denied");
  try {
    if ("accountId" in parent && !await ctx.accounts.getAccount(ctx.workspaceId, accountId)) return empty("denied");
    let dealPromise: Promise<OpportunityRecord[]> | undefined;
    // One cached read also serves the original interaction service's complete
    // source-closure check. The underlying member-scoped store remains in charge.
    const allDeals = () => dealPromise ??= allowed(ctx, "pipeline.view") ? ctx.pipeline.listOpportunities(ctx.workspaceId, { includeClosed: true }) : Promise.resolve([]);
    const relatedDeals = async () => {
      // Only raw interaction source closure needs the full authorized deal set.
      // Other sections select their exact parent in the existing scoped adapter.
      const deals = section === "interactions" ? await allDeals() : allowed(ctx, "pipeline.view")
        ? await ctx.pipeline.listOpportunities(ctx.workspaceId, { includeClosed: true, accountId, ...(input.kind === "opportunity" ? { id: parent.id } : {}) }) : [];
      return deals.filter(d => d.accountId === accountId && (input.kind === "account" || d.id === parent.id));
    };
    const source = (kind: RelatedRow["source"]["kind"], id: string, deal?: OpportunityRecord): RelatedRow["source"] => ({ kind, id, accountId,
      ...(deal ? { opportunity: identity(deal) } : {}), href: kind === "contact" ? `/contact/${id}?account=${accountId}` : deal ? `/pipeline/${deal.id}` : `/account/${accountId}` });
    let rows: FullRow[], namesUnavailable = false;
    if (section === "contacts") {
      rows = (await ctx.accounts.listContacts(ctx.workspaceId, accountId)).filter(c => c.accountId === accountId && c.workspaceId === ctx.workspaceId).map(c => ({ id: c.id, title: c.name,
        fields: fields({ title: c.title, department: c.department, email: c.email, mobile: c.mobile, wechat: c.wechat, status: c.status }), source: source("contact", c.id) }));
    } else if (section === "interactions" || section === "commitments") {
      if (!ctx.field) return empty("unavailable");
      const field = ctx.field(), deals = await relatedDeals(), visibleIds = new Set(deals.map(d => d.id));
      const filter = { accountId, ...(input.kind === "opportunity" ? { opportunityId: parent.id } : {}) };
      const pipeline = new Proxy(ctx.pipeline, { get: (target, key, receiver) => key === "listOpportunities" ? allDeals : Reflect.get(target, key, receiver) });
      const context = { workspaceId: ctx.workspaceId, sub: ctx.sub, holder: ctx.holder, entitlement: ctx.entitlement, store: field, pipelineStore: pipeline };
      if (section === "interactions") {
        const result = await listInteractions(context, filter);
        if (!result.ok) return empty("denied");
        // Formal multi-opportunity visit text is filtered by the original service
        // and its scope-closure-aware store before it reaches this projection.
        rows = result.value.filter(r => r.workspaceId === ctx.workspaceId && r.accountId === accountId && (!r.opportunityId || visibleIds.has(r.opportunityId))).map(r => ({ id: r.id, title: r.subject ?? "", rawText: r.rawNote,
          fields: fields({ occurredAt: r.occurredAt.toISOString(), channel: r.channel, direction: r.direction, correction: r.correctsInteractionId !== null }), source: source("interaction", r.id, deals.find(d => d.id === r.opportunityId)) }));
      } else {
        const result = await listCommitments(context, filter);
        if (!result.ok) return empty("denied");
        rows = result.value.filter(r => r.workspaceId === ctx.workspaceId && r.accountId === accountId && (input.kind === "opportunity" ? r.opportunityId === parent.id : !r.opportunityId || visibleIds.has(r.opportunityId))).map(r => ({ id: r.id, title: "", rawText: r.statement,
          fields: fields({ status: r.status, direction: r.direction, dueAt: r.dueAt.toISOString() }), source: source("commitment", r.id, deals.find(d => d.id === r.opportunityId)) }));
      }
    } else if (section === "buying_roles") {
      const [contacts, deals] = await Promise.all([ctx.accounts.listContacts(ctx.workspaceId, accountId), relatedDeals()]);
      const people = new Map(contacts.filter(c => c.accountId === accountId && c.workspaceId === ctx.workspaceId).map(c => [c.id, c]));
      const [roles, relations] = await Promise.all([deals.length ? ctx.accounts.listOpportunityContactsFor(ctx.workspaceId, deals.map(d => d.id)) : Promise.resolve([]), ctx.accounts.listRelations(ctx.workspaceId, accountId)]);
      const byId = new Map(deals.map(d => [d.id, d]));
      rows = roles.filter(r => r.workspaceId === ctx.workspaceId && byId.has(r.opportunityId) && people.has(r.personId)).map(r => ({ id: r.id, title: people.get(r.personId)!.name,
        fields: fields({ buyingRole: r.buyingRole, stance: r.stance, influence: r.influence, isPrimary: r.isPrimary }), source: source("buying_role", r.id, byId.get(r.opportunityId)) }));
      rows.push(...relations.filter(r => people.has(r.fromContactId) && people.has(r.toContactId)).map(r => ({ id: `relation:${r.fromContactId}:${r.toContactId}:${r.relationType}`,
        title: `${people.get(r.fromContactId)!.name} \u2192 ${people.get(r.toContactId)!.name}`, fields: fields({ relationType: r.relationType }), source: source("relation", r.fromContactId) })));
    } else {
      const deals = await relatedDeals(), byId = new Map(deals.map(d => [d.id, d]));
      if (!deals.length) rows = [];
      else {
        const ids = deals.map(d => d.id);
        const [entries, criteria] = await Promise.all([ctx.pipeline.listCompetitorEntriesFor(ctx.workspaceId, ids), ctx.pipeline.listCriteriaFor(ctx.workspaceId, ids)]);
        const needsNames = [...entries.values()].some(items => items.some(r => r.competitorId !== null));
        const competitors = needsNames ? await ctx.pipeline.listCompetitors(ctx.workspaceId).catch(() => { namesUnavailable = true; return []; }) : [];
        rows = ids.flatMap(id => [...(entries.get(id) ?? []).map(r => ({ id: r.id, title: competitors.find(c => c.id === r.competitorId)?.name ?? "",
          fields: fields({ present: r.present, isIncumbent: r.isIncumbent, onlyUs: r.competitorId === null, occurredAt: r.recordedAt.toISOString() }), source: source("competitor", r.id, byId.get(id)) })),
          ...(criteria.get(id) ?? []).map(r => ({ id: r.id, title: "", rawText: r.statement, fields: fields({ shapedBy: r.shapedBy, fit: r.fit, fitNote: r.fitNote }), source: source("criterion", r.id, byId.get(id)) }))]);
      }
    }
    // A stable section revision prevents concatenating pages/parts from changed
    // sources. Counts include only currently authorized rows, never hidden ones.
    if (section !== "contacts") rows.sort((a, b) => {
      const key = section === "commitments" ? "dueAt" : "occurredAt";
      const aDate = String(a.fields.find(f => f.key === key)?.value ?? ""), bDate = String(b.fields.find(f => f.key === key)?.value ?? "");
      const dateOrder = section === "commitments" ? aDate.localeCompare(bDate) : bDate.localeCompare(aDate);
      return dateOrder || a.id.localeCompare(b.id);
    });
    const version = createHash("sha256").update(JSON.stringify({ parent: parent.id, section, rows })).digest("hex");
    if (input.version && input.version !== version) return empty("changed");
    const offset = input.offset ?? 0, selected = input.recordId ? rows.filter(row => row.id === input.recordId) : rows.slice(offset, offset + 10);
    if (input.recordId && !selected.length) return empty("missing");
    if (input.recordId && input.textOffset !== undefined && (selected[0]!.rawText === undefined || input.textOffset > selected[0]!.rawText!.length)) return empty("missing");
    const projected: RelatedRow[] = selected.map(({ rawText, ...row }) => {
      if (rawText === undefined) return row;
      const start = input.recordId ? input.textOffset ?? 0 : 0;
      let end = Math.min(start + (input.recordId ? 1600 : 240), rawText.length);
      if (end < rawText.length && /[\uD800-\uDBFF]/.test(rawText[end - 1]!) && /[\uDC00-\uDFFF]/.test(rawText[end]!)) end--;
      return { ...row, text: { value: rawText.slice(start, end), offset: start, nextOffset: end < rawText.length ? end : null, totalLength: rawText.length } };
    });
    return { section, state: rows.length ? "available" : "empty", scope, rows: projected, total: rows.length, offset,
      nextOffset: !input.recordId && offset + selected.length < rows.length ? offset + selected.length : null, version, ...(namesUnavailable ? { namesUnavailable: true } : {}) };
  } catch { return empty("unavailable"); }
}
