import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { PERM_CODES } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import type { AppSession } from "../../(app)/lib/session";
import { getPrismaClient } from "../../lib/db";
import { directCreation, type DirectCreationDeps } from "./direct-creation-service";
import { PrismaDirectCreationStore } from "./direct-creation-prisma-store";
import { resolveReferenceCreation } from "./reference-creation-domain";
import { writeDirectCreation, readDirectCreationResult } from "./direct-creation-domain";
import { readTaskSource } from "../../api/copilot/tasks/context";
import { creationSourceObject, type DirectCreation } from "./lib/direct-creation";
import { getCatalogStore, getStrategyStore } from "../shared/registry";

const url = process.env.DATABASE_URL, skip = url ? false : "no DATABASE_URL";
test("catalog corrections share the original service-role business/request transaction and change only named text", { skip }, async t => {
  const admin = new Client({ connectionString: process.env.TEST_ADMIN_DATABASE_URL ?? url }); await admin.connect();
  const service = new URL(url!); service.username = "yucer_svc"; service.password = ""; process.env.DATABASE_URL = service.href;
  const db = await getPrismaClient(), ws = randomUUID(), foreign = randomUUID(), product = randomUUID(), duplicate = randomUUID(), foreignProduct = randomUUID(), solution = randomUUID(), segment = randomUUID(), item = randomUUID();
  const store = new PrismaDirectCreationStore();
  const context = (workspaceId = ws, sub = "alice") => ({ workspaceId, sub, holder: { permissions: new Set(PERM_CODES) }, entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: workspaceId, product: "yucer", tier: "business" as const } });
  const ctx = context(); let live = ctx, rollback = false;
  const session = () => ({ workspaceId: live.workspaceId, user: { sub: live.sub }, authz: live.holder, entitlement: live.entitlement } as unknown as AppSession);
  const deps: DirectCreationDeps = { store, prepare: async () => assert.fail("no model/preparation"), refresh: async () => live,
    resolve: state => resolveReferenceCreation(session(), state), result: result => readDirectCreationResult(session(), result),
    write: async state => {
      const saved = await writeDirectCreation(session(), state);
      if ("issue" in saved) return saved;
      if (rollback) throw Error("qa_receipt_failure");
      const source = await readTaskSource(session(), creationSourceObject(saved.result)); assert.ok(source);
      return { ...saved, result: { ...saved.result, version: source.version } };
    } };
  const start = (text: string, requestId: string = randomUUID()) => directCreation(live, { action: "start", requestId, text }, deps);
  const answer = (state: DirectCreation, fields: Record<string, string>, text = "保存修改") => directCreation(live, { action: "answer", requestId: state.requestId, revision: state.revision, text, fields }, deps);
  const tables = ["yucer_catalog.product", "yucer_catalog.solution", "yucer_catalog.solution_item", "yucer_catalog.price_book_entry", "yucer_catalog.product_unit", "yucer_catalog.product_status", "yucer_gtm.market_segment", "yucer_gtm.market_segment_product", "yucer_gtm.market_segment_solution"];
  const snapshot = async () => Object.fromEntries(await Promise.all(tables.map(async table => [table, (await admin.query(`SELECT COALESCE(jsonb_agg(to_jsonb(t)-'updated_at' ORDER BY to_jsonb(t)::text),'[]'::jsonb) AS rows FROM ${table} t WHERE workspace_id IN($1,$2)`, [ws, foreign])).rows[0].rows])));
  const row = async (table: string, id: string) => (await admin.query(`SELECT to_jsonb(t)-'updated_at' AS row FROM ${table} t WHERE id=$1`, [id])).rows[0].row;
  try {
    const role = (await db.$queryRaw<Array<{ current_user: string; rolsuper: boolean; rolbypassrls: boolean }>>`SELECT current_user,rolsuper,rolbypassrls FROM pg_roles WHERE rolname=current_user`)[0]!;
    assert.equal(role.current_user, "yucer_svc"); assert.equal(role.rolsuper, false); assert.equal(role.rolbypassrls, false);
    for (const workspaceId of [ws, foreign]) {
      await admin.query("INSERT INTO local_authz.member(workspace_id,sub,status) VALUES($1,'alice','active'),($1,'bob','active')", [workspaceId]);
      const unit = randomUUID(), status = randomUUID();
      await admin.query("INSERT INTO yucer_catalog.product_unit(id,workspace_id,unit_code,name) VALUES($1,$2,'set','Set')", [unit, workspaceId]);
      await admin.query("INSERT INTO yucer_catalog.product_status(id,workspace_id,status_code,name) VALUES($1,$2,'retired','Retired')", [status, workspaceId]);
      const rows = workspaceId === ws ? [[product, "PRD-0001"], [duplicate, "PRD-0002"]] : [[foreignProduct, "PRD-0001"]];
      for (const [id, code] of rows) await admin.query("INSERT INTO yucer_catalog.product(id,workspace_id,product_code,name,unit_id,status_id,sort_order,first_published_at,novelty) VALUES($1,$2,$3,'Widget',$4,$5,7,'2025-01-01','existing')", [id, workspaceId, code, unit, status]);
    }
    await admin.query("INSERT INTO yucer_catalog.solution(id,workspace_id,solution_code,name,summary,scenario,status,sort_order) VALUES($1,$2,'SOL-0001','Bundle','Original summary','Original scenario','retired',4)", [solution, ws]);
    await admin.query("INSERT INTO yucer_catalog.solution_item(id,workspace_id,solution_id,product_id,quantity,optional,note) VALUES($1,$2,$3,$4,2,true,'Original note')", [item, ws, solution, product]);
    await admin.query("INSERT INTO yucer_catalog.price_book_entry(workspace_id,product_id,currency,list_price,floor_price,effective_at) VALUES($1,$2,'EUR',0,0,'2026-01-01')", [ws, product]);
    const criteria = { industries: ["Retail"], regions: ["East"], sizes: [], needSummary: "Old", customerNeed: "Known", buyingScenario: "Budget", expectedOutcome: "Growth", entryBarrier: "Delivery", legacyExtra: { preserve: true } };
    await admin.query("INSERT INTO yucer_gtm.market_segment(id,workspace_id,segment_code,name,criteria,priority,status) VALUES($1,$2,'MKT-0001','Retail',$3,0,'paused')", [segment, ws, JSON.stringify(criteria)]);
    await admin.query("INSERT INTO yucer_gtm.market_segment_product(workspace_id,segment_id,product_id) VALUES($1,$2,$3)", [ws, segment, product]);
    await admin.query("INSERT INTO yucer_gtm.market_segment_solution(workspace_id,segment_id,solution_id) VALUES($1,$2,$3)", [ws, segment, solution]);
    const baseline = await snapshot();
    await t.test("explicit rename persists the exact row and before/after result, with no second authorization or vocabulary writes", async () => {
      const before = await row("yucer_catalog.product", product), state = await start("把产品 PRD-0001 的名称改为 Updated widget");
      assert.equal(state.status, "succeeded"); assert.equal(state.result?.id, product); assert.equal(state.answers.length, 0);
      assert.deepEqual(state.result?.change, { field: "name", before: "Widget", after: "Updated widget" }); assert.ok(state.result?.version);
      assert.deepEqual(await row("yucer_catalog.product", product), { ...before, name: "Updated widget" });
      assert.equal((await getCatalogStore().listStatusConfigs(ws)).length, 1);
      const checked = await directCreation(ctx, { action: "check", requestId: state.requestId }, deps); assert.deepEqual(checked.result?.change, state.result?.change);
      const replayed = await start(state.command, state.requestId); assert.deepEqual(replayed.result, state.result);
      assert.equal(await store.read({ workspaceId: ws, actorSub: "bob" }, state.requestId), null); assert.equal(await store.read({ workspaceId: foreign, actorSub: "alice" }, state.requestId), null);
      await admin.query("UPDATE yucer_catalog.product SET name='Widget' WHERE id=$1", [product]);
    });
    await t.test("solution metadata leaves exact composition ids, retirement and every unrelated column intact", async () => {
      const before = await row("yucer_catalog.solution", solution), state = await start("方案 SOL-0001 的简介改为 New summary");
      assert.equal(state.status, "succeeded"); assert.deepEqual(await row("yucer_catalog.solution", solution), { ...before, summary: "New summary" });
      assert.deepEqual(await row("yucer_catalog.solution_item", item), baseline["yucer_catalog.solution_item"][0]);
      const clear = await start("清空方案 SOL-0001 的适用场景"); assert.equal(clear.status, "succeeded"); assert.equal((await row("yucer_catalog.solution", solution)).scenario, null);
      await admin.query("UPDATE yucer_catalog.solution SET summary='Original summary',scenario='Original scenario' WHERE id=$1", [solution]);
    });
    await t.test("market JSON changes only one named member, retaining unknown legacy members and links", async () => {
      const before = await row("yucer_gtm.market_segment", segment), state = await start("细分市场 MKT-0001 的客户痛点改为 New need");
      assert.equal(state.status, "succeeded"); assert.deepEqual(await row("yucer_gtm.market_segment", segment), { ...before, criteria: { ...criteria, customerNeed: "New need" } });
      await admin.query("UPDATE yucer_gtm.market_segment SET criteria=$2 WHERE id=$1", [segment, JSON.stringify(criteria)]);
    });
    await t.test("a receipt failure rolls the business patch back with no false success or second request", async () => {
      const requestId = randomUUID(); rollback = true;
      await assert.rejects(start("产品 PRD-0001 的名称改为 Must roll back", requestId), /qa_receipt_failure/); rollback = false;
      assert.equal((await row("yucer_catalog.product", product)).name, "Widget");
      const checked = await directCreation(ctx, { action: "check", requestId }, deps); assert.equal(checked.result, undefined);
      assert.equal(checked.status, "ready"); assert.equal((await row("yucer_catalog.product", product)).name, "Widget");
    });
    await t.test("concurrent identical starts converge to one request receipt and one business row", async () => {
      const id = randomUUID(), command = "产品 PRD-0001 的名称改为 Concurrent widget";
      const replies = await Promise.allSettled([start(command, id), start(command, id)]); assert.ok(replies.some(x => x.status === "fulfilled"));
      const state = await directCreation(ctx, { action: "check", requestId: id }, deps); assert.equal(state.status, "succeeded"); assert.equal(state.result?.id, product);
      const count = await db.agentTask.count({ where: { workspaceId: ws, actorSub: "alice", requestId: id } }); assert.equal(count, 1);
      await admin.query("UPDATE yucer_catalog.product SET name='Widget' WHERE id=$1", [product]);
    });
    await t.test("missing or duplicate objects need only an exact target; drafts and cancellation do not change business", async () => {
      const missing = await start("产品 Unknown 的名称改为 New"); assert.equal(missing.status, "needs_input"); assert.equal(missing.error, "update_target_missing");
      const draft = await start("产品 Widget 的名称改为 New，先不保存"); assert.equal(draft.status, "needs_input"); assert.equal(draft.choices?.targetId?.length, 2);
      const chosen = await answer(draft, { targetId: duplicate }, "已选择"); assert.equal(chosen.status, "draft");
      const cancelled = await directCreation(ctx, { action: "answer", requestId: chosen.requestId, revision: chosen.revision, text: "取消" }, deps); assert.equal(cancelled.status, "cancelled");
      assert.equal((await row("yucer_catalog.product", duplicate)).name, "Widget");
    });
    await t.test("selection is term AND id in current workspace, never a foreign or replacement target", async () => {
      const pending = await start("产品 Widget 的名称改为 Bad");
      const wrong = await answer(pending, { targetId: foreignProduct }, "已选择"); assert.equal(wrong.status, "needs_input");
      assert.equal((await row("yucer_catalog.product", foreignProduct)).name, "Widget");
      live = context(foreign); const foreignState = await start("产品 PRD-0001 的名称改为 Foreign correction"); assert.equal(foreignState.result?.id, foreignProduct);
      await admin.query("UPDATE yucer_catalog.product SET name='Widget' WHERE id=$1", [foreignProduct]); live = ctx;
    });
    await t.test("permission revocation and identity switch before write cannot execute the original scope", async () => {
      const draft = await start("产品 PRD-0001 的名称改为 Blocked，先不保存");
      live = { ...ctx, holder: { permissions: new Set(PERM_CODES.filter(p => p !== "catalog.write")) } };
      await assert.rejects(directCreation(ctx, { action: "answer", requestId: draft.requestId, revision: draft.revision, text: "保存修改" }, deps), /creation_denied/);
      live = ctx;
      const scoped = await start("产品 PRD-0001 的名称改为 Wrong actor，先不保存"); live = context(ws, "bob");
      await assert.rejects(directCreation(ctx, { action: "answer", requestId: scoped.requestId, revision: scoped.revision, text: "保存修改" }, deps), /creation_denied/); live = ctx;
    });
    assert.deepEqual(await snapshot(), baseline);
    assert.equal((await getStrategyStore().listSegments(ws, { id: segment }))[0]?.criteria.customerNeed, "Known");
  } finally {
    live = ctx;
    await admin.query("BEGIN"); await admin.query("SET CONSTRAINTS ALL DEFERRED");
    for (const table of ["yucer_agent.agent_task_reference", "yucer_agent.agent_task_draft", "yucer_agent.agent_task_checkpoint", "yucer_agent.agent_task_turn", "yucer_agent.agent_task"]) await admin.query(`DELETE FROM ${table} WHERE workspace_id IN($1,$2)`, [ws, foreign]);
    await admin.query("DELETE FROM yucer_agent.agent_message WHERE workspace_id IN($1,$2)", [ws, foreign]);
    await admin.query("DELETE FROM yucer_agent.agent_session WHERE workspace_id IN($1,$2)", [ws, foreign]);
    for (const table of ["yucer_gtm.market_segment_solution", "yucer_gtm.market_segment_product", "yucer_gtm.market_segment", "yucer_catalog.solution_item", "yucer_catalog.solution", "yucer_catalog.price_book_entry", "yucer_catalog.product", "yucer_catalog.product_status", "yucer_catalog.product_unit", "local_authz.member"]) await admin.query(`DELETE FROM ${table} WHERE workspace_id IN($1,$2)`, [ws, foreign]);
    await admin.query("COMMIT"); await db.$disconnect(); await admin.end();
  }
});
