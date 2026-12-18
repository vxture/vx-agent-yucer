import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { permissionsForRoles } from "../../authz/catalog";
import { InMemoryCopilotStore } from "./store";
import { InMemoryTaskStore } from "./task-store";
import { InMemoryMemoryStore } from "./memory-store";
import {
  createPrivateMemory,
  changePrivateMemory,
  listPrivateMemories,
  recallPrivateMemories,
  searchPrivateHistory,
  captureTaskMemories,
  checkTaskMemory,
  memoryUsable,
} from "./memory-service";
import {
  createPrivateTask,
  readPrivateTask,
  runPrivateTaskTurn,
  changePrivateTask,
  inheritPrivateTask,
  type TaskContext,
} from "./task-service";
import type { AtlasClient } from "../../agent/atlas/client";
import type { RunosClient } from "../../agent/runos/client";
import { unwrap } from "../shared/result";
import { InMemoryKnowledgeStore } from "./knowledge-store";
function fixture() {
  const workspaceId = randomUUID(),
    store = new InMemoryTaskStore(),
    memory = new InMemoryMemoryStore(),
    sessions = new InMemoryCopilotStore(),
    object = { kind: "segment" as const, id: randomUUID() };
  let version: string | null = "v1";
  const c: TaskContext = {
    workspaceId,
    sub: "alice",
    store,
    memory,
    sessions,
    holder: { permissions: new Set(permissionsForRoles(["sales_rep"])) },
    entitlement: {
      ...EMPTY_ENTITLEMENT,
      workspace_id: workspaceId,
      product: "yucer",
      tier: "pro",
    },
    source: async (o) =>
      o.id === object.id && version ? { ...o, version } : null,
    refresh: async () => c,
  };
  const scope = { workspaceId, actorSub: c.sub };
  const create = async (
    text = "GIS market budget decision",
    objects: unknown[] = [],
  ) =>
    unwrap(
      await createPrivateMemory(c, {
        requestId: randomUUID(),
        text,
        kind: "decision",
        objects,
      }),
    );
  const task = async () =>
    unwrap(
      await createPrivateTask(c, {
        requestId: randomUUID(),
        goal: "GIS market",
      }),
    );
  const alternate = (patch: Partial<TaskContext>) => {
    const other = { ...c, ...patch };
    other.refresh = async () => other;
    return other;
  };
  return {
    c,
    scope,
    object,
    store,
    memory,
    create,
    task,
    alternate,
    version: (v: string | null) => {
      version = v;
    },
  };
}

async function inheritedMemoryFixture() {
  const f = fixture(), parent = await f.task();
  const bundle = unwrap(await changePrivateTask(f.c, parent.id, { action: "notes", revision: parent.revision, key: "notes",
    text: "Secret inherited context", contractVersion: "private-notes/1" }));
  const memory = await f.create("Zebra ultraviolet");
  assert.equal(await f.memory.bind(f.scope, parent.id, [{ id: memory.id, revision: memory.revision }]), true);
  const child = unwrap(await inheritPrivateTask(f.c, parent.id, { requestId: randomUUID(), parentRevision: bundle.task.revision,
    goal: "Next phase", mode: "selected", draftIds: [bundle.drafts.find(draft => draft.key === "notes")!.id], targetRefs: [] }));
  return { ...f, parent, child, dependency: memory };
}

test("inherited history and capture recheck a stopped parent dependency before exposing text or calling a model", async () => {
  const f = await inheritedMemoryFixture();
  const turn = await f.store.beginTurn(f.scope, f.child.id, f.child.revision, randomUUID(), "Summarize inherited context", "q", "xiaoyu/1");
  assert.ok(turn);
  await f.store.finishTurn(f.scope, f.child.id, turn.id, { answer: "Secret inherited context", tokens: 1 });
  await f.memory.change(f.scope, f.dependency.id, f.dependency.revision, { state: "stopped" });
  assert.equal((await readPrivateTask(f.c, f.child.id)).ok, false);
  assert.deepEqual(unwrap(await searchPrivateHistory(f.c, "Secret inherited")).items, []);
  let calls = 0;
  const captured = await captureTaskMemories(f.c, f.child.id, { tenantId: "tenant", atlasClient: { chat: async () => { calls++; throw Error("must not call"); } } as unknown as AtlasClient, runosClient: {} as RunosClient });
  assert.equal(captured.ok, false); assert.equal(calls, 0);
  assert.equal((await createPrivateMemory(f.c, { requestId: randomUUID(), text: "Do not revive revoked context", kind: "inference", taskId: f.child.id })).ok, false);
});

