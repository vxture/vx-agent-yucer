import assert from "node:assert/strict";
import { test } from "node:test";
import { permissionsForRoles } from "../../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../../entitlement/types";
import { InMemoryTaskStore } from "../../../domains/copilot/task-store";
import { TASK_RULE_VERSION } from "../../../domains/copilot/lib/task-contract";
import type { TaskContext } from "../../../domains/copilot/task-service";
import type { AppSession } from "../../../(app)/lib/session";
import { directTaskTurn } from "./direct-turn";
import { directCreation, type DirectCreationDeps } from "../../../domains/copilot/direct-creation-service";
import type { DirectCreation } from "../../../domains/copilot/lib/direct-creation";

async function fixture() {
  const workspaceId = crypto.randomUUID(), scope = { workspaceId, actorSub: "alice" }, store = new InMemoryTaskStore();
  const task = await store.create(scope, "Business advice", TASK_RULE_VERSION, [], crypto.randomUUID());
  const context = { workspaceId, sub: "alice", holder: { permissions: new Set(permissionsForRoles(["sales_leader"])) }, entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: workspaceId, product: "yucer", tier: "business" as const }, store } as unknown as TaskContext;
  const values = new Map<string, DirectCreation>(); let writes = 0;
  const deps: DirectCreationDeps = {
    store: { async read(_scope, id) { return values.get(id) ?? null; }, async start(_scope, id, _command, initial) { const previous = values.get(id); if (previous) return { created: false, state: previous }; const state = { ...initial, taskId: crypto.randomUUID() }; values.set(id, state); return { created: true, state }; }, async change(_scope, id, _revision, work) { const state = await work(values.get(id)!); values.set(id, state); return state; } },
    prepare: async () => ({ fields: {}, sources: [] }), refresh: async () => context,
    write: async state => { writes++; return { result: { kind: state.module, id: crypto.randomUUID(), name: state.fields.name!, number: "ACC-QA", href: "/account/qa" } }; }, result: async r => r,
  };
  const access = { context, session: {} as AppSession }, run = async (_s: AppSession, input: unknown) => directCreation(context, input, deps);
  const input = { requestId: crypto.randomUUID(), revision: task.revision, question: "新增客户 QA-u08" };
  return { access, task, scope, input, store, run, writes: () => writes };
}
test("general task turns and direct conversation share one native request and durable result, with no model turn", async () => {
  const f = await fixture(), request = new Request("https://example.test/api", { method: "POST" });
  const first = await directTaskTurn(request, f.task.id, f.input, f.access, f.run); assert.equal(first?.status, 200);
  const saved = await first!.json(); assert.equal(saved.short.status, "succeeded");
  const replay = await directTaskTurn(request, f.task.id, f.input, f.access, f.run);
  assert.deepEqual(await replay!.json(), saved); assert.equal(f.writes(), 1);
  assert.equal((await f.store.load(f.scope, f.task.id, true))?.turns.length, 0);
});
test("advice stays in dialogue and ownership, current permission, revision and started-request recovery remain boundaries", async () => {
  const f = await fixture(), request = new Request("https://example.test/api");
  assert.equal(await directTaskTurn(request, f.task.id, { ...f.input, question: "怎样新增客户？只给建议，不新增记录" }, f.access, f.run), null);
  assert.equal((await directTaskTurn(request, crypto.randomUUID(), f.input, f.access, f.run))?.status, 404);
  assert.equal((await directTaskTurn(request, f.task.id, { ...f.input, revision: 999 }, f.access, f.run))?.status, 409);
  assert.equal((await directTaskTurn(request, f.task.id, { ...f.input, workspaceId: crypto.randomUUID() }, f.access, f.run))?.status, 400);
  const denied = { ...f.access, context: { ...f.access.context, holder: { permissions: new Set<never>() } } };
  assert.equal((await directTaskTurn(request, f.task.id, f.input, denied, f.run))?.status, 403);
  await f.store.runs.open(f.scope, f.task.id, f.input.requestId, "original");
  assert.equal(await directTaskTurn(request, f.task.id, f.input, f.access, f.run), null);
  assert.equal(f.writes(), 0);
});
