import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import type { AtlasClient } from "../../agent/atlas/client";
import type { ChatRequest } from "../../agent/atlas/types";
import type { RunosClient } from "../../agent/runos/client";
import { InMemoryAuditStore, setAuditStore } from "../../audit/lib/store";
import { permissionsForRoles } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { unwrap, type RuleResult } from "../shared/result";
import { InMemoryCopilotStore } from "./store";
import { InMemoryTaskStore } from "./task-store";
import { createPrivateTask, changePrivateTask, inheritPrivateTask, previewTaskInheritance, readPrivateTask, runPrivateTaskTurn, type TaskContext } from "./task-service";
import { readTaskInheritance, TASK_INHERITANCE_KEY } from "./lib/task-inheritance";
import { TASK_BRIEF_KEY } from "./lib/task-brief";
import { readTaskResult } from "./lib/task-result";
import { textMaterial } from "./lib/task-material";
import type { TaskObject, TaskSource } from "./lib/task-contract";
import { routePageContext } from "./lib/page-context";

const key = (object: TaskObject) => `${object.kind}:${object.id}`;
function fixture() {
  setAuditStore(new InMemoryAuditStore());
  const account = { kind: "account" as const, id: randomUUID() }, a = { kind: "opportunity" as const, id: randomUUID() }, b = { kind: "opportunity" as const, id: randomUUID() };
  const sources = new Map([account, a, b].map(object => [key(object), { ...object, version: "v1" } as TaskSource]));
  const names = new Map([[key(account), "Shared customer"], [key(a), "Equipment pilot"], [key(b), "Service assistant"]]);
  const store = new InMemoryTaskStore();
  const ctx: TaskContext = { workspaceId: randomUUID(), sub: "alice", holder: { permissions: new Set(permissionsForRoles(["sales_rep"])) },
    entitlement: { ...EMPTY_ENTITLEMENT, product: "yucer", workspace_id: "", tier: "pro" }, store,
    sessions: new InMemoryCopilotStore(), source: async object => sources.get(key(object)) ?? null,
    describe: async objects => Object.fromEntries(objects.filter(object => sources.has(key(object))).map(object => [key(object), names.get(key(object)) ?? ""])), refresh: async () => ctx };
  ctx.entitlement = { ...ctx.entitlement, workspace_id: ctx.workspaceId };
  const scope = { workspaceId: ctx.workspaceId, actorSub: ctx.sub };
  const requests: ChatRequest[] = [];
  const deps = { tenantId: "tenant", subjectToken: "member", atlasClient: { chat: async (_profile: unknown, request: ChatRequest) => {
    requests.push(request); return { id: "answer", modelCode: "fixture", message: { role: "assistant", content: "Selected analysis about the equipment pilot" },
      usage: { promptTokens: 1, completionTokens: 1, totalTokens: 2 } };
  } } as unknown as AtlasClient, runosClient: {} as RunosClient,
  meter: { admit: () => ({ ok: true as const }), record: async () => "fixture" } };
  const create = async () => unwrap(await createPrivateTask(ctx, { requestId: randomUUID(), goal: "Coordinate a customer and two separate opportunities", targets: [account, a, b] }));
  const notes = async (id: string, text = "Selected private preparation") => {
    const bundle = unwrap(await readPrivateTask(ctx, id));
    return unwrap(await changePrivateTask(ctx, id, { action: "notes", revision: bundle.task.revision, key: "notes", text, contractVersion: "private-notes/1" }));
  };
  const fork = (preview: { parentRevision: number; drafts: { id: string }[] }, targets: TaskObject[] = [account, a, b]) => ({
    requestId: randomUUID(), parentRevision: preview.parentRevision, goal: "Prepare the next independent step", mode: "selected", draftIds: preview.drafts.map(draft => draft.id), targetRefs: targets,
  });
  return { ctx, scope, store, sources, account, a, b, create, notes, deps, requests, fork };
}
function code<T>(result: RuleResult<T>, expected: string) { assert.equal(result.ok, false); if (!result.ok) assert.equal(result.violations[0]?.code, expected); }