test("memory derived from a selected child retains ancestor private and knowledge dependencies after creation", async () => {
  const f = await inheritedMemoryFixture(), knowledge = new InMemoryKnowledgeStore();
  f.c.knowledge = knowledge;
  const entry = await knowledge.create({ ...f.scope, requestId: randomUUID(), title: "Prior research", text: "Background", kind: "inference",
    audience: "workspace", memberSubs: [], sources: [], reviewedDigest: "reviewed" });
  await knowledge.bind(f.scope, f.parent.id, [{ id: entry.id, revision: entry.revision }]);
  const derived = unwrap(await createPrivateMemory(f.c, { requestId: randomUUID(), text: "Secret inherited context", kind: "inference", taskId: f.child.id }));
  const persisted = (await f.memory.get(f.scope, derived.id))!;
  assert.deepEqual(persisted.parents, [{ id: f.dependency.id, revision: f.dependency.revision }]);
  assert.deepEqual(persisted.knowledgeSources, [{ id: entry.id, revision: entry.revision }]);
  await f.memory.change(f.scope, f.dependency.id, f.dependency.revision, { state: "stopped" });
  assert.equal(unwrap(await listPrivateMemories(f.c)).items.find(row => row.id === derived.id)?.text, null);
  await f.memory.change(f.scope, f.dependency.id, f.dependency.revision + 1, { state: "active" });
  assert.equal(unwrap(await listPrivateMemories(f.c)).items.find(row => row.id === derived.id)?.available, false, "reactivation is a new revision and cannot relabel old derivatives");
});

test("automatic extraction from a selected child binds ancestor dependencies to the captured memory", async () => {
  const f = await inheritedMemoryFixture();
  const turn = await f.store.beginTurn(f.scope, f.child.id, f.child.revision, randomUUID(), "I choose a weekly customer visit", "q", "xiaoyu/1");
  assert.ok(turn); await f.store.finishTurn(f.scope, f.child.id, turn.id, { answer: "Recorded as a private choice", tokens: 1 });
  const message = (await f.store.load(f.scope, f.child.id, true))!.messages[0]!;
  const captured = unwrap(await captureTaskMemories(f.c, f.child.id, { tenantId: "tenant", atlasClient: { chat: async () => ({
    message: { role: "assistant", content: JSON.stringify([{ text: "Weekly customer visit", kind: "decision", messageId: message.id, quote: "choose a weekly customer visit" }]) },
    usage: { promptTokens: 1, completionTokens: 1, totalTokens: 2 },
  }) } as unknown as AtlasClient, runosClient: {} as RunosClient }));
  const persisted = (await f.memory.get(f.scope, captured.items[0]!.id))!;
  assert.deepEqual(persisted.parents, [{ id: f.dependency.id, revision: f.dependency.revision }]);
  await f.memory.change(f.scope, f.dependency.id, f.dependency.revision, { state: "stopped" });
  assert.equal(unwrap(await listPrivateMemories(f.c)).items.find(row => row.id === persisted.id)?.available, false);
});

test("correcting a selected parent note invalidates an already persisted derived memory and its recall", async () => {
  const f = await inheritedMemoryFixture();
  const derived = unwrap(await createPrivateMemory(f.c, { requestId: randomUUID(), text: "Secret inherited context", kind: "inference", taskId: f.child.id }));
  assert.equal(unwrap(await listPrivateMemories(f.c)).items.find(row => row.id === derived.id)?.available, true);
  const parent = unwrap(await readPrivateTask(f.c, f.parent.id));
  unwrap(await changePrivateTask(f.c, f.parent.id, { action: "notes", revision: parent.task.revision, key: "notes", text: "Corrected original material", contractVersion: "private-notes/1" }));
  assert.equal((await readPrivateTask(f.c, f.child.id)).ok, false);
  const listed = unwrap(await listPrivateMemories(f.c)).items.find(row => row.id === derived.id)!;
  assert.equal(listed.available, false); assert.equal(listed.text, null);
  const independent = await f.task(), bundle = (await f.store.load(f.scope, independent.id, true))!;
  assert.ok(!(await recallPrivateMemories(f.c, bundle, "Secret inherited context")).some(row => row.id === derived.id));
});

