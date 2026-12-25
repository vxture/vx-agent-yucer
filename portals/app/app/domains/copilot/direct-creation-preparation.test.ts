import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { prepareDirectCreation } from "./direct-creation-preparation";
import { DIRECT_CREATION_RULE, type DirectCreation } from "./lib/direct-creation";
import type { RegistrationAssistResult } from "../account/registration-service";

function state(module: "account" | "lead", command: string, fields: Record<string, string>): DirectCreation {
  return { ruleVersion: DIRECT_CREATION_RULE, requestId: randomUUID(), taskId: randomUUID(), revision: 1, module, command, fields,
    answers: [], perform: true, status: "ready", missing: [], sources: [] };
}
const noCall = async (): Promise<never> => assert.fail("this literal request needs no model, token or external source");

test("name-only or missing-name customers do not request a model token or research", async () => {
  for (const row of [state("account", "Add a customer Acme, name only", { name: "Acme" }), state("account", "Add a customer", {}),
    state("account", "\u65b0\u589e\u5ba2\u6237\uff1aAcme\uff0c\u4e0d\u7528\u67e5\u8be2", { name: "Acme" }),
    state("account", "\u65b0\u589e\u5ba2\u6237\uff1aAcme\uff0c\u4ec5\u767b\u8bb0\u540d\u79f0", { name: "Acme" })]) {
    assert.deepEqual(await prepareDirectCreation(row, { customer: noCall, lead: noCall }), { fields: {}, sources: [] });
  }
});

test("literal complete leads and company-only leads skip extraction, including its token acquisition", async () => {
  for (const row of [state("lead", "Add a lead, company: Acme, demand: Store upgrade", { companyName: "Acme", subject: "Store upgrade" }),
    state("lead", "Add a lead, company: Acme", { companyName: "Acme" })]) {
    assert.deepEqual(await prepareDirectCreation(row, { customer: noCall, lead: noCall }), { fields: {}, sources: [] });
  }
});

test("company enrichment invokes the existing workflow once with only this form and input", async () => {
  const row = state("account", "Add a customer Acme and find its details", { name: "Acme", website: "" });
  let calls = 0;
  const result = await prepareDirectCreation(row, { lead: noCall, customer: async input => {
    calls++; assert.equal(input.text, row.command); assert.equal(input.values.name, "Acme");
    assert.equal(input.sessionId, undefined); assert.equal(input.retryMessageId, undefined);
    return { ok: true, sessionId: randomUUID(), patch: { website: "https://acme.example", employeeCount: "42", tier: "strategic" },
      message: "Ready", sources: [{ field: "name", excerpt: "Official", url: "https://acme.example/about" }, { field: "name", excerpt: "Duplicate", url: "https://other.example" }], adjustments: [], similar: [], hierarchy: { children: [], proposals: [] } };
  } });
  assert.equal(calls, 1); assert.deepEqual(result, { fields: { website: "https://acme.example", employeeCount: "42" }, sources: ["https://acme.example/about"] });
});

test("unstructured lead extraction uses only supplied fields and never enters company research", async () => {
  const row = state("lead", "Add a lead for Acme wanting new store systems", { companyName: "Acme" });
  let calls = 0;
  const result = await prepareDirectCreation(row, { customer: noCall, lead: async input => {
    calls++; assert.equal(input.values.companyName, "Acme"); assert.equal(input.text, row.command);
    return { ok: true, patch: { subject: "Store systems", summary: "New store systems" } };
  } });
  assert.equal(calls, 1); assert.deepEqual(result, { fields: { subject: "Store systems", summary: "New store systems" }, sources: [] });
});

test("optional customer and lead preparation refusals keep the literal workflow usable", async () => {
  const customer = await prepareDirectCreation(state("account", "Add a customer Acme", { name: "Acme" }), {
    customer: async () => ({ ok: false, error: "quota_exceeded" } as RegistrationAssistResult), lead: noCall,
  });
  assert.deepEqual(customer, { fields: {}, sources: [] });
  const lead = await prepareDirectCreation(state("lead", "Add a lead for Acme wanting new store systems", { companyName: "Acme" }), {
    customer: noCall, lead: async () => ({ ok: false, error: "unavailable" }),
  });
  assert.deepEqual(lead, { fields: {}, sources: [] });
});