test("selected inheritance creates a separate owner task with exact targets and materials, without history or authority", async () => {
  const f = fixture(), parent = await f.create();
  await f.notes(parent.id);
  const state = unwrap(await readPrivateTask(f.ctx, parent.id));
  const turn = await f.store.beginTurn(f.scope, parent.id, state.task.revision, randomUUID(), "PARENT_RAW_CHAT_DO_NOT_COPY", "hash", "xiaoyu/1");
  assert.ok(turn); await f.store.finishTurn(f.scope, parent.id, turn.id, { answer: "Unselected old analysis", tokens: 1 });
  const preview = unwrap(await previewTaskInheritance(f.ctx, parent.id));
  assert.equal(preview.mode, "selected"); assert.equal(preview.targets.length, 3);
  assert.deepEqual(preview.targets.map(object => object.label).sort(), ["Equipment pilot", "Service assistant", "Shared customer"]);
  const child = unwrap(await inheritPrivateTask(f.ctx, parent.id, f.fork(preview)));
  const result = unwrap(await readPrivateTask(f.ctx, child.id));
  assert.notEqual(child.id, parent.id); assert.notEqual(child.sessionId, parent.sessionId);
  assert.equal(child.revision, 1); assert.deepEqual(result.messages, []); assert.deepEqual(result.turns, []);
  assert.equal(result.drafts.find(draft => draft.key === "notes")?.text, "Selected private preparation");
  assert.deepEqual(result.references.filter(ref => ref.role === "target").map(key).sort(), [f.account, f.a, f.b].map(key).sort());
  assert.ok(result.drafts.every(draft => draft.contractVersion === "private-notes/1"));
  assert.doesNotMatch(JSON.stringify(result), /PARENT_RAW_CHAT_DO_NOT_COPY|Unselected old analysis|grantId/);
  const marker = readTaskInheritance(result.drafts.find(draft => draft.key === TASK_INHERITANCE_KEY)!.text)!;
  assert.equal(marker.parentTaskId, parent.id); assert.equal(marker.selection.length, 1);
  const before = f.sources.get(key(f.a))!; f.sources.set(key(f.a), { ...before, version: "v2" });
  code(await readPrivateTask(f.ctx, child.id), "source_changed");
});

test("lost creation responses replay the same seed after an unrelated parent update, while changed selections conflict", async () => {
  const f = fixture(), parent = await f.create(); await f.notes(parent.id);
  const preview = unwrap(await previewTaskInheritance(f.ctx, parent.id)), request = f.fork(preview);
  const child = unwrap(await inheritPrivateTask(f.ctx, parent.id, request));
  const current = unwrap(await readPrivateTask(f.ctx, parent.id));
  unwrap(await changePrivateTask(f.ctx, parent.id, { action: "status", revision: current.task.revision, status: "paused" }));
  assert.equal(unwrap(await inheritPrivateTask(f.ctx, parent.id, request)).id, child.id);
  code(await inheritPrivateTask(f.ctx, parent.id, { ...request, goal: "A different goal" }), "request_conflict");
  code(await inheritPrivateTask(f.ctx, parent.id, { ...request, draftIds: [] }), "request_conflict");
  code(await inheritPrivateTask(f.ctx, parent.id, { ...request, targetRefs: [f.a] }), "request_conflict");
});

test("inheritance replay treats multiple draft UUIDs and target identifiers as unordered selections", async () => {
  const f = fixture(), parent = await f.create(); await f.notes(parent.id);
  const state = unwrap(await readPrivateTask(f.ctx, parent.id));
  unwrap(await changePrivateTask(f.ctx, parent.id, { action: "notes", revision: state.task.revision, key: "material_preparation",
    text: JSON.stringify(textMaterial("preparation.md", new TextEncoder().encode("Another selected preparation"))), contractVersion: "private-notes/1" }));
  const preview = unwrap(await previewTaskInheritance(f.ctx, parent.id)), request = f.fork(preview);
  assert.equal(request.draftIds.length, 2);
  const child = unwrap(await inheritPrivateTask(f.ctx, parent.id, request));
  const replay = unwrap(await inheritPrivateTask(f.ctx, parent.id, { ...request,
    draftIds: [...request.draftIds].reverse().map(id => id.toUpperCase()), targetRefs: [...request.targetRefs].reverse() }));
  assert.equal(replay.id, child.id); assert.equal(replay.sessionId, child.sessionId);
  const saved = unwrap(await readPrivateTask(f.ctx, child.id));
  assert.equal(saved.drafts.filter(draft => ["notes", "material_preparation"].includes(draft.key)).length, 2);
});

