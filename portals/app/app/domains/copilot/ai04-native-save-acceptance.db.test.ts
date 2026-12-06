import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { test } from "node:test";
import { Client } from "pg";
import type { AppSession } from "../../(app)/lib/session";
import { businessBindings } from "../../api/copilot/tasks/business";
import { readTaskSource } from "../../api/copilot/tasks/context";
import { executionHttp } from "../../api/copilot/tasks/[taskId]/execution/handler";
import { PERM_CODES } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { getPrismaClient } from "../../lib/db";
import { getAccountStore, getPipelineStore, getSignalStore, getStrategyStore } from "../shared/registry";
import { unwrap } from "../shared/result";
import { upsertSegment } from "../strategy/service";
import { writeBusinessForm } from "./execution-domain";
import { executeStep, grantExecution, proposeExecution, saveNativeTaskForm, type ExecutionContext } from "./execution-service";
import { mergeForm } from "./lib/business-form";
import { TASK_RULE_VERSION, type TaskObject } from "./lib/task-contract";
import { PrismaCopilotStore } from "./prisma-store";
import { PrismaTaskStore } from "./task-prisma-store";
import type { TaskContext } from "./task-service";

const skip = process.env.DATABASE_URL ? false : "no DATABASE_URL";
async function fixture(work: (f: Awaited<ReturnType<typeof setup>>) => Promise<void>) {
  const f = await setup();
  try { await work(f); }
  finally { await cleanup(f.admin, f.workspaceId); }
}
async function cleanup(admin: Client, workspaceId: string) {
  try {
    await admin.query("BEGIN");
    try {
      await admin.query("SET LOCAL session_replication_role=replica");
      const tables = await admin.query("SELECT c.table_schema,c.table_name FROM information_schema.columns c JOIN information_schema.tables t USING(table_schema,table_name) WHERE c.column_name='workspace_id' AND c.table_schema LIKE 'yucer\\_%' ESCAPE '\\' AND t.table_type='BASE TABLE' ORDER BY c.table_schema,c.table_name");
      for (const row of tables.rows) await admin.query(`DELETE FROM "${row.table_schema}"."${row.table_name}" WHERE workspace_id=$1`, [workspaceId]);
      await admin.query("COMMIT");
    } catch (error) { await admin.query("ROLLBACK"); throw error; }
  } finally { await admin.end(); }
}
async function setup() {
  if (!process.env.TEST_ADMIN_DATABASE_URL) throw Error("TEST_ADMIN_DATABASE_URL_required");
  const admin = new Client({ connectionString: process.env.TEST_ADMIN_DATABASE_URL });
  await admin.connect();
  const workspaceId = randomUUID(), sub = "ai04-native-acceptance-owner";
  try {
    const session = { workspaceId, user: { sub }, scope: { kind: "workspace" }, authz: { permissions: new Set(PERM_CODES) },
      entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: workspaceId, product: "yucer", tier: "enterprise" },
      stores: { account: () => getAccountStore(), pipeline: () => getPipelineStore(), signal: () => getSignalStore() } } as unknown as AppSession;
    const scope = { workspaceId, actorSub: sub }, store = new PrismaTaskStore();
    const source = (object: TaskObject) => readTaskSource(session, object);
    const task: TaskContext = { workspaceId, sub, holder: session.authz, entitlement: session.entitlement, store,
      sessions: new PrismaCopilotStore(), source, refresh: async () => task, business: businessBindings(session, source) };
    const execution: ExecutionContext = { task, sessionHash: createHash("sha256").update(`ai04-${workspaceId}`).digest("hex"),
      write: (...args) => writeBusinessForm(session, ...args) };
    const record = await store.create(scope, "Save the exact reviewed native form", TASK_RULE_VERSION, [], randomUUID());
    async function draft(key = "native", fields: Record<string, unknown> = { name: "AI04 exact native market", priority: 1, status: "active", criteria: { industries: [], regions: [], needSummary: "Reviewed user input" } }, targetId: string | null = null) {
      const form = await task.business!.prepare(mergeForm(null, "segment", targetId, fields));
      const current = (await store.load(scope, record.id, true))!;
      assert.equal(await store.mutate(scope, record.id, current.task.revision, { ruleVersion: TASK_RULE_VERSION,
        draft: { key, contractVersion: "business-form/1", text: JSON.stringify(form) } }), true);
      const row = (await store.load(scope, record.id, true))!.drafts.find(row => row.key === key)!;
      return { row, form, input: { key, draftId: row.id, module: form.module, targetId: form.targetId, fields: structuredClone(form.fields) } };
    }
    const counts = async () => (await admin.query("SELECT (SELECT count(*)::int FROM yucer_gtm.market_segment WHERE workspace_id=$1) markets,(SELECT count(*)::int FROM yucer_agent.agent_execution_receipt WHERE workspace_id=$1) receipts", [workspaceId])).rows[0] as { markets: number; receipts: number };
    const strategy = { workspaceId, sub, holder: session.authz, entitlement: session.entitlement, store: getStrategyStore() };
    const native = async (name: string, editId?: string) => unwrap(await upsertSegment(strategy,
      { name, segmentCode: "", priority: 1, status: "active", criteria: { industries: [], regions: [] } }, editId ? { editId } : "create"));
    return { admin, workspaceId, sub, session, scope, store, task, execution, record, draft, counts, native };
  } catch (error) { await cleanup(admin, workspaceId); throw error; }
}

