import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { PERM_CODES } from "../../authz/catalog";
import { scopeSignalStore } from "../../authz/scoped-stores";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { InMemorySignalStore, type LeadRecord, type SignalRecord } from "../signal/store";
import { InMemoryAccountStore } from "../account/store";
import { InMemoryPipelineStore } from "../pipeline/store";
import { readBasicLookup } from "./basic-lookup-service";

function fixture() {
  const workspaceId = randomUUID(), signals = new InMemorySignalStore();
  const lead: LeadRecord = { id: randomUUID(), workspaceId, leadNo: "LEAD-00001", companyName: "Exact company", subject: "Exact lead", summary: "Known need", contactName: null, accountId: null, signalId: null, campaignId: null, score: 0, ownerSub: "alice", status: "converted", convertedOpportunityId: randomUUID(), createdAt: new Date("2026-12-01T12:00:00Z"), nextFollowUpOn: null };
  const signal: SignalRecord = { id: randomUUID(), workspaceId, subject: "Exact signal", source: "manual", sourceRef: "opaque-reference", signalType: "intent", payload: { company_name: "Original company", summary: "Original summary", unknown: "DO_NOT_EXPOSE", nested: { value: "DO_NOT_EXPOSE" } }, detectedAt: new Date("2026-11-01T01:00:00Z"), accountId: null, score: 0, targeting: null, status: "dismissed" };
  signals.seed({ leads: [lead], signals: [signal] });
  const ctx = { workspaceId, sub: "alice", holder: { permissions: new Set(PERM_CODES) }, entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: workspaceId, product: "yucer", tier: "enterprise" as const }, accounts: new InMemoryAccountStore(), pipeline: new InMemoryPipelineStore(), signalStore: () => signals };
  ctx.accounts.listAccounts = async () => assert.fail("no customer expansion"); ctx.pipeline.listOpportunities = async () => assert.fail("no deal expansion");
  signals.createLead = async () => assert.fail("no lead writes"); signals.recordSignal = async () => assert.fail("no ingestion"); signals.resolveSignal = async () => assert.fail("no scoring or resolution"); signals.updateLead = async () => assert.fail("no lead mutation"); signals.listFunnelExits = async () => assert.fail("no history");
  return { ctx, signals, lead, signal };
}

test("one exact lead read preserves converted state, zero score, nulls and original link without expansion", async () => {
  const f = fixture(), original = f.signals.listLeads.bind(f.signals); let calls = 0;
  f.signals.listLeads = async (ws, filter) => { calls++; assert.equal(ws, f.ctx.workspaceId); assert.deepEqual(filter, { term: "LEAD-00001" }); return original(ws, filter); };
  f.signals.listSignals = async () => assert.fail("no evidence expansion");
  const r = await readBasicLookup(f.ctx, { kind: "lead", term: "LEAD-00001" }); assert.ok(r.ok && r.result.state === "found");
  assert.equal(calls, 1); assert.equal(r.result.record.href, `/lead?focus=${f.lead.id}`);
  for (const [key, value] of [["leadStatus", "converted"], ["storedScore", 0], ["leadSummary", "Known need"], ["contactName", null], ["nextFollowUpOn", null], ["leadOrigin", "manual"]]) assert.equal(r.result.fields.find(x => x.key === key)?.value, value);
  assert.doesNotMatch(JSON.stringify(r), /ownerSub|workspaceId|convertedOpportunityId/);
});

test("signal reads preserve original evidence, dismissed state and stored score without discovery or payload leaks", async () => {
  const f = fixture(), original = f.signals.listSignals.bind(f.signals); let calls = 0;
  f.signals.listSignals = async (ws, filter) => { calls++; assert.deepEqual(filter, { term: "Exact signal" }); return original(ws, filter); };
  f.signals.listLeads = async () => assert.fail("no conversion expansion");
  const r = await readBasicLookup(f.ctx, { kind: "signal", term: "Exact signal" }); assert.ok(r.ok && r.result.state === "found");
  assert.equal(calls, 1); assert.equal(r.result.record.number, ""); assert.equal(r.result.record.href, `/signal?focus=${f.signal.id}`);
  assert.deepEqual(r.result.record.evidence, { source: "manual", detectedAt: "2026-11-01T01:00:00.000Z" });
  for (const [key, value] of [["signalStatus", "dismissed"], ["storedScore", 0], ["signalSource", "manual"], ["sourceRef", "opaque-reference"], ["evidenceSummary", "Original summary"], ["companyName", "Original company"]]) assert.equal(r.result.fields.find(x => x.key === key)?.value, value);
  assert.doesNotMatch(JSON.stringify(r), /DO_NOT_EXPOSE|payload|targeting|workspaceId/);
});

