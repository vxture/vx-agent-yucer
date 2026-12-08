import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { InMemoryAuditStore, setAuditStore } from "../../audit/lib/store";
import { permissionsForRoles } from "../../authz/catalog";
import { inheritanceGet, inheritancePost } from "../../api/copilot/tasks/[taskId]/inheritance/handler";
import { taskResponse } from "../../api/copilot/tasks/http";
import { InMemoryMemoryStore } from "../../domains/copilot/memory-store";
import { InMemoryCopilotStore } from "../../domains/copilot/store";
import { InMemoryTaskStore } from "../../domains/copilot/task-store";
import { changePrivateTask, createPrivateTask, listPrivateTasks, readPrivateTask, type TaskContext } from "../../domains/copilot/task-service";
import { readTaskInheritance } from "../../domains/copilot/lib/task-inheritance";
import { unwrap } from "../../domains/shared/result";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { XiaoyuClient } from "./xiaoyu-client";

const RECOVERABLE = [
  ["source_changed", 409], ["source_unavailable", 404], ["memory_source_changed", 409],
  ["knowledge_source_changed", 409], ["inheritance_source_changed", 409],
  ["inheritance_unavailable", 404], ["receipt_source_changed", 400],
  ["continuation_source_changed", 409],
] as const;

test("cold task links retain only the opaque recovery identity for each supported fresh-source refusal", async () => {
  const taskId = randomUUID();
  for (const [domainCode, status] of RECOVERABLE) for (const code of [domainCode, `COPILOT_TASK_${domainCode.toUpperCase()}`]) {
    const pointers: (string | null)[] = [], methods: string[] = [];
    const client = new XiaoyuClient(async (url, init) => {
      methods.push(init?.method ?? "GET");
      return url.endsWith("/tasks") ? Response.json([]) : Response.json({ code }, { status });
    }, id => pointers.push(id));
    await client.start(taskId);
    const state = client.getSnapshot();
    assert.equal(state.recoveryTaskId, taskId, code);
    assert.equal(pointers.at(-1), taskId); assert.equal(state.bundle, null);
    assert.equal(state.loading, false); assert.equal(state.revalidating, false);
    assert.equal(state.notes, ""); assert.equal(state.input, ""); assert.deepEqual(state.tasks, []);
    assert.ok(methods.every(method => method === "GET"));
  }
});

test("permission refusals and unregistered lookalike codes cannot retain a recovery pointer", async () => {
  const taskId = randomUUID();
  const refusals: [string, number][] = [
    ["POLICY_DENIED", 403], ["NOT_ENTITLED", 403], ["COPILOT_TASK_NOT_FOUND", 404],
    ["COPILOT_TASK_TASK_CONTINUITY_IDENTITY_CHANGED", 400], ["COPILOT_TASK_TASK_CONTINUITY_SCOPE_CHANGED", 400],
    ["COPILOT_TASK_CONTINUATION_UNAVAILABLE", 404], ["COPILOT_TASK_INVALID_TASK_INHERITANCE", 400],
    ["COPILOT_TASK_UNKNOWN_SOURCE_CHANGED", 409], ["OTHER_SOURCE_CHANGED", 409],
    ["OTHER_COPILOT_TASK_MEMORY_SOURCE_CHANGED", 409], ["COPILOT_TASK_MEMORY_SOURCE_CHANGED_EXTRA", 409],
    ["COPILOT_TASK_MEMORY_SOURCE_UNAVAILABLE", 409],
    ...RECOVERABLE.flatMap(([code]) => [401, 403, 503].map(status => [`COPILOT_TASK_${code.toUpperCase()}`, status] as [string, number])),
  ];
  for (const [code, status] of refusals) {
    const pointers: (string | null)[] = [];
    const client = new XiaoyuClient(async url => url.endsWith("/tasks") ? Response.json([]) : Response.json({ code }, { status }), id => pointers.push(id));
    await client.start(taskId);
    const state = client.getSnapshot();
    assert.equal(state.bundle, null); assert.equal(state.recoveryTaskId, null, `${status}:${code}`);
    assert.equal(pointers.at(-1), null); assert.equal(state.input, ""); assert.equal(state.notes, "");
  }
});

