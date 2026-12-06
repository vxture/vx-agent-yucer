import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { InMemoryTaskStore, taskCreationFingerprint, taskSeedDrafts, taskSeededCreationFingerprint, type TaskSeed } from "../task-store";
import { inheritanceSelectionMatches, readTaskInheritance, serializeTaskInheritance, taskDraftInheritanceIdentity, TASK_INHERITANCE_KEY, TASK_INHERITANCE_VERSION, type TaskInheritance } from "./task-inheritance";
import { TASK_RULE_VERSION } from "./task-contract";

function fixture() {
  const draft = { id: randomUUID(), key: "notes", revision: 7, text: "An explicitly retained private note" };
  const source = { kind: "account" as const, id: randomUUID(), version: "current-v1" };
  const manifest: TaskInheritance = { version: TASK_INHERITANCE_VERSION, mode: "selected", parentTaskId: randomUUID(), parentRevision: 7,
    selection: [taskDraftInheritanceIdentity(draft)], sources: [source], selectedTargets: [{ kind: source.kind, id: source.id }] };
  const seed: TaskSeed = { drafts: [{ key: "notes", text: draft.text }], inheritance: manifest };
  const refs = [{ ...source, role: "target" as const }];
  return { draft, source, manifest, seed, refs };
}

test("inheritance metadata round-trips exact provenance and canonicalizes order without retaining text or authorization", () => {
  const f = fixture(), other = { kind: "segment" as const, id: randomUUID(), version: "v2" };
  f.manifest.sources.push(other);
  const encoded = serializeTaskInheritance(f.manifest);
  assert.equal(serializeTaskInheritance({ ...f.manifest, sources: [...f.manifest.sources].reverse() }), encoded);
  assert.deepEqual(readTaskInheritance(encoded), JSON.parse(encoded));
  assert.ok(!encoded.includes(f.draft.text)); assert.ok(!encoded.includes("grant"));
  assert.equal(readTaskInheritance(JSON.stringify({ ...f.manifest, workspaceId: randomUUID() })), null);
  assert.equal(readTaskInheritance(JSON.stringify({ ...f.manifest, actorSub: "someone else" })), null);
  assert.equal(readTaskInheritance(JSON.stringify({ ...f.manifest, grants: [] })), null);
});

test("selection identity detects changed text, new draft id, changed revision and changed key independently", () => {
  const f = fixture(), selected = taskDraftInheritanceIdentity(f.draft);
  assert.equal(inheritanceSelectionMatches(f.draft, selected), true);
  for (const draft of [{ ...f.draft, text: "Changed" }, { ...f.draft, id: randomUUID() }, { ...f.draft, revision: 8 }, { ...f.draft, key: "other" }])
    assert.equal(inheritanceSelectionMatches(draft, selected), false);
});

test("malformed, duplicate, oversized and authority-bearing inheritance manifests are refused", () => {
  const f = fixture();
  const invalid = [null, [], {}, { ...f.manifest, parentRevision: 0 }, { ...f.manifest, parentTaskId: "other" },
    { ...f.manifest, selection: [f.manifest.selection[0], f.manifest.selection[0]] },
    { ...f.manifest, selection: [{ ...f.manifest.selection[0], grantId: randomUUID() }] },
    { ...f.manifest, selection: [{ ...f.manifest.selection[0], hash: "bad" }] },
    { ...f.manifest, selection: [{ ...f.manifest.selection[0], key: TASK_INHERITANCE_KEY }] },
    { ...f.manifest, sources: [f.source, f.source] }, { ...f.manifest, sources: [{ ...f.source, workspaceId: randomUUID() }] },
    { ...f.manifest, sources: [{ ...f.source, version: "" }] },
    { ...f.manifest, key: "notes" },
    { ...f.manifest, selectedTargets: [f.manifest.selectedTargets[0], f.manifest.selectedTargets[0]] },
  ];
  for (const value of invalid) assert.equal(readTaskInheritance(JSON.stringify(value)), null);
  assert.equal(readTaskInheritance("bad JSON"), null);
  assert.equal(readTaskInheritance("x".repeat(32769)), null);
});