test("ordinary task-derived memory may be recalled by its own task without recursive source validation", async () => {
  const f = fixture(), task = await f.task();
  const derived = unwrap(await createPrivateMemory(f.c, { requestId: randomUUID(), text: "GIS market decision", kind: "decision", taskId: task.id }));
  assert.equal(await f.memory.bind(f.scope, task.id, [{ id: derived.id, revision: derived.revision }]), true);
  const original = f.memory.get.bind(f.memory); let reads = 0;
  f.memory.get = async (...args) => { assert.ok(++reads < 30, "content-only task verification must not re-enter its own memory closure"); return original(...args); };
  assert.equal((await readPrivateTask(f.c, task.id)).ok, true);
  assert.equal(await memoryUsable(f.c, (await original(f.scope, derived.id))!), true);
});

async function sourceBoundTaskFixture() {
  const f = fixture(), task = await f.task();
  const dependencies = [];
  for (let i = 0; i < 3; i++) {
    const item = unwrap(await createPrivateMemory(f.c, { requestId: randomUUID(), text: `GIS market fact ${i}`,
      kind: "fact", taskId: task.id, objects: [f.object] }));
    dependencies.push({ id: item.id, revision: item.revision });
  }
  assert.equal(await f.memory.bind(f.scope, task.id, dependencies), true);
  return { ...f, task, dependencies };
}

test("one task read reuses each boundary identity for nested origins, never its provenance results", async () => {
  const f = await sourceBoundTaskFixture(), load = f.store.load.bind(f.store);
  let refreshes = 0, origins = 0;
  f.c.refresh = async () => { refreshes++; return f.c; };
  f.store.load = async (...args) => { if (args[1] === f.task.id) origins++; return load(...args); };
  assert.equal((await readPrivateTask(f.c, f.task.id)).ok, true);
  assert.equal(refreshes, 2, "refresh current identity initially and before returning private content");
  assert.equal(origins, 7, "two outer graph checks retain both origin phases plus the task metadata and content reads");
  const firstOrigins = origins;
  assert.equal((await readPrivateTask(f.c, f.task.id)).ok, true);
  assert.equal(refreshes, 4, "a later request starts new identity boundaries");
  assert.equal(origins, firstOrigins * 2, "a later request re-reads all origin metadata");
  f.version(null);
  assert.equal((await readPrivateTask(f.c, f.task.id)).ok, false);
});

test("one recall refreshes identity at its boundaries while every origin is still reread", async () => {
  const f=await sourceBoundTaskFixture(), bundle=(await f.store.load(f.scope,f.task.id,true))!;
  const load=f.store.load.bind(f.store);let refreshes=0,origins=0;
  f.c.refresh=async()=>{refreshes++;return f.c;};
  f.store.load=async(...args)=>{if(args[1]===f.task.id)origins++;return load(...args);};
  assert.equal((await recallPrivateMemories(f.c,bundle,"GIS market")).length,3);
  assert.equal(refreshes,2,"initial and final identities are independent, not repeated for each nested origin");
  const first=origins;assert.equal(first,8,"three standalone candidates keep both origin checks, followed by both graph delivery phases");
  assert.equal((await recallPrivateMemories(f.c,bundle,"GIS market")).length,3);
  assert.equal(refreshes,4);assert.equal(origins,2*first,"no origin result is cached into a later recall");
});

test("recall final identity refuses changed member, workspace, permission, source and memory", async () => {
  for(const change of ["member","workspace","permission","source","memory"] as const){
    const f=await sourceBoundTaskFixture(),bundle=(await f.store.load(f.scope,f.task.id,true))!;let refreshes=0;
    f.c.refresh=async()=>{
      if(++refreshes!==2)return f.c;
      if(change==="member")return {...f.c,sub:"other-member"};
      if(change==="workspace")return {...f.c,workspaceId:randomUUID()};
      if(change==="permission")return {...f.c,holder:{permissions:new Set()}};
      if(change==="source")return {...f.c,source:async()=>null};
      await f.memory.change(f.scope,f.dependencies[0]!.id,f.dependencies[0]!.revision,{state:"stopped"});return f.c;
    };
    await assert.rejects(recallPrivateMemories(f.c,bundle,"GIS market"),/access_changed|memory_source_changed/,change);
  }
});