test("AI04 native page save uses the service role and commits one exact business record with an immutable confirmed receipt", { skip }, () => fixture(async f => {
  assert.equal((await (await getPrismaClient()).$queryRaw<Array<{ current_user: string }>>`SELECT current_user`)[0]!.current_user, "yucer_svc");
  const d = await f.draft(), receipt = await saveNativeTaskForm(f.execution, f.record.id, d.input);
  assert.deepEqual(await f.counts(), { markets: 1, receipts: 1 });
  assert.equal(receipt.result.object.kind, "segment"); assert.equal(receipt.result.operation, "save");
  const saved = (await getStrategyStore().listSegments(f.workspaceId)).find(row => row.id === receipt.result.object.id)!;
  assert.equal(saved.name, d.form.fields.name); assert.equal(saved.criteria.needSummary, "Reviewed user input");
  const grant = (await f.admin.query("SELECT step_ids,confirmed_ids,session_hash,actor_sub FROM yucer_agent.agent_execution_grant WHERE id=$1", [receipt.grantId])).rows[0];
  assert.deepEqual(grant.step_ids, [receipt.stepId]); assert.deepEqual(grant.confirmed_ids, [receipt.stepId]);
  assert.equal(grant.session_hash, f.execution.sessionHash); assert.equal(grant.actor_sub, f.sub);
}));

test("AI04 page input, key, target, module and full registered fields must match the exact immutable draft", { skip }, () => fixture(async f => {
  const d = await f.draft();
  for (const input of [
    { ...d.input, fields: { ...d.input.fields, name: "Unreviewed page change" } },
    { ...d.input, key: "other" }, { ...d.input, targetId: randomUUID() }, { ...d.input, module: "account" },
    { ...d.input, fields: { ...d.input.fields, extraUnregistered: true } },
    { ...d.input, fields: { name: d.input.fields.name } },
  ]) await assert.rejects(saveNativeTaskForm(f.execution, f.record.id, input));
  assert.deepEqual(await f.counts(), { markets: 0, receipts: 0 });
}));

test("AI04 unknown native-save responses replay the same immutable receipt without repeating creation", { skip }, () => fixture(async f => {
  const d = await f.draft();
  const first = await saveNativeTaskForm(f.execution, f.record.id, d.input);
  const retry = await saveNativeTaskForm(f.execution, f.record.id, structuredClone(d.input));
  assert.equal(retry.id, first.id); assert.equal(retry.result.object.id, first.result.object.id);
  assert.deepEqual(await f.counts(), { markets: 1, receipts: 1 });
}));

