import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { AtlasClient, type AtlasContext } from "./client";
import { AtlasError, parseAtlasError, streamFrameError } from "./errors";
import { ATLAS_CONTRACT_COMMIT, ATLAS_CONTRACT_FINGERPRINT, ATLAS_CONTRACT_RELEASE, ATLAS_ERROR_RETRYABLE, contractDrift } from "./contract";
import type { ApplicationType, ToolChoice } from "./types";

// Official released artifact, retrieved by immutable v0.10.3 commit from:
// https://github.com/vxture-foundation/vxture-atlas/blob/854e3fd9c40420ec4beeb1762e9cbfdd22b453d0/contract/atlas-contract.json
const released = JSON.parse(readFileSync(new URL("./fixtures/atlas-v0.10.3-contract.json", import.meta.url), "utf8")) as {
  fingerprint: string; errorCodes: Array<{ code: string; retryable: boolean }>;
  requests: Record<string, Array<{ kind: string; fields: string[]; given?: string[]; code: string }>>;
};
const context: AtlasContext = { workspaceId: "11111111-1111-1111-1111-111111111111", tenantId: "22222222-2222-2222-2222-222222222222", taskId: "release-contract-task", applicationId: "reviewed-application" };
function client(status = 200, response: unknown = { id: "call", modelCode: "served-route", message: { role: "assistant", content: "ok" }, usage: { promptTokens: 1, completionTokens: 1, totalTokens: 2 }, latencyMs: 1, thinking: "off" }) {
  const calls: Array<{ url: string; body: Record<string, unknown> }> = [];
  const atlas = new AtlasClient({ baseUrl: "https://atlas.invalid", enabled: true, timeoutMs: 1000, maxRetries: 2 }, {
    mintToken: async input => ({ accessToken: "fixture-only-ticket", audience: input.audience, mode: input.mode, expiresAt: 0 }),
    fetchImpl: async (url, init) => { calls.push({ url, body: JSON.parse(String(init.body ?? "{}")) }); return Response.json(response, { status }); },
    sleep: async () => {},
  });
  return { atlas, calls };
}
function assertRequiredRules(path: string, body: Record<string, unknown>) {
  const present = (field: string) => body[field] !== undefined && body[field] !== null && body[field] !== "";
  for (const rule of released.requests[path] ?? []) {
    if (rule.kind === "oneOf") assert.ok(rule.fields.some(present), rule.code);
    else if (rule.kind === "always" || rule.kind === "requiredWith" && rule.given?.some(present)) assert.ok(rule.fields.every(present), rule.code);
  }
}

test("reviewed Atlas release and exact artifact fingerprint bind the complete fallback error vocabulary", () => {
  assert.equal(ATLAS_CONTRACT_RELEASE, "v0.10.3"); assert.equal(ATLAS_CONTRACT_COMMIT, "854e3fd9c40420ec4beeb1762e9cbfdd22b453d0");
  assert.equal(released.fingerprint, ATLAS_CONTRACT_FINGERPRINT); assert.deepEqual(contractDrift(released), { kind: "same" });
  assert.deepEqual(ATLAS_ERROR_RETRYABLE, Object.fromEntries(released.errorCodes.map(row => [row.code, row.retryable])));
  // Atlas c1 hashes code-unit ordered error rows and exact request rule lines;
  // verify the vendored official artifact has not been edited independently.
  const rules = Object.keys(released.requests).sort().flatMap(path => released.requests[path]!.map(rule =>
    `${path} ${rule.kind} ${[...rule.fields].sort().join("|")}${rule.given ? ` given:${[...rule.given].sort().join("|")}` : ""} -> ${rule.code}`));
  const material = [...released.errorCodes.map(row => `${row.code}:${row.retryable ? 1 : 0}`), ...rules].join("\n");
  assert.equal(`c1-${createHash("sha256").update(material).digest("hex").slice(0, 12)}`, ATLAS_CONTRACT_FINGERPRINT);
});

test("all released permanent refusals stay non-retryable with missing flags, changed status and streamed envelopes", () => {
  for (const entry of released.errorCodes) {
    const http = parseAtlasError(503, { code: entry.code, message: "Released contract refusal" });
    const stream = streamFrameError(entry.code, "Released stream refusal");
    assert.equal(http.retry.kind !== "no", entry.retryable, entry.code);
    assert.equal(stream.retry.kind !== "no", entry.retryable, entry.code);
    assert.equal(parseAtlasError(503, { code: entry.code, message: "Far-side final verdict", retryable: false }).retry.kind, "no", entry.code);
  }
});

test("new tool/account/health failures make one request rather than metered retries", async () => {
  for (const code of ["UPSTREAM_ACCOUNT_REFUSED", "TOOL_CALLING_UNSUPPORTED", "HEALTH_TOKEN_MISSING", "CLIENT_ABORTED", "TENANCY_SCOPE_UNAVAILABLE"]) {
    const h = client(503, { code, message: "Reviewed permanent refusal" });
    await assert.rejects(h.atlas.chat("dialogue", { messages: [{ role: "user", content: "contract check" }] }, context), error => error instanceof AtlasError && error.code === code);
    assert.equal(h.calls.length, 1, code);
  }
});

test("actual chat and rerank payloads satisfy released required fields and attribution keeps optional metadata paired", async () => {
  const forcedTool: ToolChoice = { type: "function", name: "review_business_fact" };
  const applicationTypes: ApplicationType[] = ["agent", "workflow", "api_client", "internal_service"];
  for (const applicationType of applicationTypes) {
    const h = client();
    await h.atlas.chat("dialogue", { messages: [{ role: "user", content: "contract check" }], applicationType,
      tools: [{ name: forcedTool.name, description: "Read a business fact", parameters: { type: "object", properties: {} } }], toolChoice: forcedTool }, context);
    const body = h.calls[0]!.body;
    assertRequiredRules("/v1/chat", body); assert.equal(body.tenantId, context.tenantId); assert.equal(body.applicationType, applicationType);
    assert.deepEqual(body.toolChoice, forcedTool); assert.equal(body.taskProfile, undefined); assert.equal(body.modelCode, undefined);
  }
  const noApplication = client();
  await noApplication.atlas.chat("dialogue", { messages: [{ role: "user", content: "No optional application metadata" }] }, { ...context, applicationId: undefined });
  const body = noApplication.calls[0]!.body;
  assertRequiredRules("/v1/chat", body); assert.equal(body.applicationId, undefined); assert.equal(body.applicationType, undefined);
  const rank = client(200, { modelCode: "rerank-served-route", scores: [{ id: "candidate", score: 0.9 }] });
  await rank.atlas.rerank("query", [{ id: "candidate", text: "Evidence" }], context);
  assertRequiredRules("/v1/rerank", rank.calls[0]!.body); assert.equal(rank.calls[0]!.body.workspaceId, context.workspaceId);
});

// Types must not advertise values rejected by the released runtime.
// @ts-expect-error A forced tool needs the published function discriminator.
const incompleteTool: ToolChoice = { name: "review_business_fact" };
// @ts-expect-error product is not a supported applicationType.
const productApplication: ApplicationType = "product";
// @ts-expect-error job is not a supported applicationType.
const jobApplication: ApplicationType = "job";
void incompleteTool; void productApplication; void jobApplication;
