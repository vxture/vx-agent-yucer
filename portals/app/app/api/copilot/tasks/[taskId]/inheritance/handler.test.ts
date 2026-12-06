import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { EMPTY_ENTITLEMENT } from "../../../../../entitlement/types";
import { permissionsForRoles } from "../../../../../authz/catalog";
import { InMemoryCopilotStore } from "../../../../../domains/copilot/store";
import { InMemoryTaskStore } from "../../../../../domains/copilot/task-store";
import { createPrivateTask, changePrivateTask, type TaskContext } from "../../../../../domains/copilot/task-service";
import { unwrap } from "../../../../../domains/shared/result";
import { inheritanceGet, inheritancePost } from "./handler";

async function fixture() {
  const workspaceId = randomUUID(), store = new InMemoryTaskStore();
  const ctx: TaskContext = { workspaceId, sub: "member", holder: { permissions: new Set(permissionsForRoles(["sales_rep"])) },
    entitlement: { ...EMPTY_ENTITLEMENT, product: "yucer", workspace_id: workspaceId, tier: "pro" },
    store, sessions: new InMemoryCopilotStore(), source: async () => null, refresh: async () => ctx };
  const task = unwrap(await createPrivateTask(ctx, { requestId: randomUUID(), goal: "Private customer preparation", targets: [] }));
  const saved = unwrap(await changePrivateTask(ctx, task.id, { action: "notes", revision: task.revision, key: "notes", text: "Private reference", contractVersion: "private-notes/1" }));
  return { ctx, task: saved.task, context: async () => ctx };
}
const request = (body: unknown, origin = "http://localhost:4060") => new Request("http://localhost:4060/api/copilot/tasks/task/inheritance", {
  method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(body),
});

test("private inheritance preview and creation use current service state and return no-store responses", async () => {
  const f = await fixture(), preview = await inheritanceGet(f.task.id, f.context);
  assert.equal(preview.status, 200); assert.equal(preview.headers.get("cache-control"), "private, no-store");
  const body = await preview.json();
  const input = { requestId: randomUUID(), parentRevision: body.parentRevision, mode: "selected", goal: "New preparation",
    draftIds: body.drafts.map((draft: { id: string }) => draft.id), targetRefs: [] };
  const result = await inheritancePost(request(input), f.task.id, f.context);
  assert.equal(result.status, 200); const created = await result.json();
  assert.notEqual(created.id, f.task.id); assert.equal(created.goal, "New preparation");
  assert.equal((await inheritancePost(request(input), f.task.id, f.context)).status, 200);
  const bundle = await f.ctx.store.load({ workspaceId: f.ctx.workspaceId, actorSub: f.ctx.sub }, created.id, true);
  assert.equal(bundle?.drafts.find(draft => draft.key === "notes")?.text, "Private reference");
  assert.deepEqual(bundle?.messages, []);
});

test("inheritance refuses cross-origin, unknown identity, forged fields and stale revisions before creating a task", async () => {
  const f = await fixture(), input = { requestId: randomUUID(), parentRevision: f.task.revision, goal: "New preparation", draftIds: [], targetRefs: [] };
  assert.equal((await inheritancePost(request(input, "https://unrelated.example"), f.task.id, f.context)).status, 403);
  assert.equal((await inheritancePost(request(input), f.task.id, async () => null)).status, 403);
  assert.equal((await inheritancePost(request({ ...input, grantId: randomUUID() }), f.task.id, f.context)).status, 400);
  assert.equal((await inheritancePost(request({ ...input, parentRevision: 1 }), f.task.id, f.context)).status, 409);
  assert.equal((await f.ctx.store.list({ workspaceId: f.ctx.workspaceId, actorSub: f.ctx.sub })).length, 1);
  const other = { ...f.ctx, sub: "other" }; other.refresh = async () => other;
  const denied = await inheritanceGet(f.task.id, async () => other);
  assert.equal(denied.status, 404); assert.doesNotMatch(await denied.text(), /Private customer|Private reference/);
});

test("an inheritance service outage returns a safe retryable response without private content", async () => {
  const f = await fixture();
  const response = await inheritanceGet(f.task.id, async () => { throw Error("SQL_AND_PRIVATE_REFERENCE_MUST_NOT_LEAK"); });
  assert.equal(response.status, 503); assert.doesNotMatch(await response.text(), /SQL_AND|Private reference/);
});
