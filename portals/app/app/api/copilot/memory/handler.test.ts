import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { memoryHttp } from "./handler";
import { permissionsForRoles } from "../../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../../entitlement/types";
import { InMemoryMemoryStore } from "../../../domains/copilot/memory-store";
import { InMemoryTaskStore } from "../../../domains/copilot/task-store";
import { InMemoryCopilotStore } from "../../../domains/copilot/store";
import type { TaskContext } from "../../../domains/copilot/task-service";
import type { AppSession } from "../../../(app)/lib/session";
import { AtlasClient } from "../../../agent/atlas/client";
import type { RunosClient } from "../../../agent/runos/client";
import { createPrivateTask } from "../../../domains/copilot/task-service";
import { unwrap } from "../../../domains/shared/result";
const request = (path = "", data?: unknown) =>
  new Request(
    `http://localhost/api/copilot/memory${path}`,
    data === undefined
      ? undefined
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        },
  );
function fixture() {
  const workspaceId = randomUUID(),
    c: TaskContext = {
      workspaceId,
      sub: "alice",
      holder: { permissions: new Set(permissionsForRoles(["sales_rep"])) },
      entitlement: {
        ...EMPTY_ENTITLEMENT,
        workspace_id: workspaceId,
        product: "yucer",
        tier: "pro",
      },
      store: new InMemoryTaskStore(),
      sessions: new InMemoryCopilotStore(),
      memory: new InMemoryMemoryStore(),
      source: async () => null,
      refresh: async () => c,
    };
  return {
    c,
    resolve: async () => ({
      context: c,
      session: {
        user: { activeOrg: null },
        accessToken: async () => null,
      } as unknown as AppSession,
    }),
  };
}
test("HTTP gates reject unauthorized actions, CSRF and unbounded bodies before service access", async () => {
  for (const op of [
    "list",
    "history",
    "create",
    "change",
    "capture",
  ] as const) {
    const r = await memoryHttp(
      request("", op === "create" || op === "change" ? {} : undefined),
      op,
      randomUUID(),
      async () => null,
    );
    assert.equal(r.status, 403);
    assert.equal(JSON.stringify(await r.json()).includes("alice"), false);
  }
  let calls = 0;
  const resolve = async () => {
    calls++;
    return null;
  };
  const cross = new Request("http://localhost/api/copilot/memory", {
    method: "POST",
    headers: { origin: "https://evil.example" },
    body: "{}",
  });
  assert.equal(
    (await memoryHttp(cross, "create", undefined, resolve)).status,
    403,
  );
  const large = new Request("http://localhost/api/copilot/memory", {
    method: "POST",
    body: "x".repeat(33000),
  });
  assert.equal(
    (await memoryHttp(large, "create", undefined, resolve)).status,
    413,
  );
  const bad = new Request("http://localhost/api/copilot/memory", {
    method: "POST",
    body: "not-json",
  });
  assert.equal(
    (await memoryHttp(bad, "create", undefined, resolve)).status,
    400,
  );
  assert.equal(calls, 0);
});
test("HTTP creation, private listing, CAS correction and stopping use the actual domain services", async () => {
  const f = fixture(),
    created = await memoryHttp(
      request("", {
        requestId: randomUUID(),
        text: "private decision",
        kind: "decision",
      }),
      "create",
      undefined,
      f.resolve,
    );
  assert.equal(created.status, 200);
  assert.equal(created.headers.get("cache-control"), "private, no-store");
  const m = await created.json();
  const listed = await memoryHttp(request(), "list", undefined, f.resolve);
  assert.equal((await listed.json()).items[0].id, m.id);
  assert.equal(
    (await memoryHttp(request("?offset=-1"), "list", undefined, f.resolve))
      .status,
    400,
  );
  assert.equal(
    (
      await memoryHttp(
        request("", {
          action: "correct",
          revision: 1,
          text: "corrected",
          kind: "decision",
        }),
        "change",
        m.id,
        f.resolve,
      )
    ).status,
    200,
  );
  assert.equal(
    (
      await memoryHttp(
        request("", { action: "stop", revision: 1 }),
        "change",
        m.id,
        f.resolve,
      )
    ).status,
    409,
  );
  assert.equal(
    (
      await memoryHttp(
        request("", { action: "stop", revision: 2 }),
        "change",
        m.id,
        f.resolve,
      )
    ).status,
    200,
  );
  assert.equal(
    (await memoryHttp(request("?q=private"), "history", undefined, f.resolve))
      .status,
    200,
  );
  assert.equal(
    (await memoryHttp(request("", {}), "change", "bad-id", f.resolve)).status,
    404,
  );
  f.c.refresh = async () => null;
  assert.equal(
    (await memoryHttp(request(), "list", undefined, f.resolve)).status,
    403,
  );
});
test("HTTP extraction requires tenant context and never leaks provider errors", async () => {
  const f = fixture();
  assert.equal(
    (await memoryHttp(request(), "capture", randomUUID(), f.resolve)).status,
    400,
  );
  assert.equal(
    (
      await memoryHttp(request(), "list", undefined, async () => {
        throw new Error("secret");
      })
    ).status,
    503,
  );
  const response = await memoryHttp(
    request(),
    "capture",
    randomUUID(),
    async () => { const a = await f.resolve(); a.session.user.activeOrg = "tenant"; a.session.accessToken = async () => "member"; return a; },
    async () => {
      throw new Error("secret-token");
    },
  );
  assert.equal(response.status, 503);
  assert.equal((await response.text()).includes("secret-token"), false);
});