test("the metadata container can preserve the existing hundred-source closure without dropping sources", () => {
  const f = fixture();
  f.manifest.sources = Array.from({ length: 100 }, () => ({ kind: "account", id: randomUUID(), version: "f".repeat(64) }));
  const text = serializeTaskInheritance(f.manifest);
  assert.ok(text.length > 10000);
  assert.equal(readTaskInheritance(text)?.sources.length, 100);
});

test("fresh source lineage carries only new selected target snapshots and no selected private text", () => {
  const f = fixture();
  assert.equal(readTaskInheritance(JSON.stringify({ ...f.manifest, mode: "fresh_sources" })), null);
  assert.equal(readTaskInheritance(JSON.stringify({ ...f.manifest, mode: "fresh_sources", selection: [], selectedTargets: [] })), null);
  assert.equal(readTaskInheritance(JSON.stringify({ ...f.manifest, mode: "fresh_sources", selection: [], sources: [] })), null);
  const fresh: TaskInheritance = { ...f.manifest, mode: "fresh_sources", selection: [] };
  assert.equal(readTaskInheritance(serializeTaskInheritance(fresh))?.mode, "fresh_sources");
  assert.equal(readTaskInheritance(serializeTaskInheritance(fresh))?.sources[0]?.version, f.source.version);
  assert.throws(() => taskSeedDrafts({ drafts: [{ key: "notes", text: "Cannot smuggle an old note into a fresh phase" }], inheritance: fresh }), /invalid_task_inheritance/);
  const { mode: _mode, ...old } = f.manifest;
  assert.equal(readTaskInheritance(JSON.stringify(old))?.mode, "selected");
});

test("atomic seed preparation reserves lineage metadata and refuses duplicate keys, form copying and draft overflow", () => {
  const f = fixture();
  assert.throws(() => taskSeedDrafts({ ...f.seed, drafts: [{ key: TASK_INHERITANCE_KEY, text: "forged" }] }), /invalid_task_inheritance/);
  assert.throws(() => taskSeedDrafts({ ...f.seed, drafts: [f.seed.drafts[0]!, f.seed.drafts[0]!] }), /invalid_task_inheritance/);
  assert.throws(() => taskSeedDrafts({ ...f.seed, drafts: [{ key: "form", text: "{}", contractVersion: "business-form/1" }] }), /invalid_task_inheritance/);
  assert.throws(() => taskSeedDrafts({ ...f.seed, drafts: [{ key: "notes", text: "x".repeat(10001) }] }), /invalid_task_inheritance/);
  assert.throws(() => taskSeedDrafts({ ...f.seed, drafts: Array.from({ length: 20 }, (_, i) => ({ key: `note_${i}`, text: "text" })) }), /task_draft_limit/);
});

test("a seeded task is created once with its complete initial state and independent private session", async () => {
  const f = fixture(), store = new InMemoryTaskStore(), scope = { workspaceId: randomUUID(), actorSub: "alice" }, requestId = randomUUID();
  const tasks = await Promise.all(Array.from({ length: 4 }, () => store.createSeeded(scope, "Next phase", TASK_RULE_VERSION, f.refs, requestId, f.seed)));
  assert.equal(new Set(tasks.map(task => task.id)).size, 1);
  const task = tasks[0]!, bundle = (await store.load(scope, task.id, true))!;
  assert.equal(task.revision, 1); assert.notEqual(task.id, f.manifest.parentTaskId);
  assert.equal(task.requestId, requestId);
  assert.equal((await store.findByRequest(scope, requestId))?.id, task.id);
  assert.equal(await store.findByRequest({ ...scope, actorSub: "bob" }, requestId), null);
  assert.equal(await store.findByRequest({ ...scope, workspaceId: randomUUID() }, requestId), null);
  assert.equal(await store.findByRequest(scope, randomUUID()), null);
  assert.equal(bundle.drafts.length, 2); assert.ok(bundle.drafts.every(draft => draft.revision === 1));
  assert.equal(bundle.messages.length, 0); assert.equal(bundle.turns.length, 0); assert.equal(bundle.legacy.length, 0);
  assert.equal(bundle.checkpoint?.taskRevision, 1); assert.equal(bundle.checkpoint?.lastSeq, 0);
  assert.equal(bundle.references.length, 1);
  assert.deepEqual(readTaskInheritance(bundle.drafts.find(draft => draft.key === TASK_INHERITANCE_KEY)!.text), readTaskInheritance(serializeTaskInheritance(f.manifest)));
  assert.equal(await store.load({ ...scope, actorSub: "bob" }, task.id, true), null);
  assert.equal(await store.load({ ...scope, workspaceId: randomUUID() }, task.id, true), null);
});