test("source-bound reads retain the final member, workspace, permission and source boundary", async () => {
  for (const change of ["member", "workspace", "permission", "source", "memory"] as const) {
    const f = await sourceBoundTaskFixture(); let refreshes = 0;
    f.c.refresh = async () => {
      if (++refreshes !== 2) return f.c;
      if (change === "member") return { ...f.c, sub: "another-member" };
      if (change === "workspace") return { ...f.c, workspaceId: randomUUID() };
      if (change === "permission") return { ...f.c, holder: { permissions: new Set() } };
      if (change === "source") return { ...f.c, source: async () => null };
      await f.memory.change(f.scope, f.dependencies[0]!.id, f.dependencies[0]!.revision, { state: "stopped" });
      return f.c;
    };
    assert.equal((await readPrivateTask(f.c, f.task.id)).ok, false, change);
  }
});

test("nested identity reuse never crosses a model await or another task request", async () => {
  const f = await sourceBoundTaskFixture(), bundle = unwrap(await readPrivateTask(f.c, f.task.id));
  let models = 0, revoked = false;
  f.c.refresh = async () => revoked ? { ...f.c, holder: { permissions: new Set() } } : f.c;
  const result = await runPrivateTaskTurn(f.c, f.task.id, { requestId: randomUUID(), revision: bundle.task.revision,
    question: "Explain these GIS market facts" }, { tenantId: "tenant",
    atlasClient: { chat: async () => { models++; revoked = true; return {
      message: { role: "assistant", content: "Must stay private after revocation" },
      usage: { promptTokens: 1, completionTokens: 1, totalTokens: 2 }, latencyMs: 1 };
    } } as unknown as AtlasClient, runosClient: {} as RunosClient,
    meter: { admit: () => ({ ok: true as const }), record: async () => "test" } });
  assert.equal(models, 1); assert.equal(result.ok, false);
  assert.equal((await readPrivateTask(f.c, f.task.id)).ok, false);
  const persisted = (await f.store.load(f.scope, f.task.id, true))!;
  assert.ok(persisted.messages.every(row => !row.content.includes("Must stay private after revocation")));
});

