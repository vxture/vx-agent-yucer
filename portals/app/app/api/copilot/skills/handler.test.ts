import assert from "node:assert/strict";
import { test } from "node:test";
import { RunosClient } from "../../../agent/runos/client";
import { skillsHttp } from "./handler";

const request = () => new Request("http://localhost/api/copilot/skills?q=*&cursor=next");
function access(token: string | null) {
  return { context: {}, session: { workspaceId: "workspace", user: { sub: "alice", activeOrg: "tenant" },
    accessToken: async () => token } } as unknown as NonNullable<Awaited<ReturnType<typeof import("../tasks/context").taskRequestContext>>>;
}
test("manual skill discovery refuses null, empty and blank tickets before any directory request", async () => {
  for (const token of [null, "", " \t\n"]) {
    let calls = 0;
    const result = await skillsHttp(request(), async () => access(token), { discoverPage: async () => { calls++; return { capabilities: [] }; } });
    assert.equal(result.status, 401); assert.match(await result.text(), /COPILOT_MEMBER_TOKEN_REQUIRED/); assert.equal(calls, 0);
  }
});
test("manual skill token read failure returns a sanitized 503 with zero directory calls", async () => {
  const a = access("member"); let calls = 0;
  a.session.accessToken = async () => { throw new Error("private-token-detail"); };
  const result = await skillsHttp(request(), async () => a, { discoverPage: async () => { calls++; return { capabilities: [] }; } });
  assert.equal(result.status, 503); assert.doesNotMatch(await result.text(), /private-token-detail/); assert.equal(calls, 0);
});
test("manual skill discovery uses the member's OBO identity through the real Runos client", async () => {
  let calls = 0;
  const client = new RunosClient({ baseUrl: "http://runos.test", mcpPath: "/v1/mcp", enabled: true, timeoutMs: 5000, agentVersion: "fixture" }, {
    mintToken: async req => { assert.equal(req.mode, "obo"); assert.equal(req.subjectToken, "member"); return { accessToken: "obo-fixture", expiresAt: 0, audience: req.audience, mode: req.mode }; },
    fetchImpl: async (_url, init) => { calls++; assert.match(String((init.headers as Record<string, string>).authorization), /obo-fixture/);
      return Response.json({ jsonrpc: "2.0", id: 1, result: { structuredContent: { capabilities: [], total: 0 }, content: [] } }); },
  });
  const a = access("member"), result = await skillsHttp(request(), async () => a, client);
  assert.equal(result.status, 200); assert.equal(calls, 1); assert.deepEqual((await result.json()).capabilities, []);
});
test("manual skill discovery does not deliver a directory after workspace identity changes", async () => {
  let reads = 0;
  const result = await skillsHttp(request(), async () => { const a = access("member"); if (++reads > 1) a.session.workspaceId = "other"; return a; },
    { discoverPage: async () => ({ capabilities: [], private: "do-not-deliver" }) });
  assert.equal(result.status, 503); assert.doesNotMatch(await result.text(), /do-not-deliver/);
});
