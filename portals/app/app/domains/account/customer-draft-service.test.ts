import { test } from "node:test";
import assert from "node:assert/strict";
import { prepareCustomerDraft } from "./customer-draft-service";
import { InMemoryAccountStore } from "./store";
import { InMemoryCopilotStore } from "../copilot/store";
import { createAccount } from "./service";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { permissionsForRoles } from "../../authz/catalog";
import { InMemoryAuditStore, setAuditStore } from "../../audit/lib/store";
import type { AtlasClient, AtlasContext } from "../../agent/atlas/client";
import type { RunosClient } from "../../agent/runos/client";
import { REGISTRATION_DRAFT_FIELDS, type RegistrationDraftValues } from "./lib/registration-draft";

const values = Object.fromEntries(REGISTRATION_DRAFT_FIELDS.map(key => [key, ""])) as RegistrationDraftValues;
function fixture() {
  setAuditStore(new InMemoryAuditStore());
  const store = new InMemoryAccountStore(), copilotStore = new InMemoryCopilotStore();
  const ctx = { workspaceId: "customer-fast", sub: "alice", store,
    holder: { permissions: new Set(permissionsForRoles(["sales_leader"])) },
    entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: "customer-fast", product: "yucer", tier: "enterprise" as const } };
  const calls: string[] = [], requests: { request: Record<string, unknown>; context: AtlasContext }[] = [];
  let answer = JSON.stringify({ fields: { website: "https://acme.example", employeeCount: 42 } });
  let failLookup = false, failModel = false;
  const operation = { operation: "search", description: "Company search", interactionMode: "sync", riskLevel: "read", idempotent: true,
    inputSchema: { type: "object", properties: { query: { type: "string" }, limit: { type: "integer" } }, required: ["query"] }, outputSchema: {} };
  const deps = { tenantId: "tenant-a", subjectToken: "member-ticket", locale: "zh-CN", copilotStore,
    meter: { admit: () => ({ ok: true as const }), record: async () => { calls.push("meter"); return "recorded"; } },
    atlasClient: { chat: async (profile: string, request: Record<string, unknown>, context: AtlasContext) => {
      calls.push("model"); requests.push({ request, context }); assert.equal(profile, "drafting");
      assert.equal(request.tools, undefined); assert.equal(request.thinking, "off");
      if (failModel) throw Error("unavailable");
      return { id: "model", modelCode: "test", message: { role: "assistant", content: answer }, usage: { promptTokens: 400, completionTokens: 40, totalTokens: 440 } };
    } } as unknown as AtlasClient,
    runosClient: {
      discover: async () => { calls.push("discover"); if (failLookup) throw Error("search unavailable"); return [{ capability_id: "company-source", primitive_type: "connector", title: "Company registry", summary: "Official company data", operations: [{ operation: "search", risk_level: "read" }] }]; },
      resolve: async () => { calls.push("resolve"); return { capability_id: "company-source", version: "1.0.0", contract: { operations: [operation] } }; },
      invoke: async () => { calls.push("lookup"); return { structured: { results: [
        { url: "https://acme.example/about", text: "Acme official profile,42 employees" },
        { url: "https://peer.example/acme", text: "Acme copied profile" },
      ] }, content: [], meta: { result_kind: "executed", call_id: "source-call" } }; },
    } as unknown as RunosClient,
  };
  return { ctx, deps, store, copilotStore, calls, requests, answer: (text: string) => { answer = text; },
    failLookup: () => { failLookup = true; }, failModel: () => { failModel = true; } };
}

test("customer draft uses one source and one extraction, then the original service creates an optional-empty customer", async () => {
  const f = fixture();
  const r = await prepareCustomerDraft(f.ctx, { text: "Add a customer Acme and look up its details", values }, f.deps);
  assert.equal(r.ok, true); if (!r.ok) return;
  assert.deepEqual(f.calls, ["meter", "discover", "resolve", "lookup", "model"]);
  assert.equal(f.requests.length, 1); assert.equal(r.sources.length, 1); assert.equal(r.patch.name, "Acme");
  assert.equal(r.patch.employeeCount, "42"); assert.equal(r.patch.website, "https://acme.example/");
  assert.equal((await f.store.listAccounts(f.ctx.workspaceId)).length, 0);
  const saved = await createAccount(f.ctx, { name: r.patch.name!, website: r.patch.website!, employeeCount: Number(r.patch.employeeCount),
    region: null, province: null, industryId: null, segmentId: null, customerTypeId: null, customerSizeId: null, customerNatureId: null, creditCode: null });
  assert.equal(saved.ok, true); if (!saved.ok) return;
  const read = await f.store.getAccount(f.ctx.workspaceId, saved.value.id);
  assert.equal(read?.name, "Acme"); assert.equal(read?.ownerSub, f.ctx.sub); assert.equal(read?.industryId, null);
  assert.equal(f.requests[0]!.context.subjectToken, "member-ticket");
  assert.equal(f.requests[0]!.context.tenantId, "tenant-a");
});