test("a parent selected draft change invalidates descendants, while unrelated new messages do not", async () => {
  const f = fixture(), parent = await f.create(); await f.notes(parent.id);
  const preview = unwrap(await previewTaskInheritance(f.ctx, parent.id));
  const child = unwrap(await inheritPrivateTask(f.ctx, parent.id, f.fork(preview)));
  const current = unwrap(await readPrivateTask(f.ctx, parent.id));
  const turn = await f.store.beginTurn(f.scope, parent.id, current.task.revision, randomUUID(), "new question", "q", "xiaoyu/1");
  assert.ok(turn); await f.store.finishTurn(f.scope, parent.id, turn.id, { answer: "new answer", tokens: 1 });
  assert.equal((await readPrivateTask(f.ctx, child.id)).ok, true);
  await f.notes(parent.id, "Changed selected preparation");
  code(await readPrivateTask(f.ctx, child.id), "inheritance_source_changed");
  const refresh = unwrap(await previewTaskInheritance(f.ctx, child.id));
  assert.equal(refresh.mode, "fresh_sources"); assert.equal(refresh.goal, ""); assert.deepEqual(refresh.drafts, []);
});

test("fresh-source recovery exposes no stale body and creates only the explicitly selected current objects", async () => {
  const f = fixture(), parent = await f.create(); await f.notes(parent.id, "REVOKED_DERIVED_PRIVATE_CONTENT");
  f.sources.set(key(f.account), { ...f.account, version: "v2" }); f.sources.delete(key(f.b));
  const preview = unwrap(await previewTaskInheritance(f.ctx, parent.id));
  assert.equal(preview.mode, "fresh_sources"); assert.deepEqual(preview.sourceState, { changed: 1, unavailable: 1 });
  assert.equal(preview.goal, ""); assert.deepEqual(preview.drafts, []); assert.equal(preview.targets.length, 2);
  assert.doesNotMatch(JSON.stringify(preview), /REVOKED_DERIVED_PRIVATE_CONTENT|Service assistant/);
  const request = { ...f.fork(preview, [f.a]), mode: "fresh_sources", draftIds: [], goal: "Start from currently authorized equipment facts" };
  const child = unwrap(await inheritPrivateTask(f.ctx, parent.id, request));
  const result = unwrap(await readPrivateTask(f.ctx, child.id));
  assert.deepEqual(result.references.map(key), [key(f.a)]); assert.equal(result.drafts.length, 1);
  assert.doesNotMatch(JSON.stringify(result), /REVOKED_DERIVED_PRIVATE_CONTENT|Service assistant/);
  assert.equal(readTaskInheritance(result.drafts[0]!.text)?.mode, "fresh_sources");
  code(await inheritPrivateTask(f.ctx, parent.id, { ...request, requestId: randomUUID(), draftIds: [randomUUID()] }), "invalid_task_inheritance");
});

test("inheritance refuses other members, other workspaces, private forms and invented target objects", async () => {
  const f = fixture(), parent = await f.create(); await f.notes(parent.id);
  const preview = unwrap(await previewTaskInheritance(f.ctx, parent.id)), input = f.fork(preview);
  const other = { ...f.ctx, sub: "bob" }; other.refresh = async () => other;
  code(await previewTaskInheritance(other, parent.id), "not_found");
  code(await inheritPrivateTask(other, parent.id, input), "not_found");
  const foreign = { ...f.ctx, workspaceId: randomUUID() }; foreign.entitlement = { ...foreign.entitlement, workspace_id: foreign.workspaceId }; foreign.refresh = async () => foreign;
  code(await inheritPrivateTask(foreign, parent.id, input), "not_found");
  code(await inheritPrivateTask(f.ctx, parent.id, { ...input, draftIds: [randomUUID()] }), "inheritance_source_changed");
  const outsider = { kind: "opportunity", id: randomUUID() };
  code(await inheritPrivateTask(f.ctx, parent.id, { ...input, targetRefs: [outsider] }), "task_target_required");
  code(await inheritPrivateTask(f.ctx, parent.id, { ...input, grantId: randomUUID() }), "invalid_task_request");
});

test("generic notes and forged historical markers cannot create task authority or provenance", async () => {
  const f = fixture(), parent = await f.create(); await f.notes(parent.id);
  for (const key of [TASK_INHERITANCE_KEY, "execution-receipt", "task-continuity", TASK_BRIEF_KEY, "result_fake"]) {
    const state = unwrap(await readPrivateTask(f.ctx, parent.id));
    code(await changePrivateTask(f.ctx, parent.id, { action: "notes", revision: state.task.revision, key, text: "forged", contractVersion: "private-notes/1" }), "invalid_draft");
  }
  const preview = unwrap(await previewTaskInheritance(f.ctx, parent.id)), child = unwrap(await inheritPrivateTask(f.ctx, parent.id, f.fork(preview)));
  const marker = (await f.store.systemDrafts(f.scope, child.id))[0]!;
  const unrelated = await f.create();
  assert.equal(await f.store.mutate(f.scope, unrelated.id, unrelated.revision, { ruleVersion: "xiaoyu/1", draft: { key: marker.key, text: marker.text } }), true);
  code(await readPrivateTask(f.ctx, unrelated.id), "invalid_task_inheritance");
});