test("material identity is rechecked if the parent note changes during the final derived-memory read", async () => {
  const f = await inheritedMemoryFixture();
  const derived = unwrap(await createPrivateMemory(f.c, { requestId: randomUUID(), text: "Secret inherited context", kind: "inference", taskId: f.child.id }));
  const original = f.memory.get.bind(f.memory), persisted = (await original(f.scope, derived.id))!;
  let changed = false;
  f.memory.get = async (scope, id) => {
    const row = await original(scope, id);
    if (id === derived.id && !changed) {
      changed = true;
      const parent = (await f.store.load(f.scope, f.parent.id))!;
      await f.store.mutate(f.scope, parent.task.id, parent.task.revision, { ruleVersion: "xiaoyu/1", draft: { key: "notes", text: "Corrected while loading" } });
    }
    return row;
  };
  assert.equal(await memoryUsable(f.c, persisted), false);
  assert.equal(changed, true);
});
test("memory is private even from workspace administrator and same user in another workspace", async () => {
  const f = fixture(),
    r = await f.create();
  for (const other of [
    f.alternate({
      sub: "admin",
      holder: {
        permissions: new Set([
          ...permissionsForRoles(["sales_rep"]),
          ...permissionsForRoles(["workspace_admin"]),
        ]),
      },
    }),
    f.alternate({ workspaceId: randomUUID() }),
  ]) {
    if (other.workspaceId !== f.c.workspaceId)
      other.entitlement = {
        ...other.entitlement,
        workspace_id: other.workspaceId,
      };
    assert.deepEqual(unwrap(await listPrivateMemories(other)).items, []);
    assert.equal(
      (await changePrivateMemory(other, r.id, { action: "stop", revision: 1 }))
        .ok,
      false,
    );
  }
  assert.equal(
    await f.memory.get({ ...f.scope, actorSub: "admin" }, r.id),
    null,
  );
});
test("correction, stop and restore do not legalize stale task history or checkpoints", async () => {
  const f = fixture(),
    r = await f.create(),
    t = await f.task(),
    b = unwrap(await readPrivateTask(f.c, t.id));
  assert.equal((await recallPrivateMemories(f.c, b, "budget")).length, 1);
  unwrap(await changePrivateMemory(f.c, r.id, { action: "stop", revision: 1 }));
  assert.equal((await readPrivateTask(f.c, t.id)).ok, false);
  assert.equal(unwrap(await listPrivateMemories(f.c)).items[0].text, r.text);
  unwrap(
    await changePrivateMemory(f.c, r.id, { action: "restore", revision: 2 }),
  );
  assert.equal((await readPrivateTask(f.c, t.id)).ok, false);
  const newTask = await f.task();
  const fresh = unwrap(await readPrivateTask(f.c, newTask.id));
  assert.equal(
    (await recallPrivateMemories(f.c, fresh, "budget"))[0].revision,
    3,
  );
  unwrap(
    await changePrivateMemory(f.c, r.id, {
      action: "correct",
      revision: 3,
      text: "GIS budget corrected to 80",
      kind: "decision",
    }),
  );
  assert.equal((await readPrivateTask(f.c, newTask.id)).ok, false);
  const last = await f.task();
  assert.equal(
    (
      await recallPrivateMemories(
        f.c,
        unwrap(await readPrivateTask(f.c, last.id)),
        "budget",
      )
    )[0].text,
    "GIS budget corrected to 80",
  );
});
test("source revocation and new effective versions redact management and exclude recall", async () => {
  const f = fixture(),
    r = await f.create("GIS budget 100", [f.object]),
    t = await f.task();
  await recallPrivateMemories(
    f.c,
    unwrap(await readPrivateTask(f.c, t.id)),
    "budget",
  );
  f.version("v2");
  assert.equal(unwrap(await listPrivateMemories(f.c)).items[0].text, null);
  assert.equal((await readPrivateTask(f.c, t.id)).ok, false);
  const next = await f.task();
  assert.equal(
    (
      await recallPrivateMemories(
        f.c,
        unwrap(await readPrivateTask(f.c, next.id)),
        "budget",
      )
    ).length,
    0,
  );
  assert.equal(
    (await changePrivateMemory(f.c, r.id, { action: "restore", revision: 1 }))
      .ok,
    false,
  );
  assert.equal(
    (await changePrivateMemory(f.c, r.id, { action: "stop", revision: 1 })).ok,
    true,
  );
  f.version(null);
  assert.equal(
    unwrap(await listPrivateMemories(f.c)).items[0].available,
    false,
  );
});
test("transitive private derivatives retain parent revision and stop closure", async () => {
  const f = fixture(),
    r = await f.create(),
    t = await f.task();
  await recallPrivateMemories(
    f.c,
    unwrap(await readPrivateTask(f.c, t.id)),
    "budget",
  );
  const child = unwrap(
    await createPrivateMemory(f.c, {
      requestId: randomUUID(),
      text: "GIS derived budget",
      kind: "inference",
      taskId: t.id,
    }),
  );
  assert.equal(child.parents[0].id, r.id);
  const t2 = await f.task();
  await recallPrivateMemories(
    f.c,
    unwrap(await readPrivateTask(f.c, t2.id)),
    "derived",
  );
  unwrap(await changePrivateMemory(f.c, r.id, { action: "stop", revision: 1 }));
  await assert.rejects(
    () => checkTaskMemory(f.c, t2.id),
    /memory_source_changed/,
  );
});
test("memory writes require exact CAS and cannot change sharing, owner or provenance", async () => {
  const f = fixture(),
    r = await f.create();
  assert.equal(
    (
      await changePrivateMemory(f.c, r.id, {
        action: "correct",
        revision: 1,
        text: "new",
        kind: "fact",
      })
    ).ok,
    false,
  );
  for (const extra of [
    { workspaceId: randomUUID() },
    { shared: true },
    { taskId: randomUUID() },
  ])
    assert.equal(
      (
        await changePrivateMemory(f.c, r.id, {
          action: "stop",
          revision: 1,
          ...extra,
        })
      ).ok,
      false,
    );
  const results = await Promise.all(
    ["one", "two"].map((text) =>
      changePrivateMemory(f.c, r.id, {
        action: "correct",
        revision: 1,
        text,
        kind: "decision",
      }),
    ),
  );
  // The in-memory store must match the database's atomic CAS semantics.
  assert.equal(results.filter((r) => r.ok).length, 1);
});
test("in-flight source stop blocks model persistence, replay, summaries and history search", async () => {
  const f = fixture(),
    r = await f.create(),
    t = await f.task();
  let prompt = "";
  const deps = {
    tenantId: "tenant",
    atlasClient: {
      async chat(_a: unknown, input: { messages: { content: string }[] }) {
        prompt = JSON.stringify(input.messages);
        unwrap(
          await changePrivateMemory(f.c, r.id, { action: "stop", revision: 1 }),
        );
        return {
          id: "r",
          message: { role: "assistant", content: "forbidden derivative" },
          usage: { totalTokens: 2 },
          latencyMs: 1,
        };
      },
    } as unknown as AtlasClient,
    runosClient: {} as RunosClient,
    meter: { admit: () => ({ ok: true as const }), record: async () => "" },
  };
  const response = await runPrivateTaskTurn(
    f.c,
    t.id,
    { requestId: randomUUID(), revision: 1, question: "GIS budget" },
    deps,
  );
  assert.equal(response.ok, false);
  assert.ok(prompt.includes(r.text!));
  const raw = await f.store.load(f.scope, t.id, true);
  assert.equal(
    raw?.messages.some((m) => m.content === "forbidden derivative"),
    false,
  );
  assert.equal((await readPrivateTask(f.c, t.id)).ok, false);
  assert.deepEqual(unwrap(await searchPrivateHistory(f.c, "GIS")).items, []);
});
test("automatic extraction rejects fake quotes, facts and assistant user decisions", async () => {
  const f = fixture(),
    t = await f.task();
  const turn = await f.store.beginTurn(
    f.scope,
    t.id,
    1,
    randomUUID(),
    "GIS team should use subscriptions",
    "q",
    "xiaoyu/1",
  );
  assert.ok(turn);
  await f.store.finishTurn(f.scope, t.id, turn.id, {
    answer: "My recommendation is annual",
    tokens: 1,
  });
  const b = (await f.store.load(f.scope, t.id, true))!;
  const deps = (answer: unknown) => ({
    tenantId: "tenant",
    atlasClient: {
      async chat() {
        return {
          id: "r",
          message: { role: "assistant", content: JSON.stringify(answer) },
          usage: { totalTokens: 2 },
          latencyMs: 1,
        };
      },
    } as unknown as AtlasClient,
    runosClient: {} as RunosClient,
  });
  for (const item of [
    {
      text: "GIS verified",
      kind: "fact",
      messageId: b.messages[0].id,
      quote: "GIS team",
    },
    {
      text: "GIS decision",
      kind: "decision",
      messageId: b.messages[1].id,
      quote: "recommendation",
    },
    {
      text: "GIS claim",
      kind: "inference",
      messageId: b.messages[0].id,
      quote: "nonexistent quote",
    },
  ])
    assert.equal(
      (await captureTaskMemories(f.c, t.id, deps([item]))).ok,
      false,
    );
  const result = unwrap(
    await captureTaskMemories(
      f.c,
      t.id,
      deps([
        {
          text: "GIS prefers subscriptions",
          kind: "decision",
          messageId: b.messages[0].id,
          quote: "should use subscriptions",
        },
      ]),
    ),
  );
  assert.equal(result.items[0].origin, "model");
  assert.equal(result.items[0].messageIds[0], b.messages[0].id);
});