test("lead duplicate selection reapplies member scope and conjunctive term plus id before any candidate cap", async () => {
  const f = fixture(), hidden = { ...f.lead, id: randomUUID(), leadNo: "LEAD-00002", ownerSub: "bob" }, foreign = { ...f.lead, id: randomUUID(), workspaceId: randomUUID() };
  f.signals.seed({ leads: [hidden, foreign] });
  const all = await readBasicLookup(f.ctx, { kind: "lead", term: "Exact company" }); assert.ok(all.ok && all.result.state === "choose"); assert.equal(all.result.candidates.length, 2);
  const own = { ...f.ctx, signalStore: () => scopeSignalStore(f.signals, { kind: "own", sub: "alice", accountIds: [] }) };
  const chosen = await readBasicLookup(own, { kind: "lead", term: "Exact lead", id: f.lead.id }); assert.ok(chosen.ok && chosen.result.state === "found");
  for (const [term, id] of [["Different", f.lead.id], ["Exact company", hidden.id], ["Exact company", foreign.id]]) assert.deepEqual(await readBasicLookup(own, { kind: "lead", term, id }), { ok: true, result: { state: "missing", kind: "lead" } });
  f.signals.seed({ leads: Array.from({ length: 25 }, (_, i) => ({ ...hidden, id: randomUUID(), leadNo: `LEAD-${100 + i}` })) });
  const visible = await readBasicLookup(own, { kind: "lead", term: "Exact company" }); assert.ok(visible.ok && visible.result.state === "found"); assert.equal(visible.result.record.id, f.lead.id);
});

test("signals are shared within the original workspace scope and duplicates retain separate provenance", async () => {
  const f = fixture(), second = { ...f.signal, id: randomUUID(), source: "partner", sourceRef: null, detectedAt: new Date("2026-11-02T01:00:00Z") }, foreign = { ...f.signal, id: randomUUID(), workspaceId: randomUUID() };
  f.signals.seed({ signals: [second, foreign] });
  const own = { ...f.ctx, signalStore: () => scopeSignalStore(f.signals, { kind: "own", sub: "unassigned", accountIds: [] }) };
  const r = await readBasicLookup(own, { kind: "signal", term: "Exact signal" }); assert.ok(r.ok && r.result.state === "choose"); assert.equal(r.result.candidates.length, 2);
  assert.deepEqual(r.result.candidates.map(x => x.evidence?.source).sort(), ["manual", "partner"]);
  const chosen = await readBasicLookup(own, { kind: "signal", term: "Exact signal", id: second.id }); assert.ok(chosen.ok && chosen.result.state === "found");
  const byId = await readBasicLookup(own, { kind: "signal", term: f.signal.id }); assert.ok(byId.ok && byId.result.state === "found"); assert.equal(byId.result.record.id, f.signal.id);
  for (const [term, id] of [["Different", second.id], ["Exact signal", foreign.id]]) assert.deepEqual(await readBasicLookup(own, { kind: "signal", term, id }), { ok: true, result: { state: "missing", kind: "signal" } });
});

test("unknown signal fields stay empty, summary fallbacks are explicit and long content is marked as an excerpt", async () => {
  const f = fixture(); f.signals.seed({ signals: [{ ...f.signal, payload: { summary: 42, description: "x".repeat(1800), companyName: "Original" }, score: null, sourceRef: null }] });
  const r = await readBasicLookup(f.ctx, { kind: "signal", term: "Exact signal" }); assert.ok(r.ok && r.result.state === "found");
  assert.deepEqual(r.result.fields.find(x => x.key === "evidenceSummary"), { key: "evidenceSummary", value: "x".repeat(1600), truncated: true });
  assert.equal(r.result.fields.find(x => x.key === "storedScore")?.value, null); assert.equal(r.result.fields.find(x => x.key === "sourceRef")?.value, null);
  f.signals.seed({ signals: [{ ...f.signal, subject: "x".repeat(255), payload: {} }] });
  const max = await readBasicLookup(f.ctx, { kind: "signal", term: "x".repeat(255) }); assert.ok(max.ok && max.result.state === "found"); assert.equal(max.result.fields.find(x => x.key === "evidenceSummary")?.value, null);
});