test("seeded idempotency binds parent, selection, copied content, targets and goal without partially mutating an existing task", async () => {
  const f = fixture(), store = new InMemoryTaskStore(), scope = { workspaceId: randomUUID(), actorSub: "alice" }, requestId = randomUUID();
  const task = await store.createSeeded(scope, "Next", TASK_RULE_VERSION, f.refs, requestId, f.seed);
  const before = await store.load(scope, task.id, true);
  const seeds = [
    { ...f.seed, inheritance: { ...f.manifest, parentTaskId: randomUUID() } },
    { ...f.seed, inheritance: { ...f.manifest, parentRevision: 8 } },
    { ...f.seed, inheritance: { ...f.manifest, selection: [] } },
    { ...f.seed, inheritance: { ...f.manifest, selectedTargets: [] } },
    { ...f.seed, drafts: [{ key: "notes", text: "Different retained text" }] },
  ];
  for (const seed of seeds) await assert.rejects(store.createSeeded(scope, "Next", TASK_RULE_VERSION, f.refs, requestId, seed), /request_conflict/);
  await assert.rejects(store.createSeeded(scope, "Different goal", TASK_RULE_VERSION, f.refs, requestId, f.seed), /request_conflict/);
  await assert.rejects(store.createSeeded(scope, "Next", TASK_RULE_VERSION, [{ ...f.refs[0]!, version: "v2" }], requestId, f.seed), /request_conflict/);
  assert.deepEqual(await store.load(scope, task.id, true), before);
  assert.equal((await store.list(scope)).length, 1);
});

test("invalid seeds create no task and the legacy creation fingerprint remains compatible", async () => {
  const f = fixture(), store = new InMemoryTaskStore(), scope = { workspaceId: randomUUID(), actorSub: "alice" };
  await assert.rejects(store.createSeeded(scope, "Next", TASK_RULE_VERSION, f.refs, randomUUID(), { ...f.seed, drafts: [{ key: "bad key", text: "note" }] }), /invalid_task_inheritance/);
  assert.deepEqual(await store.list(scope), []);
  const legacy = await store.create(scope, "Legacy", TASK_RULE_VERSION, f.refs, randomUUID());
  assert.equal(legacy.requestHash, taskCreationFingerprint("Legacy", f.refs));
  assert.notEqual(legacy.requestHash, taskSeededCreationFingerprint("Legacy", f.refs, { drafts: [] }));
});

test("system draft metadata reads keep only latest reserved keys and enforce scope without loading private text", async () => {
  const f = fixture(), store = new InMemoryTaskStore(), scope = { workspaceId: randomUUID(), actorSub: "alice" };
  const task = await store.createSeeded(scope, "Child", TASK_RULE_VERSION, f.refs, randomUUID(), f.seed);
  assert.deepEqual((await store.systemDrafts(scope, task.id)).map(draft => draft.key), [TASK_INHERITANCE_KEY]);
  await store.mutate(scope, task.id, 1, { ruleVersion: TASK_RULE_VERSION, draft: { key: "task-continuity", text: "first marker" } });
  await store.mutate(scope, task.id, 2, { ruleVersion: TASK_RULE_VERSION, draft: { key: "task-continuity", text: "latest marker" } });
  const metadata = await store.systemDrafts(scope, task.id);
  assert.equal(metadata.length, 2); assert.equal(metadata.find(draft => draft.key === "task-continuity")?.text, "latest marker");
  assert.ok(!metadata.some(draft => draft.key === "notes"));
  metadata[0]!.text = "caller must not mutate stored metadata";
  assert.notEqual((await store.systemDrafts(scope, task.id))[0]!.text, metadata[0]!.text);
  assert.deepEqual(await store.systemDrafts({ ...scope, actorSub: "bob" }, task.id), []);
  assert.deepEqual(await store.systemDrafts({ ...scope, workspaceId: randomUUID() }, task.id), []);
  assert.deepEqual((await store.load(scope, task.id))?.drafts, []);
});