test("stopping while an awaited source check runs cannot return the old memory", async () => {
  const f = fixture(),
    r = await f.create("GIS decision", [f.object]),
    t = await f.task();
  await recallPrivateMemories(
    f.c,
    unwrap(await readPrivateTask(f.c, t.id)),
    "GIS",
  );
  const source = f.c.source;
  let stopped = false;
  f.c.source = async (o) => {
    if (!stopped) {
      stopped = true;
      await f.memory.change(f.scope, r.id, 1, { state: "stopped" });
    }
    return source(o);
  };
  assert.equal((await readPrivateTask(f.c, t.id)).ok, false);
});

test("a stopped extraction cannot be recreated by extracting the same source message again", async () => {
  const f = fixture(),
    t = await f.task(),
    turn = await f.store.beginTurn(
      f.scope,
      t.id,
      1,
      randomUUID(),
      "GIS decision: annual subscription",
      "q",
      "xiaoyu/1",
    );
  assert.ok(turn);
  await f.store.finishTurn(f.scope, t.id, turn.id, {
    answer: "understood",
    tokens: 1,
  });
  const b = (await f.store.load(f.scope, t.id, true))!,
    deps = {
      tenantId: "tenant",
      atlasClient: {
        async chat() {
          return {
            id: "r",
            message: {
              role: "assistant",
              content: JSON.stringify([
                {
                  text: "GIS annual subscription",
                  kind: "decision",
                  messageId: b.messages[0].id,
                  quote: "annual subscription",
                },
              ]),
            },
            usage: { totalTokens: 1 },
            latencyMs: 1,
          };
        },
      } as unknown as AtlasClient,
      runosClient: {} as RunosClient,
    };
  const first = unwrap(await captureTaskMemories(f.c, t.id, deps)).items[0];
  unwrap(
    await changePrivateMemory(f.c, first.id, { action: "stop", revision: 1 }),
  );
  assert.deepEqual(
    unwrap(await captureTaskMemories(f.c, t.id, deps)).items,
    [],
  );
  assert.equal((await f.memory.list(f.scope)).length, 1);
  assert.equal((await f.memory.get(f.scope, first.id))?.state, "stopped");
});