for (const [signalId, campaignId, origin] of [[null, null, "manual"], ["s", null, "signal"], [null, "c", "campaign"], ["s", "c", "signal_campaign"]] as const) test(`lead provenance is only the recorded source type: ${origin}`, async () => {
  const f = fixture(); f.signals.seed({ leads: [{ ...f.lead, signalId, campaignId, summary: "x".repeat(1800), score: null }] });
  const r = await readBasicLookup(f.ctx, { kind: "lead", term: "Exact lead" }); assert.ok(r.ok && r.result.state === "found");
  assert.equal(r.result.fields.find(x => x.key === "leadOrigin")?.value, origin); assert.equal(r.result.fields.find(x => x.key === "leadSummary")?.truncated, true);
});

for (const kind of ["lead", "signal"] as const) test(`${kind}: permission, entitlement and missing source fail without fabricated business facts`, async () => {
  const f = fixture();
  assert.deepEqual(await readBasicLookup({ ...f.ctx, holder: { permissions: new Set(["copilot.use"]) } }, { kind, term: "Known" }), { ok: false, error: "denied" });
  assert.deepEqual(await readBasicLookup({ ...f.ctx, entitlement: { ...f.ctx.entitlement, workspace_id: randomUUID() } }, { kind, term: "Known" }), { ok: false, error: "denied" });
  assert.deepEqual(await readBasicLookup({ ...f.ctx, holder: { permissions: new Set(PERM_CODES.filter(x => x !== "copilot.use")) } }, { kind, term: "Known" }), { ok: false, error: "denied" });
  assert.deepEqual(await readBasicLookup({ ...f.ctx, signalStore: undefined }, { kind, term: "Known" }), { ok: false, error: "unavailable" });
  f.signals.listLeads = f.signals.listSignals = async () => { throw Error("private backend failure"); };
  assert.deepEqual(await readBasicLookup(f.ctx, { kind, term: "Known" }), { ok: false, error: "unavailable" });
});

test("demand-specific modes, scope injection and malformed selectors are rejected before source acquisition", async () => {
  const f = fixture(); f.ctx.signalStore = () => assert.fail("no source read");
  for (const patch of [{ mode: "list" }, { section: "contacts" }, { offset: 1 }, { version: "x" }, { term: "" }, { term: "x".repeat(256) }, { id: "bad" }, { workspaceId: "other" }]) assert.deepEqual(await readBasicLookup(f.ctx, { kind: "lead", term: "Known", ...patch }), { ok: false, error: "invalid_input" });
});

test("manual lower-case lead numbers and upper-case signal identities match the same stored records",async()=>{
 const f=fixture();const lead=await readBasicLookup(f.ctx,{kind:"lead",term:"lead-00001"});assert.ok(lead.ok&&lead.result.state==="found");assert.equal(lead.result.record.id,f.lead.id);
 const signal=await readBasicLookup(f.ctx,{kind:"signal",term:f.signal.id.toUpperCase(),id:f.signal.id.toUpperCase()});assert.ok(signal.ok&&signal.result.state==="found");assert.equal(signal.result.record.id,f.signal.id);
});

for(const payload of [null,[],"legacy"] as unknown[]) test(`optional legacy payload ${JSON.stringify(payload)} cannot discard known signal facts`,async()=>{
 const f=fixture();f.signals.seed({signals:[{...f.signal,payload:payload as Record<string,unknown>}]});
 const r=await readBasicLookup(f.ctx,{kind:"signal",term:"Exact signal"});assert.ok(r.ok&&r.result.state==="found");
 assert.equal(r.result.fields.find(x=>x.key==="signalStatus")?.value,"dismissed");assert.equal(r.result.fields.find(x=>x.key==="evidenceSummary")?.value,null);
});