test("an owned prior registration does not load history, tasks, memories, or another provider", async () => {
  const f = fixture();
  const session = await f.copilotStore.createSession(f.ctx.workspaceId, { actorSub: f.ctx.sub, subjectType: null, subjectId: null, title: "[account-registration] old" });
  await f.copilotStore.appendMessage(f.ctx.workspaceId, { sessionId: session.id, role: "assistant", content: "UNRELATED_PRIVATE_HISTORY" });
  f.copilotStore.listMessages = async () => { assert.fail("history is not an extraction prerequisite"); };
  const r = await prepareCustomerDraft(f.ctx, { text: "Acme", sessionId: session.id, values }, f.deps);
  assert.equal(r.ok, true); assert.equal(f.requests.length, 1);
  assert.ok(!JSON.stringify(f.requests[0]!.request).includes("UNRELATED_PRIVATE_HISTORY"));
  assert.equal(f.calls.filter(c => c === "lookup").length, 1);
});

test("lookup failure stays a partial usable draft without starting another source", async () => {
  const f = fixture(); f.failLookup(); f.answer('{"fields":{"name":"Acme"}}');
  const r = await prepareCustomerDraft(f.ctx, { text: "Add a customer Acme", values }, f.deps);
  assert.equal(r.ok && r.patch.name, "Acme");
  assert.equal(r.ok && r.sources.length, 0);
  assert.deepEqual(f.calls, ["meter", "discover", "model"]);
});

test("invalid model JSON and transport failure retain the locally prepared name", async () => {
  for (const kind of ["json", "transport"] as const) {
    const f = fixture(); if (kind === "json") f.answer("not JSON"); else f.failModel();
    const r = await prepareCustomerDraft(f.ctx, { text: "Add a customer Acme", values }, f.deps);
    assert.equal(r.ok && r.patch.name, "Acme");
    assert.equal(f.requests.length, 1); assert.equal((await f.store.listAccounts(f.ctx.workspaceId)).length, 0);
  }
});

test("field suggestions need no exact quotations and a bad field does not reject other useful fields", async () => {
  const f = fixture(); f.answer('{"fields":{"website":"javascript:alert(1)","employeeCount":73,"province":"unknown","ownerSub":"other"}}');
  const r = await prepareCustomerDraft(f.ctx, { text: "Add a customer Acme", values }, f.deps);
  assert.equal(r.ok, true); if (!r.ok) return;
  assert.equal(r.patch.employeeCount, "73"); assert.equal(r.patch.website, undefined); assert.equal(r.patch.province, undefined);
  assert.equal("ownerSub" in r.patch, false);
});

test("manual fields and the chosen company name survive different retrieved suggestions", async () => {
  const f = fixture(); f.answer('{"fields":{"name":"Other company","website":"https://wrong.example","employeeCount":73}}');
  const r = await prepareCustomerDraft(f.ctx, { text: "Look up the missing details", values: { ...values, name: "Acme", website: "https://manual.example" }, manualFields: ["website"] }, f.deps);
  assert.equal(r.ok, true); if (!r.ok) return;
  assert.equal(r.patch.name, undefined); assert.equal(r.patch.website, undefined); assert.equal(r.patch.employeeCount, "73");
});

test("foreign sessions, missing permission, tenant and quota refuse before any research or model request", async () => {
  const f = fixture();
  const session = await f.copilotStore.createSession(f.ctx.workspaceId, { actorSub: "other", subjectType: null, subjectId: null, title: "[account-registration] other" });
  for (const [ctx, input, deps] of [
    [f.ctx, { text: "Acme", values, sessionId: session.id }, f.deps],
    [{ ...f.ctx, holder: { permissions: new Set<never>() } }, { text: "Acme", values }, f.deps],
    [f.ctx, { text: "Acme", values }, { ...f.deps, tenantId: null }],
    [f.ctx, { text: "Acme", values }, { ...f.deps, meter: { ...f.deps.meter, admit: () => ({ ok: false as const, remaining: 0 }) } }],
  ] as const) assert.equal((await prepareCustomerDraft(ctx, input, deps)).ok, false);
  assert.equal(f.calls.length, 0);
});


test("an explicit supplied-value edit needs no lookup and reports its ready-to-save result", async () => {
  const f = fixture(); f.answer('{"fields":{"employeeCount":73}}');
  const r = await prepareCustomerDraft(f.ctx, { text: "Change the employee count to73", mode: "edit", values: { ...values, name: "Acme" } }, f.deps);
  assert.equal(r.ok, true); if (!r.ok) return;
  assert.equal(r.patch.employeeCount, "73"); assert.deepEqual(f.calls, ["meter", "model"]);
  assert.equal(r.sources.length, 0); assert.equal(r.message, "\u8d44\u6599\u5df2\u6574\u7406\uff0c\u53ef\u4fee\u6539\u540e\u4fdd\u5b58\u3002");
});