test("recall excludes access-only matches while retaining current entity links and validating recalled provenance", async () => {
  const f=fixture(), access={kind:"access" as const,id:randomUUID(),version:"access-v1"};
  const original=f.c.source;let allowed=true, accessReads=0;
  f.c.source=async object=>object.id===access.id?(accessReads++,allowed?access:null):original(object);
  const unrelated=await f.memory.create({...f.scope,requestId:randomUUID(),text:"Old unrelated contract",kind:"decision",origin:"user",taskId:null,messageIds:[],sources:[access],parents:[]});
  const relevant=await f.memory.create({...f.scope,requestId:randomUUID(),text:"Qingan refrigeration",kind:"decision",origin:"user",taskId:null,messageIds:[],sources:[access],parents:[]});
  const linked=await f.create("Specific entity relationship",[f.object]);
  const task=await f.task(), bundle=unwrap(await readPrivateTask(f.c,task.id));
  bundle.task.goal="Qingan";bundle.references=[{...access,referenceId:randomUUID(),role:"context"},{...f.object,version:"v1",referenceId:randomUUID(),role:"target"}];
  const recalled=await recallPrivateMemories(f.c,bundle,"Qingan");
  assert.deepEqual(new Set(recalled.map(row=>row.id)),new Set([relevant.id,linked.id]));
  assert.ok(!recalled.some(row=>row.id===unrelated.id));assert.ok(accessReads>0,"access remains a validation constraint");
  allowed=false;
  assert.equal((await readPrivateTask(f.c,task.id)).ok,false,"revocation still withholds bound derived content");
});

test("new memory search outage is optional but previously bound memory validation still fails closed", async () => {
  const f=fixture(),task=await f.task(),bundle=unwrap(await readPrivateTask(f.c,task.id));
  let unavailable=0;f.memory.search=async()=>{throw Error("store unavailable with private details");};
  assert.deepEqual(await recallPrivateMemories(f.c,bundle,"budget",()=>unavailable++),[]);
  assert.equal(unavailable,1);
  const memory=await f.create("Budget",[f.object]);
  await f.memory.bind(f.scope,task.id,[{id:memory.id,revision:memory.revision}]);f.version(null);
  await assert.rejects(recallPrivateMemories(f.c,bundle,"budget",()=>unavailable++),/memory_source_changed/);
});

test('generic registration language cannot import old task graphs into a new customer turn',async()=>{
 const f=fixture(),origin=await f.task();
 for(let i=0;i<12;i++)await f.memory.create({...f.scope,requestId:randomUUID(),text:`客户资料登记需要补充，项目公司名称未知 ${i}`,kind:'inference',origin:'model',taskId:origin.id,messageIds:[],sources:[],parents:[]});
 const task=await f.task(),bundle=unwrap(await readPrivateTask(f.c,task.id));bundle.task.goal='登记庆安制冷科技有限公司';
 let originLoads=0;const load=f.store.load.bind(f.store);f.store.load=async(...args)=>{if(args[1]===origin.id)originLoads++;return load(...args);};
 assert.deepEqual(await recallPrivateMemories(f.c,bundle,'请添加客户：庆安制冷科技有限公司。其他未知资料留空'),[]);
 assert.equal(originLoads,0,'irrelevant candidates must be rejected before origin graph traversal');
 assert.deepEqual(await f.memory.dependencies(f.scope,task.id),[]);
});
