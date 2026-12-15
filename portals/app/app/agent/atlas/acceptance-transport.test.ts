/** @package @yucer/app @layer Domain @category test @author AI-Generated @date 2026-12-15 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { AtlasClient } from "./client";
import { ACCEPTANCE_SCOPE, acceptanceIdentity, acceptanceInput } from "./acceptance-plan";
import { loseCompletedAcceptanceResponse } from "./acceptance-transport";

test("actual client consults the completed lifecycle after response loss and never repeats the POST", async () => {
  let posts = 0, reads = 0, sleeps = 0;
  const endpoint = "http://atlas.local";
  const logical = acceptanceIdentity("transport-unknown").logicalCallId;
  const fetchImpl = loseCompletedAcceptanceResponse(endpoint, async (url, init) => {
    if (url === `${endpoint}/v1/chat`) {
      posts++;
      return Response.json({ id: logical, modelCode: "local", message: { role: "assistant", content: "synthetic" } });
    }
    assert.equal(new URL(url).pathname, "/v1/calls/lifecycle");
    reads++;
    const params = new URL(url).searchParams;
    return Response.json({ taskId: params.get("taskId"), requestId: params.get("requestId"), transportAttemptId: params.get("transportAttemptId"),
      state: "succeeded", sequence: 4, finishedAt: "2026-12-15T12:00:00Z", events: [
        { phase: "received", sequence: 1 }, { phase: "provider_dispatch", sequence: 2 },
        { phase: "adapter_fetch_started", sequence: 3 }, { phase: "provider_returned", sequence: 4 }] });
  });
  const client = new AtlasClient({ enabled: true, baseUrl: endpoint, timeoutMs: 5000, maxRetries: 2 }, {
    fetchImpl, mintToken: async request => ({ accessToken: "local-ticket", expiresAt: 0, audience: request.audience, mode: request.mode }),
    sleep: async () => { sleeps++; },
  });
  const { inputBytes: _, ...body } = acceptanceInput("transport-unknown");
  await assert.rejects(client.chat("dialogue", { ...body, requestId: logical }, {
    workspaceId: ACCEPTANCE_SCOPE.workspaceId, tenantId: ACCEPTANCE_SCOPE.tenantId, taskId: ACCEPTANCE_SCOPE.taskId,
    subjectToken: "local-subject", requestId: logical, observeTransport: async () => {},
  }));
  assert.equal(posts, 1);
  assert.equal(reads, 1);
  assert.equal(sleeps, 0);
});

test("response loss wrapper preserves failed requests, unrelated routes and later responses", async () => {
  const fetchImpl = loseCompletedAcceptanceResponse("http://atlas.local", async (_url, init) => new Response("synthetic", { status: init.headers ? 503 : 200 }));
  assert.equal((await fetchImpl("http://atlas.local/v1/model-routes", { method: "GET" })).status, 200);
  assert.equal((await fetchImpl("http://atlas.local/v1/chat", { method: "POST", headers: { fixture: "failed" } })).status, 503);
  const lost = await fetchImpl("http://atlas.local/v1/chat", { method: "POST" });
  assert.equal(lost.status, 502);
  assert.match(await lost.text(), /controlled completed-response loss/);
  assert.equal((await fetchImpl("http://atlas.local/v1/chat", { method: "POST" })).status, 200);
});