test("manual memory capture refuses missing, empty and blank member tickets before constructing model dependencies", async () => {
  for (const token of [null, "", " \t\n"]) {
    const f = fixture(), a = await f.resolve(); a.session.user.activeOrg = "tenant"; a.session.accessToken = async () => token;
    let captures = 0;
    const response = await memoryHttp(request(), "capture", randomUUID(), async () => a, async () => { captures++; throw Error("must not construct models"); });
    assert.equal(response.status, 401); assert.match(await response.text(), /COPILOT_MEMBER_TOKEN_REQUIRED/); assert.equal(captures, 0);
  }
});

test("manual memory token lookup failures do not fall back to model execution", async () => {
  const f = fixture(), a = await f.resolve(); a.session.user.activeOrg = "tenant";
  a.session.accessToken = async () => { throw Error("private-token-detail"); }; let captures = 0;
  const response = await memoryHttp(request(), "capture", randomUUID(), async () => a, async () => { captures++; throw Error("must not construct models"); });
  assert.equal(response.status, 503); assert.doesNotMatch(await response.text(), /private-token-detail/); assert.equal(captures, 0);
});

test("manual memory extraction reaches real Atlas only with the verified member's OBO ticket", async () => {
  const f = fixture(), a = await f.resolve(); a.session.user.activeOrg = "tenant"; a.session.accessToken = async () => "member";
  const task = unwrap(await createPrivateTask(f.c, { requestId: randomUUID(), goal: "Private extraction fixture", targets: [] }));
  const scope = { workspaceId: f.c.workspaceId, actorSub: f.c.sub };
  const turn = await f.c.store.beginTurn(scope, task.id, task.revision, randomUUID(), "Keep a private hypothesis", "fixture", "xiaoyu/1");
  assert.ok(turn); assert.equal(await f.c.store.finishTurn(scope, task.id, turn.id, { answer: "Noted", tokens: 1 }), true);
  let calls = 0;
  const response = await memoryHttp(request(), "capture", task.id, async () => a, async (_access, token) => ({ tenantId: "tenant", subjectToken: token,
    atlasClient: new AtlasClient({ baseUrl: "http://atlas.test", enabled: true, timeoutMs: 5000, maxRetries: 0, routeCatalog: false }, {
      mintToken: async req => { assert.equal(req.mode, "obo"); assert.equal(req.subjectToken, "member"); return { accessToken: "obo-fixture", expiresAt: 0, audience: req.audience, mode: req.mode }; },
      fetchImpl: async () => { calls++; return Response.json({ id: "answer", message: { role: "assistant", content: "[]" }, usage: { promptTokens: 1, completionTokens: 1, totalTokens: 2 }, latencyMs: 1 }); },
    }), runosClient: {} as RunosClient }));
  assert.equal(response.status, 200); assert.equal(calls, 1); assert.deepEqual((await response.json()).items, []);
});
