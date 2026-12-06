import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { InMemoryAuditStore, setAuditStore } from "../../audit/lib/store";
import { permissionsForRoles } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { unwrap } from "../shared/result";
import { InMemoryCopilotStore } from "./store";
import { InMemoryTaskStore } from "./task-store";
import { changePrivateTask, createPrivateTask, inheritPrivateTask, previewTaskInheritance, readPrivateTask, type TaskContext } from "./task-service";
import { readTaskBrief } from "./lib/task-brief";
import { createTaskResult, readTaskResult } from "./lib/task-result";

function fixture() {
  setAuditStore(new InMemoryAuditStore());
  const store = new InMemoryTaskStore(), workspaceId = randomUUID(), scope = { workspaceId, actorSub: "alice" };
  const ctx: TaskContext = { workspaceId, sub: scope.actorSub, holder: { permissions: new Set(permissionsForRoles(["sales_rep"])) },
    entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: workspaceId, product: "yucer", tier: "pro" },
    store, sessions: new InMemoryCopilotStore(), source: async () => null, refresh: async () => ctx };
  return { ctx, store, scope };
}
test("selected analysis with escaped text fits the persistent reference and remains inheritable", async () => {
  const f = fixture(), task = unwrap(await createPrivateTask(f.ctx, { requestId: randomUUID(), goal: "Review", targets: [] }));
  const text = "line\n\"\\".repeat(1500);
  const turn = await f.store.beginTurn(f.scope, task.id, task.revision, randomUUID(), "Question", "hash", "xiaoyu/1");
  assert.ok(turn); await f.store.finishTurn(f.scope, task.id, turn.id, { answer: text, tokens: 1 });
  let state = unwrap(await readPrivateTask(f.ctx, task.id));
  const message = state.messages.find(row => row.role === "assistant")!;
  state = unwrap(await changePrivateTask(f.ctx, task.id, { action: "result", revision: state.task.revision, messageId: message.id, title: "Quoted multiline analysis" }));
  const draft = state.drafts.find(row => row.key.startsWith("result_"))!;
  assert.ok(draft.text.length <= 10000);
  const result = readTaskResult(draft.text); assert.ok(result);
  assert.equal(result.excerpt, true); assert.ok(text.startsWith(result.text));
  const preview = unwrap(await previewTaskInheritance(f.ctx, task.id));
  assert.ok(preview.drafts.some(row => row.id === draft.id && row.kind === "result"));
  const child = unwrap(await inheritPrivateTask(f.ctx, task.id, { requestId: randomUUID(), parentRevision: preview.parentRevision,
    mode: "selected", goal: "Continue with selected analysis", draftIds: [draft.id], targetRefs: [] }));
  assert.equal(readTaskResult(unwrap(await readPrivateTask(f.ctx, child.id)).drafts.find(row => row.key === draft.key)!.text)?.text, result.text);
});

test("analysis truncation keeps complete Unicode characters and reports all excerpts", () => {
  const metadata = { title: "Unicode reference", messageId: randomUUID(), turnId: randomUUID(), recordedBySub: "alice", recordedAt: new Date().toISOString() };
  for (const text of ["a".repeat(7999) + "\ud83d\ude80", "\ud83d\ude80".repeat(5000), "\"".repeat(8000)]) {
    const result = createTaskResult({ ...metadata, text }); assert.ok(result);
    assert.ok(JSON.stringify(result).length <= 10000); assert.ok(result.text.length <= 8000);
    assert.equal(result.text.isWellFormed(), true); assert.ok(text.startsWith(result.text));
    assert.equal(result.excerpt, result.text.length < text.length);
  }
});

test("oversized escaped progress is rejected before persistence and preserves the previous confirmed brief", async () => {
  const f = fixture(), task = unwrap(await createPrivateTask(f.ctx, { requestId: randomUUID(), goal: "Review", targets: [] }));
  let state = unwrap(await changePrivateTask(f.ctx, task.id, { action: "brief", revision: task.revision, briefId: null,
    currentStep: "Keep the confirmed step", decisions: [], remaining: [] }));
  const before = state.drafts.find(draft => draft.key === "task-brief")!;
  const escaped = Array.from({ length: 10 }, () => ({ text: '"'.repeat(300), object: null }));
  const rejected = await changePrivateTask(f.ctx, task.id, { action: "brief", revision: state.task.revision, briefId: before.id,
    currentStep: '"'.repeat(300), decisions: escaped, remaining: escaped });
  assert.equal(rejected.ok, false);
  if (!rejected.ok) assert.equal(rejected.violations[0]?.code, "invalid_task_brief");
  state = unwrap(await readPrivateTask(f.ctx, task.id));
  const after = state.drafts.find(draft => draft.key === "task-brief")!;
  assert.equal(after.id, before.id); assert.equal(after.text, before.text);
  assert.equal(readTaskBrief(after.text)?.currentStep, "Keep the confirmed step");
});