test("AI04 concurrent native-save requests recover one record and one receipt", { skip }, () => fixture(async f => {
  const d = await f.draft();
  const receipts = await Promise.all(Array.from({ length: 3 }, () => saveNativeTaskForm(f.execution, f.record.id, structuredClone(d.input))));
  assert.equal(new Set(receipts.map(row => row.id)).size, 1);
  assert.equal(new Set(receipts.map(row => row.result.object.id)).size, 1);
  assert.deepEqual(await f.counts(), { markets: 1, receipts: 1 });
}));

test("AI04 refreshed pages recover a saved creation across same-key draft revisions and refuse another creation",{skip},()=>fixture(async f=>{
  const first=await f.draft(),receipt=await saveNativeTaskForm(f.execution,f.record.id,first.input);
  const same=await f.draft("native",first.form.fields);
  assert.notEqual(same.row.id,first.row.id);
  const restored=await saveNativeTaskForm(f.execution,f.record.id,same.input);
  assert.equal(restored.id,receipt.id);
  const changed=await f.draft("native",{...first.form.fields,name:"Changed after unverified save"});
  await assert.rejects(saveNativeTaskForm(f.execution,f.record.id,changed.input),/native_creation_already_saved/);
  assert.deepEqual(await f.counts(),{markets:1,receipts:1});
}));

test("AI04 a native write followed by a receipt-stage fault rolls back the business effect and can retry the same payload", { skip }, () => fixture(async f => {
  const d = await f.draft();
  await assert.rejects(saveNativeTaskForm({ ...f.execution, write: async (...args) => {
    await f.execution.write(...args); throw Error("simulated_receipt_interruption");
  } }, f.record.id, d.input), /simulated_receipt_interruption/);
  assert.deepEqual(await f.counts(), { markets: 0, receipts: 0 });
  const retry = await saveNativeTaskForm(f.execution, f.record.id, d.input);
  assert.ok(retry.id); assert.deepEqual(await f.counts(), { markets: 1, receipts: 1 });
}));

test("AI04 an unsaved old draft cannot execute after replacement; a completed exact old draft can still recover its own receipt", { skip }, () => fixture(async f => {
  const old = await f.draft();
  await f.draft("native", { ...old.form.fields, name: "Newer user draft" });
  await assert.rejects(saveNativeTaskForm(f.execution, f.record.id, old.input));
  assert.deepEqual(await f.counts(), { markets: 0, receipts: 0 });
  const current = await f.draft("completed", { ...old.form.fields, name: "Completed first" });
  const receipt = await saveNativeTaskForm(f.execution, f.record.id, current.input);
  await f.draft("completed", { ...current.form.fields, name: "Do not execute this newer draft on recovery" });
  const retry = await saveNativeTaskForm(f.execution, f.record.id, current.input);
  assert.equal(retry.id, receipt.id); assert.deepEqual(await f.counts(), { markets: 1, receipts: 1 });
}));

test("AI04 native-save recovery cannot cross a login, task owner or workspace boundary", { skip }, () => fixture(async f => {
  const d = await f.draft(), receipt = await saveNativeTaskForm(f.execution, f.record.id, d.input);
  await assert.rejects(saveNativeTaskForm(f.execution, f.record.id, { ...d.input, key: "another-form-key" }));
  await assert.rejects(saveNativeTaskForm({ ...f.execution, sessionHash: "b".repeat(64) }, f.record.id, d.input));
  for (const change of [{ sub: "another-user" }, { workspaceId: randomUUID() }]) {
    const task = { ...f.task, ...change }; task.refresh = async () => task;
    await assert.rejects(saveNativeTaskForm({ ...f.execution, task }, f.record.id, d.input));
  }
  assert.equal((await saveNativeTaskForm(f.execution, f.record.id, d.input)).id, receipt.id);
  assert.deepEqual(await f.counts(), { markets: 1, receipts: 1 });
}));