test("actual memory invalidation can recover from a cold link or loaded task into a clean current-source child", async () => {
  for (const cold of [true, false]) {
    setAuditStore(new InMemoryAuditStore());
    const workspaceId = randomUUID(), scope = { workspaceId, actorSub: "alice" };
    const account = { kind: "account" as const, id: randomUUID() };
    let version = "v1";
    const store = new InMemoryTaskStore(), memory = new InMemoryMemoryStore();
    const ctx: TaskContext = {
      workspaceId, sub: scope.actorSub, holder: { permissions: new Set(permissionsForRoles(["sales_rep"])) },
      entitlement: { ...EMPTY_ENTITLEMENT, product: "yucer", workspace_id: workspaceId, tier: "pro" },
      store, memory, sessions: new InMemoryCopilotStore(), source: async object => object.kind === account.kind && object.id === account.id ? { ...account, version } : null,
      refresh: async () => ctx,
    };
    const parent = unwrap(await createPrivateTask(ctx, { requestId: randomUUID(), goal: "OLD_PRIVATE_GOAL", targets: [account] }));
    unwrap(await changePrivateTask(ctx, parent.id, { action: "notes", revision: parent.revision, key: "notes", text: "OLD_PRIVATE_NOTE", contractVersion: "private-notes/1" }));
    const before = unwrap(await readPrivateTask(ctx, parent.id));
    const turn = await store.beginTurn(scope, parent.id, before.task.revision, randomUUID(), "OLD_PRIVATE_QUESTION", "question", "xiaoyu/1");
    assert.ok(turn); await store.finishTurn(scope, parent.id, turn.id, { answer: "OLD_PRIVATE_ANSWER", tokens: 1 });
    const remembered = await memory.create({ ...scope, requestId: randomUUID(), text: "OLD_PRIVATE_MEMORY", kind: "inference", origin: "user", taskId: null, messageIds: [], sources: [{ ...account, version }], parents: [] });
    await memory.bind(scope, parent.id, [{ id: remembered.id, revision: remembered.revision }]);
    const calls: { method: string; path: string; body: Record<string, unknown> }[] = [];
    const client = new XiaoyuClient(async (path, init) => {
      const method = init?.method ?? "GET", body = JSON.parse(String(init?.body ?? "{}"));
      calls.push({ method, path, body });
      const id = path.split("/")[4]!;
      if (path.endsWith("/inheritance")) return method === "GET" ? inheritanceGet(id, async () => ctx)
        : inheritancePost(new Request(`https://recovery.invalid${path}`, { ...init, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }), id, async () => ctx);
      return path.endsWith("/tasks") ? taskResponse(await listPrivateTasks(ctx)) : taskResponse(await readPrivateTask(ctx, id));
    }, () => {});
    if (!cold) {
      await client.start(parent.id); assert.equal(client.getSnapshot().bundle?.messages.at(-1)?.content, "OLD_PRIVATE_ANSWER");
      client.setInput("OLD_PRIVATE_UNSENT"); client.setNotes("OLD_PRIVATE_DIRTY_NOTE");
    }
    await memory.change(scope, remembered.id, remembered.revision, { text: "Corrected current memory" });
    version = "v2";
    if (cold) await client.start(parent.id); else await client.refresh(false);
    const invalidated = client.getSnapshot();
    assert.equal(invalidated.error, "COPILOT_TASK_MEMORY_SOURCE_CHANGED");
    assert.equal(invalidated.recoveryTaskId, parent.id); assert.equal(invalidated.bundle, null);
    assert.equal(invalidated.notes, ""); assert.equal(invalidated.input, "");
    assert.equal(invalidated.notesDirty, false); assert.equal(invalidated.inputDirty, false);
    const preview = await client.previewInheritance(); assert.ok(preview);
    assert.equal(preview.mode, "fresh_sources"); assert.equal(preview.goal, ""); assert.deepEqual(preview.drafts, []);
    assert.deepEqual(preview.targets.map(({ kind, id }) => ({ kind, id })), [account]);
    const child = await client.inheritTask({ mode: preview.mode, parentRevision: preview.parentRevision,
      goal: "Work from current customer facts", draftIds: [], targetRefs: [account] });
    assert.ok(child); assert.notEqual(child.id, parent.id);
    await client.select(child.id);
    const result = client.getSnapshot().bundle; assert.ok(result);
    assert.equal(result.task.id, child.id); assert.equal(result.task.goal, "Work from current customer facts");
    assert.deepEqual(result.references.map(({ kind, id, version }) => ({ kind, id, version })), [{ ...account, version: "v2" }]);
    assert.deepEqual(result.messages, []); assert.deepEqual(result.turns, []); assert.deepEqual(result.legacy, []);
    assert.equal(result.drafts.length, 1); assert.equal(readTaskInheritance(result.drafts[0]!.text)?.mode, "fresh_sources");
    assert.equal(result.drafts.some(draft => draft.contractVersion === "business-form/1"), false);
    assert.deepEqual(await memory.dependencies(scope, child.id), []);
    assert.doesNotMatch(JSON.stringify(result), /OLD_PRIVATE_/);
    const post = calls.filter(call => call.method === "POST");
    assert.equal(post.length, 1); assert.ok(post[0]!.path.endsWith("/inheritance"));
    assert.deepEqual(post[0]!.body.draftIds, []); assert.deepEqual(post[0]!.body.targetRefs, [account]);
  }
});