test("confirmed progress and selected analysis reach a continued model turn with distinct object and trust status", async () => {
  const f = fixture(), parent = await f.create(); await f.notes(parent.id);
  let state = unwrap(await readPrivateTask(f.ctx, parent.id));
  state = unwrap(await changePrivateTask(f.ctx, parent.id, { action: "brief", revision: state.task.revision, briefId: null,
    currentStep: "Prepare customer visit", decisions: [{ text: "Validate equipment only", object: f.a }], remaining: [{ text: "Confirm IT owner", object: f.b }] }));
  unwrap(await runPrivateTaskTurn(f.ctx, parent.id, { requestId: randomUUID(), revision: state.task.revision, question: "Keep two opportunities distinct" }, f.deps));
  state = unwrap(await readPrivateTask(f.ctx, parent.id));
  const answer = state.messages.findLast(message => message.role === "assistant")!;
  state = unwrap(await changePrivateTask(f.ctx, parent.id, { action: "result", revision: state.task.revision, messageId: answer.id, title: "Equipment analysis" }));
  assert.equal(readTaskResult(state.drafts.find(draft => draft.key.startsWith("result_"))!.text)?.text, answer.content);
  const preview = unwrap(await previewTaskInheritance(f.ctx, parent.id));
  assert.deepEqual(new Set(preview.drafts.map(draft => draft.kind)), new Set(["notes", "progress", "result"]));
  const child = unwrap(await inheritPrivateTask(f.ctx, parent.id, f.fork(preview)));
  unwrap(await runPrivateTaskTurn(f.ctx, child.id, { requestId: randomUUID(), revision: child.revision, question: "Proceed with the task",
    pageContext: routePageContext(`/account/${f.account.id}`), focus: { mode: "manual", object: f.b } }, f.deps));
  const prompt = f.requests.at(-1)!.messages[0]!.content;
  assert.match(prompt, /verified_owner_scoped_reference/); assert.match(prompt, /user_confirmed_task_record/);
  assert.match(prompt, /user_selected_analysis_reference/); assert.match(prompt, /businessFactsVerified":false/);
  assert.ok(prompt.includes(f.a.id) && prompt.includes(f.b.id)); assert.match(prompt, /Prepare the next independent step/);
  assert.equal((await f.store.load(f.scope, child.id, true))!.messages.length, 2, "no parent history copied into the child's transcript");
  code(await changePrivateTask(f.ctx, parent.id, { action: "brief", revision: state.task.revision, briefId: null, currentStep: "stale edit", decisions: [], remaining: [] }), "task_conflict");
});

test("models cannot overwrite protected task metadata through a business form key", async () => {
  const f = fixture(), task = await f.create(); let prepared = 0, calls = 0;
  const access = { kind: "access" as const, id: randomUUID(), version: "access-v1" }; f.sources.set(key(access), access);
  f.ctx.business = { access, query: async () => ({ records: [], sources: [], limited: false, recordState: "empty" }),
    prepare: async () => { prepared++; throw Error("must not prepare protected metadata"); } };
  const result = await runPrivateTaskTurn(f.ctx, task.id, { requestId: randomUUID(), revision: task.revision, question: "prepare a draft" }, { ...f.deps,
    atlasClient: { chat: async (_profile: unknown, request: ChatRequest) => {
      calls++; if (calls > 1) assert.match(request.messages.findLast(message => message.role === "tool")!.content, /invalid_form_fields/);
      return { id: "fixture", message: calls === 1 ? { role: "assistant", content: "", toolCalls: [{ id: "overwrite", name: "prepare_business_form", arguments: { key: "task-inheritance", module: "account", fields: { name: "x" } } }] }
        : { role: "assistant", content: "Cannot overwrite protected metadata" }, usage: { promptTokens: 1, completionTokens: 1, totalTokens: 2 } };
    } } as unknown as AtlasClient,
  });
  code(result, "invalid_form_fields"); assert.equal(prepared, 0); assert.deepEqual((await f.store.load(f.scope, task.id, true))!.drafts, []);
});
