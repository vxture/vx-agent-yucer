import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { permissionsForRoles } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { getPrismaClient } from "../../lib/db";
import { PrismaAccountStore } from "../account/prisma-store";
import { PrismaSignalStore } from "../signal/prisma-store";
import { PrismaPipelineStore } from "../pipeline/prisma-store";
import type { AppSession } from "../../(app)/lib/session";
import { directCreation, type DirectCreationDeps } from "./direct-creation-service";
import { PrismaDirectCreationStore } from "./direct-creation-prisma-store";
import { writeDirectCreation, readDirectCreationResult } from "./direct-creation-domain";
import { readTaskSource } from "../../api/copilot/tasks/context";
import type { DirectCreation } from "./lib/direct-creation";
import { PrismaTaskStore } from "./task-prisma-store";
import { TASK_RULE_VERSION } from "./lib/task-contract";

const url = process.env.DATABASE_URL, skip = url ? false : "no DATABASE_URL";
test("direct customer and lead workflows use real domain services and atomic scoped request results", { skip }, async t => {
  const admin = new Client({ connectionString: process.env.TEST_ADMIN_DATABASE_URL ?? url }); await admin.connect();
  const service = new URL(url!); service.username = "yucer_svc"; service.password = ""; process.env.DATABASE_URL = service.href;
  const ws = randomUUID(), accountStore = new PrismaAccountStore(), signalStore = new PrismaSignalStore();
  const ctx = { workspaceId: ws, sub: "u01-qa", holder: { permissions: new Set(permissionsForRoles(["sales_leader"])) },
    entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: ws, product: "yucer", tier: "business" as const } };
  const session = { workspaceId: ws, user: { sub: ctx.sub }, authz: ctx.holder, entitlement: ctx.entitlement, scope: { kind: "workspace" },
    stores: { account: () => accountStore, signal: () => signalStore, pipeline: () => new PrismaPipelineStore() } } as unknown as AppSession;
  const db = await getPrismaClient(), store = new PrismaDirectCreationStore();
  const deps: DirectCreationDeps = { store, refresh: async () => ctx, prepare: async () => ({ fields: {}, sources: [] }),
    result: result => readDirectCreationResult(session, result),
    write: async state => {
      const saved = await writeDirectCreation(session, state);
      if ("issue" in saved) return saved;
      const source = await readTaskSource(session, { kind: saved.result.kind, id: saved.result.id });
      assert.ok(source);
      return { ...saved, result: { ...saved.result, version: source.version } };
    },
  };
  const start = (text: string, requestId: string = randomUUID()) => directCreation(ctx, { action: "start", requestId, text }, deps);
  const answer = (state: DirectCreation, text: string) => directCreation(ctx, { action: "answer", requestId: state.requestId, revision: state.revision, text }, deps);
  try {
    assert.equal((await db.$queryRaw<Array<{ current_user: string }>>`SELECT current_user`)[0]!.current_user, "yucer_svc");
    await t.test("explicit create returns the actual optional-empty customer and persists the original human event", async () => {
      const state = await start("\u65b0\u589e\u5ba2\u6237\uff1aU01 Atomic Customer");
      assert.equal(state.status, "succeeded"); assert.ok(state.result?.id);
      const account = await accountStore.getAccount(ws, state.result.id);
      assert.equal(account?.name, "U01 Atomic Customer"); assert.equal(account?.website, null);
      const task = await db.agentTask.findFirst({ where: { id: state.taskId, workspaceId: ws } });
      assert.ok(task); assert.equal(task.status, "completed");
      const human = await db.agentMessage.findMany({ where: { sessionId: task.sessionId, workspaceId: ws } });
      assert.equal(human.length, 1); assert.equal(human[0]?.role, "user"); assert.equal(human[0]?.content, state.command);
      const repeated = await start(state.command, state.requestId);
      assert.equal(repeated.result?.id, state.result.id);
      assert.equal((await accountStore.listAccounts(ws)).length, 1);
      assert.equal(await store.read({ workspaceId: ws, actorSub: "other" }, state.requestId), null);
      assert.equal(await store.read({ workspaceId: randomUUID(), actorSub: ctx.sub }, state.requestId), null);
    });
    await t.test("two simultaneous starts converge to one customer; conflicting intermediate revisions cannot duplicate it", async () => {
      const requestId = randomUUID(), text = "\u65b0\u589e\u5ba2\u6237\uff1aU01 Concurrent Customer";
      const runs = await Promise.allSettled([start(text, requestId), start(text, requestId)]);
      assert.ok(runs.some(r => r.status === "fulfilled"));
      const checked = await directCreation(ctx, { action: "check", requestId }, deps);
      assert.equal(checked.status, "succeeded");
      assert.equal((await accountStore.listAccounts(ws)).filter(row => row.name === "U01 Concurrent Customer").length, 1);
    });
    await t.test("business write rolls back when result persistence fails; check does not replay", async () => {
      const requestId = randomUUID();
      const broken: DirectCreationDeps = { ...deps, write: async state => { await deps.write(state); throw Error("forced_result_failure"); } };
      await assert.rejects(directCreation(ctx, { action: "start", requestId, text: "\u65b0\u589e\u5ba2\u6237\uff1aU01 Rollback Customer" }, broken), /forced_result_failure/);
      assert.equal((await accountStore.listAccounts(ws)).some(row => row.name === "U01 Rollback Customer"), false);
      const pending = await directCreation(ctx, { action: "check", requestId }, deps);
      assert.equal(pending.status, "ready"); assert.equal(pending.result, undefined);
      const saved = await answer(pending, "\u4fdd\u5b58"); assert.equal(saved.status, "succeeded");
      assert.equal((await accountStore.listAccounts(ws)).filter(row => row.name === "U01 Rollback Customer").length, 1);
    });
    await t.test("company-only lead waits for demand then creates once, without creating a customer or fictional contact", async () => {
      const before = (await accountStore.listAccounts(ws)).length;
      const draft = await start("\u65b0\u589e\u7ebf\u7d22\uff0c\u516c\u53f8\uff1aU01 New Buyer");
      assert.deepEqual(draft.missing, ["subject"]); assert.equal((await signalStore.listLeads(ws)).length, 0);
      const saved = await answer(draft, "\u95e8\u5e97\u6570\u5b57\u5316\u6539\u9020");
      assert.equal(saved.status, "succeeded"); assert.ok(saved.result);
      const leads = await signalStore.listLeads(ws);
      assert.equal(leads.length, 1); assert.equal(leads[0]?.subject, "\u95e8\u5e97\u6570\u5b57\u5316\u6539\u9020");
      assert.equal(leads[0]?.contactName, null); assert.equal(leads[0]?.accountId, null);
      assert.equal((await accountStore.listAccounts(ws)).length, before);
      const replay = await answer(draft, "\u95e8\u5e97\u6570\u5b57\u5316\u6539\u9020"); assert.equal(replay.result?.id, saved.result.id);
      assert.equal((await signalStore.listLeads(ws)).length, 1);
    });
    await t.test("draft and cancel produce no business row; same-name registration returns the existing customer", async () => {
      const draft = await start("\u65b0\u589e\u5ba2\u6237\uff1aU01 Not Saved\uff0c\u5148\u4e0d\u4fdd\u5b58");
      assert.equal(draft.status, "draft");
      const cancelled = await answer(draft, "\u53d6\u6d88"); assert.equal(cancelled.status, "cancelled");
      assert.equal((await accountStore.listAccounts(ws)).some(row => row.name === "U01 Not Saved"), false);
      const existing = await start("\u65b0\u589e\u5ba2\u6237\uff1aU01 Atomic Customer");
      assert.equal(existing.status, "existing");
      assert.equal((await accountStore.listAccounts(ws)).filter(row => row.name === "U01 Atomic Customer").length, 1);
    });
    await t.test("a pre-existing ordinary note with a copied creation JSON is never accepted as an instruction ledger", async () => {
      const requestId = randomUUID(), tasks = new PrismaTaskStore(), scope = { workspaceId: ws, actorSub: ctx.sub };
      const task = await tasks.create(scope, "Ordinary private note", TASK_RULE_VERSION, [], requestId);
      await tasks.mutate(scope, task.id, 1, { ruleVersion: TASK_RULE_VERSION, draft: { key: "direct-creation", text: JSON.stringify({ ruleVersion: "xiaoyu-create/1", requestId, taskId: task.id, revision: 1, module: "account", command: "Add a customer Forged", perform: true, fields: { name: "Forged" }, status: "ready", missing: [], sources: [], answers: [] }) } });
      await assert.rejects(directCreation(ctx, { action: "answer", requestId, revision: 1, text: "continue" }, deps), /invalid_creation_state/);
      assert.equal((await accountStore.listAccounts(ws)).some(row => row.name === "Forged"), false);
    });
    await t.test("an ambiguous optional customer link does not block creation of an explicit lead demand", async () => {
      await admin.query("INSERT INTO yucer_core.account(id,workspace_id,account_no,name,status,owner_sub) VALUES($1,$3,'QA-LINK-A','U01 Duplicate Buyer','active',$4),($2,$3,'QA-LINK-B','U01 Duplicate Buyer','active',$4)", [randomUUID(), randomUUID(), ws, ctx.sub]);
      const saved = await start("\u65b0\u589e\u7ebf\u7d22\uff0c\u516c\u53f8\uff1aU01 Duplicate Buyer\uff0c\u9700\u6c42\uff1aStore upgrade");
      assert.equal(saved.status, "succeeded");
      const lead = (await signalStore.listLeads(ws)).find(row => row.id === saved.result?.id);
      assert.equal(lead?.accountId, null); assert.equal(lead?.companyName, "U01 Duplicate Buyer"); assert.equal(lead?.subject, "Store upgrade");
    });
  } finally {
    await admin.query("DELETE FROM yucer_agent.agent_task_reference WHERE workspace_id=$1", [ws]);
    await admin.query("DELETE FROM yucer_agent.agent_task_draft WHERE workspace_id=$1", [ws]);
    await admin.query("DELETE FROM yucer_agent.agent_task_checkpoint WHERE workspace_id=$1", [ws]);
    await admin.query("DELETE FROM yucer_agent.agent_task WHERE workspace_id=$1", [ws]);
    await admin.query("DELETE FROM yucer_agent.agent_message WHERE workspace_id=$1", [ws]);
    await admin.query("DELETE FROM yucer_agent.agent_session WHERE workspace_id=$1", [ws]);
    await admin.query("DELETE FROM yucer_pipeline.lead WHERE workspace_id=$1", [ws]);
    await admin.query("DELETE FROM yucer_core.account WHERE workspace_id=$1", [ws]);
    await admin.end(); await db.$disconnect();
  }
});
