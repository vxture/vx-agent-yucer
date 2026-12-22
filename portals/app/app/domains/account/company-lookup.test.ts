import { test } from "node:test";
import assert from "node:assert/strict";
import { lookupCompany, needsCompanyLookup, primaryCompanyReference } from "./company-lookup";
import type { RunosClient } from "../../agent/runos/client";

test("one matching primary document wins; copied sources are not combined or fetched", () => {
  const r = primaryCompanyReference({ results: [
    { url: "https://copied.example/acme", text: "Acme profile" },
    { url: "https://registry.gov.cn/acme", text: "Acme registry facts" },
    { url: "https://registry.gov.cn/acme", text: "Duplicate copy" },
  ] }, "Acme");
  assert.deepEqual(r, { url: "https://registry.gov.cn/acme", text: "Acme registry facts" });
  assert.equal(primaryCompanyReference({ status: "accepted", job: "not finished" }, "Acme"), null);
});

test("plain field edits do not spend a public lookup", () => {
  assert.equal(needsCompanyLookup("Set employeeCount to 42", "Acme"), false);
  assert.equal(needsCompanyLookup("\u5458\u5de5\u4eba\u6570\u6539\u4e3a42", "Acme"), false);
  assert.equal(needsCompanyLookup("Acme", "Acme"), true);
  assert.equal(needsCompanyLookup("Look up its basic details", "Acme"), true);
});

test("registered search receives text content and only one operation is invoked", async () => {
  const calls: string[] = [];
  const client = {
    discover: async () => [{ capability_id: "web", primitive_type: "connector", title: "Web search", summary: "search", operations: [{ operation: "search", risk_level: "read" }] }],
    resolve: async () => ({ capability_id: "web", version: "2.0.0", contract: { operations: [{ operation: "search", riskLevel: "read", interactionMode: "sync", inputSchema: {
      properties: { query: {}, numResults: {}, contents: { properties: { text: { type: "boolean" } } } }, required: ["query"],
    } }] } }),
    invoke: async (args: { operation: string; arguments: Record<string, unknown> }) => { calls.push(args.operation);
      assert.deepEqual(args.arguments.contents, { text: true }); assert.equal(args.arguments.query, "Acme");
      return { structured: { results: [{ url: "https://acme.example", text: "Acme information" }] }, content: [], meta: {} };
    },
  } as unknown as RunosClient;
  const r = await lookupCompany(client, "Acme", "", { workspaceId: "workspace", tenantId: "tenant", taskId: "task" });
  assert.equal(r?.url, "https://acme.example/"); assert.deepEqual(calls, ["search"]);
});

test("a lookup timeout aborts its transport and returns partial without another provider", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let signal: AbortSignal | undefined;
  const client = { discover: async (_args: unknown, ctx: { signal: AbortSignal }) => {
    signal = ctx.signal;
    return new Promise((_resolve, reject) => ctx.signal.addEventListener("abort", () => reject(ctx.signal.reason), { once: true }));
  } } as unknown as RunosClient;
  const pending = lookupCompany(client, "Acme", "", { workspaceId: "workspace", tenantId: "tenant", taskId: "task" });
  t.mock.timers.tick(3001);
  assert.equal(await pending, null); assert.equal(signal?.aborted, true);
});


test("an existing website uses one registered page read and accepts its JSON text result", async () => {
  let calls = 0;
  const client = {
    discover: async () => [{ capability_id: "page", primitive_type: "connector", title: "Webpage retrieval", summary: "Read company information", operations: [{ operation: "fetch", risk_level: "read" }] }],
    resolve: async () => ({ capability_id: "page", version: "1.0.0", contract: { operations: [{ operation: "fetch", riskLevel: "read", interactionMode: "sync", inputSchema: { properties: { urls: {}, includeText: {} }, required: ["urls"] } }] } }),
    invoke: async (input: { arguments: Record<string, unknown> }) => {
      calls++; assert.deepEqual(input.arguments.urls, ["https://acme.example/"]); assert.equal(input.arguments.includeText, true);
      return { content: [{ type: "text", text: JSON.stringify({ url: "https://acme.example", title: "Acme", text: "Official company profile" }) }], meta: {} };
    },
  } as unknown as RunosClient;
  const reference = await lookupCompany(client, "Acme", "https://acme.example", { workspaceId: "workspace", tenantId: "tenant", taskId: "task" });
  assert.equal(calls, 1); assert.equal(reference?.url, "https://acme.example/"); assert.match(reference!.text, /Official company profile/);
});

test("name-only research invokes the deployed Exa search contract with its required objective", async () => {
  const calls: string[] = [];
  const client = {
    discover: async () => [{ capability_id: "exa.web-research", primitive_type: "connector", title: "Public web search and page reading", summary: "Search the public internet", operations: [{ operation: "web_search_exa", risk_level: "read" }] }],
    resolve: async () => ({ capability_id: "exa.web-research", version: "1.0.0", contract: { operations: [{ operation: "web_search_exa", riskLevel: "read", interactionMode: "sync", inputSchema: {
      type: "object", properties: { query: { type: "string" }, objective: { type: "string", minLength: 1 }, numResults: { type: "number" } }, required: ["query", "objective"], additionalProperties: false,
    } }] } }),
    invoke: async (args: { operation: string; arguments: Record<string, unknown> }) => {
      calls.push(args.operation); assert.equal(args.arguments.query, "Acme");
      assert.match(String(args.arguments.objective), /Acme/); assert.equal(args.arguments.numResults, 3);
      return { structured: { results: [{ url: "https://acme.example/about", text: "Acme official profile" }] }, content: [], meta: {} };
    },
  } as unknown as RunosClient;
  const result = await lookupCompany(client, "Acme", "", { workspaceId: "workspace", tenantId: "tenant", taskId: "task" });
  assert.equal(result?.url, "https://acme.example/about"); assert.deepEqual(calls, ["web_search_exa"]);
});

test("provider text remains usable when the gateway also supplies a status-only structured envelope", async () => {
  const client = {
    discover: async () => [{ capability_id: "web", primitive_type: "connector", title: "Web search", summary: "search", operations: [{ operation: "search", risk_level: "read" }] }],
    resolve: async () => ({ capability_id: "web", version: "1.0.0", contract: { operations: [{ operation: "search", riskLevel: "read", interactionMode: "sync", inputSchema: { properties: { query: {} }, required: ["query"] } }] } }),
    invoke: async () => ({ structured: { status: "success" }, content: [{ type: "text", text: "Title: Acme official profile\nURL: https://acme.example/about\nText: Acme has42 employees" }], meta: {} }),
  } as unknown as RunosClient;
  const reference = await lookupCompany(client, "Acme", "", { workspaceId: "workspace", tenantId: "tenant", taskId: "task" });
  assert.equal(reference?.url, "https://acme.example/about"); assert.match(reference!.text, /Acme has42 employees/);
});

test("text-only search results select a single matching document", () => {
  const result = primaryCompanyReference("Title: Other company\nURL: https://other.example/\nText: Unrelated facts\nTitle: Acme profile\nURL: https://acme.example/about\nText: Acme42 employees", "Acme");
  assert.equal(result?.url, "https://acme.example/about"); assert.match(result!.text, /Acme42/); assert.doesNotMatch(result!.text, /Unrelated facts/);
});