test("AI04 a writer returning a different existing target rolls back both its business effect and its receipt", { skip }, () => fixture(async f => {
  const existing = await f.native("Exact intended target"), other = await f.native("Other untouched target");
  const d = await f.draft("wrong-result", { name: "Reviewed exact edit" }, existing.id);
  await assert.rejects(saveNativeTaskForm({ ...f.execution, write: async (...args) => {
    await f.execution.write(...args); return { kind: "segment", id: other.id };
  } }, f.record.id, d.input), /execution_target_changed/);
  assert.deepEqual(await f.counts(), { markets: 2, receipts: 0 });
  assert.equal((await getStrategyStore().listSegments(f.workspaceId)).find(row => row.id === existing.id)!.name, "Exact intended target");
}));

test("AI04 revoked decision permission or changed native sources refuse before any native update", { skip }, () => fixture(async f => {
  const existing = await f.native("Original native market");
  const d = await f.draft("edit", { name: "Outdated assistant page input" }, existing.id);
  await f.native("Later human native save", existing.id);
  await assert.rejects(saveNativeTaskForm(f.execution, f.record.id, d.input));
  assert.equal((await getStrategyStore().listSegments(f.workspaceId)).find(row => row.id === existing.id)!.name, "Later human native save");
  const next = await f.draft("permission");
  const task = { ...f.task, holder: { permissions: new Set([...f.task.holder.permissions].filter(code => code !== "copilot.decide")) } };
  task.refresh = async () => task;
  await assert.rejects(saveNativeTaskForm({ ...f.execution, task }, f.record.id, next.input));
  assert.deepEqual(await f.counts(), { markets: 1, receipts: 0 });
}));

test("AI04 an existing multi-step grant cannot be downgraded by an original-page singleton save", { skip }, () => fixture(async f => {
  for (const existingTargets of [false, true]) {
    const rows = existingTargets ? [await f.native("Existing A"), await f.native("Existing B")] : [];
    const a = await f.draft(`batchA${existingTargets}`, { name: `Reviewed A ${existingTargets}` }, rows[0]?.id ?? null);
    const b = await f.draft(`batchB${existingTargets}`, { name: `Reviewed B ${existingTargets}` }, rows[1]?.id ?? null);
    const steps = await Promise.all([a, b].map(d => proposeExecution(f.execution, f.record.id, { key: d.input.key, draftId: d.row.id, operation: "save" })));
    await grantExecution(f.execution, f.record.id, { stepIds: steps.map(row => row.id), confirmedIds: steps.map(row => row.id), mode: "ask_always" });
    const before = await f.counts();
    await assert.rejects(saveNativeTaskForm(f.execution, f.record.id, a.input));
    assert.deepEqual(await f.counts(), before);
  }
}));

test("AI04 after an unknown response and later native change, recovery refuses instead of creating a replacement record", { skip }, () => fixture(async f => {
  const d = await f.draft(), receipt = await saveNativeTaskForm(f.execution, f.record.id, d.input);
  await f.native("Human subsequently corrected this saved market", receipt.result.object.id);
  await assert.rejects(saveNativeTaskForm(f.execution, f.record.id, d.input));
  assert.deepEqual(await f.counts(), { markets: 1, receipts: 1 });
}));

