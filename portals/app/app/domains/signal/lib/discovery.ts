import type { SignalRecord } from "../store";
import { accountLevelOf, type ImportanceLevel } from "../../account/lib/importance";
import { nameKey } from "./scout";
import { DEFAULT_NOTICE_KINDS, DISCOVERY_NOTICE_KINDS, noticeInScope, type DiscoveryNoticeKind, officialPromotionBlock } from "./official-notice";
import { signalText } from "./intelligence";

export interface DiscoveryProfile {
  noticeKinds?: DiscoveryNoticeKind[];
  customers: { enabled: boolean; preset: "priority" | "health" | "all"; minHealth: number };
  markets: { enabled: boolean; selections: { id: string; keywords: string[] }[] };
  expansion: { enabled: boolean; limit: number };
}
export interface DiscoveryAccount { id: string; name: string; tier: string; tierLevelId?: string | null; healthScore: number | null }
export interface DiscoveryMarket { id: string; name: string; status: string }
export interface DiscoveryContext {
  accounts: readonly DiscoveryAccount[]; markets: readonly DiscoveryMarket[];
  levels: readonly ImportanceLevel[]; focusIds: ReadonlySet<string>;
  accountsAvailable: boolean; inventoryComplete: boolean; marketsAvailable: boolean; keywords: readonly string[];
}
export type DiscoveryKind = "account" | "market" | "expansion";
export interface DiscoveryRelation {
  kind: DiscoveryKind; name: string | null; terms: string[]; marketNames: string[];
  accountId: string | null; confirmed: boolean;
}
export interface DiscoveryEvent { record: SignalRecord; copies: SignalRecord[]; relation: DiscoveryRelation }
export const DEFAULT_DISCOVERY_PROFILE: DiscoveryProfile = {
  noticeKinds: [...DEFAULT_NOTICE_KINDS],
  customers: { enabled: true, preset: "priority", minHealth: 70 },
  markets: { enabled: true, selections: [] }, expansion: { enabled: true, limit: 3 },
};
export function initialDiscoveryProfile(markets: readonly DiscoveryMarket[]): DiscoveryProfile {
  return { ...structuredClone(DEFAULT_DISCOVERY_PROFILE), markets: { enabled: true, selections: markets.filter(m => m.status === "active").slice(0, 10).map(m => ({ id: m.id, keywords: [] })) } };
}
export function parseDiscoveryProfile(raw: unknown): DiscoveryProfile | null {
  if (!raw || typeof raw !== "object") return null;
  const p = raw as DiscoveryProfile, c = p.customers, m = p.markets, e = p.expansion;
  if (!c || !m || !e || [c.enabled, m.enabled, e.enabled].some(v => typeof v !== "boolean") ||
      !["priority", "health", "all"].includes(c.preset) || !Number.isInteger(c.minHealth) || c.minHealth < 0 || c.minHealth > 100 ||
      !Number.isInteger(e.limit) || e.limit < 1 || e.limit > 10 || !Array.isArray(m.selections) || m.selections.length > 10) return null;
  const kinds = p.noticeKinds === undefined ? [...DEFAULT_NOTICE_KINDS] : p.noticeKinds;
  if (!Array.isArray(kinds) || kinds.some(k => !DISCOVERY_NOTICE_KINDS.includes(k)) || new Set(kinds).size !== kinds.length) return null;
  const selections: DiscoveryProfile["markets"]["selections"] = [];
  for (const s of m.selections) {
    if (!s || typeof s.id !== "string" || !s.id || !Array.isArray(s.keywords) || s.keywords.length > 5 ||
        s.keywords.some(k => typeof k !== "string" || k.trim().length < 2 || k.trim().length > 40 || /[\u0000-\u001f\u007f]/.test(k)) || selections.some(x => x.id === s.id)) return null;
    selections.push({ id: s.id, keywords: [...new Set(s.keywords.map(k => k.trim()))] });
  }
  if (new Set(selections.flatMap(s => s.keywords)).size > 10) return null;
  return { noticeKinds: [...kinds], customers: { enabled: c.enabled, preset: c.preset, minHealth: c.minHealth }, markets: { enabled: m.enabled, selections }, expansion: { enabled: e.enabled, limit: e.limit } };
}
export function selectedDiscoveryAccounts(profile: DiscoveryProfile, ctx: DiscoveryContext) {
  if (!profile.customers.enabled || !ctx.accountsAvailable) return [];
  return ctx.accounts.filter(a => profile.customers.preset === "all" || (profile.customers.preset === "health"
    ? a.healthScore !== null && a.healthScore >= profile.customers.minHealth
    : ctx.focusIds.has(a.id) || (accountLevelOf(a, ctx.levels)?.rank ?? Infinity) <= 2));
}
interface DiscoveryIndex {
  byId: Map<string, DiscoveryAccount>; byName: Map<string, DiscoveryAccount[]>; selected: Set<string>;
}
function discoveryIndex(profile: DiscoveryProfile, ctx: DiscoveryContext): DiscoveryIndex {
  const byName = new Map<string, DiscoveryAccount[]>();
  for (const a of ctx.accounts) { const key = nameKey(a.name); byName.set(key, [...(byName.get(key) ?? []), a]); }
  return { byName, byId: new Map(ctx.accounts.map(a => [a.id, a])), selected: new Set(selectedDiscoveryAccounts(profile, ctx).map(a => a.id)) };
}
/** Classification is a local reading. A suggested exact identity is never a write. */
export function relateDiscoverySignal(r: SignalRecord, profile: DiscoveryProfile, ctx: DiscoveryContext, index = discoveryIndex(profile, ctx)): DiscoveryRelation | null {
  if (!ctx.accountsAvailable) return null; // Unknown customer inventory is not evidence of a new customer.
  const buyer = signalText(r.payload, "company_name", "companyName"), key = buyer ? nameKey(buyer) : "";
  const known = r.accountId ? index.byId.get(r.accountId) : null;
  const hits = r.accountId ? known ? [known] : [] : index.byName.get(key) ?? [];
  if (r.accountId || hits.length) {
    if (hits.length !== 1 || !index.selected.has(hits[0].id)) return null;
    return { kind: "account", name: hits[0].name, terms: [], marketNames: [], accountId: hits[0].id, confirmed: !!r.accountId };
  }
  if (!ctx.inventoryComplete) return null; // Scoped absence cannot prove a new customer.
  // Market relevance uses explicit public search terms, not a guessed customer industry.
  const text = nameKey([r.subject, signalText(r.payload, "summary", "abstract", "description", "brief") ?? ""].join(" "));
  const markets = profile.markets.enabled && ctx.marketsAvailable ? profile.markets.selections.flatMap(s => {
    const market = ctx.markets.find(m => m.id === s.id && m.status === "active");
    const terms = s.keywords.filter(k => text.includes(nameKey(k)));
    return market && terms.length ? [{ name: market.name, terms }] : [];
  }) : [];
  if (buyer && markets.length) return { kind: "market", name: buyer, terms: [...new Set(markets.flatMap(m => m.terms))], marketNames: markets.map(m => m.name), accountId: null, confirmed: false };
  const weak = [...new Set([...ctx.keywords, ...(profile.markets.enabled ? profile.markets.selections.flatMap(m => m.keywords) : [])])].filter(k => text.includes(nameKey(k)));
  return profile.expansion.enabled && weak.length ? { kind: "expansion", name: buyer, terms: weak, marketNames: [], accountId: null, confirmed: false } : null;
}
/** Conservative event grouping: never collapse different stages, dates, packages or unknown identities. */
export function discoveryEventKey(r: SignalRecord): string {
  if (!["ccgp", "ggzy"].includes(r.source)) return `record:${r.id}`;
  const buyer = signalText(r.payload, "company_name", "companyName"), project = signalText(r.payload, "project_number"), kind = signalText(r.payload, "notice_kind");
  const day = signalText(r.payload, "published_at")?.slice(0, 10);
  if (!buyer || !project || !kind || !day) return `record:${r.id}`;
  return JSON.stringify([nameKey(buyer), nameKey(project), kind, day, nameKey(r.subject), r.payload.amount ?? null, r.payload.deadline ?? null]);
}
export function groupDiscoveryEvents(signals: readonly SignalRecord[]) {
  const groups = new Map<string, SignalRecord[]>();
  for (const r of signals) { const key = discoveryEventKey(r); groups.set(key, [...(groups.get(key) ?? []), r]); }
  const rank = (r: SignalRecord) => r.status === "promoted" ? 0 : r.status === "dismissed" ? 1 : r.status === "duplicate" ? 3 : 2;
  return [...groups.values()].map(copies => {
    copies.sort((a, b) => rank(a) - rank(b) || Number(!!b.accountId) - Number(!!a.accountId) || a.detectedAt.getTime() - b.detectedAt.getTime() || a.source.localeCompare(b.source) || a.id.localeCompare(b.id));
    return { record: copies[0], copies };
  });
}
export function discoverSignals(signals: readonly SignalRecord[], profile: DiscoveryProfile, ctx: DiscoveryContext) {
  const events = groupDiscoveryEvents(signals), related: DiscoveryEvent[] = [], index = discoveryIndex(profile, ctx);
  for (const e of events) {
    if (["ccgp", "ggzy"].includes(e.record.source) && !noticeInScope(e.record.payload.notice_kind, e.record.payload.deadline, profile.noticeKinds)) continue;
    const relation = relateDiscoverySignal(e.record, profile, ctx, index);
    if (relation) related.push({ ...e, relation });
  }
  related.sort((a, b) => (a.relation.kind === "expansion" && b.relation.kind === "expansion" ? Number(!!officialPromotionBlock(a.record)) - Number(!!officialPromotionBlock(b.record)) : 0) || b.record.detectedAt.getTime() - a.record.detectedAt.getTime() || a.record.id.localeCompare(b.record.id));
  let expansion = 0;
  // The small discovery allowance limits pending work, never processed history.
  const shown = related.filter(e => e.relation.kind !== "expansion" || !["new", "scored"].includes(e.record.status) || expansion++ < profile.expansion.limit);
  return { events: shown, merged: signals.length - events.length, outside: events.length - related.length,
    expansionMore: Math.max(0, expansion - profile.expansion.limit), rawCount: signals.length };
}