test("AI04 in-flight native page saves cannot overwrite a concurrently committed human change", { skip }, () => fixture(async f => {
  const existing = await f.native("Original concurrent native market");
  const d = await f.draft("concurrent-edit", { name: "Stale page save" }, existing.id);
  let entered!: () => void, release!: () => void;
  const ready = new Promise<void>(resolve => { entered = resolve; }), hold = new Promise<void>(resolve => { release = resolve; });
  const pending = saveNativeTaskForm({ ...f.execution, write: async (...args) => { entered(); await hold; return f.execution.write(...args); } }, f.record.id, d.input);
  const expected = assert.rejects(pending, /source_changed|proposal_changed/);
  await ready;
  try { await f.native("Concurrent human native correction", existing.id); }
  finally { release(); }
  await expected;
  assert.equal((await getStrategyStore().listSegments(f.workspaceId)).find(row => row.id === existing.id)!.name, "Concurrent human native correction");
  assert.deepEqual(await f.counts(), { markets: 1, receipts: 0 });
}));

test("AI04 a batch authorization racing a native singleton never commits another member as a partial batch", { skip }, () => fixture(async f => {
  const existing = [await f.native("Racing A"), await f.native("Racing B")];
  const forms = await Promise.all(existing.map((row, index) => f.task.business!.prepare(mergeForm(null, "segment", row.id, { name: `Reviewed race ${index}` }))));
  const a = await f.draft("racing-a", forms[0]!.fields, existing[0]!.id), b = await f.draft("racing-b", forms[1]!.fields, existing[1]!.id);
  const steps = [];
  for (const d of [a, b]) steps.push(await proposeExecution(f.execution, f.record.id, { key: d.input.key, draftId: d.row.id, operation: "save" }));
  const [grantResult, nativeResult] = await Promise.allSettled([
    grantExecution(f.execution, f.record.id, { stepIds: steps.map(row => row.id), confirmedIds: steps.map(row => row.id), mode: "ask_always" }),
    saveNativeTaskForm(f.execution, f.record.id, a.input),
  ]);
  assert.equal(grantResult.status, "fulfilled");
  if (grantResult.status !== "fulfilled") return;
  const before = await f.counts();
  assert.equal(before.markets, 2); assert.ok(before.receipts === 0 || before.receipts === 1);
  if (nativeResult.status === "fulfilled") {
    await assert.rejects(executeStep(f.execution, f.record.id, { stepId: steps[1]!.id, grantId: grantResult.value.id }), /batch_incomplete/);
    assert.deepEqual(await f.counts(), before);
  } else {
    assert.match(String(nativeResult.reason), /native_batch_requires_review/);
    assert.equal(before.receipts, 0);
    const receipt = await executeStep(f.execution, f.record.id, { stepId: steps[1]!.id, grantId: grantResult.value.id });
    assert.ok(receipt.id); assert.deepEqual(await f.counts(), { markets: 2, receipts: 2 });
  }
}));

test("AI04 native-save HTTP validates origin, exact payload keys and current context before returning a verified receipt", { skip }, () => fixture(async f => {
  const d = await f.draft(), url = `http://localhost/api/copilot/tasks/${f.record.id}/execution`;
  const body = { action: "native_save", ...d.input };
  const post = (value: unknown, headers: Record<string, string> = {}) => new Request(url, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(value) });
  assert.equal((await executionHttp(post(body, { origin: "https://untrusted.example", "sec-fetch-site": "cross-site" }), f.record.id, async () => f.execution)).status, 403);
  assert.equal((await executionHttp(post(body), f.record.id, async () => null)).status, 403);
  assert.equal((await executionHttp(post({ ...body, operation: "publish" }), f.record.id, async () => f.execution)).status, 400);
  assert.deepEqual(await f.counts(), { markets: 0, receipts: 0 });
  const response = await executionHttp(post(body), f.record.id, async () => f.execution);
  assert.equal(response.status, 200); assert.equal(response.headers.get("cache-control"), "private, no-store");
  const saved = await response.json(); assert.equal(saved.result.operation, "save"); assert.equal(saved.result.object.kind, "segment");
  assert.deepEqual(await f.counts(), { markets: 1, receipts: 1 });
  const retry = await executionHttp(post(body), f.record.id, async () => f.execution);
  assert.equal((await retry.json()).id, saved.id); assert.deepEqual(await f.counts(), { markets: 1, receipts: 1 });
}));
